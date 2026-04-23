# CHANGELOG

## [Unreleased] - yyyy-mm-dd

- Add package scaffold with lint, typecheck, tests, and build tooling.
- Extract Express toolkit modules (`compression`, `corsPolicy`, `hardening`, `killOnFlood`, `metrics`, `rateLimit`) with logger and runtime helpers.
- Introduce a unified installer namespace (`install.*`) including CORS (`install.cors`).
- Introduce service-driven runtime configuration injection (`configureToolkitConfig`).
- Add an Express POC showing starter-style bootstrap initializer flow with `install.*`.
- Add documentation for package usage, Express integration, and POC execution.
