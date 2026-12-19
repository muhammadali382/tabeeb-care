# TabeebCare operations

## Configuration

The web app reads Next.js environment settings. The CLI also loads `.env.local` if present. Export variables explicitly in CI. Keep credentials outside Git.

| Setting | Use |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection for deployed processes and migrations. Configure a trusted TLS connection to remote databases. |
| `SESSION_SECRET` | Unique random value per environment. Generate with `openssl rand -hex 32`. Rotation invalidates existing cookies. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Temporary values only for `npm run admin:create`. Existing accounts cannot be promoted by this command. |
| `TEST_DATABASE_URL` | Disposable test database for the visit lifecycle test. Never use a live database. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Optional text and transcription provider. The default text model is `openai/gpt-oss-20b`. |
| `APP_ORIGIN` | Public HTTPS application origin used in verification and reset links. |
| `MAIL_WEBHOOK_URL`, `MAIL_WEBHOOK_SECRET` | HTTPS email delivery endpoint and bearer credential. |
| `VIDEO_ROOM_BASE` | Optional external HTTPS base URL. An opaque UUID per appointment is appended. The provider must implement access controls. |
| `CHECKOUT_URL`, `CHECKOUT_SECRET` | Server-side checkout adapter URL and bearer credential. |
| `CHECKOUT_ORIGIN` | Exactly the permitted HTTPS checkout origin with no trailing slash. |
| `PAYMENT_CALLBACK_SECRET` | Separate bearer credential used by the trusted payment adapter. |

### Provider contracts

Email delivery receives a POST with `to`, `purpose` and `url`. Deliver the full link including the fragment. Links expire after 20 minutes. Avoid logging URLs, tokens or request bodies. Configure provider monitoring for delivery failures. This is a webhook contract, not a bundled email service.

The checkout adapter receives `appointment`, `amount` in whole rupees and `currency` equal to `PKR`. Honor the `Idempotency-Key` header and return a JSON object with a hosted checkout `url`. The patient pays there. The adapter must validate settlement at the payment provider before it calls `POST /api/payments` with its separate bearer token.

```json
{
  "appointment": 41,
  "amount": 1500,
  "currency": "PKR",
  "reference": "unique-provider-reference",
  "status": "paid"
}
```

Matching callbacks can be repeated. Amount mismatches and a second reference on a settled visit require manual reconciliation. Do not collect card details in TabeebCare. No payment processor account is included.

## Container setup

For local integration with PostgreSQL, generate a URL-safe database password and a separate session secret. Keep persistent values in a secret manager if reusing a volume.

```bash
export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export SESSION_SECRET="$(openssl rand -hex 32)"
docker compose up --build
```

Compose starts PostgreSQL 17, runs the migration target once, then starts the web container on loopback port 3000. The database volume survives a normal `docker compose down`. Reuse the original password for that volume. For a deployed instance, terminate HTTPS at the ingress, configure request size limits and maintain encrypted backups. Production session cookies require secure transport.

The runtime image contains Poppler for PDF text. Image preprocessing falls back to the uploaded image without Python and Pillow. OCR is intended for printed text. Some serverless deployments lack Poppler. In that case use a JPG or PNG. Deployed environments need access to the OCR assets in `public/tessdata`.

## Release workflow

```mermaid
flowchart TD
  A[Pull request or push] --> B[Install locked dependencies]
  B --> C[Lint and type-check]
  C --> D[Unit and PostgreSQL tests]
  D --> E[Build and HTTP smoke test]
  E --> F{Main push and publishing enabled}
  F -->|No| G[Checks complete]
  F -->|Yes| H[Push SHA-tagged image to GHCR]
  H --> I{Deployment enabled}
  I -->|Yes| J[Production environment gate]
  J --> K[Request rollout by webhook]
  I -->|No| L[Image available]
```

1. Protect `main` and require the verification job. Review the [workflow](.github/workflows/ci.yml) before enabling releases.
2. Set the repository variable `PUBLISH_IMAGE=true` to publish an image on successful pushes to `main`. The image tag is the commit SHA.
3. Configure a deployment controller that accepts an HTTPS POST with a JSON `image` value and bearer authentication. Set `DEPLOY_WEBHOOK` and `DEPLOY_TOKEN` as secrets on the `production` GitHub environment. Add required reviewers as appropriate.
4. The controller must run `npm run db:migrate` from the matching checkout with development dependencies or the Docker `migration` target before routing traffic. It must check readiness and report deployment status. The webhook job reports only that the request was accepted.
5. Enable `ENABLE_DEPLOY=true` to send rollout requests. Keep any separate automatic hosting integration disabled if it would bypass the chosen release gates.

## Backups and rollback

- Back up PostgreSQL before each schema change. Restrict backup access and encrypt the storage destination. Validate recovery in a separate database.
- Use `pg_dump --format=custom --file=/secure/path/care.dump` against the configured source using libpq environment settings. Restore into an isolated empty target with `pg_restore --exit-on-error --dbname=care_restore /secure/path/care.dump`.
- Check account and visit counts, document download permissions, login, booking and sign-off using approved test records. Never put health data in build logs.
- Roll traffic back to the preceding image only when the schema remains compatible. Otherwise stop writes and follow the tested restore or forward migration plan.

## Before handling real records

Arrange independent clinical, security and privacy reviews. Confirm local prescribing and verification requirements, retention periods, audit access, consent withdrawal, backup recovery and external provider terms. Add file scanning, centralized rate limits, operational alerting and stronger privileged-account controls. Test Urdu layouts, mobile accessibility, appointment concurrency, uploads and provider outages on the actual host.
