# TabeebCare · طبیب کیئر

[![Verify TabeebCare](https://github.com/muhammadali382/tabeeb-care/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/muhammadali382/tabeeb-care/actions/workflows/ci.yml?query=branch%3Amain)
[![License MIT](https://img.shields.io/badge/license-MIT-0d9488)](LICENSE)

TabeebCare helps patients in Pakistan find a doctor, book an appointment for themselves or a family member, and return for a signed visit summary. Patients choose which records to share. Doctors manage their availability and consultations. Administrators review applications and moderate feedback.

The project began as an SDG 3 hackathon entry at Minhaj University Lahore. The current version pairs appointment management with optional health literacy tools in English, Urdu and Roman Urdu.

**Development release. Use fictional data.** Clinical content, provider agreements, retention, disaster recovery and operational controls need review before real patient use. No doctors, ratings or patient accounts are preloaded.

[Quick start](#local-setup) · [Try all roles](#try-the-three-roles) · [Architecture](#architecture) · [API](src/README.md#api-reference) · [Database](migrations/README.md) · [Testing](tests/README.md) · [Automation](.github/AUTOMATION.md) · [Operations](OPERATIONS.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Patient journey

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

| Area | Available today |
| --- | --- |
| Public | Search approved practices by name, specialty, clinic, city and visit type. View fees, times and moderated rating averages. |
| Patient | Book, cancel or reschedule. Manage family members, health profile, documents, medication checklist, doctor messages and reviews. |
| Doctor | Apply for review, publish half-hour slots, see booked patients, draft visit notes, sign summaries and prescriptions, record outside payments. |
| Administrator | Review doctor applications, suspend accounts, moderate reviews and inspect the activity log. |
| AI tools | Symptom intake, guided visit preparation, prescription explanations, lab interpretation, dictation and exportable history. |
| Languages | English, Urdu with right-to-left layout and Roman Urdu for key navigation, patient actions and selected AI responses. Some forms, reports and professional screens remain in English. |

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

## Architecture

```mermaid
flowchart TD
  subgraph UI["Next.js App Router"]
    Public["Search and registration"]
    Private["Patient, doctor and admin dashboards"]
  end
  Public --> Directory["Public directory and auth routes"]
  Private --> Session["Resolve cookie and current role"]
  Session --> Care["Care commands and records"]
  Session --> Tools["Patient tools"]
  Directory --> DB[("PostgreSQL")]
  Session --> DB
  Care --> DB
  Tools --> DB
  Tools --> OCR["Local OCR and PDF text"]
  Tools --> AI["Groq when configured"]
  Care -->|Consented draft| AI
  Care --> Checkout["Optional checkout adapter"]
  Private -->|Online visits| Video["External video room"]
```

Next.js 16, React 19, TypeScript 6 and Tailwind CSS 3 share one repository. Parameterized SQL and database constraints enforce the visit lifecycle. Zod validates care commands. Development and tests can run PostgreSQL locally via PGlite. Deployed instances use the `pg` connection pool. See [the booking sequence](src/README.md#booking-and-completion), [AI data flow](src/README.md#ai-boundaries) and [database diagrams](migrations/README.md#core-relationships).

## Release scope

- Cash and transfer receipts record payments already received. Online checkout needs a compatible payment adapter. Refunds and payouts are handled outside the app.
- Online visits include text conversations with periodic refresh. Video requires an external room service. The app provides no built-in media server.
- Notifications and reminders are visible in the app. Email verification and recovery use a configurable delivery webhook. SMS, push delivery and multi-factor login are pending.
- Practices belong to individual doctors. Shared hospital administration, automatic credential verification, file malware scanning and distributed rate limits remain future work.
- A doctor's confirmation is an application record. The product has not been certified as an electronic prescribing service. AI content requires independent clinical review.

## Development and release

Run `npm run verify` before review. Run `bash scripts/check-container.sh` with Docker available to test the production build and database together. [Test fixtures and expected results](tests/README.md) use synthetic accounts.

The default branch is [main](https://github.com/muhammadali382/tabeeb-care/tree/main). Work on [dev](https://github.com/muhammadali382/tabeeb-care/tree/dev) and [compare it with main](https://github.com/muhammadali382/tabeeb-care/compare/main...dev) for release review. CI checks the application against disposable PostgreSQL and exercises the production containers. Container publication and deployment are opt-in. See [operations](OPERATIONS.md#release-workflow) and [the changelog](CHANGELOG.md).

Licensed under the [MIT License](LICENSE).
