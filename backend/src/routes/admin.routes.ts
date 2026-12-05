import { Router } from 'express';
import { z } from 'zod';
import { getApproxCoordsForArea } from '../data/karachiAreas.js';
import { getDb } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { logAdminActivity } from '../services/audit.service.js';

const router = Router();

router.use(requireAuth, requireRole('ADMIN'));

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const userStatusSchema = z.object({
  isActive: z.boolean(),
});

const adminDonorUpdateSchema = z.object({
  verificationStatus: z.enum(['UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED']).optional(),
  availabilityStatus: z
    .enum(['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'UNAVAILABLE'])
    .optional(),
  note: z.string().trim().max(200).optional(),
});

const adminRequestStatusSchema = z.object({
  status: z.enum(['SEARCHING_DONORS', 'COMPLETED', 'CANCELLED']),
  note: z.string().trim().max(250).optional(),
});

const hospitalCreateSchema = z.object({
  name: z.string().trim().min(2).max(150),
  area: z.string().trim().min(2).max(100),
  address: z.string().trim().min(3).max(200),
  contactPhone: z.string().trim().max(30).optional().nullable(),
  hasBloodBank: z.boolean().default(false),
  bloodBankVerified: z.boolean().default(false),
  directoryNote: z.string().trim().max(250).optional().nullable(),
});

const hospitalUpdateSchema = z.object({
  contactPhone: z.string().trim().max(30).optional().nullable(),
  hasBloodBank: z.boolean().optional(),
  bloodBankVerified: z.boolean().optional(),
  directoryNote: z.string().trim().max(250).optional().nullable(),
});

const reportReviewSchema = z.object({
  status: z.enum(['UNDER_REVIEW', 'RESOLVED', 'DISMISSED']),
  resolutionNote: z.string().trim().max(300).optional(),
  deactivateReportedUser: z.boolean().optional(),
});

const settingsSchema = z.object({
  auto_dispatch_limit: z.string().trim().regex(/^\d+$/).optional(),
  default_availability_reminder_days: z.string().trim().regex(/^\d+$/).optional(),
  require_consent_before_contact: z.enum(['true', 'false']).optional(),
  maintenance_notice: z.string().trim().max(300).optional(),
});

router.get('/overview', (_req, res) => {
  const db = getDb();

  const summary = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) AS totalUsers,
        (SELECT COUNT(*) FROM users WHERE role = 'DONOR') AS totalDonors,
        (SELECT COUNT(*) FROM donor_profiles dp JOIN users u ON u.id = dp.user_id WHERE u.is_active = 1 AND dp.availability_status = 'AVAILABLE') AS availableDonors,
        (SELECT COUNT(*) FROM blood_requests) AS totalRequests,
        (SELECT COUNT(*) FROM blood_requests WHERE status IN ('PENDING', 'SEARCHING_DONORS', 'DONOR_NOTIFIED', 'DONOR_RESPONSE_RECEIVED', 'ACCEPTED', 'CONTACT_ESTABLISHED')) AS pendingRequests,
        (SELECT COUNT(*) FROM blood_requests WHERE status = 'COMPLETED') AS completedRequests,
        (SELECT COUNT(*) FROM blood_requests WHERE status = 'CANCELLED') AS cancelledRequests,
        (SELECT COUNT(*) FROM verification_records WHERE status = 'PENDING') AS pendingVerifications,
        (SELECT COUNT(*) FROM reported_accounts WHERE status IN ('OPEN', 'UNDER_REVIEW')) AS openReports,
        (SELECT COUNT(*) FROM hospitals) AS totalHospitals,
        (SELECT COUNT(*) FROM hospitals WHERE blood_bank_verified = 1) AS verifiedHospitals`
    )
    .get() as Record<string, number>;

  const bloodCountsRaw = db
    .prepare(
      `SELECT blood_group, COUNT(*) AS count
       FROM donor_profiles
       GROUP BY blood_group`
    )
    .all() as Array<{ blood_group: string; count: number }>;
  const countMap = new Map(bloodCountsRaw.map((r) => [r.blood_group, r.count]));
  const bloodGroupDistribution = BLOOD_GROUPS.map((group) => ({
    bloodGroup: group,
    count: countMap.get(group) ?? 0,
  }));

  const requestStatusDistribution = db
    .prepare(
      `SELECT status, COUNT(*) AS count
       FROM blood_requests
       GROUP BY status`
    )
    .all();

  const availabilityDistribution = db
    .prepare(
      `SELECT availability_status AS status, COUNT(*) AS count
       FROM donor_profiles
       GROUP BY availability_status`
    )
    .all();

  const recentAdminLogs = db
    .prepare(
      `SELECT l.id, l.action, l.target_type, l.target_id, l.summary, l.created_at,
              u.full_name AS actor_name
       FROM admin_activity_logs l
       LEFT JOIN users u ON u.id = l.admin_user_id
       ORDER BY l.id DESC
       LIMIT 12`
    )
    .all();

  const recentRequestActivity = db
    .prepare(
      `SELECT h.id, h.to_status AS action, 'BLOOD_REQUEST' AS target_type,
              h.request_id AS target_id,
              COALESCE(br.request_code || ': ' || h.note, h.to_status) AS summary,
              h.created_at, u.full_name AS actor_name
       FROM request_status_history h
       LEFT JOIN blood_requests br ON br.id = h.request_id
       LEFT JOIN users u ON u.id = h.changed_by_user_id
       ORDER BY h.id DESC
       LIMIT 12`
    )
    .all();

  res.json({
    ok: true,
    summary,
    bloodGroupDistribution,
    requestStatusDistribution,
    availabilityDistribution,
    recentAdminLogs,
    recentRequestActivity,
  });
});

router.get('/users', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const role = typeof req.query.role === 'string' ? req.query.role.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';

  const db = getDb();
  const where: string[] = ['1=1'];
  const params: Array<string | number> = [];

  if (q) {
    where.push('(LOWER(full_name) LIKE LOWER(?) OR LOWER(email) LIKE LOWER(?))');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (role && role !== 'ALL') {
    where.push('role = ?');
    params.push(role);
  }
  if (status === 'ACTIVE') {
    where.push('is_active = 1');
  } else if (status === 'INACTIVE') {
    where.push('is_active = 0');
  }

  const users = db
    .prepare(
      `SELECT id, full_name, email, role, is_active, created_at, updated_at
       FROM users
       WHERE ${where.join(' AND ')}
       ORDER BY id DESC`
    )
    .all(...params);

  res.json({ ok: true, users });
});

router.patch('/users/:id/status', (req: AuthenticatedRequest, res) => {
  const targetUserId = Number(req.params.id);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid user ID.' });
    return;
  }

  if (targetUserId === req.authUser!.id) {
    res.status(400).json({
      ok: false,
      error: 'Administrators cannot deactivate their own active session account.',
    });
    return;
  }

  const parsed = userStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid user status payload.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, full_name, role FROM users WHERE id = ?')
    .get(targetUserId) as { id: number; full_name: string; role: string } | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'User not found.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE users SET is_active = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(parsed.data.isActive ? 1 : 0, targetUserId);

    if (!parsed.data.isActive) {
      db.prepare(
        `UPDATE user_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`
      ).run(targetUserId);
    }

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: parsed.data.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
      targetType: 'USER',
      targetId: targetUserId,
      summary: `${parsed.data.isActive ? 'Activated' : 'Deactivated'} ${existing.role} account (${existing.full_name})`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] User status update failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update user status.' });
    return;
  }

  res.json({ ok: true, userId: targetUserId, isActive: parsed.data.isActive });
});

router.get('/donors', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const bloodGroup = typeof req.query.bloodGroup === 'string' ? req.query.bloodGroup.trim() : '';
  const availability =
    typeof req.query.availability === 'string' ? req.query.availability.trim() : '';
  const verification =
    typeof req.query.verification === 'string' ? req.query.verification.trim() : '';

  const db = getDb();
  const where: string[] = ["u.role = 'DONOR'"];
  const params: Array<string | number> = [];

  if (q) {
    where.push(
      '(LOWER(u.full_name) LIKE LOWER(?) OR LOWER(u.email) LIKE LOWER(?) OR LOWER(dp.area) LIKE LOWER(?))'
    );
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (bloodGroup && bloodGroup !== 'ALL') {
    where.push('dp.blood_group = ?');
    params.push(bloodGroup);
  }
  if (availability && availability !== 'ALL') {
    where.push('dp.availability_status = ?');
    params.push(availability);
  }
  if (verification && verification !== 'ALL') {
    where.push('dp.verification_status = ?');
    params.push(verification);
  }

  const donors = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.full_name,
         u.email,
         u.is_active,
         dp.blood_group,
         dp.city,
         dp.area,
         dp.availability_status,
         dp.verification_status,
         dp.consent_to_contact,
         dp.last_donation_date,
         dp.updated_at
       FROM donor_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE ${where.join(' AND ')}
       ORDER BY dp.id DESC`
    )
    .all(...params);

  res.json({ ok: true, donors });
});

