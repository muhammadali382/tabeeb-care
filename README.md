# TabeebCare · طبیب کیئر

**Find a doctor, prepare for the visit and keep the follow-up plan in one place.**

[![Verify TabeebCare](https://github.com/muhammadali382/tabeeb-care/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/muhammadali382/tabeeb-care/actions/workflows/ci.yml?query=branch%3Amain)
[![SDG 3](https://img.shields.io/badge/SDG_3-Good_Health_and_Well--Being-4c9f38)](https://sdgs.un.org/goals/goal3)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-334155)](https://nextjs.org/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-336791)](https://www.postgresql.org/)
[![License MIT](https://img.shields.io/badge/License-MIT-0d9488)](LICENSE)

TabeebCare is a web application for patients, families and healthcare practices in Pakistan. A patient can compare appointment times and fees in PKR, book for a family member, choose which documents to share and come back for the doctor's signed summary. Optional AI tools help patients prepare questions and understand printed prescriptions and lab results.

**Student Week 2026 · AI Hackathon & Startup Pitch**

Minhaj University Lahore · Seekers Tech & Computing Society (STCS) · United Nations SDG 3

> [!IMPORTANT]
> **Development release 2.0.0. Use fictional records.** The project needs clinical, privacy and operational review before real patient use. AI explanations can be inaccurate. A doctor reviews and signs the consultation record.

[Quick start](#local-setup) · [Demo](#one-minute-demo) · [API examples](#api-guide) · [Contributor guide](CONTRIBUTING.md) · [Report a security issue](SECURITY.md)

## Contents

| Explore the product | Run it locally | Understand the code |
| --- | --- | --- |
| [Patient journey](#patient-journey) | [Installation](#local-setup) | [Technology stack](#technology-stack) |
| [Roles and features](#roles-and-features) | [Configuration](#configuration) | [Architecture](#architecture) |
| [Patient tools](#patient-tools) | [Three-account walkthrough](#try-the-three-roles) | [AI and data flow](#ai-and-data-flow) |
| [Limitations and roadmap](#limitations-and-roadmap) | [Commands](#commands) | [Testing and delivery](#testing-and-delivery) |

## Patient journey

A family may have a printed prescription, a lab report and only a few minutes with a doctor. TabeebCare lets them prepare a short history, decide what to share for the appointment and review the doctor's instructions later.

```mermaid
flowchart TD
  Search["Compare doctors, fees and times"] --> Choose["Select patient and optional records"]
  Choose --> Check{"Slot still open?"}
  Check -->|No| Search
  Check -->|Yes| Booked["Appointment booked"]
  Booked --> Visit{"Visit type"}
  Visit -->|Clinic| Clinic["In-person visit"]
  Visit -->|Online| Chat["Private conversation"]
  Clinic --> Signed["Doctor signs visit summary"]
  Chat --> Signed
  Signed --> Records["Summary, prescriptions and follow-up"]
  Signed --> Feedback["Receipt and feedback"]
```

## Roles and features

| Area | Available today |
| --- | --- |
| Public | Search approved practices by name, specialty, clinic, city and visit type. View fees, times and moderated rating averages. |
| Patient | Book, cancel or reschedule. Manage family members, health profile, documents, medication checklist, doctor messages and reviews. |
| Doctor | Apply for review, publish half-hour slots, see booked patients, draft visit notes, sign summaries and prescriptions, record outside payments. |
| Administrator | Review doctor applications, suspend accounts, moderate reviews and inspect the activity log. |
| AI tools | Symptom intake, guided visit preparation, prescription explanations, lab interpretation, dictation and exportable history. |
| Languages | English, Urdu with right-to-left layout and Roman Urdu for key navigation, patient actions and selected AI responses. Some forms, reports and professional screens remain in English. |

### Patient tools

| Screen | What to try | What happens to the information |
| --- | --- | --- |
| `/meds` | Type, dictate or scan medicine names. Check the extracted text before submitting. | The server can use recorded allergies and conditions to request an explanation. The tool leaves prescription instructions to the doctor. |
| `/triage` | Describe a concern in English, Urdu or Roman Urdu. Inspect the matching reference notes. | The app checks for emergency phrases before model inference. Each conversation belongs to the signed-in patient. |
| Guided intake | Answer five questions and review the handover card. | The report organizes Situation, Background, Assessment and Recommendation (SBAR). A patient can export it for discussion. |
| Lab report scanner | Upload a printed report and review the extracted text. | The patient can attach a lab summary to the guided report. |
| `/history` and `/protocols` | Revisit saved consultations or browse the reference library. | Personal history requires a patient session. The reference library is public. |

### One-minute demo

Start the [local app](#local-setup) and register a fictional patient. The directory starts empty. The [three-account walkthrough](#try-the-three-roles) adds an approved doctor and an appointment.

1. Open [the reference library](http://localhost:3000/protocols). Choose a topic and compare it with the [15 bundled reference notes](src/lib/rag/clinical_protocols.ts).
2. Download the [sample prescription](public/demo-prescription.png) and open [Medicines](http://localhost:3000/meds). Upload the image and compare the extracted names with the original. Text extraction runs on the application server.
3. With Groq configured, open [Symptom intake](http://localhost:3000/triage) and try a fictional scenario. Inspect the matching keywords or upload the [sample lab report](public/demo-lab-report.png) for a guided summary.
4. Visit [History](http://localhost:3000/history) and inspect a saved result. Without a provider key, try the directory, booking and messaging workflow instead.

## Local setup

Install Git, Node.js 22.13 or later in the 22.x series, and npm. The commands below start the default branch with an embedded development database. Skip the first two commands if you already have a checkout. For development, follow the [contributor setup](CONTRIBUTING.md#setup).

```bash
git clone https://github.com/muhammadali382/tabeeb-care.git
cd tabeeb-care
npm ci --ignore-scripts
test -f .env.local || cp .env.example .env.local
npm run dev
```

If you are upgrading from the SQLite version, read the [backup and import procedure](migrations/README.md#legacy-sqlite-import) before creating any accounts. The app leaves the old database in place.

Open [localhost:3000](http://localhost:3000). With an empty `DATABASE_URL`, development uses a local PostgreSQL engine in `.data/postgres`. The development command applies pending migrations first. Stop the server before running a second process against the embedded database. Production requires PostgreSQL and a separate session secret.

Booking, messaging, records and doctor sign-off work without external API credentials. Install Poppler for PDF text extraction. Printed image OCR uses bundled English Tesseract data. See [environment settings](OPERATIONS.md#configuration) for Groq, mail, video and checkout. Keep credentials out of client variables and version control.

### Configuration

Copy [.env.example](.env.example) to `.env.local` for local development. Keep secrets out of Git. The [operations guide](OPERATIONS.md#configuration) describes webhook contracts, session settings, payment callbacks and deployment configuration.

| Setting | When to set it |
| --- | --- |
| `DATABASE_URL` | Leave empty for local PGlite. Production and standalone migrations use a PostgreSQL connection. |
| `SESSION_SECRET` | Set a separate random value for each deployed environment. Generate one with `openssl rand -hex 32`. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Enable model-backed tools and transcription. The default text model is `openai/gpt-oss-20b`. |
| `APP_ORIGIN`, `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET` | Enable verification and password recovery by email. |
| `VIDEO_ROOM_BASE` | Link an online appointment to a separate video provider. |
| `CHECKOUT_URL`, `CHECKOUT_ORIGIN`, `CHECKOUT_SECRET`, `PAYMENT_CALLBACK_SECRET` | Connect hosted checkout and a separately authenticated settlement callback. |
| `TEST_DATABASE_URL` | Use a disposable PostgreSQL database for the visit lifecycle test. Never point this variable at live data. |

### Try the three roles

1. Stop the local server and create a dedicated administrator. Run these commands in Bash. The password must contain 14–128 characters.

   ```bash
   npm run db:migrate
   read -r -p "Admin email: " ADMIN_EMAIL
   read -r -s -p "Admin password: " ADMIN_PASSWORD
   ADMIN_EMAIL="$ADMIN_EMAIL" ADMIN_PASSWORD="$ADMIN_PASSWORD" npm run admin:create
   unset ADMIN_PASSWORD ADMIN_EMAIL
   npm run dev
   ```

2. Open **For doctors**, create a fictional account and submit a practice under **My practice**. Include a specialty and city. An unapproved practice stays out of public search.
3. Sign in as the administrator in a separate browser profile. Open **Doctor approval**. In this isolated test, approve only the fictional application. For a real rollout, an operator must verify identity and credentials independently.
4. Return to **My practice**, refresh and publish a future time. Times are entered and displayed in Pakistan Standard Time.
5. Use a patient account to open **Find doctors**, choose the slot, and confirm the visit. Exchange messages in **Appointments**. The doctor can sign only after the scheduled start.
6. Open **Completed** to see the summary, prescription, follow-up date and receipt. The test suite simulates a clock change in its own disposable database.

## Technology stack

| Layer | Implementation | Where to start |
| --- | --- | --- |
| Web | Next.js 16 App Router, React 19, TypeScript 6 | [Pages and route handlers](src/app) |
| Interface | Tailwind CSS 3, Lucide React, light theme and Urdu RTL layout | [Shared components](src/components) and [feature modules](src/features) |
| Services | Node.js 22, Zod command schemas, session and role checks | [Business logic](src/server/services) and [access controls](src/server/security) |
| Persistence | PostgreSQL, `pg` connection pools, embedded PGlite for local development | [Database client](src/server/db/client.ts) and [migrations](migrations/README.md) |
| AI and speech | Groq, Whisper transcription, browser voice features and keyword retrieval | [AI services](src/server/ai) and [retriever](src/lib/rag/retriever.ts) |
| Document processing | Tesseract.js, English OCR data and Poppler PDF extraction | [OCR utilities](src/lib/ocr) |
| Verification | Node test runner, ESLint, Prettier, Docker Compose and GitHub Actions | [Tests](tests/README.md) and [automation](.github/AUTOMATION.md) |

## Architecture

```mermaid
flowchart TD
  Browser["Next.js pages"] --> Public["Public directory"]
  Browser --> Access{"Valid session and role?"}
  Access -->|No| Reject["Sign in or deny access"]
  Access -->|Yes| API["Protected route handlers"]
  API --> Care["Booking and visit services"]
  API --> Tools["Patient tools"]
  Public --> DB[("PostgreSQL")]
  Care --> DB
  Tools --> DB
  Care -->|Optional| Pay["Checkout adapter"]
  Tools --> Extract["Local text extraction"]
  Tools -->|Configured| AI["Groq"]
  Care -->|Consented draft| AI
```

A booking transaction locks the patient and slot, checks availability and writes the visit, notifications and audit event together. A competing booking can receive `409`. Cancelling frees the slot. Only the assigned doctor can complete a visit after its start time.

[Source map](src/README.md#code-map) · [Booking sequence](src/README.md#booking-and-completion) · [Entity relationships](migrations/README.md#core-relationships) · [Visit states](migrations/README.md#visit-lifecycle)

### AI and data flow

```mermaid
flowchart TD
  Input["Patient message"] --> Check{"Emergency phrase detected?"}
  Check -->|Yes| Local["Local emergency response"]
  Check -->|No| Key{"Provider configured?"}
  Key -->|No| Unavailable["Service unavailable"]
  Key -->|Yes| Rank["Rank local reference notes"]
  Rank --> Context["Combine selected notes and profile"]
  Context --> Model["Stream model response"]
  Model --> Read["Separate matching evidence and reply"]
  Read --> UI["Display reply and explanation"]
  Read --> Save["Save patient conversation"]
  Local --> Save
```

The [phrase checks](src/lib/guardrails.ts) run in the browser and on the server. For a model-backed reply, the retriever selects up to two matching notes. The browser displays matching evidence separately from the conversation. A phrase match or a model response can miss important information. Neither establishes a diagnosis.

### Privacy and access

- The booking form requests the patient's family names and document titles with IDs. A dependent booking excludes the account owner's health profile.
- A doctor can open only selected attachments during an active visit. Ending the visit ends that download access. A completed visit can retain the shared profile snapshot.
- A doctor can request an AI draft from the visit reason only when the patient opted in. The doctor must confirm the final notes.
- Model-backed features can send text, relevant health details or voice recordings to Groq. Use synthetic samples and review [the security guide](SECURITY.md) before testing.

## API guide

The application exposes 17 API routes. Start with `GET /api/doctors` to list approved doctors and available times. Protected examples below assume a signed-in patient session.

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/auth/signup`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/auth/link` | GET for `me`, POST for the rest | Registration, session lifecycle and account recovery |
| `/api/doctors` | GET | Public profiles and open slots |
| `/api/care` | GET, POST | Role-specific dashboard and [18 validated commands](src/README.md#care-commands) |
| `/api/care?view=booking` | GET | Patient-only booking choices |
| `/api/profile` | GET, PUT | Health profile |
| `/api/documents` | GET, POST | Authorized downloads and uploads |
| `/api/meds`, `/api/triage` | GET, POST | Read history or submit a new request |
| `/api/report`, `/api/report-analyze`, `/api/ocr`, `/api/transcribe` | POST | Guided report, lab explanation, text extraction and dictation |
| `/api/visit-draft`, `/api/payments` | POST | Consented draft or checkout and settlement |

<details>
<summary>Book a visit with no optional sharing</summary>

Send JSON to `POST /api/care`. Replace `41` with a future open slot from the directory. The practice determines the fee. The reason is visible to the assigned doctor.

```json
{
  "action": "book",
  "slot": 41,
  "reason": "I want to review my sample report.",
  "share": false,
  "draftConsent": false
}
```

Success returns `{"success":true}`. If the slot has been taken, refresh availability before choosing another time.

</details>

<details>
<summary>Request a medicine explanation or stream a symptom conversation</summary>

For `POST /api/meds`, pass the names as a single string. The language values are `en`, `ur` and `roman`.

```json
{
  "medications": "Paracetamol",
  "language": "ur"
}
```

For `POST /api/triage`, generate a UUID for a new conversation and reuse it for follow-up turns.

```json
{
  "thread": "8cd6714e-2692-4200-ac90-2aa97b09ea00",
  "messages": [{ "role": "user", "content": "How can I prepare for my appointment?" }],
  "language": "en"
}
```

The response is a UTF-8 text stream. Model replies start with a metadata line and a blank line. Local emergency replies contain plain text. The [stream reader](src/features/triage/read-stream.ts) handles both formats.

</details>

Common responses include `401` for a missing or revoked session, `403` for the wrong role, `409` for a conflict, `429` for a request limit and `503` when a required provider is unavailable. See the [API reference](src/README.md#api-reference).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Apply migrations and start Next.js with webpack |
| `npm run db:migrate` | Apply numbered SQL migrations |
| `npm run db:import -- /path/to/backup.db` | Import a legacy SQLite backup into an empty database |
| `npm run admin:create` | Create a new administrator from environment variables |
| `npm run format:check` | Check formatting without editing files. Use `npm run format` to apply it. |
| `npm run lint` | ESLint and repository rules |
| `npm run typecheck` | Generate Next route types and run strict TypeScript |
| `npm test` | Run unit and database integration tests |
| `npm run verify` | Check formatting, lint, type-check, test and build |
| `npm start` | Run a production build |
| `npm run smoke` | Exercise a running production build on loopback. Creates a synthetic patient. |
| `bash scripts/check-container.sh` | Build both images, migrate a disposable PostgreSQL database, check HTTP routes and remove the test stack |

## Testing and delivery

Run `npm run verify` before review. For production packaging, run `bash scripts/check-container.sh` with Docker Compose. It creates an isolated stack, checks the HTTP routes with a fictional account and removes its test volume.

```mermaid
flowchart TD
  Dev["Changes on dev"] --> Checks["Lint, types, tests and build"]
  Checks --> Smoke["PostgreSQL and container checks"]
  Smoke --> PR["Review pull request to main"]
  PR --> Main["Merge to main"]
  Main --> Verify["Verify merged revision"]
  Verify --> Publish{"Publish images enabled?"}
  Publish -->|No| Done["Checks complete"]
  Publish -->|Yes| Registry["Test and publish images"]
  Registry -->|Deployment enabled| Rollout["Request rollout by digest"]
```

The default branch is [main](https://github.com/muhammadali382/tabeeb-care/tree/main). Develop on [dev](https://github.com/muhammadali382/tabeeb-care/tree/dev) and [compare changes](https://github.com/muhammadali382/tabeeb-care/compare/main...dev) for release review. Publishing and deployment are opt-in.

[Testing guide](tests/README.md) · [GitHub Actions](.github/AUTOMATION.md) · [Deployment and rollback](OPERATIONS.md#release-workflow) · [Changelog](CHANGELOG.md)

## Limitations and roadmap

- Cash and transfer receipts record payments already received. Online checkout needs a compatible payment adapter. Refunds and payouts are handled outside the app.
- Online visits include text conversations with periodic refresh. Video requires an external room service. The app provides no built-in media server.
- Notifications and reminders are visible in the app. Email verification and recovery use a configurable delivery webhook. SMS, push delivery and multi-factor login are pending.
- Practices belong to individual doctors. Shared hospital administration, automatic credential verification, file malware scanning and distributed rate limits remain future work.
- A doctor's confirmation is an application record. The product has not been certified as an electronic prescribing service. AI content requires independent clinical review.

## Contributing and acknowledgements

Start with the [contribution guide](CONTRIBUTING.md). Include a focused change, synthetic test records and evidence for both allowed and denied access. Report confidential issues using [SECURITY.md](SECURITY.md).

The project began at Minhaj University Lahore with the Seekers Tech & Computing Society. Thanks to the maintainers of Next.js, PostgreSQL, PGlite, Tesseract.js and the other open-source projects used here.

Copyright © 2026 Muhammad Ali. Released under the [MIT License](LICENSE).
