import type { DatabaseSync } from 'node:sqlite';
import { getCompatibleDonorGroups, type BloodGroup } from '../data/bloodCompatibility.js';
import { getApproxCoordsForArea } from '../data/karachiAreas.js';
import { emitUserEvent } from './eventBus.js';

export type AvailabilityFilter =
  | 'AVAILABLE'
  | 'TEMPORARILY_UNAVAILABLE'
  | 'UNAVAILABLE'
  | 'ALL';

export interface MatchQueryOptions {
  requiredBloodGroup: BloodGroup;
  exactOnly?: boolean;
  verifiedOnly?: boolean;
  sortBy?: 'relevance' | 'distance';
  city?: string;
  area?: string;
  referenceArea?: string;
  referenceLat?: number;
  referenceLng?: number;
  maxDistanceKm?: number;
  availability?: AvailabilityFilter;
  requestId?: number;
}

export interface RankedDonorMatch {
  donorUserId: number;
  displayName: string;
  bloodGroup: BloodGroup;
  isExactMatch: boolean;
  city: string;
  area: string;
  distanceKm: number | null;
  availabilityStatus: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';
  verificationStatus: string;
  consentToContact: boolean;
  allowEmergencyAlerts: boolean;
  matchScore: number;
  matchReasons: string[];
  matchId: number | null;
  responseStatus: string | null;
  contactConsented: boolean;
  donorPhone: string | null;
  donorEmail: string | null;
}

/**
 * Computes real great-circle distance in kilometers using the Haversine formula.
 */
export function calculateDistanceKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function maskDonorName(fullName: string): string {
  const cleaned = fullName.replace(/\s*\(Demo\)\s*/gi, '').trim();
  const parts = cleaned.split(/\s+/);
  const isDemo = /\(Demo\)/i.test(fullName);
  const base =
    parts.length <= 1
      ? `${parts[0].slice(0, 2)}***`
      : `${parts[0]} ${parts[parts.length - 1][0]}.`;
  return isDemo ? `${base} (Demo)` : base;
}

const RESPONSE_RANK: Record<string, number> = {
  CONTACT_SHARED: 4,
  ACCEPTED: 3,
  NOTIFIED: 2,
  COMPLETED: 1,
  DECLINED: -1,
};