router.patch('/donors/:userId', (req: AuthenticatedRequest, res) => {
  const targetUserId = Number(req.params.userId);
  if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid donor user ID.' });
    return;
  }

  const parsed = adminDonorUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid donor update payload.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare(
      `SELECT dp.user_id, u.full_name FROM donor_profiles dp JOIN users u ON u.id = dp.user_id WHERE dp.user_id = ?`
    )
    .get(targetUserId) as { user_id: number; full_name: string } | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Donor profile not found.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE donor_profiles
       SET verification_status = COALESCE(?, verification_status),
           availability_status = COALESCE(?, availability_status),
           updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      parsed.data.verificationStatus ?? null,
      parsed.data.availabilityStatus ?? null,
      targetUserId
    );

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: 'DONOR_PROFILE_UPDATED',
      targetType: 'DONOR_PROFILE',
      targetId: targetUserId,
      summary: `Updated donor ${existing.full_name} (${[
        parsed.data.verificationStatus ? `verification=${parsed.data.verificationStatus}` : null,
        parsed.data.availabilityStatus ? `availability=${parsed.data.availabilityStatus}` : null,
      ]
        .filter(Boolean)
        .join(', ')})`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Donor update failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update donor profile.' });
    return;
  }

  res.json({ ok: true, userId: targetUserId });
});

