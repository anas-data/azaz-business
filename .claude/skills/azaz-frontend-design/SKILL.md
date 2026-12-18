---
name: azaz-frontend-design
description: Design production-quality, accessible, responsive web interfaces for AZAZ BUSINESS. Use for pages, dashboards, layouts, forms, components, visual systems, and UI redesigns.
---

# AZAZ Frontend Design

## First inspect
- Identify the actual framework, router, component library, styling system, design tokens, and existing page patterns.
- Read product requirements and existing screenshots/components before inventing a new visual language.
- Preserve working conventions; do not introduce a second design system without approval.

## Product design requirements
- Arabic-first and correct RTL behavior: direction, text alignment, mixed Arabic/Latin content, numbers, forms, tables, icons, and navigation.
- Mobile-first layouts suitable for merchants using phones and tablets in real business environments.
- Clear hierarchy for sales, inventory, payments, customers, branches, and reporting workflows.
- Design loading, empty, error, offline, syncing, success, and permission-denied states—not just the happy path.
- Use accessible semantic HTML, keyboard support, visible focus, labels, contrast, and appropriate ARIA only where needed.
- Use consistent spacing, typography, color tokens, component variants, and interaction patterns.
- Motion must be purposeful, restrained, and respect reduced-motion preferences.

## Implementation rules
- Build reusable components aligned with the existing architecture.
- Keep business logic out of presentational components where the project architecture supports separation.
- Validate forms on client and server; never treat client validation as a security boundary.
- Avoid fake data, dead buttons, placeholder navigation, and decorative controls that imply unsupported behavior.
- Handle API errors and offline state explicitly. Avoid exposing secrets or internal error details.

## Verification
- Test mobile, tablet, and desktop breakpoints.
- Test Arabic RTL and mixed-direction content.
- Test keyboard navigation, focus order, labels, validation, and screen-reader semantics.
- Capture screenshots or run visual tests where available; report what was actually tested.
