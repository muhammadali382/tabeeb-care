# PostgreSQL schema and migrations

Run `npm run db:migrate` with a PostgreSQL connection in `DATABASE_URL`. Without that setting a development process uses `.data/postgres`. The same SQL runs in PGlite. Run one local process against that directory at a time.

## Core relationships

```mermaid
erDiagram
  USERS ||--o{ SESSIONS : opens
  USERS ||--o| HEALTH_PROFILES : maintains
  USERS ||--o| DOCTORS : applies
  USERS ||--o{ DEPENDENTS : manages
  DOCTORS ||--o{ SLOTS : offers
  USERS ||--o{ APPOINTMENTS : books
  DEPENDENTS o|--o{ APPOINTMENTS : attends
  SLOTS ||--o{ APPOINTMENTS : reserves
  APPOINTMENTS ||--o{ MESSAGES : contains
  APPOINTMENTS ||--o| CONSULTATIONS : completes
  CONSULTATIONS ||--o{ PRESCRIPTIONS : issues
  CONSULTATIONS ||--o| REVIEWS : receives
  APPOINTMENTS ||--o| PAYMENTS : settles
```

```mermaid
erDiagram
  USERS ||--o{ DOCUMENTS : owns
  DOCUMENTS ||--o{ ATTACHMENTS : shares
  APPOINTMENTS ||--o{ ATTACHMENTS : includes
  USERS ||--o{ TRIAGE_SESSIONS : saves
  USERS ||--o{ MEDICATION_CHECKS : requests
  USERS ||--o{ REMINDERS : creates
  USERS ||--o{ NOTIFICATIONS : receives
  USERS ||--o{ AUDIT_EVENTS : initiates
  USERS ||--o{ ACCOUNT_LINKS : requests
```

A partial unique index allows one non-cancelled appointment per slot. Cancelled history stays intact. A dependent must belong to the booking account. The adult health profile is excluded from dependent bookings. An optional profile snapshot remains with a completed record. Document downloads by doctors require an active appointment and a selected attachment.

## Visit lifecycle

```mermaid
stateDiagram-v2
  [*] --> Booked: Reserve an open slot
  Booked --> Booked: Change time with the same doctor
  Booked --> Cancelled: Participant cancels
  Booked --> Completed: Doctor signs after start
  Cancelled --> [*]
  Completed --> [*]
```

A cancellation frees the slot and clears the shared profile. Completion preserves the snapshot and signed notes. Either transition closes the conversation for new messages. A receipt or review references the completed visit and leaves its status unchanged.

## Adding a migration

1. Add a new file using a zero-padded number and a descriptive name. Never edit an applied migration.
2. End each SQL statement with a semicolon at the end of a line. The runner splits on that boundary. Extend the runner before introducing stored procedure bodies with internal statement terminators.
3. Exercise a clean install and an upgrade path. The runner holds a migration lock and records checksums inside the same transaction.
4. Prefer additive changes that leave the preceding release operable. Document the rollback or restore path.

## Legacy SQLite import

Stop the old application first. Create a consistent copy using SQLite's backup facility, especially if the source uses a write-ahead log. Protect both the source and backup. Run the import once, before creating an administrator or any new account.

```bash
npm run db:import -- /absolute/path/to/backup.db
```

The importer opens the backup read-only. It refuses a populated users table. It maps users to new patient IDs, converts legacy plaintext credentials to salted hashes, imports the latest profile, normalizes guided questions and carries over medicine explanations. Old inferred schedules are intentionally excluded. Historical sessions are preserved individually because older records lack reliable conversation identifiers. Report text that the old version never stored cannot be reconstructed.

The import writes all patient rows in one transaction. Invalid formats roll back that transaction. Applied schema migrations remain. Compare source and destination counts and review a synthetic export before switching connections. For a remote libSQL source, obtain a consistent SQLite export separately.