router.get('/requests', (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
  const urgency = typeof req.query.urgency === 'string' ? req.query.urgency.trim() : '';

  const db = getDb();
  const where: string[] = ['1=1'];
  const params: Array<string | number> = [];

  if (q) {
    where.push(
      '(LOWER(br.request_code) LIKE LOWER(?) OR LOWER(br.hospital_name) LIKE LOWER(?) OR LOWER(br.patient_identifier) LIKE LOWER(?))'
    );
    params.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }
  if (status && status !== 'ALL') {
    where.push('br.status = ?');
    params.push(status);
  }
  if (urgency && urgency !== 'ALL') {
    where.push('br.urgency = ?');
    params.push(urgency);
  }

  const requests = db
    .prepare(
      `SELECT
         br.id,
         br.request_code,
         br.patient_identifier,
         br.required_blood_group,
         br.units_required,
         br.hospital_name,
         br.hospital_area,
         br.urgency,
         br.status,
         br.required_date,
         br.created_at,
         u.full_name AS requester_name,
         u.email AS requester_email,
         (SELECT COUNT(*) FROM donor_matches dm WHERE dm.request_id = br.id) AS notified_count,
         (SELECT COUNT(*) FROM donor_matches dm WHERE dm.request_id = br.id AND dm.response_status IN ('ACCEPTED', 'CONTACT_SHARED', 'COMPLETED')) AS accepted_count
       FROM blood_requests br
       JOIN users u ON u.id = br.requester_user_id
       WHERE ${where.join(' AND ')}
       ORDER BY br.id DESC`
    )
    .all(...params);

  res.json({ ok: true, requests });
});

