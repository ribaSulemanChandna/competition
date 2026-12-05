import type { NextFunction, Request, Response } from 'express';
import { getDb } from '../db/database.js';
import { verifySessionToken } from '../services/auth.service.js';
import type { PublicUser, UserRole } from '../types/auth.js';

export interface AuthenticatedRequest extends Request {
  authUser?: PublicUser;
  authJti?: string;
}

export function extractTokenFromRequest(req: Request): string | null {
  const cookieToken = req.cookies?.obb_token;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return cookieToken;
  }

  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice('Bearer '.length).trim();
    if (bearer.length > 0) {
      return bearer;
    }
  }

  return null;
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractTokenFromRequest(req);
  if (!token) {
    res.status(401).json({
      ok: false,
      error: 'Authentication required. Please sign in.',
    });
    return;
  }

  const db = getDb();
  const verified = verifySessionToken(db, token);
  if (!verified) {
    res.status(401).json({
      ok: false,
      error: 'Session expired or invalid. Please sign in again.',
    });
    return;
  }

  req.authUser = verified.user;
  req.authJti = verified.claims.jti;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ ok: false, error: 'Authentication required.' });
      return;
    }

    if (!allowedRoles.includes(req.authUser.role)) {
      res.status(403).json({
        ok: false,
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }

    next();
  };
}
