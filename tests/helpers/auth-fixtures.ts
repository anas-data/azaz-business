import { generateKeyPairSync, sign } from 'node:crypto';

const issuer = 'https://auth.azaz.local';
const audience = 'azaz-business-api';
const keyId = 'azaz-test-key-1';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

export const authTestEnvironment = {
  JWT_ISSUER: issuer,
  JWT_AUDIENCE: audience,
  JWT_PUBLIC_KEYS_JSON: JSON.stringify({ [keyId]: publicPem }),
};

export function issueTestAccessToken(orgId?: string): string {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: keyId })).toString('base64url');
  const claims: Record<string, unknown> = {
    iss: issuer,
    aud: audience,
    sub: 'test-user-1',
    iat: now,
    exp: now + 900,
    token_use: 'access',
  };
  if (orgId) claims.org_id = orgId;
  const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
  const input = `${header}.${payload}`;
  const signature = sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
  return `${input}.${signature}`;
}
