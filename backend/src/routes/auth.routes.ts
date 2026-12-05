import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router, type Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import {
  calculateAgeFromDob,
  getApproxCoordsForArea,
  roundApproxCoord,
} from '../data/karachiAreas.js';
import { getDb } from '../db/database.js';
import {
  extractTokenFromRequest,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  createSessionAndToken,
  getPublicUserById,
  revokeSessionByJti,
  verifySessionToken,
} from '../services/auth.service.js';

const router = Router();

const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(100),
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  phone: z.string().trim().min(7, 'Please enter a valid phone number').max(25),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  role: z.enum(['DONOR', 'REQUESTER']),
  bloodGroup: z.enum(BLOOD_GROUPS).optional(),
  city: z.string().trim().min(2).max(60).optional(),
  area: z.string().trim().min(2).max(100).optional(),
  landmark: z.string().trim().max(150).optional(),
  approxLocation: z.string().trim().max(150).optional(),
  dateOfBirth: z.string().trim().optional(),
  latitude: z.number().min(24.5).max(25.6).optional(),
  longitude: z.number().min(66.5).max(67.7).optional(),
  availabilityStatus: z
    .enum(['AVAILABLE', 'TEMPORARILY_UNAVAILABLE', 'UNAVAILABLE'])
    .optional(),
  consentToContact: z.boolean().optional(),
  preferredContactMethod: z
    .enum(['IN_APP_CONSENT', 'PHONE_AFTER_ACCEPT', 'EMAIL_AND_PHONE_AFTER_ACCEPT'])
    .optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  expectedRole: z.enum(['DONOR', 'REQUESTER', 'ADMIN']).optional(),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Invalid reset token'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

function setAuthCookie(res: Response, token: string): void {
  res.cookie('obb_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: env.jwtExpiresHours * 60 * 60 * 1000,
    path: '/',
  });
}