router.patch('/requests/:id/status', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request ID.' });
    return;
  }

  const parsed = adminRequestStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid request status update.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, request_code, status FROM blood_requests WHERE id = ?')
    .get(requestId) as { id: number; request_code: string; status: string } | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Blood request not found.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE blood_requests SET status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(parsed.data.status, requestId);

    db.prepare(
      `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      requestId,
      req.authUser!.id,
      existing.status,
      parsed.data.status,
      parsed.data.note || `Updated by administrator (${req.authUser!.fullName})`
    );

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: 'REQUEST_STATUS_UPDATED',
      targetType: 'BLOOD_REQUEST',
      targetId: requestId,
      summary: `Updated ${existing.request_code} from ${existing.status} to ${parsed.data.status}`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Request status update failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update request status.' });
    return;
  }

  res.json({ ok: true, requestId, status: parsed.data.status });
});

router.get('/hospitals', (_req, res) => {
  const db = getDb();
  const hospitals = db
    .prepare('SELECT * FROM hospitals ORDER BY blood_bank_verified DESC, name ASC')
    .all();
  res.json({ ok: true, hospitals });
});

router.post('/hospitals', (req: AuthenticatedRequest, res) => {
  const parsed = hospitalCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid hospital details.',
    });
    return;
  }

  const data = parsed.data;
  const coords = getApproxCoordsForArea(data.area);
  const db = getDb();

  db.exec('BEGIN');
  try {
    const result = db
      .prepare(
        `INSERT INTO hospitals (
           name, area, address, city, contact_phone,
           has_blood_bank, blood_bank_verified, directory_note, latitude, longitude
         )
         VALUES (?, ?, ?, 'Karachi', ?, ?, ?, ?, ?, ?)`
      )
      .run(
        data.name,
        data.area,
        data.address,
        data.contactPhone || null,
        data.hasBloodBank ? 1 : 0,
        data.bloodBankVerified ? 1 : 0,
        data.directoryNote ||
          (data.bloodBankVerified
            ? 'Verified by administrator.'
            : 'Directory reference listing — confirm directly with hospital.'),
        coords.latitude,
        coords.longitude
      );

    const hospitalId = Number(result.lastInsertRowid);
    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: 'HOSPITAL_ADDED',
      targetType: 'HOSPITAL',
      targetId: hospitalId,
      summary: `Added hospital ${data.name} (${data.area})`,
    });
    db.exec('COMMIT');

    const created = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId);
    res.status(201).json({ ok: true, hospital: created });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Add hospital failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to add hospital.' });
  }
});

router.patch('/hospitals/:id', (req: AuthenticatedRequest, res) => {
  const hospitalId = Number(req.params.id);
  if (!Number.isInteger(hospitalId) || hospitalId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid hospital ID.' });
    return;
  }

  const parsed = hospitalUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid hospital update payload.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, name FROM hospitals WHERE id = ?')
    .get(hospitalId) as { id: number; name: string } | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Hospital not found.' });
    return;
  }

  const d = parsed.data;
  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE hospitals
       SET contact_phone = COALESCE(?, contact_phone),
           has_blood_bank = COALESCE(?, has_blood_bank),
           blood_bank_verified = COALESCE(?, blood_bank_verified),
           directory_note = COALESCE(?, directory_note)
       WHERE id = ?`
    ).run(
      d.contactPhone === undefined ? null : d.contactPhone,
      typeof d.hasBloodBank === 'boolean' ? (d.hasBloodBank ? 1 : 0) : null,
      typeof d.bloodBankVerified === 'boolean' ? (d.bloodBankVerified ? 1 : 0) : null,
      d.directoryNote === undefined ? null : d.directoryNote,
      hospitalId
    );

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: 'HOSPITAL_UPDATED',
      targetType: 'HOSPITAL',
      targetId: hospitalId,
      summary: `Updated hospital ${existing.name} (verified=${String(d.bloodBankVerified ?? 'unchanged')})`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Update hospital failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update hospital.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM hospitals WHERE id = ?').get(hospitalId);
  res.json({ ok: true, hospital: updated });
});