export function findMatchingDonors(
  db: DatabaseSync,
  options: MatchQueryOptions
): {
  compatibleBloodGroups: BloodGroup[];
  referenceLocation: { area: string; latitude: number; longitude: number };
  donors: RankedDonorMatch[];
} {
  const compatibleGroups = options.exactOnly
    ? [options.requiredBloodGroup]
    : getCompatibleDonorGroups(options.requiredBloodGroup);

  const placeholders = compatibleGroups.map(() => '?').join(', ');
  const city = options.city?.trim() || 'Karachi';
  const refArea = options.referenceArea?.trim() || options.area?.trim() || 'Gulshan-e-Iqbal';
  const fallbackRef = getApproxCoordsForArea(refArea);
  const refLat = typeof options.referenceLat === 'number' ? options.referenceLat : fallbackRef.latitude;
  const refLng = typeof options.referenceLng === 'number' ? options.referenceLng : fallbackRef.longitude;

  const availabilityFilter = options.availability || 'AVAILABLE';

  const whereClauses: string[] = [
    'u.is_active = 1',
    "u.role = 'DONOR'",
    'LOWER(dp.city) = LOWER(?)',
    `dp.blood_group IN (${placeholders})`,
  ];
  const params: Array<string | number> = [city, ...compatibleGroups];

  if (availabilityFilter !== 'ALL') {
    whereClauses.push('dp.availability_status = ?');
    params.push(availabilityFilter);
  }

  if (options.area && options.area.trim() && options.area.trim().toLowerCase() !== 'all') {
    whereClauses.push('LOWER(dp.area) = LOWER(?)');
    params.push(options.area.trim());
  }

  const rows = db
    .prepare(
      `SELECT
         u.id AS donor_user_id,
         u.full_name,
         u.phone,
         u.email,
         dp.blood_group,
         dp.city,
         dp.area,
         dp.latitude,
         dp.longitude,
         dp.availability_status,
         dp.verification_status,
         dp.consent_to_contact,
         dp.allow_emergency_alerts,
         dp.preferred_contact_method
       FROM donor_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE ${whereClauses.join(' AND ')}`
    )
    .all(...params) as Array<{
    donor_user_id: number;
    full_name: string;
    phone: string;
    email: string;
    blood_group: BloodGroup;
    city: string;
    area: string;
    latitude: number | null;
    longitude: number | null;
    availability_status: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';
    verification_status: string;
    consent_to_contact: number;
    allow_emergency_alerts: number;
    preferred_contact_method: string;
  }>;

  // Map existing donor_matches if requestId is provided
  const matchMap = new Map<
    number,
    { id: number; response_status: string; contact_consented: number }
  >();
  if (options.requestId) {
    const existingMatches = db
      .prepare(
        `SELECT id, donor_user_id, response_status, contact_consented
         FROM donor_matches WHERE request_id = ?`
      )
      .all(options.requestId) as Array<{
      id: number;
      donor_user_id: number;
      response_status: string;
      contact_consented: number;
    }>;
    for (const m of existingMatches) {
      matchMap.set(m.donor_user_id, m);
    }
  }

  const ranked: RankedDonorMatch[] = [];

  for (const row of rows) {
    const distanceKm =
      row.latitude !== null && row.longitude !== null
        ? calculateDistanceKm(refLat, refLng, row.latitude, row.longitude)
        : null;

    if (
      typeof options.maxDistanceKm === 'number' &&
      (distanceKm === null || distanceKm > options.maxDistanceKm)
    ) {
      continue;
    }
    if (options.verifiedOnly && row.verification_status !== 'VERIFIED') {
      continue;
    }

    const isExactMatch = row.blood_group === options.requiredBloodGroup;
    const matchInfo = matchMap.get(row.donor_user_id);
    const contactConsented = matchInfo?.contact_consented === 1;

    let score = 0;
    const reasons: string[] = [];

    if (isExactMatch) {
      score += 35;
      reasons.push(`Exact ${row.blood_group} match`);
    } else {
      score += 22;
      reasons.push(`RBC compatible (${row.blood_group} → ${options.requiredBloodGroup})`);
    }

    if (row.availability_status === 'AVAILABLE') {
      score += 25;
      reasons.push('Available now');
    } else if (row.availability_status === 'TEMPORARILY_UNAVAILABLE') {
      score += 5;
    }

    if (distanceKm !== null) {
      const proxScore = Math.max(0, Math.round((25 - distanceKm * 1.2) * 10) / 10);
      score += proxScore;
      reasons.push(`~${distanceKm} km from ${refArea}`);
    } else if (row.area.toLowerCase() === refArea.toLowerCase()) {
      score += 20;
      reasons.push(`Same area (${row.area})`);
    }

    if (row.verification_status === 'VERIFIED') {
      score += 10;
      reasons.push('Admin reviewed');
    }
    if (row.consent_to_contact === 1) {
      score += 5;
    }

    ranked.push({
      donorUserId: row.donor_user_id,
      displayName: contactConsented ? row.full_name : maskDonorName(row.full_name),
      bloodGroup: row.blood_group,
      isExactMatch,
      city: row.city,
      area: row.area,
      distanceKm,
      availabilityStatus: row.availability_status,
      verificationStatus: row.verification_status,
      consentToContact: row.consent_to_contact === 1,
      allowEmergencyAlerts: row.allow_emergency_alerts === 1,
      matchScore: Math.round(score * 10) / 10,
      matchReasons: reasons,
      matchId: matchInfo?.id ?? null,
      responseStatus: matchInfo?.response_status ?? null,
      contactConsented,
      donorPhone: contactConsented ? row.phone : null,
      donorEmail:
        contactConsented && row.preferred_contact_method === 'EMAIL_AND_PHONE_AFTER_ACCEPT'
          ? row.email
          : null,
    });
  }

  ranked.sort((a, b) => {
    const respA = a.responseStatus ? (RESPONSE_RANK[a.responseStatus] ?? 0) : 0;
    const respB = b.responseStatus ? (RESPONSE_RANK[b.responseStatus] ?? 0) : 0;
    if (respB !== respA) return respB - respA;
    if (options.sortBy === 'distance') {
      if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      if (a.distanceKm !== null && b.distanceKm === null) return -1;
      if (b.distanceKm !== null && a.distanceKm === null) return 1;
    }
    if (b.matchScore !== a.matchScore) return b.matchScore - a.matchScore;
    if (a.distanceKm !== null && b.distanceKm !== null) {
      return a.distanceKm - b.distanceKm;
    }
    if (a.distanceKm !== null) return -1;
    if (b.distanceKm !== null) return 1;
    return 0;
  });

  return {
    compatibleBloodGroups: compatibleGroups,
    referenceLocation: { area: refArea, latitude: refLat, longitude: refLng },
    donors: ranked,
  };
}

