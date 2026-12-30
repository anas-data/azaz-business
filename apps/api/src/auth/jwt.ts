import { createPublicKey, verify as verifySignature, type KeyObject } from 'node:crypto';

export interface JwtVerificationConfig {
  issuer: string;
  audience: string;
  publicKeys: Readonly<Record<string, string | Buffer | KeyObject>>;
}

export interface AccessTokenClaims {
  sub: string;
  iss: string;
  aud: string | string[];
  exp: number;
  nbf?: number;
  iat?: number;
  jti?: string;
  org_id?: string;
  token_use: 'access';
  [claim: string]: unknown;
}

function decodeJsonSegment(segment: string): Record<string, unknown> {
  if (!/^[A-Za-z0-9_-]+$/.test(segment)) throw new Error('Malformed JWT segment');
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));
  } catch {
    throw new Error('Malformed JWT JSON');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JWT segment must be a JSON object');
  }
  return parsed as Record<string, unknown>;
}

function hasAudience(claim: unknown, expected: string): boolean {
  return typeof claim === 'string'
    ? claim === expected
    : Array.isArray(claim) && claim.every((value) => typeof value === 'string') && claim.includes(expected);
}

export function verifyAccessToken(
  token: string,
  config: JwtVerificationConfig,
  nowSeconds = Math.floor(Date.now() / 1000),
): AccessTokenClaims {
  if (!token || token.length > 16_384) throw new Error('Invalid access token size');
  if (!config.issuer.trim() || !config.audience.trim()) throw new Error('JWT issuer and audience must be configured');

  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) throw new Error('Malformed JWT');

  const header = decodeJsonSegment(parts[0]!);
  if (header.alg !== 'RS256') throw new Error('Unsupported JWT algorithm');
  if (header.typ !== undefined && header.typ !== 'JWT') throw new Error('Invalid JWT type');
  if (typeof header.kid !== 'string' || !header.kid) throw new Error('JWT key ID is required');

  const configuredKey = config.publicKeys[header.kid];
  if (!configuredKey) throw new Error('Unknown JWT signing key');

  let publicKey: KeyObject;
  try {
    publicKey = configuredKey instanceof Object && 'type' in configuredKey && configuredKey.type === 'public'
      ? configuredKey as KeyObject
      : createPublicKey(configuredKey);
  } catch {
    throw new Error('Invalid JWT verification key');
  }
  if (publicKey.type !== 'public' || publicKey.asymmetricKeyType !== 'rsa'
    || (publicKey.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) {
    throw new Error('JWT RSA key must be a public key of at least 2048 bits');
  }

  const signingInput = `${parts[0]}.${parts[1]}`;
  const signature = Buffer.from(parts[2]!, 'base64url');
  if (!verifySignature('RSA-SHA256', Buffer.from(signingInput), publicKey, signature)) {
    throw new Error('Invalid JWT signature');
  }

  const claims = decodeJsonSegment(parts[1]!);
  if (claims.iss !== config.issuer) throw new Error('Invalid JWT issuer');
  if (!hasAudience(claims.aud, config.audience)) throw new Error('Invalid JWT audience');
  if (typeof claims.sub !== 'string' || !claims.sub.trim()) throw new Error('JWT subject is required');
  if (typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) || claims.exp <= nowSeconds) {
    throw new Error('JWT is expired or has no valid expiry');
  }
  if (claims.nbf !== undefined && (typeof claims.nbf !== 'number' || !Number.isFinite(claims.nbf) || claims.nbf > nowSeconds)) {
    throw new Error('JWT is not active');
  }
  if (claims.iat !== undefined && (typeof claims.iat !== 'number' || !Number.isFinite(claims.iat) || claims.iat > nowSeconds + 60)) {
    throw new Error('Invalid JWT issued-at time');
  }
  if (claims.token_use !== 'access') throw new Error('JWT is not an access token');

  return claims as AccessTokenClaims;
}
