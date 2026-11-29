# WP0 — API, Authentication, Tenant, and Persistence Inventory

Baseline reviewed: `chore/ci-quality-gates-2026-11` at `9a08e6ffcbcde2accb881ecb5f5d6854f82c6b86`.
Implementation branch: `feature/wp0-wp1-jwt-auth`.
Protected branch: `main` (no changes made).

## Observed repository structure

- API entry points: `apps/api/src/server.ts` (TypeScript test/build entry) and `apps/api/src/server.mjs` (smoke-test entry).
- Core SQL schema: `database/migrations/001_core.sql`.
- Integration tests: `tests/integration/api.test.ts` and `tests/integration/api.mjs`.
- Package scripts: TypeScript typecheck/build, Node test runner, and a separate smoke test.

## Current API route matrix

| Route | Method | Authentication | Tenant | Persistence |
|---|---|---|---|---|
| `/health` | GET | Public | None | None |
| `/api/v1/products` | GET | Bearer-prefix check only | `x-organization-id` header | In-memory Map |
| `/api/v1/products` | POST | Bearer-prefix check only | `x-organization-id` header | In-memory Map |
| `/api/v1/sales` | GET | Bearer-prefix check only | `x-organization-id` header | In-memory Map |
| `/api/v1/sales` | POST | Bearer-prefix check only | `x-organization-id` header | In-memory Map + in-memory idempotency |

## Authentication findings

- Both server entry points currently accept any Authorization value beginning with `Bearer `; neither verifies a signature or standard JWT claims.
- There is no verified principal, issuer/audience configuration, signing-key rotation mechanism, refresh-token store, or session-revocation store in the inspected baseline.
- The TypeScript test suite explicitly treats `Bearer test` as accepted credentials; these fixtures must be replaced with signed test tokens when the verifier is integrated.

## Tenant-isolation findings

- Tenant identity currently comes directly from `x-organization-id`.
- API-level filtering is performed in memory by comparing `organizationId` fields.
- No membership lookup or centralized authorization policy was found in the inspected route implementation.
- The SQL migration defines organizations and organization_memberships, but the inspected migration has no RLS policies. Several child foreign keys are not tenant-composite, so cross-tenant relational integrity needs review before RLS rollout.

## Persistence findings

- The API process stores products, sales, and idempotency keys in Maps.
- PostgreSQL core tables exist in migration 001, but the API code inspected is not connected to a PostgreSQL pool or repositories.
- The current sales flow is not a database transaction and does not provide durable idempotency across restarts.

## WP0 decisions / next actions

1. Consolidate request authentication in a shared module used by both API entry points; avoid divergent security behavior between `.ts` and `.mjs`.
2. Introduce a verified `Principal` first; resolve active tenant membership server-side in WP2. Do not treat the client tenant header as authorization.
3. Design tenant-aware composite foreign keys and RLS policies before enabling tenant isolation in production.
4. Define repository interfaces and transaction boundaries before replacing Maps in WP3.
5. Keep existing API contract behavior explicit while migrating tests from placeholder Bearer strings to signed JWT fixtures.

## Scope of this increment

This document records the inspected baseline and the sequence of work. It does not claim that PostgreSQL, tenant membership enforcement, RLS, refresh-token rotation, or end-to-end API JWT enforcement has been completed.
