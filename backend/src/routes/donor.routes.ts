import { Router } from 'express';
import { z } from 'zod';
import {
  calculateAgeFromDob,
  getApproxCoordsForArea,
  roundApproxCoord,
} from '../data/karachiAreas.js';
import { getDb } from '../db/database.js';
import { requireAuth, requireRole, type AuthenticatedRequest } from '../middleware/auth.js';
import { emitUserEvent } from '../services/eventBus.js';

const router = Router();

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const updateProfileSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(25),
  bloodGroup: z.enum(BLOOD_GROUPS),
  city: z.string().trim().min(2).max(60).default('Karachi'),
  area: z.string().trim().min(2).max(100),
  landmark: z.string().trim().max(150).optional().nullable(),
  approxLocation: z.string().trim().max(150).optional().nullable(),
  dateOfBirth: z.string().trim().optional().nullable(),
  lastDonationDate: z.string().trim().optional().nullable(),
  latitude: z.number().min(24.5).max(25.6).optional().nullable(),
  longitude: z.number().min(66.5).max(67.7).optional().nullable(),
  consentToContact: z.boolean(),
  preferredContactMethod: z.enum([
    'IN_APP_CONSENT',
    'PHONE_AFTER_ACCEPT',
    'EMAIL_AND_PHONE_AFTER_ACCEPT',
  ]),
  allowEmergencyAlerts: z.boolean(),
  availabilityReminderDays: z.number().int().min(0).max(90).optional(),
});

const availabilitySchema = z.object({
  availabilityStatus: z.enum(['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'UNAVAILABLE']),
});

const verificationSubmitSchema = z.object({
  documentType: z.enum(['BLOOD_GROUP_REPORT', 'DONOR_CARD', 'CNIC_NAME_CHECK']),
  referenceNote: z
    .string()
    .trim()
    .min(5, 'Please provide lab/reference details (at least 5 characters)')
    .max(300),
});

const respondSchema = z.object({
  action: z.enum(['ACCEPT', 'DECLINE']),
  confirmConsent: z.boolean().optional(),
});

function buildOwnDonorProfile(userId: number) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT
         u.id AS user_id,
         u.full_name,
         u.email,
         u.phone,
         u.created_at,
         dp.blood_group,
         dp.city,
         dp.area,
         dp.landmark,
         dp.approx_location,
         dp.date_of_birth,
         dp.latitude,
         dp.longitude,
         dp.availability_status,
         dp.verification_status,
         dp.consent_to_contact,
         dp.preferred_contact_method,
         dp.allow_emergency_alerts,
         dp.availability_reminder_days,
         dp.last_availability_confirmed_at,
         dp.last_donation_date,
         dp.updated_at
       FROM users u
       JOIN donor_profiles dp ON dp.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as
    | {
        user_id: number;
        full_name: string;
        email: string;
        phone: string;
        created_at: string;
        blood_group: string;
        city: string;
        area: string;
        landmark: string | null;
        approx_location: string | null;
        date_of_birth: string | null;
        latitude: number | null;
        longitude: number | null;
        availability_status: string;
        verification_status: string;
        consent_to_contact: number;
        preferred_contact_method: string;
        allow_emergency_alerts: number;
        availability_reminder_days: number;
        last_availability_confirmed_at: string | null;
        last_donation_date: string | null;
        updated_at: string;
      }
    | undefined;

  if (!row) {
    return null;
  }

  const reminderDays = row.availability_reminder_days ?? 14;
  const lastConfirmed = row.last_availability_confirmed_at || row.updated_at;
  const parsedLast = new Date(
    lastConfirmed.replace(' ', 'T') + (lastConfirmed.endsWith('Z') ? '' : 'Z')
  ).getTime();
  const daysSinceConfirm = Number.isNaN(parsedLast)
    ? 0
    : Math.floor((Date.now() - parsedLast) / (1000 * 60 * 60 * 24));
  const needsAvailabilityReminder = reminderDays > 0 && daysSinceConfirm >= reminderDays;

  return {
    userId: row.user_id,
    fullName: row.full_name,
    email: row.email,
    phone: row.phone,
    bloodGroup: row.blood_group,
    city: row.city,
    area: row.area,
    landmark: row.landmark,
    approxLocation: row.approx_location,
    dateOfBirth: row.date_of_birth,
    age: row.date_of_birth ? calculateAgeFromDob(row.date_of_birth) : null,
    latitude: row.latitude,
    longitude: row.longitude,
    availabilityStatus: row.availability_status,
    verificationStatus: row.verification_status,
    consentToContact: row.consent_to_contact === 1,
    preferredContactMethod: row.preferred_contact_method,
    allowEmergencyAlerts: row.allow_emergency_alerts === 1,
    availabilityReminderDays: reminderDays,
    lastAvailabilityConfirmedAt: row.last_availability_confirmed_at,
    needsAvailabilityReminder,
    lastDonationDate: row.last_donation_date,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

router.use(requireAuth, requireRole('DONOR'));

router.get('/me', (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const profile = buildOwnDonorProfile(userId);
  if (!profile) {
    res.status(404).json({ ok: false, error: 'Donor profile not found.' });
    return;
  }

  const db = getDb();
  const verificationRecords = db
    .prepare(
      `SELECT id, document_type, reference_note, status, reviewer_note, reviewed_at, created_at
       FROM verification_records
       WHERE donor_user_id = ?
       ORDER BY id DESC`
    )
    .all(userId);

  res.json({
    ok: true,
    profile,
    verificationRecords,
  });
});

router.put('/me', (req: AuthenticatedRequest, res) => {
  const parsed = updateProfileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid donor profile update.',
    });
    return;
  }

  const data = parsed.data;
  if (data.dateOfBirth) {
    const age = calculateAgeFromDob(data.dateOfBirth);
    if (age === null || age < 18 || age > 65) {
      res.status(400).json({
        ok: false,
        error: 'Preliminary self-reported donor age must be between 18 and 65 years.',
      });
      return;
    }
  }

  const areaCoords = getApproxCoordsForArea(data.area);
  const lat =
    typeof data.latitude === 'number'
      ? roundApproxCoord(data.latitude)
      : areaCoords.latitude;
  const lng =
    typeof data.longitude === 'number'
      ? roundApproxCoord(data.longitude)
      : areaCoords.longitude;

  const userId = req.authUser!.id;
  const db = getDb();

  db.exec('BEGIN');
  try {
    db.prepare(
      `UPDATE users
       SET full_name = ?, phone = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(data.fullName, data.phone, userId);

    db.prepare(
      `UPDATE donor_profiles
       SET blood_group = ?,
           city = ?,
           area = ?,
           landmark = ?,
           approx_location = ?,
           date_of_birth = ?,
           last_donation_date = ?,
           latitude = ?,
           longitude = ?,
           consent_to_contact = ?,
           preferred_contact_method = ?,
           allow_emergency_alerts = ?,
           availability_reminder_days = COALESCE(?, availability_reminder_days),
           updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(
      data.bloodGroup,
      data.city,
      data.area,
      data.landmark || null,
      data.approxLocation || data.landmark || `${data.area}, ${data.city}`,
      data.dateOfBirth || null,
      data.lastDonationDate || null,
      lat,
      lng,
      data.consentToContact ? 1 : 0,
      data.preferredContactMethod,
      data.allowEmergencyAlerts ? 1 : 0,
      data.availabilityReminderDays ?? null,
      userId
    );
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[DONOR] Update profile failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to update donor profile.' });
    return;
  }

  const profile = buildOwnDonorProfile(userId);
  res.json({ ok: true, profile });
});

router.patch('/me/availability', (req: AuthenticatedRequest, res) => {
  const parsed = availabilitySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid availability status.',
    });
    return;
  }

  const userId = req.authUser!.id;
  const db = getDb();
  db.prepare(
    `UPDATE donor_profiles
     SET availability_status = ?,
         last_availability_confirmed_at = datetime('now'),
         updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(parsed.data.availabilityStatus, userId);

  res.json({
    ok: true,
    availabilityStatus: parsed.data.availabilityStatus,
  });
});

router.post('/me/confirm-availability', (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getDb();
  db.prepare(
    `UPDATE donor_profiles
     SET last_availability_confirmed_at = datetime('now'),
         updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(userId);

  const profile = buildOwnDonorProfile(userId);
  res.json({ ok: true, profile });
});

