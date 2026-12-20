# Application architecture

TabeebCare is a Next.js application with browser components, server-only modules and PostgreSQL. The patient, doctor and administrator share one signed-in entry point. The server resolves the current account role for every protected API request.

## Code map

| Path | Responsibility |
| --- | --- |
| `app/(public)` | Landing page, directory, account links and information pages |
| `app/(auth)` | Sign in and patient or doctor registration |
| `app/(protected)/dashboard` | Workspace home and role-specific sections |
| `app/(protected)/(patient)` | Patient-only health profile, symptoms, medicines and AI history |
| `features/care` | Search, booking, visit cards, dashboards and client requests |
| `features/auth` | In-memory account state and sign-in form |
| `components/layout` | Navigation, language preferences, notices and footer |
| `server/security` | Signed cookie checks, session revocation and request throttling |
| `server/services` | Commands, scoped reads, AI, payments and account links |
| `server/services/care` | Command validation, permissions, slot locks, visit transitions and notifications |
| `server/db` | Database clients, migration runner and account repositories |
| `lib/rag` | Keyword-ranked reference notes used for symptom questions |
| `types` | Shared data contracts |

## Booking and completion

```mermaid
sequenceDiagram
  participant P as Patient
  participant A as Care API
  participant DB as PostgreSQL
  participant D as Doctor
  P->>A: Select a time
  A->>DB: Read this patient's booking options
  DB-->>A: Family names and document titles with IDs
  A-->>P: Show optional sharing choices
  P->>A: Book a slot and select records
  A->>DB: Lock patient and slot
  alt Slot unavailable or overlapping
    DB-->>A: Conflict
    A-->>P: Choose another time
  else Available
    A->>DB: Store appointment and consent
    A->>DB: Write notifications and audit event
    DB-->>A: Commit
    A-->>P: Confirm booking
    D->>A: Review assigned visit
    D->>A: Confirm notes and prescription
    A->>DB: Commit consultation and close booking
    P->>A: Read completed visit
  end
```

## API reference

| Route | Methods | Scope |
| --- | --- | --- |
| `/api/doctors` | GET | Public approved profiles and future open slots |
| `/api/auth/signup`, `/api/auth/login` | POST | Patient or doctor registration and session creation |
| `/api/auth/me`, `/api/auth/logout` | GET, POST respectively | Resolve account or revoke session |
| `/api/auth/link` | POST | Send or redeem an email verification or password reset link |
| `/api/care` | GET, POST | Return a role-scoped workspace or execute one validated command |
| `/api/care?view=booking` | GET | Patient only. Return IDs, family member names and document titles for the booking form |
| `/api/documents` | GET, POST | Download by authorized ID or upload a patient record |
| `/api/payments` | POST | Start checkout as a patient or receive a separately authenticated payment event |
| `/api/visit-draft` | POST | Assigned doctor with an active booking and explicit patient consent |
| `/api/profile` | GET, PUT | Read or update the signed-in patient profile |
| `/api/triage`, `/api/meds` | GET, POST | Read history or request a new AI response |
| `/api/report`, `/api/report-analyze` | POST | Guided visit summary or laboratory explanation |
| `/api/ocr`, `/api/transcribe` | POST | Multipart document or voice input |

### Care commands

Send JSON to `POST /api/care` using the session cookie. Identifiers come from the directory or the authenticated workspace. The server takes the fee from the selected practice.

```json
{
  "action": "book",
  "slot": 41,
  "reason": "I would like to discuss my latest report.",
  "share": false,
  "draftConsent": false
}
```

| Actor | Commands |
| --- | --- |
| Patient | `book`, `reschedule`, `family`, `remind`, `taken`, `removeReminder`, `review` |
| Doctor | `apply`, `slot`, `withdraw`, `finish`, `receipt` |
| Both visit participants | `message`, `cancel` |
| Administrator | `verify`, `active`, `publish` |
| Signed-in account | `seen` |

[Command schemas and roles](server/services/care/command.ts) reject invalid requests before [the dispatcher](server/services/commands.ts) starts a transaction. [Bookings](server/services/care/booking.ts) lock the patient and requested slot. [Visit updates](server/services/care/visits.ts) lock the appointment and verify participation. [Practice changes](server/services/care/practice.ts) control approval and availability. An error rolls back mutations, notifications and the audit event together.

A missing or revoked session returns `401`. An incompatible role returns `403`. Downloads deliberately return `404` when a document is unavailable to that user. A stale slot or closed visit can return `409`. Reload availability before asking the patient to choose another time.

The booking form requests only the patient's choices. On success it opens the visits page, which loads the workspace. Dashboard commands refresh the current workspace. The visits page polls every 15 seconds while visible and skips a poll if a read or save is in progress. Dashboard reads still load full visit histories. Add pagination and separate message queries before scaling.

## AI boundaries

```mermaid
flowchart TD
  Input["Symptom message"] --> Check{"Emergency phrase?"}
  Check -->|Yes| Local["Show the local emergency banner"]
  Check -->|No| Config{"Groq configured?"}
  Config -->|No| Offline["Return service unavailable"]
  Config -->|Yes| Context["Read profile and rank protocol notes"]
  Context --> Prompt["Assemble context and safety rules"]
  Prompt --> Model["Request a streamed reply"]
  Model --> Meta["Separate retrieval metadata from reply text"]
  Meta --> View["Show reply and explanation"]
  Model --> Save["Save transcript by patient and thread"]
  Local --> Save
```

The triage endpoint returns UTF-8 text. Model replies begin with one `data: ` JSON metadata line and a blank line. The remainder is plain text. A local emergency reply skips the metadata header. The [stream reader](features/triage/read-stream.ts) handles fragmented headers and multi-byte text without putting the metadata into the next prompt.

The browser and server check for emergency phrases. The server can return an emergency response without contacting the model. Other symptom requests use patient context and up to two keyword-matched protocol notes. The server persists a chat under one UUID scoped to the account. Guided reports keep their own transcript and structured report. Medication explanations exclude a schedule field. A doctor enters each prescription line separately.

A doctor may request a private draft from the stated visit reason with patient consent. The draft is displayed separately and never signs a visit. The tests exercise application behavior and do not establish clinical accuracy.
