import { Router } from 'express';
import { z } from 'zod';
import type { BloodGroup } from '../data/bloodCompatibility.js';
import { getDb } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import {
  dispatchMatchesForRequest,
  findMatchingDonors,
  type AvailabilityFilter,
} from '../services/matching.service.js';

const router = Router();

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const querySchema = z.object({
  bloodGroup: z.enum(BLOOD_GROUPS),
  exactOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  verifiedOnly: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
  sortBy: z.enum(['relevance', 'distance']).optional(),
  city: z.string().trim().max(60).optional(),
  area: z.string().trim().max(100).optional(),
  referenceArea: z.string().trim().max(100).optional(),
  maxDistanceKm: z
    .string()
    .optional()
    .transform((v) => (v && !Number.isNaN(Number(v)) ? Number(v) : undefined)),
  availability: z
    .enum(['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'UNAVAILABLE', 'ALL'])
    .optional(),
  requestId: z
    .string()
    .optional()
    .transform((v) => (v && Number.isInteger(Number(v)) ? Number(v) : undefined)),
});

const dispatchSchema = z.object({
  donorUserIds: z.array(z.number().int().positive()).optional(),
  limit: z.number().int().min(1).max(20).optional(),
});

router.use(requireAuth);

router.get('/donors', (req: AuthenticatedRequest, res) => {
  const parsed = querySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid donor search parameters.',
    });
    return;
  }

  const q = parsed.data;
  const db = getDb();

  let verifiedRequestId: number | undefined;
  let refLat: number | undefined;
  let refLng: number | undefined;
  let refArea = q.referenceArea || q.area;

  if (q.requestId) {
    const reqRow = db
      .prepare(
        'SELECT id, requester_user_id, hospital_area, latitude, longitude FROM blood_requests WHERE id = ?'
      )
      .get(q.requestId) as
      | {
          id: number;
          requester_user_id: number;
          hospital_area: string;
          latitude: number | null;
          longitude: number | null;
        }
      | undefined;

    if (
      reqRow &&
      (reqRow.requester_user_id === req.authUser!.id || req.authUser!.role === 'ADMIN')
    ) {
      verifiedRequestId = reqRow.id;
      refArea = q.referenceArea || reqRow.hospital_area;
      refLat = reqRow.latitude ?? undefined;
      refLng = reqRow.longitude ?? undefined;
    }
  }

  const result = findMatchingDonors(db, {
    requiredBloodGroup: q.bloodGroup as BloodGroup,
    exactOnly: q.exactOnly,
    verifiedOnly: q.verifiedOnly,
    sortBy: q.sortBy,
    city: q.city,
    area: q.area,
    referenceArea: refArea,
    referenceLat: refLat,
    referenceLng: refLng,
    maxDistanceKm: q.maxDistanceKm,
    availability: (q.availability || 'AVAILABLE') as AvailabilityFilter,
    requestId: verifiedRequestId,
  });

  res.json({
    ok: true,
    ...result,
    medicalDisclaimer:
      'Red-cell compatibility results are for emergency coordination only. Final donor eligibility and cross-matching must be confirmed by qualified hospital professionals.',
  });
});

router.post('/requests/:requestId/dispatch', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.requestId);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request ID.' });
    return;
  }

  const parsed = dispatchSchema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid dispatch parameters.' });
    return;
  }

  const db = getDb();
  const reqRow = db
    .prepare('SELECT id, requester_user_id, status FROM blood_requests WHERE id = ?')
    .get(requestId) as
    | { id: number; requester_user_id: number; status: string }
    | undefined;

  if (!reqRow) {
    res.status(404).json({ ok: false, error: 'Blood request not found.' });
    return;
  }

  if (reqRow.requester_user_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ ok: false, error: 'Not authorized to dispatch alerts for this request.' });
    return;
  }

  if (reqRow.status === 'CANCELLED' || reqRow.status === 'COMPLETED') {
    res.status(400).json({
      ok: false,
      error: `Cannot dispatch donor alerts for a ${reqRow.status} request.`,
    });
    return;
  }

  const result = dispatchMatchesForRequest(
    db,
    requestId,
    req.authUser!.id,
    parsed.data.donorUserIds,
    parsed.data.limit ?? 5
  );

  res.json({
    ok: true,
    notifiedCount: result.notifiedCount,
    matches: result.matches,
  });
});

export default router;
