# Timetable & Scheduling Module

Provides school-scoped bell schedules, room capacity tracking, term subject allocations, teacher availability workflows, versioned timetable editing with live hard/soft conflict validation, daily cover substitutions, printable/CSV exports, and portal views for teachers, students, and parents.

## Core Entities
- `timetable_settings`: Weekdays, periods per day, double-period flag, teacher daily/consecutive limits, and lab-for-practical policy.
- `timetable_periods`: Ordered period definitions (`LESSON`, `BREAK`, `LUNCH`, `ASSEMBLY`, `GAMES`) with optional `day_of_week` overrides (e.g. shorter Fridays).
- `timetable_rooms`: Classrooms, labs, ICT labs, halls, libraries, and sports fields.
- `subject_allocations`: Term demand defining `lessons_per_week`, `requires_double`, and `preferred_room_type` per stream, subject, and teacher.
- `teacher_availabilities`: Teacher `AVAILABLE` / `UNAVAILABLE` / `PREFERRED_OFF` slot preferences with Admin approval workflow.
- `timetable_versions` & `timetable_entries`: `DRAFT` / `PUBLISHED` / `ARCHIVED` schedule versions with DB uniqueness constraints on `(version, day, period, stream)`, `(version, day, period, teacher)`, and `(version, day, period, room)`.
- `timetable_substitutions`: Daily cover assignments for absent teachers integrated with staff attendance & approved leave.
- `timetable_change_logs`: Immutable audit log for published revisions and slot locks.