router.post('/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid registration data',
    });
    return;
  }

  const data = parsed.data;
  if (data.role === 'DONOR') {
    if (!data.bloodGroup || !data.area) {
      res.status(400).json({
        ok: false,
        error: 'Donors must select a blood group and Karachi area.',
      });
      return;
    }
    if (!data.dateOfBirth) {
      res.status(400).json({
        ok: false,
        error: 'Please provide your date of birth for preliminary donor age screening.',
      });
      return;
    }
    const age = calculateAgeFromDob(data.dateOfBirth);
    if (age === null || age < 18 || age > 65) {
      res.status(400).json({
        ok: false,
        error: 'Preliminary self-reported donor age must be between 18 and 65 years.',
      });
      return;
    }
    if (!data.consentToContact) {
      res.status(400).json({
        ok: false,
        error: 'Please confirm consent-based contact sharing to register as a donor.',
      });
      return;
    }
  }

  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ?')
    .get(data.email) as { id: number } | undefined;

  if (existing) {
    res.status(409).json({
      ok: false,
      error: 'An account with this email already exists.',
    });
    return;
  }

  const passwordHash = await bcrypt.hash(data.password, 10);

  let createdUserId = 0;
  try {
    db.exec('BEGIN');
    const userResult = db
      .prepare(
        `INSERT INTO users (full_name, email, phone, password_hash, role, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .run(data.fullName, data.email, data.phone, passwordHash, data.role);

    createdUserId = Number(userResult.lastInsertRowid);

    if (data.role === 'DONOR' && data.bloodGroup && data.area) {
      const areaCoords = getApproxCoordsForArea(data.area);
      const lat =
        typeof data.latitude === 'number'
          ? roundApproxCoord(data.latitude)
          : areaCoords.latitude;
      const lng =
        typeof data.longitude === 'number'
          ? roundApproxCoord(data.longitude)
          : areaCoords.longitude;

      db.prepare(
        `INSERT INTO donor_profiles (
           user_id, blood_group, city, area, landmark, approx_location,
           date_of_birth, latitude, longitude, availability_status,
           verification_status, consent_to_contact, preferred_contact_method, allow_emergency_alerts
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'UNVERIFIED', ?, ?, 1)`
      ).run(
        createdUserId,
        data.bloodGroup,
        data.city || 'Karachi',
        data.area,
        data.landmark || null,
        data.approxLocation || data.landmark || `${data.area}, Karachi`,
        data.dateOfBirth || null,
        lat,
        lng,
        data.availabilityStatus || 'UNAVAILABLE',
        data.consentToContact ? 1 : 0,
        data.preferredContactMethod || 'IN_APP_CONSENT'
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[AUTH] Registration error:', err);
    res.status(500).json({ ok: false, error: 'Failed to create account.' });
    return;
  }

  const { token } = createSessionAndToken(db, createdUserId, data.role);
  setAuthCookie(res, token);

  const user = getPublicUserById(db, createdUserId);
  res.status(201).json({
    ok: true,
    user,
    token,
  });
});

router.post('/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid login credentials',
    });
    return;
  }

  const { email, password, expectedRole } = parsed.data;
  const db = getDb();

  const row = db
    .prepare(`SELECT id, password_hash, role, is_active FROM users WHERE email = ?`)
    .get(email) as
    | { id: number; password_hash: string; role: 'DONOR' | 'REQUESTER' | 'ADMIN'; is_active: number }
    | undefined;

  if (!row) {
    res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    return;
  }

  if (row.is_active !== 1) {
    res.status(403).json({ ok: false, error: 'This account has been deactivated.' });
    return;
  }

  const validPassword = await bcrypt.compare(password, row.password_hash);
  if (!validPassword) {
    res.status(401).json({ ok: false, error: 'Invalid email or password.' });
    return;
  }

  if (expectedRole && row.role !== expectedRole) {
    res.status(403).json({
      ok: false,
      error: `This account belongs to the ${row.role} role. Please select ${row.role} to sign in.`,
    });
    return;
  }

  const { token } = createSessionAndToken(db, row.id, row.role);
  setAuthCookie(res, token);

  const user = getPublicUserById(db, row.id);
  res.json({
    ok: true,
    user,
    token,
  });
});

router.post('/logout', (req: AuthenticatedRequest, res) => {
  const token = extractTokenFromRequest(req);
  if (token) {
    const db = getDb();
    const verified = verifySessionToken(db, token);
    if (verified) {
      revokeSessionByJti(db, verified.claims.jti);
    }
  }

  res.clearCookie('obb_token', { path: '/' });
  res.json({ ok: true, message: 'Signed out successfully.' });
});

router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({
    ok: true,
    user: req.authUser,
  });
});

router.post('/forgot-password', (req, res) => {
  const parsed = forgotPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid email address',
    });
    return;
  }

  const db = getDb();
  const user = db
    .prepare('SELECT id FROM users WHERE email = ? AND is_active = 1')
    .get(parsed.data.email) as { id: number } | undefined;

  let devResetToken: string | undefined;

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, ?)`
    ).run(user.id, tokenHash, expiresAt);

    if (env.nodeEnv !== 'production') {
      devResetToken = rawToken;
    }
  }

  res.json({
    ok: true,
    message:
      'If an account exists for that email, a reset token has been generated. External SMTP email delivery is not configured in this local environment.',
    ...(devResetToken ? { devResetToken } : {}),
  });
});

router.post('/reset-password', async (req, res) => {
  const parsed = resetPasswordSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid reset request',
    });
    return;
  }

  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(parsed.data.token).digest('hex');

  const record = db
    .prepare(
      `SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { id: number; user_id: number; expires_at: string; used_at: string | null }
    | undefined;

  if (!record || record.used_at !== null || new Date(record.expires_at).getTime() <= Date.now()) {
    res.status(400).json({
      ok: false,
      error: 'Reset token is invalid or expired.',
    });
    return;
  }

  const newHash = await bcrypt.hash(parsed.data.newPassword, 10);

  db.exec('BEGIN');
  try {
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      newHash,
      record.user_id
    );
    db.prepare(`UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?`).run(
      record.id
    );
    db.prepare(
      `UPDATE user_sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`
    ).run(record.user_id);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('[AUTH] Password reset error:', err);
    res.status(500).json({ ok: false, error: 'Failed to reset password.' });
    return;
  }

  res.json({
    ok: true,
    message: 'Password updated successfully. Please sign in with your new password.',
  });
});

export default router;
