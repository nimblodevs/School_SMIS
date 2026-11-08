# API Design

This document describes the backend architecture and design direction for the School SMIS API as implemented in this codebase.

## 1. Product purpose

The API provides the data and business logic for a multi-tenant school management system. It supports:

- school onboarding and tenant setup
- authentication and authorization flows
- school profile and branch management
- user provisioning and staff/teacher account operations
- admissions and academic workflows
- student records and transport management
- audit logging and operational reporting

The backend uses Express, PostgreSQL, Drizzle ORM, and structured API modules under `src/modules`.

## 2. Service architecture

### Runtime stack

- Node.js + Express
- PostgreSQL via Neon/Postgres connection
- Drizzle ORM for schema and query generation
- JWT-based auth with cookies or token responses for mobile clients
- Swagger/OpenAPI documentation
- Vitest + Supertest for testing

### Main application bootstrap

The API entry points are:

- `src/app.js` — middleware, route registration, health checks, OpenAPI docs, and error handling
- `src/server.js` — server startup logic
- `src/config/` — environment and runtime configuration
- `src/middlewares/` — cross-cutting request behavior such as tenant context
- `src/shared/` — reusable helpers, errors, and common service patterns

## 3. Route and module structure

The application registers versioned routes under `/api/v1`:

- `/api/v1/auth` — login, OTP, password reset, session management, profile and user admin flows
- `/api/v1/onboarding` — school onboarding and tenant availability checks
- `/api/v1/schools` — school metadata, profile, settings, and platform admin actions
- `/api/v1/users` — teacher and staff account provisioning and related user operations
- `/api/v1/audit-logs` — audit and governance endpoints
- `/api/v1/admissions` — admissions workflows and application logic
- `/api/v1/students` — student records, promotion, transfers, withdrawal, graduation, and transport records

Feature code is organized by module under `src/modules`, with route, controller, service, and database logic kept close to the feature domain.

## 4. Database and tenant model

The schema is managed in `src/db` and migration SQL lives under `drizzle/`.

### Data model principles

- tenant isolation is a first-class concern for school-owned records
- school, branch, and user relationships are enforced through schema constraints
- row-level security is applied to tenant-scoped tables
- business validation is enforced in both the database and the application layer

### Key migration patterns

The repository includes a multi-step migration history designed to enforce data integrity and tenant scope. The migration files intentionally add constraints, policy checks, and relational rules rather than relying on application-only safeguards.

Important considerations when updating schema:

- check for cross-school references before migration
- review duplicate or conditional uniqueness constraints for current-year and primary-record rules
- validate existing records against new business constraints
- back up production data before deploying migration changes

## 5. Security and authorization model

Security is a core design requirement.

### Authentication

- JWT-based session handling for app users
- optional mobile token responses for non-browser clients
- secure cookie behavior for browser clients
- OTP-based login and password reset flows
- refresh-token rotation and session invalidation on credential changes

### Authorization

- route-level checks and module-specific permission enforcement
- tenant and school scoping enforced through request context
- platform admin access is distinguished from school-scoped access
- branch-based access must be validated before exposing records

### Rate limiting and server security

The app uses:

- global request protection with Helmet and HPP
- CORS restrictions using allowed origins
- request body size caps
- rate limiting for auth routes
- strict trusted proxy configuration to avoid proxy spoofing

## 6. Request lifecycle

A typical request follows this flow:

1. Express receives the request
2. CORS, security middleware, request parsing, and logging run
3. tenant/school context middleware enriches the request
4. route-level auth and permission checks execute
5. module logic accesses the database through Drizzle
6. validation and custom `AppError` handling return a consistent response
7. request-level and error-level logging are emitted

This keeps each endpoint predictable and aligned with the rest of the service.

## 7. Validation and error handling

The API uses structured validation and explicit error objects.

Rules:

- validate payloads before mutation or lookup logic
- use consistent application error codes and status responses
- avoid leaking internal system details to client callers
- keep business rules in the service layer where transaction safety matters

The app uses centralized error handling in `src/app.js` and a shared error model in `src/shared/errors`.

## 8. Data processing and integrations

### Email

The API sends login and password-reset verification emails using SMTP configuration. The code expects canonical `SMTP_*` environment values with legacy `GMAIL_*` compatibility support.

### Object storage

School logos and onboarding documents use S3-compatible object storage through Neon object storage configuration.

### PDF and document handling

The API includes PDF-generation capabilities and document export flows for school records and onboarding material.

## 9. Testing strategy

The project includes a focused test suite under `test/` and uses Vitest + Supertest.

Testing priorities:

- auth flow validation
- tenant and school access boundaries
- onboarding and user provisioning behavior
- validation and 4xx/5xx error responses
- migration-affected data logic where relevant

When changing API behavior, add or update the nearest tests rather than patching around a failing contract.

## 10. Operational guidelines

For changes in this folder:

- keep business logic inside the relevant feature module
- respect school, branch, and user scope at every layer
- do not weaken RLS or authorization checks
- keep migrations and schema changes reviewable and safe to apply
- avoid committing `.env`, credentials, or secrets
- validate route contracts before changing client-facing behavior

## 11. Design summary

The backend is structured around feature modules, strict tenant boundaries, explicit permission checks, and centralized error handling. The API is intentionally designed to preserve data integrity and security as a foundational requirement rather than an afterthought.
