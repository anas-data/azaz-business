import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { loadJwtVerificationConfig, verifyBearerAuthorization } from './auth/config.ts';

const products = new Map();
const sales = new Map();
const idempotency = new Map();
const jwtConfig = loadJwtVerificationConfig();

const send = (res, status, data) => {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
};
const read = async (req) => {
  let value = '';
  for await (const chunk of req) value += chunk;
  return value ? JSON.parse(value) : {};
};
const fail = (res, status, code, message) => send(res, status, { error: { code, message } });

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/health') {
      return send(res, 200, { status: 'ok', service: 'azaz-business-api', version: '0.2.0', time: new Date().toISOString() });
    }

    let organizationId = '';
    if (url.pathname.startsWith('/api/v1/')) {
      let claims;
      try {
        claims = verifyBearerAuthorization(req.headers.authorization, jwtConfig);
      } catch {
        return fail(res, 401, 'UNAUTHENTICATED', 'A valid access token is required');
      }
      if (typeof claims.org_id !== 'string' || !claims.org_id.trim()) {
        return fail(res, 403, 'TENANT_SCOPE_REQUIRED', 'Access token has no authorized organization scope');
      }
      organizationId = claims.org_id;
      const requestedOrganization = req.headers['x-organization-id'];
      if (requestedOrganization && requestedOrganization !== organizationId) {
        return fail(res, 403, 'TENANT_MISMATCH', 'Requested organization does not match token scope');
      }
    }

    if (req.method === 'GET' && url.pathname === '/api/v1/products') {
      return send(res, 200, [...products.values()].filter((item) => item.organizationId === organizationId));
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/products') {
      const input = await read(req);
      if (typeof input.name !== 'string' || !input.name.trim()) return fail(res, 422, 'VALIDATION_ERROR', 'name is required');
      const now = new Date().toISOString();
      const product = {
        id: randomUUID(), organizationId, name: input.name.trim(),
        unit: typeof input.unit === 'string' ? input.unit : 'piece',
        active: true, createdAt: now, updatedAt: now,
      };
      if (typeof input.sku === 'string') product.sku = input.sku;
      if (typeof input.barcode === 'string') product.barcode = input.barcode;
      products.set(product.id, product);
      return send(res, 201, product);
    }
    if (req.method === 'POST' && url.pathname === '/api/v1/sales') {
      const key = req.headers['idempotency-key'];
      if (!key) return fail(res, 400, 'IDEMPOTENCY_KEY_REQUIRED', 'Idempotency-Key is required');
      const idempotencyKey = `${organizationId}:${key}`;
      if (idempotency.has(idempotencyKey)) return send(res, 200, idempotency.get(idempotencyKey));
      const input = await read(req);
      const product = products.get(String(input.productId));
      if (!product || product.organizationId !== organizationId) return fail(res, 404, 'PRODUCT_NOT_FOUND', 'Product not found');
      const quantity = Number(input.quantity);
      const unitPrice = Number(input.unitPrice);
      if (!Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitPrice) || unitPrice < 0) {
        return fail(res, 422, 'VALIDATION_ERROR', 'Invalid quantity or unitPrice');
      }
      const sale = {
        id: randomUUID(), organizationId, productId: product.id, quantity, unitPrice,
        total: quantity * unitPrice, createdAt: new Date().toISOString(),
      };
      sales.set(sale.id, sale);
      idempotency.set(idempotencyKey, sale);
      return send(res, 201, sale);
    }
    if (req.method === 'GET' && url.pathname === '/api/v1/sales') {
      return send(res, 200, [...sales.values()].filter((item) => item.organizationId === organizationId));
    }
    return fail(res, 404, 'NOT_FOUND', 'Route not found');
  } catch (error) {
    return fail(res, 400, 'BAD_REQUEST', error instanceof Error ? error.message : 'Invalid request');
  }
});

const port = Number(process.env.PORT || 8080);
server.listen(port, '127.0.0.1', () => console.log(`AZAZ BUSINESS API listening on :${port}`));
