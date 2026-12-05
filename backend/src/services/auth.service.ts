import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import type {
  AvailabilityStatus,
  BloodGroup,
  JwtClaims,
  PublicUser,
  UserRole,
} from '../types/auth.js';

interface UserRow {
  id: number;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: number;
  created_at: string;
}

interface DonorRow {
  blood_group: BloodGroup;
  city: string;
  area: string;
  availability_status: AvailabilityStatus;
  verification_status: string;
}

export function getPublicUserById(db: DatabaseSync, userId: number): PublicUser | null {
  const user = db
    .prepare(
      'SELECT id, full_name, email, role, is_active, created_at FROM users WHERE id = ?'
    )
    .get(userId) as UserRow | undefined;

  if (!user) {
    return null;
  }

  let donorProfile: PublicUser['donorProfile'] = null;
  if (user.role === 'DONOR') {
    const dp = db
      .prepare(
        `SELECT blood_group, city, area, availability_status, verification_status
         FROM donor_profiles WHERE user_id = ?`
      )
      .get(user.id) as DonorRow | undefined;

    if (dp) {
      donorProfile = {
        bloodGroup: dp.blood_group,
        city: dp.city,
        area: dp.area,
        availabilityStatus: dp.availability_status,
        verificationStatus: dp.verification_status,
      };
    }
  }

  return {
    id: user.id,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    isActive: user.is_active === 1,
    createdAt: user.created_at,
    donorProfile,
  };
}

export function createSessionAndToken(
  db: DatabaseSync,
  userId: number,
  role: UserRole
): { token: string; jti: string; expiresAt: string } {
  const jti = crypto.randomUUID();
  const expiresMs = env.jwtExpiresHours * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + expiresMs).toISOString();

  db.prepare(
    `INSERT INTO user_sessions (user_id, jti, expires_at) VALUES (?, ?, ?)`
  ).run(userId, jti, expiresAt);

  const token = jwt.sign({ sub: userId, role, jti }, env.jwtSecret, {
    expiresIn: `${env.jwtExpiresHours}h`,
  });

  return { token, jti, expiresAt };
}

export function verifySessionToken(
  db: DatabaseSync,
  token: string
): { user: PublicUser; claims: JwtClaims } | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as unknown as JwtClaims;
    if (!decoded || typeof decoded.sub !== 'number' || !decoded.jti) {
      return null;
    }

    const session = db
      .prepare(
        `SELECT id, expires_at, revoked_at FROM user_sessions
         WHERE user_id = ? AND jti = ?`
      )
      .get(decoded.sub, decoded.jti) as
      | { id: number; expires_at: string; revoked_at: string | null }
      | undefined;

    if (!session || session.revoked_at !== null) {
      return null;
    }

    if (new Date(session.expires_at).getTime() <= Date.now()) {
      return null;
    }

    const user = getPublicUserById(db, decoded.sub);
    if (!user || !user.isActive) {
      return null;
    }

    return { user, claims: decoded };
  } catch {
    return null;
  }
}

export function revokeSessionByJti(db: DatabaseSync, jti: string): void {
  db.prepare(
    `UPDATE user_sessions SET revoked_at = datetime('now') WHERE jti = ? AND revoked_at IS NULL`
  ).run(jti);
}
