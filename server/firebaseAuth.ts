import fs from 'node:fs';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';

let cachedProjectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
if (!cachedProjectId) {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
      cachedProjectId = cfg.projectId || '';
    }
  } catch {
    // ignore missing config
  }
}

interface CertCache {
  certs: Record<string, string>;
  expiresAt: number;
}

let certCache: CertCache = { certs: {}, expiresAt: 0 };

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certCache.expiresAt && Object.keys(certCache.certs).length > 0) {
    return certCache.certs;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;

  certCache = {
    certs,
    expiresAt: Date.now() + ttlMs,
  };
  return certs;
}

export interface FirebaseAuthRequest extends Request {
  firebaseUser?: {
    uid: string;
    email: string;
    emailVerified: boolean;
  };
}

export async function verifyFirebaseToken(
  req: FirebaseAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sign in required. Missing authorization token.' });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ error: 'Invalid authorization token.' });
    return;
  }

  if (!cachedProjectId) {
    res.status(500).json({ error: 'Firebase project ID is not configured on the server.' });
    return;
  }

  try {
    const decodedHeader = jwt.decode(token, { complete: true });
    const kid = decodedHeader?.header?.kid;
    if (!kid) {
      res.status(401).json({ error: 'Invalid token header.' });
      return;
    }

    const certs = await getFirebasePublicCerts();
    const cert = certs[kid];
    if (!cert) {
      res.status(401).json({ error: 'Unknown signing key. Please sign in again.' });
      return;
    }

    const payload = jwt.verify(token, cert, {
      algorithms: ['RS256'],
      audience: cachedProjectId,
      issuer: `https://securetoken.google.com/${cachedProjectId}`,
    }) as jwt.JwtPayload & { email?: string; email_verified?: boolean; user_id?: string };

    const uid = payload.sub || payload.user_id;
    if (!uid) {
      res.status(401).json({ error: 'Token missing user identifier.' });
      return;
    }

    req.firebaseUser = {
      uid,
      email: payload.email || '',
      emailVerified: Boolean(payload.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid token. Please sign in again.' });
  }
}
