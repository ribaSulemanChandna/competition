import { Router } from 'express';
import { getDb } from '../db/database.js';
import { computeOperationalPriority } from '../services/prioritization.service.js';

const router = Router();

/**
 * Returns public-safe Karachi map data:
 * - Hospital directory pins
 * - Approximate neighborhood donor zone markers (AVAILABLE donors only, never private contact info or exact home addresses)
 * - Active request hospital location summaries (no personal phone exposed)
 */
router.get('/karachi-overview', (_req, res) => {
  const db = getDb();

  const hospitals = db
    .prepare(
      `SELECT id, name, area, address, has_blood_bank, blood_bank_verified,
              contact_phone, directory_note, latitude, longitude
       FROM hospitals
       WHERE latitude IS NOT NULL AND longitude IS NOT NULL`
    )
    .all();

  const donorRows = db
    .prepare(
      `SELECT dp.id, dp.blood_group, dp.area, dp.verification_status, dp.latitude, dp.longitude
       FROM donor_profiles dp
       JOIN users u ON u.id = dp.user_id
       WHERE u.is_active = 1
         AND dp.availability_status = 'AVAILABLE'
         AND dp.latitude IS NOT NULL
         AND dp.longitude IS NOT NULL`
    )
    .all() as Array<{
    id: number;
    blood_group: string;
    area: string;
    verification_status: string;
    latitude: number;
    longitude: number;
  }>;

  // Round to ~1.1 km neighborhood precision + deterministic tiny visual spread so pins don't overlap identically
  const approxDonorZones = donorRows.map((d, idx) => {
    const spreadLat = ((idx % 5) - 2) * 0.002;
    const spreadLng = ((Math.floor(idx / 5) % 5) - 2) * 0.002;
    return {
      zoneId: `zone-${d.id}`,
      bloodGroup: d.blood_group,
      area: d.area,
      verificationStatus: d.verification_status,
      approxLatitude: Math.round((d.latitude + spreadLat) * 100) / 100 + spreadLat,
      approxLongitude: Math.round((d.longitude + spreadLng) * 100) / 100 + spreadLng,
      privacyNote: 'Approximate Karachi neighborhood zone only; exact address never exposed.',
    };
  });

  const activeReqRows = db
    .prepare(
      `SELECT id, request_code, required_blood_group, units_required, hospital_name,
              hospital_area, urgency, status, latitude, longitude, created_at
       FROM blood_requests
       WHERE status NOT IN ('COMPLETED', 'CANCELLED')
         AND latitude IS NOT NULL
         AND longitude IS NOT NULL
       ORDER BY id DESC
       LIMIT 25`
    )
    .all() as Array<{
    id: number;
    request_code: string;
    required_blood_group: string;
    units_required: number;
    hospital_name: string;
    hospital_area: string;
    urgency: string;
    status: string;
    latitude: number;
    longitude: number;
    created_at: string;
  }>;

  const activeRequests = activeReqRows
    .map((r) => ({
      id: r.id,
      requestCode: r.request_code,
      requiredBloodGroup: r.required_blood_group,
      unitsRequired: r.units_required,
      hospitalName: r.hospital_name,
      hospitalArea: r.hospital_area,
      urgency: r.urgency,
      status: r.status,
      latitude: r.latitude,
      longitude: r.longitude,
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
    center: { latitude: 24.8607, longitude: 67.0011, city: 'Karachi, Pakistan' },
    hospitals,
    approxDonorZones,
    activeRequests,
  });
});

export default router;
