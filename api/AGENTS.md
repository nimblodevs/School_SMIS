# API agent guide

This file defines the working conventions for the API service in this repository. Follow these rules when making changes in this folder.

## Project overview

This folder contains the School SMIS backend. It is built with:
- Node.js + Express
- PostgreSQL + Drizzle ORM
- JWT-based auth with cookies or token responses for mobile clients
- Swagger/OpenAPI docs
- Vitest for automated tests

The app exposes versioned routes under `/api/v1` for auth, onboarding, schools, users, audit, admissions, students, student transitions (`src/modules/transitions`), attendance (`src/modules/attendance`), timetable (`src/modules/timetable`), library, visitors, and co-curricular activities (`src/modules/cocurricular`).

## Important files

- `src/app.js` — app bootstrap, middleware, rate limits, health route, and router registration
- `src/server.js` — server start entry point
- `src/modules/**` — feature modules; follow the route/service/controller patterns used there
- `src/db/**` — database schema and migrations
- `src/config/**` — environment and app config
- `src/middlewares/**` — cross-cutting request concerns such as tenant/RLS context
- `seed/**` — database seed scripts
- `test/**` — integration/unit tests

## Working conventions

- Prefer feature-local changes inside the relevant `src/modules/...` directory.
- Keep business logic in the feature modules and reuse shared helpers from `src/shared` when appropriate.
- Do not add new public routes or client-facing capabilities unless they match an existing product flow and API contract.
- Respect tenant and school boundaries. Always think about school scoping and RLS before changing any database access.
- Preserve security expectations: validate inputs, keep auth/authorization checks explicit, and avoid bypassing tenant context.
- When changing schema or data access, review the migration history in `drizzle/` and existing table constraints before editing.

## Development commands

From this directory:
- `npm install`
- `npm run dev` — start the API in development mode
- `npm start` — start the built server entry point
- `npm test` — run the test suite
- `npm run db:generate` — generate a new Drizzle migration
- `npm run db:migrate` — apply migrations
- `npm run db:seed:schools` — seed school data
- `npm run db:seed:auth` — seed auth/user data
- `npm run db:seed:admissions` — seed admissions data
- `npm run db:seed:super-admin` — seed a platform super-admin for local development

## Safety rules

- Never commit secrets, `.env` files, or credentials.
- Never weaken tenant isolation or row-level security checks.
- Treat production and migration database roles carefully; do not run the app using a privileged owner connection.
- Validate email delivery config and object storage configuration before assuming those features work.
- Use the existing `AppError` and validation patterns instead of inventing ad hoc error handling.
- For changes affecting onboarding, auth, or school data, review the corresponding module README and route definitions before writing code.

## Testing expectations

- Add or update tests for behavior changes, especially auth flows, validation, and API contracts.
- Prefer focused tests over broad fixture-heavy suites.
- Use the existing Vitest + Supertest patterns in `test/`.

## Review checklist before finishing

- Route changes match the intended module and route version.
- Authentication and school/tenant checks are still enforced.
- Validation and error responses are consistent with existing patterns.
- Migrations or database changes are documented and safe to apply.
- No unrelated refactors or speculative features are included.

## Notes for AI agents

When editing this folder:
- Read the relevant module README and nearby files before changing behavior.
- Keep patches surgical and easy to review.
- Preserve the project’s existing naming, validation, and module structure.
- If you need to modify a schema or migration, verify the downstream effects rather than patching around them.
