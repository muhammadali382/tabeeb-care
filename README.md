# TabeebCare · طبیب کیئر

TabeebCare connects patients in Pakistan with a practice before, during and after a visit. Patients choose a doctor, share selected information and return for the doctor's summary. Doctors publish appointment times and manage their own consultations. Administrators review professional registrations and accounts.

**Development release. Use fictional data.** Clinical content, provider agreements, retention, disaster recovery and operational controls need review before real patient use. No doctors, ratings or patient accounts are preloaded.

[Setup](#local-setup) · [Patient journey](#patient-journey) · [Architecture](src/README.md) · [Database](migrations/README.md) · [Operations](OPERATIONS.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Patient journey

```mermaid
flowchart TD
  A[Find a doctor] --> B[Compare fees and times]
  B --> C[Book for self or family]
  C --> D[Choose records to share]
  D --> E{Visit type}
  E --> F[In clinic]
  E --> G[Online conversation]
  G --> H[Doctor reviews and signs]
  F --> H
  H --> I[Summary and prescription]
  I --> J[Follow-up and reminders]
  H --> K[Receipt and feedback]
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

Use Node.js 22.13 or newer and npm. Start from the project root. Linux users can install Poppler for PDF text extraction. Printed image OCR uses the bundled English Tesseract data.

```bash
npm ci --ignore-scripts
test -f .env.local || cp .env.example .env.local
npm run dev
```

Open [localhost:3000](http://localhost:3000). With an empty `DATABASE_URL`, development uses a local PostgreSQL engine in `.data/postgres`. The development command applies pending migrations first. Stop the server before running a second process against the embedded database. Production requires PostgreSQL and a separate session secret.

Booking, messaging, records and doctor sign-off work without external API credentials. See [environment settings](OPERATIONS.md#configuration) for optional services. Never put secrets in a client variable or commit local configuration.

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
| `npm run lint` | ESLint and repository rules |
| `npm run typecheck` | Generate Next route types and run strict TypeScript |
| `npm test` | Run unit and database integration tests |
| `npm run verify` | Lint, type-check, test and build |
| `npm start` | Run a production build |
| `npm run smoke` | Exercise a running disposable app at localhost port 3000. Creates a synthetic account. |

## Architecture

```mermaid
flowchart TD
  Web[Next.js web app] --> Routes[Route handlers]
  Routes --> Identity[Signed session and active role]
  Identity --> Care[Booking and visit services]
  Identity --> Tools[AI and OCR services]
  Care --> DB[(PostgreSQL)]
  Tools --> DB
  Tools --> OCR[Local text extraction]
  Tools --> AI[Optional Groq API]
  Care --> Hosted[Optional payment and video providers]
```

Next.js 16, React 19, TypeScript 6 and Tailwind CSS 3 share one repository. Parameterized SQL and database constraints enforce the visit lifecycle. Zod validates care commands. Development and tests can run PostgreSQL locally via PGlite. Deployed instances use the `pg` connection pool. See [the code map](src/README.md) for API responsibilities and [the schema guide](migrations/README.md) for relationships.

## Release scope

- Cash and transfer receipts record payments already received. Online checkout needs a compatible payment adapter. Refunds and payouts are handled outside the app.
- Online visits include text conversations with periodic refresh. Video requires an external room service. The app provides no built-in media server.
- Notifications and reminders are visible in the app. Email verification and recovery use a configurable delivery webhook. SMS, push delivery and multi-factor login are pending.
- Practices belong to individual doctors. Shared hospital administration, automatic credential verification, file malware scanning and distributed rate limits remain future work.
- A doctor's confirmation is an application record. The product has not been certified as an electronic prescribing service. AI content requires independent clinical review.

## Development and release

Develop on `dev`. Open a pull request for `main` after checks pass. CI uses a disposable PostgreSQL service. Container publication and deployment are opt-in. See [operations](OPERATIONS.md#release-workflow) and [the changelog](CHANGELOG.md).

Licensed under the [MIT License](LICENSE).
