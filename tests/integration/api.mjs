import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { generateKeyPairSync, sign } from 'node:crypto';

const issuer = 'https://auth.azaz.local';
const audience = 'azaz-business-api';
const kid = 'azaz-smoke-key';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
const env = {
  ...process.env,
  JWT_ISSUER: issuer,
  JWT_AUDIENCE: audience,
  JWT_PUBLIC_KEYS_JSON: JSON.stringify({ [kid]: publicPem }),
};

function token(orgId) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const header = encode({ alg: 'RS256', typ: 'JWT', kid });
  const payload = encode({ iss: issuer, aud: audience, sub: 'smoke-user', org_id: orgId, iat: now, exp: now + 600, token_use: 'access' });
  const input = `${header}.${payload}`;
  return `${input}.${sign('RSA-SHA256', Buffer.from(input), privateKey).toString('base64url')}`;
}

async function freePort() {
  return await new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const address = probe.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      probe.close((error) => error ? reject(error) : resolve(port));
    });
  });
}

async function waitForHealth(url, child, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`API exited before readiness (code ${child.exitCode}, signal ${child.signalCode})`);
    }
    try {
      const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
      lastError = new Error(`health returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`API did not become healthy within ${timeoutMs}ms: ${lastError}`);
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['--experimental-strip-types', 'apps/api/src/server.mjs'], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...env, PORT: String(port) },
});

try {
  await waitForHealth(base);
  const tokenA = token('org-a');
  const tokenB = token('org-b');
  const headersA = { authorization: `Bearer ${tokenA}`, 'x-organization-id': 'org-a', 'content-type': 'application/json' };

  let response = await fetch(`${base}/health`);
  assert.equal(response.status, 200);

  response = await fetch(`${base}/api/v1/products`, { method: 'POST', headers: headersA, body: JSON.stringify({ name: 'Test Product', sku: 'T-1' }) });
  assert.equal(response.status, 201);
  const product = await response.json();

  response = await fetch(`${base}/api/v1/sales`, {
    method: 'POST',
    headers: { ...headersA, 'idempotency-key': 'k1' },
    body: JSON.stringify({ productId: product.id, quantity: 2, unitPrice: 5 }),
  });
  assert.equal(response.status, 201);
  const firstSale = await response.json();

  response = await fetch(`${base}/api/v1/sales`, {
    method: 'POST',
    headers: { ...headersA, 'idempotency-key': 'k1' },
    body: JSON.stringify({ productId: product.id, quantity: 999, unitPrice: 999 }),
  });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).id, firstSale.id);

  response = await fetch(`${base}/api/v1/products`, { headers: { authorization: `Bearer ${tokenB}` } });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).length, 0);

  response = await fetch(`${base}/api/v1/products`, {
    headers: { authorization: `Bearer ${tokenA}`, 'x-organization-id': 'org-b' },
  });
  assert.equal(response.status, 403);

  console.log('integration smoke: OK');
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}
