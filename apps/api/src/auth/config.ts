import { verifyAccessToken, type AccessTokenClaims, type JwtVerificationConfig } from './jwt.ts';

export function loadJwtVerificationConfig(env: NodeJS.ProcessEnv = process.env): JwtVerificationConfig {
  const issuer = env.JWT_ISSUER?.trim();
  const audience = env.JWT_AUDIENCE?.trim();
  const rawKeys = env.JWT_PUBLIC_KEYS_JSON;
  if (!issuer || !audience || !rawKeys) {
    throw new Error('JWT_ISSUER, JWT_AUDIENCE, and JWT_PUBLIC_KEYS_JSON must be configured');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawKeys);
  } catch {
    throw new Error('JWT_PUBLIC_KEYS_JSON must contain a valid JSON object');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('JWT_PUBLIC_KEYS_JSON must contain a key-id-to-PEM object');
  }

  const publicKeys: Record<string, string> = {};
  for (const [kid, pem] of Object.entries(parsed)) {
    if (!kid.trim() || typeof pem !== 'string' || !pem.includes('BEGIN PUBLIC KEY')) {
      throw new Error('JWT_PUBLIC_KEYS_JSON contains an invalid public key entry');
    }
    publicKeys[kid] = pem;
  }
  if (Object.keys(publicKeys).length === 0) throw new Error('At least one JWT public key is required');

  return { issuer, audience, publicKeys };
}

export function verifyBearerAuthorization(
  authorization: string | undefined,
  config: JwtVerificationConfig,
): AccessTokenClaims {
  const match = /^Bearer ([^\s]+)$/i.exec(authorization ?? '');
  if (!match) throw new Error('Bearer access token is required');
  return verifyAccessToken(match[1]!, config);
}
