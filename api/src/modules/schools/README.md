# Schools module

The modular school API is mounted at `/api/v1/schools`. It manages canonical school profile and settings records using Drizzle ORM and the shared PostgreSQL schema in `src/db/schema.js`.

## Routes

| Method | Path                  | Roles              | Purpose                                                                    |
| ------ | --------------------- | ------------------ | -------------------------------------------------------------------------- |
| GET    | `/current`            | Authenticated      | Get the current user's school                                              |
| GET    | `/current/overview`   | Authenticated      | Get lightweight dashboard data for the current user's school               |
| GET    | `/:schoolId/overview` | ADMIN, BRANCH_ADMIN, SUPER_ADMIN | Get lightweight dashboard data for a school                        |
| GET    | `/:schoolId/branches` | ADMIN, SUPER_ADMIN | List branches in a school                                                  |
| POST   | `/:schoolId/branches` | ADMIN, SUPER_ADMIN | Add a school branch and optional branch documents                          |
| POST   | `/:schoolId/logo`     | ADMIN, SUPER_ADMIN | Upload or replace the school logo                                          |
| DELETE | `/:schoolId/logo`     | ADMIN, SUPER_ADMIN | Remove the school logo                                                     |
| GET    | `/:schoolId`          | ADMIN, SUPER_ADMIN | Get a school profile, onboarding locations, ownership, logo, and documents |
| PATCH  | `/:schoolId`          | ADMIN, SUPER_ADMIN | Update a school profile                                                    |
| GET    | `/:schoolId/settings` | ADMIN, SUPER_ADMIN | Read M-Pesa settings                                                       |
| PATCH  | `/:schoolId/settings` | ADMIN, SUPER_ADMIN | Update M-Pesa settings                                                     |
| GET    | `/`                   | ADMIN, SUPER_ADMIN | List and search schools (ADMIN is restricted to their own school)          |
| POST   | `/`                   | SUPER_ADMIN        | Create a school directly                                                   |

School-scoped users may access only their assigned school. `ADMIN` may access the school directory for their own school only; `SUPER_ADMIN` can access any school and list or create platform-wide tenants. Although `ADMIN` may update their own school, only `SUPER_ADMIN` can change protected identity/contact fields such as name, slug, email, phone, or active status.

The school detail response includes the complete standalone location or branch details, ownership records, primary admin contact, school logo URL, and time-limited document URLs for files uploaded during onboarding or added to a branch.

Overview routes return school basics, branch locations, and the primary admin contact without loading ownership history or generating signed URLs for logos and documents. Use these routes for dashboard summaries; use `/:schoolId` when the complete profile is needed.

`POST /:schoolId/branches` accepts multipart form data with a JSON `branch` field containing required branch administrator name, email, and mobile, plus an optional alternative mobile. Optional `registrationCertificate`, `fireSafetyCertificate`, `publicHealthCertificate`, `operatingLicence`, and `otherSupportingDocument` files are also accepted. Branch documents must be PDF, PNG, or JPG files up to 10 MB each. Uploaded documents and administrator contact details are associated with the branch and returned in the branch details.

When a standalone school gets its first additional branch, the existing school location is preserved as the original campus. Its primary school admin's name and contact details are copied from the primary ownership record to that campus's branch-admin contact fields, with the branch designation `BRANCH_ADMIN`. The account itself remains a school-wide `ADMIN`; the newly added branch retains its separately supplied branch-admin contact details.

`PATCH /:schoolId` saves editable school-profile fields, including location details, branch details, and ownership/admin contact records. Logo changes use the dedicated logo routes.

Student, teacher, and staff profiles may optionally reference one branch in their school. Unassigned existing profiles remain valid and can be listed using the auth user-list `branchId=unassigned` filter.

## Canonical school data

The `schools` table uses `schoolName`, `schoolSlug`, `schoolCode`, `schoolNemisNo`, `schoolMotto`, `visionStatement`, `missionStatement`, `officialPhone`, `schoolEmail`, and `schoolKraPin`, along with school type/location, website, head-office address, logo metadata, active status, and sequence counters. Address, city, county, and postal code are exposed through the profile API; the location components are stored in `schoolLocation`.

School codes are generated server-side from up to four initials. Numeric suffixes resolve collisions without exceeding four characters. Unique indexes protect the school code and slug, non-empty official phone, and non-empty NEMIS and KRA PIN values.

## Tenant integrity

The Drizzle schema declares school ownership on tenant records and composite same-school foreign keys for related data across the academic, assessment, finance, and HR domains. Database checks enforce defined date and numeric ranges, and conditional unique indexes prevent multiple current academic years per school or multiple primary bank accounts per employee. The schema also limits each school to one primary ownership record.

Before deploying integrity migrations to an existing database, identify and resolve cross-school references, duplicate primary/current records, and rows that violate new checks. Cross-row totals, such as payment allocations exceeding a payment, still require transaction-level application logic or a database trigger.

## Transactions and audit

School creation writes the school and default settings in a transaction. Settings updates use an upsert keyed by school. Profile and settings changes write audit records with the actor, school, and changed field names.

## Related modules

- [Onboarding](../onboarding/README.md) handles wizard-driven tenant creation and code generation.
- [Authentication](../auth/README.md) resolves the current actor and school context.
- [Users](../users/README.md) creates teacher and staff accounts within a school.

# Schools module

The module router exposes the school administration API at `/api/v1/schools`.
