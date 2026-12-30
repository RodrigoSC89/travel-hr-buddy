# E2E tests for modules outside the current product

Since February 2026 these routes redirect to the consolidated hubs. Product decision
(round 10): the modules stay inside the hubs; no standalone pages are recreated.
No hub currently renders these modules, so the tests below keep failing on purpose.
They are not skipped and their criteria were not changed. They pass again only if
the feature is built.

| Spec | Tests | Route (redirect) |
|---|---|---|
| tests/critical/autonomous-platform.spec.ts | 7 | /autonomous-command → /ai |
| tests/critical/critical-features.spec.ts | downtime trend | /vessel-contracts → /ops |
| tests/critical/critical-features.spec.ts | IMCA incidents | /safety-imca → /compliance |
| tests/critical/critical-features.spec.ts | vessel history | /vessel-history → /ops |
| tests/critical/critical-features.spec.ts | RACI | /responsibility-matrix → /compliance |
| tests/critical/critical-features.spec.ts | human factors | /safety-human-factors → /compliance |
| tests/e2e/nauti-one-complete-v4.spec.ts | IMCA incidents | /safety-imca |
| tests/e2e/playwright/evidence-ledger.spec.ts | page load | /admin/evidence-ledger (never built) |

Other known failures:
- Incident "Gerar resposta IA" (2 specs): not implemented (no billable AI calls).
- integrations-flow: access decision pending.
- lighthouse-v4 request budget: 114 requests on "/" (limit 100).
