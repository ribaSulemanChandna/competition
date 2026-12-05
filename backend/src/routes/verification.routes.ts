import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { logAdminActivity } from '../services/audit.service.js';
import { emitUserEvent } from '../services/eventBus.js';

const router = Router();

const reviewSchema = z.object({
  decision: z.enum(['APPROVED', 'REJECTED']),
  reviewerNote: z.string().trim().max(300).optional(),
});

router.use(requireAuth, requireRole('ADMIN'));

router.get('/pending', (_req, res) => {
  const db = getDb();
  const records = db
    .prepare(
      `SELECT
         vr.id,
         vr.donor_user_id,
         vr.document_type,
         vr.reference_note,
         vr.status,
         vr.reviewer_note,
         vr.reviewed_at,
         vr.created_at,
         u.full_name AS donor_name,
         u.email AS donor_email,
         dp.blood_group,
         dp.area,
         dp.verification_status
       FROM verification_records vr
       JOIN users u ON u.id = vr.donor_user_id
       JOIN donor_profiles dp ON dp.user_id = vr.donor_user_id
       ORDER BY CASE WHEN vr.status = 'PENDING' THEN 0 ELSE 1 END, vr.id DESC`
    )
    .all();

  res.json({ ok: true, records });
});

router.post('/:id/review', (req: AuthenticatedRequest, res) => {
  const recordId = Number(req.params.id);
  if (!Number.isInteger(recordId) || recordId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid verification record ID.' });
    return;
  }

  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid review decision.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, donor_user_id, status FROM verification_records WHERE id = ?')
    .get(recordId) as
    | { id: number; donor_user_id: number; status: string }
    | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Verification record not found.' });
    return;
  }

  const nextProfileStatus = parsed.data.decision === 'APPROVED' ? 'VERIFIED' : 'REJECTED';

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE verification_records
       SET status = ?,
           reviewed_by_admin_id = ?,
           reviewer_note = ?,
           reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(
      parsed.data.decision,
      req.authUser!.id,
      parsed.data.reviewerNote || null,
      recordId
    );

    db.prepare(
      `UPDATE donor_profiles
       SET verification_status = ?, updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(nextProfileStatus, existing.donor_user_id);

    db.prepare(
      `INSERT INTO notifications (user_id, request_id, type, title, message)
       VALUES (?, NULL, 'VERIFICATION_REVIEWED', ?, ?)`
    ).run(
      existing.donor_user_id,
      parsed.data.decision === 'APPROVED'
        ? 'Donor Verification Reviewed'
        : 'Donor Verification Update',
      parsed.data.decision === 'APPROVED'
        ? 'An administrator reviewed and approved your donor verification submission.'
        : `Your verification submission was not approved. ${parsed.data.reviewerNote || ''}`.trim()
    );

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: `VERIFICATION_${parsed.data.decision}`,
      targetType: 'VERIFICATION_RECORD',
      targetId: recordId,
      summary: `${parsed.data.decision} donor verification #${recordId} (user #${existing.donor_user_id})`,
    });

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[VERIFICATION] Review failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to save verification review.' });
    return;
  }

  emitUserEvent(existing.donor_user_id, 'notification_created', {
    type: 'VERIFICATION_REVIEWED',
    verificationStatus: nextProfileStatus,
  });

  res.json({
    ok: true,
    recordId,
    decision: parsed.data.decision,
    donorVerificationStatus: nextProfileStatus,
  });
});

export default router;
