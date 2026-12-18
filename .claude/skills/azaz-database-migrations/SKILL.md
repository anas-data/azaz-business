---
name: azaz-database-migrations
description: Plan and implement safe PostgreSQL schema and data migrations for AZAZ BUSINESS, including compatibility, backfills, rollback, and CI validation. Use whenever a migration changes a live or shared database schema.
---

# Safe Database Migrations

## Before editing
- Inspect migration history, deployed schema assumptions, application versions, ORM configuration, and CI migration commands.
- Identify table size, locks, long-running transactions, replication/backup constraints, and tenant impact where known.
- Classify the change: additive, destructive, data backfill, index, constraint, or type transformation.

## Deployment strategy
- Prefer expand → deploy compatible code → backfill → validate → contract.
- Avoid renaming/dropping columns in the same release that stops using them.
- Use concurrent index creation only where supported by the migration runner and outside transaction blocks as required.
- Add constraints in a staged/validated manner for large tables when PostgreSQL supports it.
- Make backfills bounded, resumable, observable, and idempotent.
- Define lock timeout and statement timeout policies consistent with project operations.
- Preserve old and new application compatibility during rolling deployments.

## Validation
- Test upgrade from the previous supported schema.
- Test clean installation from an empty database.
- Test migration rerun behavior if the framework expects idempotency.
- Verify row counts, nullability, uniqueness, foreign keys, tenant boundaries, and application queries.
- Verify rollback or document a safe forward-fix if rollback is unsafe.
- Never claim zero downtime without evidence from the actual migration and deployment topology.

## Safety gate
Do not run migrations against production, delete data, or perform irreversible transformations without explicit approval and a verified environment.
