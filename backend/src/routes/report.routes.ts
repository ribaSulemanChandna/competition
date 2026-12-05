import { Router } from 'express';
import { z } from 'zod';
import { getDb } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

const reportSchema = z.object({
  reportedUserId: z.number().int().positive(),
  reason: z.string().trim().min(3, 'Reason is required').max(120),
  details: z.string().trim().max(500).optional(),
});

router.use(requireAuth);

router.post('/', (req: AuthenticatedRequest, res) => {
  const parsed = reportSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid report payload.',
    });
    return;
  }

  const reporterId = req.authUser!.id;
  if (parsed.data.reportedUserId === reporterId) {
    res.status(400).json({ ok: false, error: 'You cannot report your own account.' });
    return;
  }

  const db = getDb();
  const target = db
    .prepare('SELECT id FROM users WHERE id = ?')
    .get(parsed.data.reportedUserId) as { id: number } | undefined;

  if (!target) {
    res.status(404).json({ ok: false, error: 'Reported account not found.' });
    return;
  }

  const result = db
    .prepare(
      `INSERT INTO reported_accounts (reporter_user_id, reported_user_id, reason, details, status)
       VALUES (?, ?, ?, ?, 'OPEN')`
    )
    .run(
      reporterId,
      parsed.data.reportedUserId,
      parsed.data.reason,
      parsed.data.details || null
    );

  res.status(201).json({
    ok: true,
    reportId: Number(result.lastInsertRowid),
    message: 'Report submitted for administrator review.',
  });
});

export default router;
