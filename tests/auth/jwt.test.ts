import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyAccessToken } from '../../apps/api/src/auth/jwt.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const config = { issuer: 'https://auth.azaz.local', audience: 'azaz-business-api', publicKeys: { 'test-key-1': publicPem } };
const now = 1_800_000_000;

function encode(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

function token(claimOverrides: Record<string, unknown> = {}, headerOverrides: Record<string, unknown> = {}): string {
  const header = encode({ alg: 'RS256', typ: 'JWT', kid: 'test-key-1', ...headerOverrides });
  const claims = encode({
    iss: config.issuer,
    aud: config.audience,
    sub: 'user-123',
    iat: now - 10,
    exp: now + 300,
    token_use: 'access',
    ...claimOverrides,
  });
  const input = `${header}.${claims}`;
  const signature = sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url');
  return `${input}.${signature}`;
}

test('accepts a correctly signed RS256 access token with expected issuer and audience', () => {
  const claims = verifyAccessToken(token(), config, now);
  assert.equal(claims.sub, 'user-123');
  assert.equal(claims.token_use, 'access');
});

test('rejects malformed tokens and unsupported algorithms', () => {
  assert.throws(() => verifyAccessToken('not-a-jwt', config, now), /Malformed JWT/);
  assert.throws(() => verifyAccessToken(token({}, { alg: 'none' }), config, now), /Unsupported JWT algorithm/);
});

test('rejects unknown key IDs and invalid signatures', () => {
  assert.throws(() => verifyAccessToken(token({}, { kid: 'missing-key' }), config, now), /Unknown JWT signing key/);
  const valid = token();
  const parts = valid.split('.');
  const tampered = `${parts[0]}.${encode({ sub: 'attacker', iss: config.issuer, aud: config.audience, exp: now + 300, token_use: 'access' })}.${parts[2]}`;
  assert.throws(() => verifyAccessToken(tampered, config, now), /Invalid JWT signature/);
});

test('rejects expired, not-yet-active, wrong issuer, and wrong audience tokens', () => {
  assert.throws(() => verifyAccessToken(token({ exp: now }), config, now), /expired/);
  assert.throws(() => verifyAccessToken(token({ nbf: now + 1 }), config, now), /not active/);
  assert.throws(() => verifyAccessToken(token({ iss: 'https://wrong.example' }), config, now), /issuer/);
  assert.throws(() => verifyAccessToken(token({ aud: 'another-api' }), config, now), /audience/);
});

test('rejects refresh tokens and tokens without a subject', () => {
  assert.throws(() => verifyAccessToken(token({ token_use: 'refresh' }), config, now), /not an access token/);
  assert.throws(() => verifyAccessToken(token({ sub: '' }), config, now), /subject is required/);
});

test('accepts a configured public KeyObject without re-wrapping it', () => {
  const keyObjectConfig = { ...config, publicKeys: { 'test-key-1': publicKey } };
  const claims = verifyAccessToken(token(), keyObjectConfig, now);
  assert.equal(claims.sub, 'user-123');
});
