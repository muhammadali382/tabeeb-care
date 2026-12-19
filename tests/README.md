# Test guide

Run `npm test` with Node 22.13 or newer. Tests use Node's test runner, the React server condition and the tsx loader.

| Suite | Coverage |
| --- | --- |
| `auth.test.ts` | Password verification, signed sessions and input parsing |
| `care.test.ts` | Doctor review, availability, consent, document access, overlapping requests, visit sign-off, receipts, reviews, family visits, rescheduling and payment reconciliation |
| `history.test.ts` | Guided export, chat persistence and emergency handling without AI |
| `links.test.ts` | Mock delivery, single-use reset and password replacement |
| `guardrails.test.ts` | Selected English, Urdu and Roman Urdu emergency phrases |
| `rate_limit.test.ts` | Process-local request limits |
| `retriever.test.ts` | Keyword retrieval, matches and empty context |

The visit suite uses `TEST_DATABASE_URL` if set, otherwise an embedded PostgreSQL database. Other database tests use in-memory fixtures. The suite never needs a live AI key. The [HTTP smoke script](../scripts/smoke.mjs) targets a running disposable production build on port 3000.

Automated tests cover software behavior. They do not certify clinical guidance, verify real doctor identities or replace browser and provider testing.
