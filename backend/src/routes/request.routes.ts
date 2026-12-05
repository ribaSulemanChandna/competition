import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  getCompatibleDonorGroups,
  type BloodGroup,
} from '../data/bloodCompatibility.js';
import { getApproxCoordsForArea } from '../data/karachiAreas.js';
import { getDb } from '../db/database.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { emitUserEvent } from '../services/eventBus.js';
import {
  dispatchMatchesForRequest,
  findMatchingDonors,
} from '../services/matching.service.js';
import { computeOperationalPriority } from '../services/prioritization.service.js';

const router = Router();

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const createRequestSchema = z.object({
  patientIdentifier: z
    .string()
    .trim()
    .min(2, 'Patient name or reference ID is required')
    .max(120),
  requiredBloodGroup: z.enum(BLOOD_GROUPS),
  unitsRequired: z.number().int().min(1, 'At least 1 unit is required').max(20),
  hospitalName: z.string().trim().min(2, 'Hospital name is required').max(150),
  hospitalAddress: z.string().trim().min(2, 'Hospital location is required').max(200),
  city: z.string().trim().min(2).max(60).default('Karachi'),
  hospitalArea: z.string().trim().min(2, 'Karachi area is required').max(100),
  requiredDate: z.string().trim().min(8, 'Required date is required').max(30),
  contactPhone: z.string().trim().min(7, 'Valid contact number is required').max(25),
  urgency: z.enum(['CRITICAL', 'URGENT', 'NORMAL']),
  notes: z.string().trim().max(500).optional().nullable(),
});

function generateRequestCode(): string {
  const year = new Date().getUTCFullYear();
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `OBB-KHI-${year}-${suffix}`;
}

function maskDonorDisplayName(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 1) {
    return `${parts[0].slice(0, 2)}***`;
  }
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

router.use(requireAuth);

