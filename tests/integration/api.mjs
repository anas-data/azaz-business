import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';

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

async function waitForHealth(url, child, getSpawnError, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  let lastError;
  while (Date.now() < deadline) {
    const spawnError = getSpawnError();
    if (spawnError) throw spawnError;
    if (child.exitCode !== null || child.signalCode !== null) {
      throw new Error(`API exited before becoming healthy (code ${child.exitCode}, signal ${child.signalCode})`);
    }
    try {
      const response = await fetch(`${url}/health`, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return;
      lastError = new Error(`Health endpoint returned HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`API did not become healthy at ${url} within ${timeoutMs}ms`, { cause: lastError });
}

const port = await freePort();
const base = `http://127.0.0.1:${port}`;
const child = spawn(process.execPath, ['apps/api/src/server.mjs'], {
  stdio: ['ignore', 'inherit', 'inherit'],
  env: { ...process.env, PORT: String(port) },
});
let spawnError;
child.once('error', (error) => { spawnError = error; });

try {
  await waitForHealth(base, child, () => spawnError);

  const headers = {
    authorization: 'Bearer test',
    'x-organization-id': 'org-a',
    'content-type': 'application/json',
  };

  let response = await fetch(`${base}/health`);
  assert.equal(response.status, 200);

  response = await fetch(`${base}/api/v1/products`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ name: 'Test Product', sku: 'T-1' }),
  });
  assert.equal(response.status, 201);
  const product = await response.json();

  response = await fetch(`${base}/api/v1/sales`, {
    method: 'POST',
    headers: { ...headers, 'idempotency-key': 'k1' },
    body: JSON.stringify({ productId: product.id, quantity: 2, unitPrice: 5 }),
  });
  assert.equal(response.status, 201);
  const firstSale = await response.json();

  response = await fetch(`${base}/api/v1/sales`, {
    method: 'POST',
    headers: { ...headers, 'idempotency-key': 'k1' },
    body: JSON.stringify({ productId: product.id, quantity: 999, unitPrice: 999 }),
  });
  assert.equal(response.status, 200);
  const replayedSale = await response.json();
  assert.equal(firstSale.id, replayedSale.id);

  response = await fetch(`${base}/api/v1/products`, {
    headers: { authorization: 'Bearer test', 'x-organization-id': 'org-b' },
  });
  assert.equal((await response.json()).length, 0);

  console.log('integration smoke: OK');
} finally {
  if (child.exitCode === null && child.signalCode === null && !child.killed) {
    child.kill();
    await new Promise((resolve) => child.once('exit', resolve));
  }
}