export function dispatchMatchesForRequest(
  db: DatabaseSync,
  requestId: number,
  actorUserId: number,
  donorUserIds?: number[],
  limit = 5
): { notifiedCount: number; matches: RankedDonorMatch[] } {
  const reqRow = db
    .prepare(
      `SELECT id, request_code, required_blood_group, hospital_name, hospital_area,
              latitude, longitude, urgency, status
       FROM blood_requests WHERE id = ?`
    )
    .get(requestId) as
    | {
        id: number;
        request_code: string;
        required_blood_group: BloodGroup;
        hospital_name: string;
        hospital_area: string;
        latitude: number | null;
        longitude: number | null;
        urgency: string;
        status: string;
      }
    | undefined;

  if (!reqRow) {
    throw new Error('Blood request not found');
  }

  const { donors } = findMatchingDonors(db, {
    requiredBloodGroup: reqRow.required_blood_group,
    city: 'Karachi',
    referenceArea: reqRow.hospital_area,
    referenceLat: reqRow.latitude ?? undefined,
    referenceLng: reqRow.longitude ?? undefined,
    availability: 'AVAILABLE',
    requestId,
  });

  const eligible = donors.filter(
    (d) =>
      d.consentToContact &&
      (donorUserIds ? true : d.allowEmergencyAlerts) &&
      d.matchId === null &&
      (!donorUserIds || donorUserIds.includes(d.donorUserId))
  );

  const selected = eligible.slice(0, limit);
  let notifiedCount = 0;
  const notifiedDonorIds: number[] = [];

  if (selected.length > 0) {
    db.exec('BEGIN');
    try {
      const insertMatch = db.prepare(`
        INSERT OR IGNORE INTO donor_matches
          (request_id, donor_user_id, match_score, distance_km, response_status, contact_consented)
        VALUES (?, ?, ?, ?, 'NOTIFIED', 0)
      `);
      const insertNotif = db.prepare(`
        INSERT INTO notifications (user_id, request_id, type, title, message)
        VALUES (?, ?, 'EMERGENCY_MATCH_ALERT', ?, ?)
      `);

      for (const donor of selected) {
        const res = insertMatch.run(
          requestId,
          donor.donorUserId,
          donor.matchScore,
          donor.distanceKm
        );
        if (Number(res.changes) > 0) {
          notifiedCount += 1;
          notifiedDonorIds.push(donor.donorUserId);
          insertNotif.run(
            donor.donorUserId,
            requestId,
            `${reqRow.urgency} ${reqRow.required_blood_group} Blood Needed`,
            `${reqRow.hospital_name} (${reqRow.hospital_area}) needs ${reqRow.required_blood_group} blood (${reqRow.request_code}). Open your Donor Dashboard to accept or decline.`
          );
        }
      }

      if (
        notifiedCount > 0 &&
        (reqRow.status === 'PENDING' || reqRow.status === 'SEARCHING_DONORS')
      ) {
        db.prepare(
          `UPDATE blood_requests SET status = 'DONOR_NOTIFIED', updated_at = datetime('now') WHERE id = ?`
        ).run(requestId);
        db.prepare(
          `INSERT INTO request_status_history (request_id, changed_by_user_id, from_status, to_status, note)
           VALUES (?, ?, ?, 'DONOR_NOTIFIED', ?)`
        ).run(
          requestId,
          actorUserId,
          reqRow.status,
          `Dispatched consent-based alerts to ${notifiedCount} compatible available donor(s)`
        );
      }

      db.exec('COMMIT');

      for (const donorId of notifiedDonorIds) {
        emitUserEvent(donorId, 'notification_created', {
          requestId,
          type: 'EMERGENCY_MATCH_ALERT',
        });
        emitUserEvent(donorId, 'request_updated', { requestId });
      }
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const refreshed = findMatchingDonors(db, {
    requiredBloodGroup: reqRow.required_blood_group,
    city: 'Karachi',
    referenceArea: reqRow.hospital_area,
    referenceLat: reqRow.latitude ?? undefined,
    referenceLng: reqRow.longitude ?? undefined,
    availability: 'AVAILABLE',
    requestId,
  });

  return { notifiedCount, matches: refreshed.donors };
}
