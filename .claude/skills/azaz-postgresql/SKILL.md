---
name: azaz-postgresql
description: Design, review, optimize, and operate PostgreSQL schemas, SQL, indexes, constraints, transactions, RLS, migrations, audit trails, and performance for AZAZ BUSINESS. Use whenever changing database structures, queries, policies, or database operations.
---

# AZAZ PostgreSQL Engineering

## Project context
AZAZ BUSINESS is a multi-tenant, Arabic-first, offline-first merchant platform. Its data includes identity, organizations, branches, products, customers, suppliers, sales, payments, expenses, inventory ledger, sync, audit, and subscriptions.

## Mandatory workflow
1. Inspect existing migrations, schema conventions, ORM/query layer, PostgreSQL version, and tests before proposing changes.
2. Preserve backward compatibility and existing naming/conventions unless an approved ADR says otherwise.
3. Model financial and inventory facts as auditable, append-oriented records. Never silently rewrite historical ledger facts.
4. Use explicit types: `numeric(p,s)` for money/quantities requiring exact arithmetic; `timestamptz` for instants; `text` for variable text; appropriate `uuid` keys.
5. Add primary keys, foreign keys, `NOT NULL`, `CHECK`, and uniqueness constraints at the database layer where they express invariants.
6. Index foreign keys and actual query predicates/orderings; justify each index and consider write overhead.
7. Use parameterized SQL. Never interpolate untrusted values into SQL.
8. Inspect `EXPLAIN (ANALYZE, BUFFERS)` only on safe representative data; do not run expensive plans against production without approval.
9. Design migrations to be repeatable where applicable, reversible when feasible, and safe for rolling deployments. Separate expand/backfill/contract for risky changes.
10. Test migrations from both an empty database and the previous supported schema version.

## Multi-tenant isolation
- Every tenant-owned row must have an explicit tenant/organization scope consistent with the domain model.
- Prefer composite uniqueness and foreign-key constraints that include tenant scope where appropriate.
- Apply Row-Level Security only with a verified session identity mechanism and restrictive policies; test both permitted and forbidden cross-tenant reads/writes.
- Never trust a tenant ID supplied only by the client. Derive/validate it from authenticated server context.
- Test connection-pool/session-variable reset behavior to prevent tenant context leakage.
- Review `SECURITY DEFINER` functions for fixed safe `search_path`, least privilege, and explicit authorization.

## Performance and operations
- Avoid N+1 queries, unbounded scans, accidental sequential scans on high-volume paths, and unbounded result sets.
- Review connection pooling, transaction duration, lock scope, deadlock risk, vacuum/autovacuum, WAL growth, backup, and restore strategy when relevant.
- Use keyset pagination for large changing datasets when appropriate.
- Do not introduce partitioning, triggers, or stored procedures without a concrete operational or domain need.

## Required output
For each database change, report: assumptions, affected tables/constraints/indexes, migration plan, tenant-isolation implications, rollback/forward-fix plan, tests executed, and unresolved risks.

## Safety
Never run destructive DDL/DML, drop/truncate tables, reset a database, or apply migrations to production without explicit user approval and a verified target environment.
