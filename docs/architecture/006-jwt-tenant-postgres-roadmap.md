# JWT, Tenant Isolation, and PostgreSQL — Implementation Roadmap

Status: planning baseline; no authentication or persistence implementation is claimed.
Target branch: feature/jwt-tenant-postgres
Protected baseline: main

## Objectives

- Replace the current permissive Bearer-prefix check with verified JWT authentication.
- Enforce organization membership and role authorization on every tenant-scoped request.
- Replace in-memory Map persistence with PostgreSQL repositories and explicit transaction boundaries.
- Enforce tenant isolation in PostgreSQL using Row-Level Security (RLS), not application filters alone.
- Preserve API compatibility where safe; version breaking contract changes.

## Non-negotiable safety rules

1. Never develop directly on main. Keep this work on this feature branch and use focused pull requests.
2. Never commit JWT signing keys, database credentials, refresh tokens, or production data.
3. Fail closed: missing, invalid, expired, revoked, or wrongly scoped credentials must not authorize a request.
4. Derive tenant context from verified identity plus an active membership lookup; never trust a tenant ID supplied only by a request body or header.
5. Set PostgreSQL tenant context transaction-locally using set_config(..., true) on the same checked-out connection used for the query.
6. Use ENABLE and FORCE ROW LEVEL SECURITY where appropriate; runtime DB roles must not own protected tables or have BYPASSRLS.
7. Run migration and RLS tests against real PostgreSQL in CI. Unit tests alone are insufficient.
8. Use expand/migrate/contract rollout and a documented rollback path. Do not drop legacy structures until data parity is verified.

## Work packages and acceptance criteria

### WP0 — Baseline and contracts
- Inventory API routes, auth middleware, tenant resolution, domain services, in-memory stores, SQL schema, and error contracts.
- Define Principal, TenantContext, Membership, and Permission contracts.
- Record route-by-route authentication and tenant-scoping requirements.
- Acceptance: route matrix and architecture decisions reviewed; baseline tests pass.

### WP1 — JWT authentication
- Select a maintained JOSE/JWT library and supported algorithm policy; asymmetric signing is preferred for multi-service verification.
- Validate signature, issuer, audience, expiry, not-before, token type, and key ID; reject algorithm confusion and unsigned tokens.
- Keep access tokens short-lived. Store refresh-token hashes server-side; rotate on use; detect reuse and revoke the token family.
- Add session/device revocation and key rotation with overlapping key IDs.
- Acceptance: tests cover missing, malformed, tampered, expired, wrong-issuer, wrong-audience tokens, algorithm confusion, refresh rotation, replay, revocation, and key rotation.

### WP2 — Tenant identity and authorization
- Resolve active organization membership after authentication; allow organization switching only through a membership-checked operation.
- Apply centralized authorization policies (RBAC/permissions) at route and service boundaries.
- Scope every tenant-owned read/write; reject cross-tenant object IDs even when guessed.
- Audit privileged actions and membership changes.
- Acceptance: cross-tenant API tests for every resource family; deny-by-default tests; no authorization decisions based on untrusted client tenant IDs.

### WP3 — PostgreSQL persistence
- Add PostgreSQL connection/pool configuration with TLS options, bounded pool, statement timeout, and least-privilege runtime role.
- Introduce repository interfaces and replace in-memory Maps incrementally.
- Add migrations for constraints, indexes, foreign keys, and tenant-aware composite references where required.
- Define transaction boundaries for sales, stock ledger, payments, and idempotency.
- Acceptance: repository integration tests, rollback tests, concurrent update tests, and migration validation.

### WP4 — Database RLS
- Enable and force RLS on all tenant-owned tables.
- Use transaction-local tenant context and policies that fail closed when context is absent.
- Prevent tenant spoofing through connection-pool state leakage; test reused connections across tenants.
- Keep cross-tenant administrative access separate and explicitly audited.
- Acceptance: PostgreSQL tests prove tenant A cannot SELECT/INSERT/UPDATE/DELETE tenant B rows, including joins and foreign keys; no-context requests see no tenant data.

### WP5 — Cutover and operations
- Add backup/restore drills, migration observability, connection health checks, audit logging, and safe error handling.
- Use staged rollout: schema expand, dual-write/read verification if needed, switch reads, stop legacy writes, contract later.
- Document rollback and data reconciliation.
- Acceptance: staging rehearsal, restore verification, performance baseline, and signed release checklist.

## CI gates for this branch

- TypeScript typecheck, unit tests, API integration tests, build, dependency audit, and secret scan.
- PostgreSQL service-container tests that apply all migrations and verify RLS under a non-owner application role.
- JWT security test matrix and cross-tenant API matrix.
- Migration drift check and git diff --check.
- No merge until all required checks pass and review findings are resolved.

## Initial implementation order

1. WP0 route/data inventory and architecture decisions.
2. WP1 JWT primitives and middleware with tests.
3. WP2 membership resolution and authorization policy layer.
4. WP3 PostgreSQL adapter and repositories.
5. WP4 RLS policies plus adversarial database tests.
6. WP5 staged cutover and operational readiness.

## Current known baseline risks

- API authorization currently accepts any Authorization value beginning with Bearer; this is not JWT verification.
- Core SQL tables exist, but API persistence is currently in-memory and tenant RLS was not present in the inspected initial migration.
- These are baseline observations, not evidence that planned controls have been implemented.
