---
name: azaz-web-application
description: Build and maintain AZAZ BUSINESS web applications and admin interfaces using the repository's existing React, Next.js, TypeScript, or other verified stack. Use for routes, components, state, forms, API integration, and frontend architecture.
---

# AZAZ Web Application Engineering

## Repository-first rules
1. Inspect package manifests, lockfiles, app structure, routing, state management, API clients, lint/build/test scripts, and conventions.
2. Use the stack already present. Do not scaffold a new framework or replace dependencies without an explicit decision.
3. Follow the existing component and feature boundaries; keep changes small and cohesive.
4. Use strict types and runtime validation at trust boundaries.
5. Handle loading, empty, error, retry, offline, and unauthorized states.
6. Keep authentication tokens and secrets out of browser logs, URLs, local source, and committed files.
7. Enforce authorization on the server/API; hiding a UI control is not access control.
8. Make data mutations resilient to retries and duplicate submissions where the API supports idempotency.
9. Ensure forms are accessible and errors are associated with their fields.
10. Keep API contracts synchronized with shared contract packages where present.

## AZAZ requirements
- Arabic-first, RTL-correct, mobile-first.
- Support offline workflows only where domain rules and sync contracts explicitly allow them.
- Clearly distinguish locally queued changes from server-confirmed changes.
- Avoid showing stale inventory/payment state as confirmed truth.
- Respect tenant and branch permissions in navigation and data views.
- Preserve auditability for financial and inventory operations.

## Quality gate
Run the repository's relevant typecheck, lint, unit, integration, and build commands. Add tests for changed behavior. Report exact commands and outcomes; never state tests passed if they were not run.