router.post('/me/verification', (req: AuthenticatedRequest, res) => {
  const parsed = verificationSubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid verification submission.',
    });
    return;
  }

  const userId = req.authUser!.id;
  const db = getDb();

  db.exec('BEGIN');
  try {
    const result = db
      .prepare(
        `INSERT INTO verification_records (donor_user_id, document_type, reference_note, status)
         VALUES (?, ?, ?, 'PENDING')`
      )
      .run(userId, parsed.data.documentType, parsed.data.referenceNote);

    db.prepare(
      `UPDATE donor_profiles
       SET verification_status = CASE WHEN verification_status = 'VERIFIED' THEN 'VERIFIED' ELSE 'PENDING' END,
           updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(userId);
    db.exec('COMMIT');

    const record = db
      .prepare('SELECT * FROM verification_records WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    res.status(201).json({
      ok: true,
      record,
      message: 'Verification details submitted for administrator review.',
    });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[DONOR] Verification submission failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to submit verification record.' });
  }
});

router.get('/me/requests', (req: AuthenticatedRequest, res) => {
  const userId = req.authUser!.id;
  const db = getDb();

  const matches = db
    .prepare(
      `SELECT
         dm.id AS match_id,
         dm.request_id,
         dm.match_score,
         dm.distance_km,
         dm.response_status,
         dm.contact_consented,
         dm.responded_at,
         dm.created_at AS matched_at,
         br.patient_identifier,
         br.required_blood_group,
         br.units_required,
         br.hospital_name,
         br.hospital_area,
         br.hospital_address,
         br.urgency,
         br.status AS request_status,
         br.notes,
         br.created_at AS request_created_at,
         CASE WHEN dm.contact_consented = 1 THEN br.contact_phone ELSE NULL END AS requester_contact_phone
       FROM donor_matches dm
       JOIN blood_requests br ON br.id = dm.request_id
       WHERE dm.donor_user_id = ?
       ORDER BY dm.id DESC`
    )
    .all(userId) as Array<{
    match_id: number;
    request_id: number;
    match_score: number;
    distance_km: number | null;
    response_status: string;
    contact_consented: number;
    responded_at: string | null;
    matched_at: string;
    patient_identifier: string;
    required_blood_group: string;
    units_required: number;
    hospital_name: string;
    hospital_area: string;
    hospital_address: string | null;
    urgency: string;
    request_status: string;
    notes: string | null;
    request_created_at: string;
    requester_contact_phone: string | null;
  }>;

  const incoming = matches.filter(
    (m) => m.response_status === 'NOTIFIED' && !['COMPLETED', 'CANCELLED'].includes(m.request_status)
  );
  const accepted = matches.filter(
    (m) =>
      (m.response_status === 'ACCEPTED' || m.response_status === 'CONTACT_SHARED') &&
      m.request_status !== 'CANCELLED'
  );
  const history = matches.filter((m) => m.response_status === 'COMPLETED' || m.request_status === 'COMPLETED');

  res.json({
    ok: true,
    incoming,
    accepted,
    history,
  });
});

router.post('/me/requests/:matchId/respond', (req: AuthenticatedRequest, res) => {
  const matchId = Number(req.params.matchId);
  if (!Number.isInteger(matchId) || matchId <= 0) {
    res.status(400).json({ ok: false, error: 'Invalid match identifier.' });
    return;
  }

  const parsed = respondSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid response payload.',
    });
    return;
  }

  const userId = req.authUser!.id;
  const db = getDb();

  const matchRow = db
    .prepare(
      `SELECT dm.id, dm.request_id, dm.response_status, br.requester_user_id, br.status AS request_status,
              dp.consent_to_contact
       FROM donor_matches dm
       JOIN blood_requests br ON br.id = dm.request_id
       JOIN donor_profiles dp ON dp.user_id = dm.donor_user_id
       WHERE dm.id = ? AND dm.donor_user_id = ?`
    )
    .get(matchId, userId) as
    | {
        id: number;
        request_id: number;
        response_status: string;
        requester_user_id: number;
        request_status: string;
        consent_to_contact: number;
      }
    | undefined;

  if (!matchRow) {
    res.status(404).json({ ok: false, error: 'Matched blood request not found.' });
    return;
  }

  if (parsed.data.action === 'ACCEPT' && matchRow.consent_to_contact !== 1 && !parsed.data.confirmConsent) {
    res.status(400).json({
      ok: false,
      error: 'Please enable contact consent in your settings or confirm consent to accept this request.',
    });
    return;
  }

  db.exec('BEGIN');
  try {
    if (parsed.data.action === 'ACCEPT') {
      db.prepare(
        `UPDATE donor_matches
         SET response_status = 'ACCEPTED', contact_consented = 1, responded_at = datetime('now')
         WHERE id = ?`
      ).run(matchId);

      if (
        matchRow.request_status === 'PENDING' ||
        matchRow.request_status === 'SEARCHING_DONORS' ||
        matchRow.request_status === 'DONOR_NOTIFIED'
      ) {
        db.prepare(
          `UPDATE blood_requests
           SET status = 'DONOR_RESPONSE_RECEIVED', updated_at = datetime('now')
           WHERE id = ?`
        ).run(matchRow.request_id);

        db.prepare(
          `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
           VALUES (?, ?, ?, 'DONOR_RESPONSE_RECEIVED', 'Donor accepted request with consent-based contact sharing')`
        ).run(matchRow.request_id, userId, matchRow.request_status);
      }

      db.prepare(
        `INSERT INTO notifications (user_id, request_id, type, title, message)
         VALUES (?, ?, 'DONOR_ACCEPTED', 'Donor Accepted Request', 'A compatible donor accepted your request and consented to contact sharing.')`
      ).run(matchRow.requester_user_id, matchRow.request_id);
    } else {
      db.prepare(
        `UPDATE donor_matches
         SET response_status = 'DECLINED', contact_consented = 0, responded_at = datetime('now')
         WHERE id = ?`
      ).run(matchId);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[DONOR] Match respond failed:', err);
    res.status(500).json({ ok: false, error: 'Failed to record donor response.' });
    return;
  }

  emitUserEvent(matchRow.requester_user_id, 'request_updated', {
    requestId: matchRow.request_id,
    action: parsed.data.action,
  });
  if (parsed.data.action === 'ACCEPT') {
    emitUserEvent(matchRow.requester_user_id, 'notification_created', {
      requestId: matchRow.request_id,
      type: 'DONOR_ACCEPTED',
    });
  }

  res.json({
    ok: true,
    action: parsed.data.action,
    matchId,
  });
});

export default router;
