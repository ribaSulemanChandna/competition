import bcrypt from 'bcryptjs';
import type { DatabaseSync } from 'node:sqlite';
import { getApproxCoordsForArea } from '../data/karachiAreas.js';

interface DemoDonorSeed {
  fullName: string;
  email: string;
  phone: string;
  bloodGroup: string;
  area: string;
  approxLocation: string;
  dob: string;
  availability: 'AVAILABLE' | 'TEMPORARILY_UNAVAILABLE' | 'UNAVAILABLE';
}

const DEMO_KARACHI_DONORS: DemoDonorSeed[] = [
  {
    
    fullName: 'Demo Donor — Bilal Ahmed (Demo)',
    email: 'demo.donor.ominus@onebagofblood.pk',
    phone: '0300-0000111',
    bloodGroup: 'O-',
    area: 'PECHS',
    approxLocation: 'Block 6, PECHS (Demo)',
    dob: '1996-03-21',
    availability: 'AVAILABLE',
  },
  {
    fullName: 'Demo Donor — Sana Khan (Demo)',
    email: 'demo.donor.aplus@onebagofblood.pk',
    phone: '0300-0000112',
    bloodGroup: 'A+',
    area: 'Clifton',
    approxLocation: 'Block 4, Clifton (Demo)',
    dob: '1999-11-08',
    availability: 'AVAILABLE',
  },
  {
    fullName: 'Demo Donor — Hamza Raza (Demo)',
    email: 'demo.donor.bplus@onebagofblood.pk',
    phone: '0300-0000113',
    bloodGroup: 'B+',
    area: 'North Nazimabad',
    approxLocation: 'Block H, North Nazimabad (Demo)',
    dob: '1995-07-19',
    availability: 'AVAILABLE',
  },
  {
    fullName: 'Demo Donor — Mariam Noor (Demo)',
    email: 'demo.donor.abplus@onebagofblood.pk',
    phone: '0300-0000114',
    bloodGroup: 'AB+',
    area: 'Korangi',
    approxLocation: 'Korangi Crossing (Demo)',
    dob: '1997-01-30',
    availability: 'TEMPORARILY_UNAVAILABLE',
  },
  {
    fullName: 'Demo Donor — Usman Tariq (Demo)',
    email: 'demo.donor.aminus@onebagofblood.pk',
    phone: '0300-0000115',
    bloodGroup: 'A-',
    area: 'DHA (Defence)',
    approxLocation: 'Phase 6, DHA (Demo)',
    dob: '1994-09-12',
    availability: 'UNAVAILABLE',
  },
];

/**
 * Seeds clearly labelled hackathon demonstration accounts if the database has no users yet.
 * Never presents demo accounts as real donors or real patients, and never marks them medically verified.
 */
