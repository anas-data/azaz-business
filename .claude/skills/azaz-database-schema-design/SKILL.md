---
name: azaz-database-schema-design
description: Translate AZAZ BUSINESS domain requirements into normalized PostgreSQL schemas, relationships, constraints, indexes, ERDs, and data contracts. Use when designing new entities or reviewing an existing schema.
---

# Database Schema Design for AZAZ BUSINESS

## Design process
1. Read domain models, API contracts, existing migrations, and ADRs first.
2. Identify entities, ownership, lifecycle, cardinality, invariants, and expected query patterns.
3. Produce a logical model before physical DDL. Normalize transactional data by default; denormalize only with measured justification.
4. Define tenant and branch ownership explicitly. Distinguish global reference data from tenant-owned data.
5. Define PK/FK relationships, composite tenant-safe keys where needed, unique constraints, check constraints, nullability, and deletion behavior.
6. Design indexes from real filters, joins, sorting, and pagination—not speculation.
7. Document auditability, retention, soft-delete requirements, concurrency, and idempotency.
8. Generate migration and tests only after the model is reviewed.

## AZAZ domain constraints
- Sales, payments, expenses, and inventory movements must preserve audit history.
- Inventory should use a ledger/event model with explicit movement semantics; avoid treating a mutable stock total as the only source of truth.
- Money must use exact decimal arithmetic and explicit currency semantics.
- Offline-created records need stable client-generated identifiers or idempotency keys and conflict-resolution rules.
- Sync metadata must not weaken business constraints or tenant isolation.
- Customer/supplier identity and branch scope must be explicit.

## Deliverables
- Entity/relationship summary or Mermaid ERD.
- Table/column dictionary with types and nullability.
- Constraints and indexes with rationale.
- Tenant isolation and RLS design.
- Migration sequence and rollback/forward-fix notes.
- Test matrix covering valid, invalid, duplicate, cross-tenant, and concurrent operations.

Do not assume a database engine, ORM, naming convention, or existing schema: discover them from the repository.
