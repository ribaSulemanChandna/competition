import { Router } from 'express';
import { env } from '../config/env.js';
import { getDb } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

router.get('/channels-status', (_req, res) => {
  res.json({
    ok: true,
    channels: {
      inAppDatabase: {
        configured: true,
        label: 'In-App Notifications & Real-Time SSE Stream',
      },
      emailSmtp: {
        configured: env.smtpConfigured,
        label: 'External Email Alerts (SMTP)',
        setupHint: env.smtpConfigured
          ? 'SMTP credentials detected.'
          : 'Not configured: set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend/.env to enable external emails.',
      },
      smsTwilio: {
        configured: env.smsConfigured,
        label: 'External SMS Alerts (Twilio)',
        setupHint: env.smsConfigured
          ? 'Twilio credentials detected.'
          : 'Not configured: set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER in backend/.env to enable SMS.',
      },
    },
  });
});

router.get('/', (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getDb();

  const notifications = db
    .prepare(
      `SELECT id, request_id, type, title, message, is_read, created_at
       FROM notifications
       WHERE user_id = ?
       ORDER BY id DESC
       LIMIT 30`
    )
    .all(userId);

  const unreadRow = db
    .prepare('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0')
    .get(userId) as { count: number };

  res.json({
    ok: true,
    notifications,
    unreadCount: unreadRow.count,
  });
});

router.patch('/:id/read', (req: AuthenticatedRequest, res) => {
  const notifId = Number(req.params.id);
  if (!Number.isInteger(notifId) || notifId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid notification ID.' });
    return;
  }

  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(
    notifId,
    req.authUser!.id
  );

  res.json({ ok: true });
});

router.post('/read-all', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(
    req.authUser!.id
  );

  res.json({ ok: true });
});

export default router;