router.post('/', (req: AuthenticatedRequest, res) => {
  const parsed = createRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid blood request data.',
    });
    return;
  }

  const data = parsed.data;
  const userId = req.authUser!.id;
  const db = getDb();
  const requestCode = generateRequestCode();
  const coords = getApproxCoordsForArea(data.hospitalArea);

  const compatibleGroups = getCompatibleDonorGroups(data.requiredBloodGroup as BloodGroup);
  const placeholders = compatibleGroups.map(() => '?').join(', ');

  let createdId = 0;
  let compatibleAvailableCount = 0;

  db.exec('BEGIN');
  try {
    const result = db
      .prepare(
        `INSERT INTO blood_requests (
           request_code, requester_user_id, patient_identifier, required_blood_group,
           units_required, hospital_name, hospital_area, hospital_address,
           city, required_date, latitude, longitude, urgency, contact_phone, notes, status
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING')`
      )
      .run(
        requestCode,
        userId,
        data.patientIdentifier,
        data.requiredBloodGroup,
        data.unitsRequired,
        data.hospitalName,
        data.hospitalArea,
        data.hospitalAddress,
        data.city,
        data.requiredDate,
        coords.latitude,
        coords.longitude,
        data.urgency,
        data.contactPhone,
        data.notes || null
      );

    createdId = Number(result.lastInsertRowid);

    db.prepare(
      `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, NULL, 'PENDING', 'Emergency blood request submitted; awaiting donor matching')`
    ).run(createdId, userId);

    // Check how many explicitly available compatible donors exist in Karachi
    const countRow = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM donor_profiles dp
         JOIN users u ON u.id = dp.user_id
         WHERE u.is_active = 1
           AND dp.availability_status = 'AVAILABLE'
           AND dp.blood_group IN (${placeholders})`
      )
      .get(...compatibleGroups) as { count: number };

    compatibleAvailableCount = countRow.count;

    if (compatibleAvailableCount > 0) {
      db.prepare(
        `UPDATE blood_requests SET status = 'SEARCHING_DONORS', updated_at = datetime('now') WHERE id = ?`
      ).run(createdId);

      db.prepare(
        `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
         VALUES (?, ?, 'PENDING', 'SEARCHING_DONORS', ?)`
      ).run(
        createdId,
        userId,
        `Searching ${compatibleAvailableCount} compatible available donor(s) in Karachi`
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[REQUESTS] Create failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to save emergency blood request.' });
    return;
  }

  // Automatically dispatch consent-based in-app alerts to top compatible available donors
  let autoNotifiedCount = 0;
  try {
    const dispatchRes = dispatchMatchesForRequest(db, createdId, userId, undefined, 5);
    autoNotifiedCount = dispatchRes.notifiedCount;
  } catch (err) {
    console.error('[REQUESTS] Auto-dispatch warning:', err);
  }

  const created = db
    .prepare('SELECT * FROM blood_requests WHERE id = ?')
    .get(createdId);

  res.status(201).json({
    ok: true,
    request: created,
    compatibleBloodGroups: compatibleGroups,
    compatibleAvailableCount,
    autoNotifiedCount,
    fulfillmentDisclaimer:
      'Request saved and queued for donor coordination. Submitting a request does not guarantee fulfillment; hospital cross-matching is mandatory.',
  });
});

router.get('/mine', (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getDb();

  const rows = db
    .prepare(
      `SELECT
         br.*,
         (SELECT COUNT(*) FROM donor_matches dm WHERE dm.request_id = br.id) AS notified_count,
         (SELECT COUNT(*) FROM donor_matches dm WHERE dm.request_id = br.id AND dm.response_status IN ('ACCEPTED', 'CONTACT_SHARED', 'COMPLETED')) AS accepted_count
       FROM blood_requests br
       WHERE br.requester_user_id = ?
       ORDER BY br.id DESC`
    )
    .all(userId) as Array<{
    id: number;
    urgency: string;
    units_required: number;
    created_at: string;
    status: string;
    [key: string]: unknown;
  }>;

  const requests = rows
    .map((r) => ({
      ...r,
      operationalPriority: computeOperationalPriority({
        urgency: r.urgency,
        unitsRequired: r.units_required,
        createdAt: r.created_at,
        status: r.status,
      }),
    }))
    .sort((a, b) => b.operationalPriority.score - a.operationalPriority.score);

  res.json({
    ok: true,
    requests,
  });
});

router.get('/:id', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request ID.' });
    return;
  }

  const db = getDb();
  const requestRow = db
    .prepare('SELECT * FROM blood_requests WHERE id = ?')
    .get(requestId) as
    | {
        id: number;
        request_code: string;
        requester_user_id: number;
        patient_identifier: string;
        required_blood_group: BloodGroup;
        units_required: number;
        hospital_name: string;
        hospital_area: string;
        hospital_address: string | null;
        city: string;
        required_date: string | null;
        latitude: number | null;
        longitude: number | null;
        urgency: string;
        contact_phone: string;
        notes: string | null;
        status: string;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!requestRow) {
    res.status(404).json({ ok: false, error: 'Blood request not found.' });
    return;
  }

  if (
    requestRow.requester_user_id !== req.authUser!.id &&
    req.authUser!.role !== 'ADMIN'
  ) {
    res.status(403).json({ ok: false, error: 'Not authorized to view this request.' });
    return;
  }

  const statusHistory = db
    .prepare(
      `SELECT id, from_status, to_status, note, created_at
       FROM request_status_history
       WHERE request_id = ?
       ORDER BY id ASC`
    )
    .all(requestId);

  // Explicit matches with privacy-gated contact sharing
  const matchedDonors = db
    .prepare(
      `SELECT
         dm.id AS match_id,
         dm.match_score,
         dm.distance_km,
         dm.response_status,
         dm.contact_consented,
         dm.responded_at,
         u.full_name,
         dp.blood_group,
         dp.area,
         dp.verification_status,
         dp.preferred_contact_method,
         CASE WHEN dm.contact_consented = 1 THEN u.phone ELSE NULL END AS donor_phone,
         CASE WHEN dm.contact_consented = 1 AND dp.preferred_contact_method = 'EMAIL_AND_PHONE_AFTER_ACCEPT' THEN u.email ELSE NULL END AS donor_email
       FROM donor_matches dm
       JOIN users u ON u.id = dm.donor_user_id
       JOIN donor_profiles dp ON dp.user_id = dm.donor_user_id
       WHERE dm.request_id = ?
       ORDER BY dm.match_score DESC, dm.id ASC`
    )
    .all(requestId) as Array<{
    match_id: number;
    match_score: number;
    distance_km: number | null;
    response_status: string;
    contact_consented: number;
    responded_at: string | null;
    full_name: string;
    blood_group: string;
    area: string;
    verification_status: string;
    preferred_contact_method: string;
    donor_phone: string | null;
    donor_email: string | null;
  }>;

  const privacyFilteredMatches = matchedDonors.map((m) => ({
    matchId: m.match_id,
    displayName: m.contact_consented === 1 ? m.full_name : maskDonorDisplayName(m.full_name),
    bloodGroup: m.blood_group,
    area: m.area,
    verificationStatus: m.verification_status,
    responseStatus: m.response_status,
    contactConsented: m.contact_consented === 1,
    distanceKm: m.distance_km,
    matchScore: m.match_score,
    donorPhone: m.donor_phone,
    donorEmail: m.donor_email,
    respondedAt: m.responded_at,
  }));

  // Ranked, privacy-safe compatible donors via Stage 6 matching engine
  const matchResult = findMatchingDonors(db, {
    requiredBloodGroup: requestRow.required_blood_group,
    city: requestRow.city || 'Karachi',
    referenceArea: requestRow.hospital_area,
    referenceLat: requestRow.latitude ?? undefined,
    referenceLng: requestRow.longitude ?? undefined,
    availability: 'AVAILABLE',
    requestId,
  });

  const availableDonorsPreview = matchResult.donors.slice(0, 10).map((d) => ({
    donorUserId: d.donorUserId,
    displayName: d.displayName,
    bloodGroup: d.bloodGroup,
    area: d.area,
    distanceKm: d.distanceKm,
    matchScore: d.matchScore,
    verificationStatus: d.verificationStatus,
    availabilityStatus: d.availabilityStatus,
    contactHiddenUntilConsent: !d.contactConsented,
  }));

  res.json({
    ok: true,
    request: requestRow,
    compatibleBloodGroups: matchResult.compatibleBloodGroups,
    statusHistory,
    matchedDonors: privacyFilteredMatches,
    availableDonorsPreview,
  });
});

router.post('/:id/cancel', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request ID.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, requester_user_id, status FROM blood_requests WHERE id = ?')
    .get(requestId) as
    | { id: number; requester_user_id: number; status: string }
    | undefined;

  if (!row) {
    res.status(404).json({ ok: false, error: 'Blood request not found.' });
    return;
  }

  if (row.requester_user_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ ok: false, error: 'Not authorized to cancel this request.' });
    return;
  }

  if (row.status === 'COMPLETED' || row.status === 'CANCELLED') {
    res.status(400).json({
      ok: false,
      error: `Cannot cancel a request that is already ${row.status}.`,
    });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE blood_requests SET status = 'CANCELLED', updated_at = datetime('now') WHERE id = ?`
    ).run(requestId);

    db.prepare(
      `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, 'CANCELLED', 'Cancelled by requester')`
    ).run(requestId, req.authUser!.id, row.status);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[REQUESTS] Cancel failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to cancel blood request.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM blood_requests WHERE id = ?').get(requestId);
  res.json({ ok: true, request: updated });
});

