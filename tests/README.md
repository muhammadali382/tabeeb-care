# Test guide

Run `npm test` with Node 22.13 or newer on the Node 22 line. Tests use Node's test runner, the React server condition and the tsx loader.

| Suite | Coverage |
| --- | --- |
| `access.test.ts` | Unauthenticated and wrong-role access, rate limits, no-store responses and revoked sessions |
| `commands.test.ts` | Role matrix for all 18 commands, required sharing choice and server-owned fields |
| `doctor-search.test.ts` | Directory ordering, availability, visit mode and combined text and city filters |
| `profile.test.ts` | Input normalization, age bounds and legacy list parsing |
| `session.test.ts` | Sign-up, profile update, reminders, logout and fresh sign-in through route handlers |
| `stream.test.ts` | Fragmented metadata, Urdu text, local emergency replies and truncated headers |
| `auth.test.ts` | Password verification, signed sessions and email syntax |
| `care.test.ts` | Doctor review, availability, patient-only booking choices, consent, document access, overlapping requests, visit sign-off, receipts, reviews, family visits, rescheduling and payment reconciliation |
| `history.test.ts` | Guided export, chat persistence and emergency handling without AI |
| `legacy.test.ts` | Read-only synthetic SQLite import, invalid credentials, rollback, profile and history conversion, and occupied targets |
| `links.test.ts` | Mock delivery, single-use reset and password replacement |
| `guardrails.test.ts` | Selected English, Urdu and Roman Urdu emergency phrases |
| `rate_limit.test.ts` | Process-local request limits, retry timing and independent expiry under load |
| `retriever.test.ts` | Keyword retrieval, empty context and safety rule placement |

## Running the checks

```bash
npm ci --ignore-scripts
npm run verify
node --conditions=react-server --import tsx --test tests/care.test.ts
```

The last command reruns just the visit scenario. It uses `TEST_DATABASE_URL` when set. Point it at a disposable PostgreSQL database with permission to create tables. Otherwise it uses in-memory PGlite. Other database tests run in memory even when a development database is configured. The suite requires no live provider keys.

## Container and HTTP checks

Run `bash scripts/check-container.sh` from the repository root with Docker Compose, Bash, OpenSSL, curl and Node installed. This builds both Docker targets in an isolated Compose project, waits for migrations and exercises the app on a temporary loopback port. Cleanup removes the test containers and their database volume. It leaves local development data alone.

To exercise your own disposable production build instead, use `npm run smoke` on port 3000 or `SMOKE_PORT=3100 npm run smoke` for a different loopback port. The [HTTP checks](../scripts/smoke.mjs) create a synthetic account, inspect cookie and cache headers, verify protected pages and confirm logout revokes access. Never run this against a live practice.

Automated tests cover software behavior. They do not certify clinical guidance, verify real doctor identities or replace browser and provider testing.
