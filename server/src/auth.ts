import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

const SECRET = process.env.JWT_SECRET ?? 'dev-only-secret-change-me';
if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
  throw new Error('JWT_SECRET must be set in production');
}

export interface AuthUser {
  id: number;
  email: string;
  name: string;
}

export const signToken = (u: AuthUser) => jwt.sign(u, SECRET, { expiresIn: '7d' });

export function authOptional(req: Request, res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (h?.startsWith('Bearer ')) {
    try {
      const p = jwt.verify(h.slice(7), SECRET) as AuthUser;
      res.locals.user = { id: p.id, email: p.email, name: p.name } satisfies AuthUser;
    } catch {
      /* invalid token: treat as guest */
    }
  }
  next();
}

export function authRequired(_req: Request, res: Response, next: NextFunction) {
  if (!res.locals.user) return res.status(401).json({ error: 'Please sign in' });
  next();
}

export const userOf = (res: Response) => res.locals.user as AuthUser | undefined;