router.post('/:id/matches/:matchId/contact-established', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  const matchId = Number(req.params.matchId);
  if (!Number.isInteger(requestId) || requestId <= 0 || !Number.isInteger(matchId) || matchId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request or match ID.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare(
      `SELECT br.id, br.requester_user_id, br.status, br.request_code,
              dm.id AS match_id, dm.donor_user_id, dm.contact_consented, dm.response_status
       FROM blood_requests br
       JOIN donor_matches dm ON dm.request_id = br.id
       WHERE br.id = ? AND dm.id = ?`
    )
    .get(requestId, matchId) as
    | {
        id: number;
        requester_user_id: number;
        status: string;
        request_code: string;
        match_id: number;
        donor_user_id: number;
        contact_consented: number;
        response_status: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ ok: false, error: 'Request or donor match not found.' });
    return;
  }

  if (row.requester_user_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ ok: false, error: 'Not authorized to update this request.' });
    return;
  }

  if (row.contact_consented !== 1) {
    res.status(400).json({
      ok: false,
      error: 'Donor has not accepted and consented to contact sharing yet.',
    });
    return;
  }

  if (row.status === 'CANCELLED' || row.status === 'COMPLETED') {
    res.status(400).json({ ok: false, error: `Request is already ${row.status}.` });
    return;
  }

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE donor_matches SET response_status = 'CONTACT_SHARED' WHERE id = ?`
    ).run(matchId);

    db.prepare(
      `UPDATE blood_requests SET status = 'CONTACT_ESTABLISHED', updated_at = datetime('now') WHERE id = ?`
    ).run(requestId);

    db.prepare(
      `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, 'CONTACT_ESTABLISHED', 'Requester confirmed contact established with consenting donor')`
    ).run(requestId, req.authUser!.id, row.status);

    db.prepare(
      `INSERT INTO notifications (user_id, request_id, type, title, message)
       VALUES (?, ?, 'CONTACT_ESTABLISHED', 'Contact Established', ?)`
    ).run(
      row.donor_user_id,
      requestId,
      `Requester confirmed contact for request ${row.request_code}. Please coordinate hospital blood bank arrival.`
    );

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[REQUESTS] Contact established failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update contact status.' });
    return;
  }

  emitUserEvent(row.donor_user_id, 'request_updated', {
    requestId,
    status: 'CONTACT_ESTABLISHED',
  });
  emitUserEvent(row.donor_user_id, 'notification_created', {
    requestId,
    type: 'CONTACT_ESTABLISHED',
  });

  const updated = db.prepare('SELECT * FROM blood_requests WHERE id = ?').get(requestId);
  res.json({ ok: true, request: updated });
});

router.post('/:id/complete', (req: AuthenticatedRequest, res) => {
  const requestId = Number(req.params.id);
  if (!Number.isInteger(requestId) || requestId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid request ID.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, requester_user_id, status, request_code, hospital_name FROM blood_requests WHERE id = ?')
    .get(requestId) as
    | {
        id: number;
        requester_user_id: number;
        status: string;
        request_code: string;
        hospital_name: string;
      }
    | undefined;

  if (!row) {
    res.status(404).json({ ok: false, error: 'Blood request not found.' });
    return;
  }

  if (row.requester_user_id !== req.authUser!.id && req.authUser!.role !== 'ADMIN') {
    res.status(403).json({ ok: false, error: 'Not authorized to complete this request.' });
    return;
  }

  if (row.status === 'CANCELLED' || row.status === 'COMPLETED') {
    res.status(400).json({ ok: false, error: `Cannot complete a request that is ${row.status}.` });
    return;
  }

  const todayDate = new Date().toISOString().slice(0, 10);

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE blood_requests SET status = 'COMPLETED', updated_at = datetime('now') WHERE id = ?`
    ).run(requestId);

    const completedDonors = db
      .prepare(
        `SELECT donor_user_id FROM donor_matches
         WHERE request_id = ? AND response_status IN ('ACCEPTED', 'CONTACT_SHARED')`
      )
      .all(requestId) as Array<{ donor_user_id: number }>;

    db.prepare(
      `UPDATE donor_matches
       SET response_status = 'COMPLETED'
       WHERE request_id = ? AND response_status IN ('ACCEPTED', 'CONTACT_SHARED')`
    ).run(requestId);

    for (const d of completedDonors) {
      db.prepare(
        `UPDATE donor_profiles SET last_donation_date = ?, updated_at = datetime('now') WHERE user_id = ?`
      ).run(todayDate, d.donor_user_id);

      db.prepare(
        `INSERT INTO notifications (user_id, request_id, type, title, message)
         VALUES (?, ?, 'REQUEST_COMPLETED', 'Donation Marked Completed', ?)`
      ).run(
        d.donor_user_id,
        requestId,
        `Request ${row.request_code} at ${row.hospital_name} was marked Completed. Thank you for helping!`
      );
    }

    db.prepare(
      `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
       VALUES (?, ?, ?, 'COMPLETED', 'Request marked completed after hospital coordination')`
    ).run(requestId, req.authUser!.id, row.status);

    db.exec('COMMIT');

    for (const d of completedDonors) {
      emitUserEvent(d.donor_user_id, 'request_updated', {
        requestId,
        status: 'COMPLETED',
      });
      emitUserEvent(d.donor_user_id, 'notification_created', {
        requestId,
        type: 'REQUEST_COMPLETED',
      });
    }
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[REQUESTS] Complete failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to complete blood request.' });
    return;
  }

  const updated = db.prepare('SELECT * FROM blood_requests WHERE id = ?').get(requestId);
  res.json({ ok: true, request: updated });
});

export default router;