router.get('/reports', (_req, res) => {
  const db = getDb();
  const reports = db
    .prepare(
      `SELECT
         ra.*,
         rep.full_name AS reporter_name,
         rep.email AS reporter_email,
         tgt.full_name AS reported_name,
         tgt.email AS reported_email,
         tgt.role AS reported_role,
         tgt.is_active AS reported_is_active
       FROM reported_accounts ra
       JOIN users rep ON rep.id = ra.reporter_user_id
       JOIN users tgt ON tgt.id = ra.reported_user_id
       ORDER BY CASE WHEN ra.status IN ('OPEN', 'UNDER_REVIEW') THEN 0 ELSE 1 END, ra.id DESC`
    )
    .all();

  res.json({ ok: true, reports });
});

router.patch('/reports/:id', (req: AuthenticatedRequest, res) => {
  const reportId = Number(req.params.id);
  if (!Number.isInteger(reportId) || reportId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid report ID.' });
    return;
  }

  const parsed = reportReviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid report review payload.' });
    return;
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id, reported_user_id FROM reported_accounts WHERE id = ?')
    .get(reportId) as { id: number; reported_user_id: number } | undefined;

  if (!existing) {
    res.status(404).json({ ok: false, error: 'Report not found.' });
    return;
  }

  if (parsed.data.deactivateReportedUser && existing.reported_user_id === req.authUser!.id) {
    res.status(400).json({ ok: false, error: 'Cannot deactivate your own account.' });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE reported_accounts
       SET status = ?,
           reviewed_by_admin_id = ?,
           resolution_note = ?,
           reviewed_at = datetime('now')
       WHERE id = ?`
    ).run(
      parsed.data.status,
      req.authUser!.id,
      parsed.data.resolutionNote || null,
      reportId
    );

    if (parsed.data.deactivateReportedUser) {
      db.prepare(`UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ?`).run(
        existing.reported_user_id
      );
      db.prepare(
        `UPDATE user_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`
      ).run(existing.reported_user_id);
    }

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: `REPORT_${parsed.data.status}`,
      targetType: 'REPORTED_ACCOUNT',
      targetId: reportId,
      summary: `Marked report #${reportId} as ${parsed.data.status}${
        parsed.data.deactivateReportedUser ? ' (reported user deactivated)' : ''
      }`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Report review failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update report.' });
    return;
  }

  res.json({ ok: true, reportId, status: parsed.data.status });
});

router.get('/activity', (_req, res) => {
  const db = getDb();
  const logs = db
    .prepare(
      `SELECT l.id, l.action, l.target_type, l.target_id, l.summary, l.created_at,
              u.full_name AS actor_name, u.email AS actor_email
       FROM admin_activity_logs l
       LEFT JOIN users u ON u.id = l.admin_user_id
       ORDER BY l.id DESC
       LIMIT 50`
    )
    .all();

  res.json({ ok: true, logs });
});

router.get('/settings', (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare('SELECT key, value, updated_at FROM platform_settings')
    .all() as Array<{ key: string; value: string; updated_at: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) {
    settings[r.key] = r.value;
  }
  res.json({ ok: true, settings });
});

router.put('/settings', (req: AuthenticatedRequest, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid administrative settings payload.' });
    return;
  }

  const db = getDb();
  const entries = Object.entries(parsed.data).filter(
    (entry): entry is [string, string] => typeof entry[1] === 'string'
  );

  db.exec('BEGIN');
  try {
    const upsert = db.prepare(`
      INSERT INTO platform_settings (key, value, updated_by_admin_id, updated_at)
      VALUES (?, ?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET
        value = excluded.value,
        updated_by_admin_id = excluded.updated_by_admin_id,
        updated_at = datetime('now')
    `);

    for (const [key, value] of entries) {
      upsert.run(key, value, req.authUser!.id);
    }

    logAdminActivity(db, {
      adminUserId: req.authUser!.id,
      action: 'SETTINGS_UPDATED',
      targetType: 'PLATFORM_SETTINGS',
      targetId: null,
      summary: `Updated settings: ${entries.map(([k, v]) => `${k}=${v}`).join(', ')}`,
    });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[ADMIN] Settings update failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update settings.' });
    return;
  }

  res.json({ ok: true, message: 'Administrative settings saved.' });
});

export default router;
