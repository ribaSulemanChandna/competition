import { Router } from 'express';
import { getDb } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';

const router = Router();

router.get(
  '/donor-area',
  requireAuth,
  requireRole('DONOR', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    res.json({
      ok: true,
      area: 'DONOR',
      user: req.authUser,
      message: 'Authorized access to Donor protected workspace.',
    });
  }
);

router.get(
  '/requester-area',
  requireAuth,
  requireRole('REQUESTER', 'ADMIN'),
  (req: AuthenticatedRequest, res) => {
    res.json({
      ok: true,
      area: 'REQUESTER',
      user: req.authUser,
      message: 'Authorized access to Patient / Requester protected workspace.',
    });
  }
);

router.get(
  '/admin-area',
  requireAuth,
  requireRole('ADMIN'),
  (req: AuthenticatedRequest, res) => {
    const db = getDb();
    const counts = db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM users) AS totalUsers,
          (SELECT COUNT(*) FROM donor_profiles) AS totalDonors,
          (SELECT COUNT(*) FROM blood_requests) AS totalRequests`
      )
      .get() as { totalUsers: number; totalDonors: number; totalRequests: number };

    res.json({
      ok: true,
      area: 'ADMIN',
      user: req.authUser,
      summary: counts,
      message: 'Authorized access to Administrator protected workspace.',
    });
  }
);

export default router;
