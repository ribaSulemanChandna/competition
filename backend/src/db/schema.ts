export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('DONOR', 'REQUESTER', 'ADMIN')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  jti TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  revoked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS donor_profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  blood_group TEXT NOT NULL CHECK (blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  city TEXT NOT NULL DEFAULT 'Karachi',
  area TEXT NOT NULL,
  landmark TEXT,
  approx_location TEXT,
  date_of_birth TEXT,
  latitude REAL,
  longitude REAL,
  availability_status TEXT NOT NULL DEFAULT 'UNAVAILABLE'
    CHECK (availability_status IN ('AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'UNAVAILABLE')),
  verification_status TEXT NOT NULL DEFAULT 'UNVERIFIED'
    CHECK (verification_status IN ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED')),
  consent_to_contact INTEGER NOT NULL DEFAULT 0 CHECK (consent_to_contact IN (0, 1)),
  preferred_contact_method TEXT NOT NULL DEFAULT 'IN_APP_CONSENT'
    CHECK (preferred_contact_method IN ('IN_APP_CONSENT', 'PHONE_AFTER_ACCEPT', 'EMAIL_AND_PHONE_AFTER_ACCEPT')),
  allow_emergency_alerts INTEGER NOT NULL DEFAULT 1 CHECK (allow_emergency_alerts IN (0, 1)),
  availability_reminder_days INTEGER NOT NULL DEFAULT 14,
  last_availability_confirmed_at TEXT,
  last_donation_date TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS hospitals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  area TEXT NOT NULL,
  address TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Karachi',
  contact_phone TEXT,
  has_blood_bank INTEGER NOT NULL DEFAULT 0 CHECK (has_blood_bank IN (0, 1)),
  blood_bank_verified INTEGER NOT NULL DEFAULT 0 CHECK (blood_bank_verified IN (0, 1)),
  directory_note TEXT,
  latitude REAL,
  longitude REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS blood_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_code TEXT NOT NULL UNIQUE,
  requester_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
  patient_identifier TEXT NOT NULL,
  required_blood_group TEXT NOT NULL CHECK (required_blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
  units_required INTEGER NOT NULL CHECK (units_required BETWEEN 1 AND 20),
  hospital_name TEXT NOT NULL,
  hospital_area TEXT NOT NULL,
  hospital_address TEXT,
  city TEXT NOT NULL DEFAULT 'Karachi',
  required_date TEXT,
  latitude REAL,
  longitude REAL,
  urgency TEXT NOT NULL CHECK (urgency IN ('CRITICAL', 'URGENT', 'NORMAL')),
  contact_phone TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'SEARCHING_DONORS', 'DONOR_NOTIFIED', 'DONOR_RESPONSE_RECEIVED', 'ACCEPTED', 'CONTACT_ESTABLISHED', 'COMPLETED', 'CANCELLED')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS donor_matches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  donor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_score REAL NOT NULL DEFAULT 0,
  distance_km REAL,
  response_status TEXT NOT NULL DEFAULT 'NOTIFIED'
    CHECK (response_status IN ('NOTIFIED', 'ACCEPTED', 'DECLINED', 'CONTACT_SHARED', 'COMPLETED')),
  contact_consented INTEGER NOT NULL DEFAULT 0 CHECK (contact_consented IN (0, 1)),
  responded_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')) ,
  UNIQUE (request_id, donor_user_id)
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  request_id INTEGER REFERENCES blood_requests(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS request_status_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  request_id INTEGER NOT NULL REFERENCES blood_requests(id) ON DELETE CASCADE,
  changed_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS verification_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  donor_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  reference_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  reviewed_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewer_note TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS reported_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  details TEXT,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'DISMISSED')),
  reviewed_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  resolution_note TEXT,
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS admin_activity_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admin_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id INTEGER,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS platform_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_by_admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_sessions_user_jti ON user_sessions(user_id, jti);
CREATE INDEX IF NOT EXISTS idx_reset_tokens_user ON password_reset_tokens(user_id);
CREATE INDEX IF NOT EXISTS idx_donor_profiles_search ON donor_profiles(blood_group, area, availability_status);
CREATE INDEX IF NOT EXISTS idx_blood_requests_status ON blood_requests(status, required_blood_group);
CREATE INDEX IF NOT EXISTS idx_blood_requests_requester ON blood_requests(requester_user_id);
CREATE INDEX IF NOT EXISTS idx_donor_matches_request ON donor_matches(request_id, response_status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_request_history_req ON request_status_history(request_id);
CREATE INDEX IF NOT EXISTS idx_verification_donor_status ON verification_records(donor_user_id, status);
CREATE INDEX IF NOT EXISTS idx_reported_accounts_status ON reported_accounts(status);
CREATE INDEX IF NOT EXISTS idx_admin_logs_created ON admin_activity_logs(id DESC);
`;