export function seedDemoAccounts(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  if (row.count === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
      VALUES (?, ?, ?, ?, ?, 1)
    `);

    const insertDonor = db.prepare(`
      INSERT INTO donor_profiles (
        user_id, blood_group, city, area, landmark, approx_location,
        date_of_birth, latitude, longitude, availability_status, verification_status,
        consent_to_contact, preferred_contact_method, allow_emergency_alerts
      )
      VALUES (?, ?, 'Karachi', ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', 1, 'PHONE_AFTER_ACCEPT', 1)
    `);

    const donorHash = bcrypt.hashSync('DonorDemo@123', 10);
    const requesterHash = bcrypt.hashSync('RequesterDemo@123', 10);
    const adminHash = bcrypt.hashSync('AdminDemo@123', 10);

    const donorResult = insertUser.run(
      'Demo Donor (Karachi)',
      'demo.donor@onebagofblood.pk',
      '0300-0000101',
      donorHash,
      'DONOR'
    );
    const coords = getApproxCoordsForArea('Gulshan-e-Iqbal');
    insertDonor.run(
      Number(donorResult.lastInsertRowid),
      'O+',
      'Gulshan-e-Iqbal',
      'Near Expo Centre (Demo)',
      'Block 13-D, Gulshan-e-Iqbal (Approx.)',
      '1998-05-14',
      coords.latitude,
      coords.longitude,
      'AVAILABLE'
    );

    insertUser.run(
      'Demo Patient Requester',
      'demo.requester@onebagofblood.pk',
      '0300-0000102',
      requesterHash,
      'REQUESTER'
    );

    insertUser.run(
      'Demo Platform Administrator',
      'demo.admin@onebagofblood.pk',
      '0300-0000103',
      adminHash,
      'ADMIN'
    );

    console.log('[DB] Seeded primary clearly labelled demo accounts.');
  }

  seedExtraDemoDonors(db);
}

/**
 * Idempotently seeds clearly labelled Karachi demo donor profiles across blood groups and
 * availability states so matching, distance sorting, and filtering can be demonstrated.
 */
export function seedExtraDemoDonors(db: DatabaseSync): void {
  const donorHash = bcrypt.hashSync('DonorDemo@123', 10);
  const checkEmail = db.prepare('SELECT id FROM users WHERE email = ?');
  const insertUser = db.prepare(`
    INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
    VALUES (?, ?, ?, ?, 'DONOR', 1)
  `);
  const insertDonor = db.prepare(`
    INSERT INTO donor_profiles (
      user_id, blood_group, city, area, approx_location,
      date_of_birth, latitude, longitude, availability_status, verification_status,
      consent_to_contact, preferred_contact_method, allow_emergency_alerts
    )
    VALUES (?, ?, 'Karachi', ?, ?, ?, ?, ?, ?, 'UNVERIFIED', 1, 'PHONE_AFTER_ACCEPT', 1)
  `);

  for (const item of DEMO_KARACHI_DONORS) {
    const exists = checkEmail.get(item.email) as { id: number } | undefined;
    if (exists) continue;
    const res = insertUser.run(item.fullName, item.email, item.phone, donorHash);
    const coords = getApproxCoordsForArea(item.area);
    insertDonor.run(
      Number(res.lastInsertRowid),
      item.bloodGroup,
      item.area,
      item.approxLocation,
      item.dob,
      coords.latitude,
      coords.longitude,
      item.availability
    );
  }
}

interface KarachiHospitalSeed {
  name: string;
  area: string;
  address: string;
  latitude: number;
  longitude: number;
}

const KARACHI_HOSPITALS_SEED: KarachiHospitalSeed[] = [
  {
    name: 'Aga Khan University Hospital (AKUH)',
    area: 'Gulshan-e-Iqbal',
    address: 'National Stadium Road, Karachi',
    latitude: 24.8918,
    longitude: 67.0744,
  },
  {
    name: 'Jinnah Postgraduate Medical Centre (JPMC)',
    area: 'Saddar',
    address: 'Rafiqui Shaheed Road, Karachi Cantonment',
    latitude: 24.8524,
    longitude: 67.0439,
  },
  {
    name: 'Dr. Ruth K. M. Pfau Civil Hospital Karachi',
    area: 'Saddar',
    address: 'Baba-e-Urdu Road, Karachi',
    latitude: 24.8594,
    longitude: 67.0102,
  },
  {
    name: 'Liaquat National Hospital',
    area: 'Gulshan-e-Iqbal',
    address: 'National Stadium Road, Karachi',
    latitude: 24.8902,
    longitude: 67.0672,
  },
  {
    name: 'The Indus Hospital (Korangi)',
    area: 'Korangi',
    address: 'Plot C-76, Sector 31/5, Korangi Crossing, Karachi',
    latitude: 24.8174,
    longitude: 67.1197,
  },
  {
    name: 'SIUT — Sindh Institute of Urology and Transplantation',
    area: 'Saddar',
    address: 'Chand Bibi Road, Near Civil Hospital, Karachi',
    latitude: 24.8588,
    longitude: 67.0088,
  },
  {
    name: 'Patel Hospital',
    area: 'Gulshan-e-Iqbal',
    address: 'ST-18, Block 4, Gulshan-e-Iqbal, Karachi',
    latitude: 24.9228,
    longitude: 67.0942,
  },
  {
    name: 'Tabba Heart Institute',
    area: 'FB Area (Federal B Area)',
    address: 'ST-01, Block 2, Federal B Area, Karachi',
    latitude: 24.9163,
    longitude: 67.0615,
  },
  {
    name: 'Dr. Ziauddin Hospital (Clifton Campus)',
    area: 'Clifton',
    address: '4/B Shahrah-e-Ghalib, Block 6, Clifton, Karachi',
    latitude: 24.8175,
    longitude: 67.0226,
  },
  {
    name: 'South City Hospital',
    area: 'Clifton',
    address: 'St-1, Shahrah-e-Firdousi, Block 3, Clifton, Karachi',
    latitude: 24.8225,
    longitude: 67.0329,
  },
];

/**
 * Seeds Karachi hospital directory listings cleanly without marking unverified blood bank
 * details or unconfirmed phone numbers as verified facts.
 */
export function seedKarachiHospitals(db: DatabaseSync): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM hospitals').get() as { count: number };
  if (row.count > 0) return;

  const insert = db.prepare(`
    INSERT INTO hospitals (
      name, area, address, city, contact_phone,
      has_blood_bank, blood_bank_verified, directory_note, latitude, longitude
    )
    VALUES (?, ?, ?, 'Karachi', NULL, 0, 0, ?, ?, ?)
  `);

  for (const h of KARACHI_HOSPITALS_SEED) {
    insert.run(
      h.name,
      h.area,
      h.address,
      'Reference directory listing — confirm blood bank hours and direct contact with the hospital.',
      h.latitude,
      h.longitude
    );
  }
}
