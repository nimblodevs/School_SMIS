# Users module

The users API provisions and manages school and branch accounts using the shared Drizzle schema in `src/db/schema.js`.

## Routes

| Method | Path                 | Access                                                                  | Purpose                                                                            |
| ------ | -------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| GET    | `/api/v1/auth/users` | `ADMIN`, `BRANCH_ADMIN`, or `SUPER_ADMIN` with `users:read`             | Search and filter school users by role, branch, and account status                 |
| GET    | `/:userId`           | School administrator or scoped branch administrator with `users:read`   | Read safe account and linked profile details                                       |
| POST   | `/branch-admins`     | `ADMIN` or `SUPER_ADMIN`                                                | Create a branch administrator account                                              |
| POST   | `/teachers`          | Authenticated user with `users:create` permission                       | Create teacher account and profile                                                 |
| POST   | `/staff`             | Authenticated user with `users:create` permission                       | Create staff account and profile                                                   |
| POST   | `/students`          | `ADMIN` or `BRANCH_ADMIN` with `students:create`                        | Create a student account and admission profile                                     |
| POST   | `/parents`            | `ADMIN` or `SUPER_ADMIN` with `users:create`                            | Create a parent account and optionally link students                               |
| PATCH  | `/:userId`           | School administrator or scoped branch administrator with `users:update` | Update account contact details, compatible role, designation, or branch assignment |
| PATCH  | `/:userId/status`    | School administrator or scoped branch administrator with `users:update` | Activate or deactivate an account                                                  |

Provisioning and account updates are mounted at `/api/v1/users`; listing is mounted at `/api/v1/auth/users`. The actor's school is the default tenant; a platform administrator must provide the selected `schoolId`. The service verifies that the school exists and is active, and rejects duplicate email addresses or usernames.

Student admission numbers are generated from the school's student sequence unless supplied explicitly. Parent creation can link up to 20 existing students from the same school; branch administrators are limited to students in their own branch. All newly provisioned accounts receive a temporary password by email and must change it at first sign-in.

## Provisioning behavior

Each request supplies username, email, first and last names, hire date, and exactly one national-ID or passport number. Phone, middle name, job group, and statutory identifiers are optional. Staff requests additionally require department and job title.

Branch administrator creation requires username, email, full name, branch ID, and a `branchAdminTitle` of `HEAD_TEACHER` or `PRINCIPAL`. The created account receives the `BRANCH_ADMIN` role, is assigned to the selected branch, and must change its emailed temporary password at first sign-in. Branch administrators cannot create other branch-admin accounts, and teacher/staff accounts they create are forced into their assigned branch.

Within a database transaction, the service allocates a school-scoped employee sequence, records an employee number, creates the user with a temporary credential and forced password change, and creates the corresponding teacher or staff profile. Employee numbers use a role prefix, school-name initials, and a sequence number. The generated employee key links the profile to the employee-number record.

Temporary credentials are emailed after the transaction. If delivery fails, the already-created account is deactivated and the request returns an error; the transaction is not rolled back after this external email failure. In non-production environments the response may include the temporary password for development. Production responses do not.

## Authorization and integrity

- User listing requires authentication, a supported administrator role, and `users:read`. Provisioning and account updates require authentication and the corresponding `users:create` or `users:update` permission.
- Branch administrator accounts are assigned to one branch. Their school-context requests are pinned to that branch, and attempts to select another branch are rejected.
- Branch administrators receive branch-operations permissions for students, attendance, timetable, exams, CBC, and reports, but not fees or payroll.
- Branch administrators can list and manage only teacher, staff, and student accounts assigned to their own branch. They cannot change role permissions or move users to another branch.
- School administrators can assign compatible roles within each account's existing profile type. Employee profiles support teacher, staff, manager, and bursar roles; student and parent profiles remain within their own role; profile-less administrator accounts can be school or branch administrators. Super-admin assignment is never available through this API.
- Branch administrators may change roles only within their own branch and cannot grant manager, bursar, school-admin, or platform-admin access.
- School administrators can manage accounts in their school and assign supported users to any school branch. Platform administrators must provide the school context.
- Changing a role or branch revokes active sessions so the updated scope and permissions take effect immediately. Deactivating an account also revokes its refresh sessions.
- School resolution is enforced by the service; clients must not use a supplied school identifier to cross tenant boundaries.
- Composite foreign keys ensure each teacher/staff profile, linked user account, and optional job group belongs to the same school. The employee-number row is created in the same provisioning transaction.
- Employee profile creation and sequence allocation are transactional. Audit records include the actor and school after successful credential delivery.

## Related modules

- [Schools](../schools/README.md) establishes and manages the tenant.
- [Authentication](../auth/README.md) supplies credentials, sessions, roles, and permissions.
