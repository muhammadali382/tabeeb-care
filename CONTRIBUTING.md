# Contributing to TabeebCare

Start on `dev`. Keep each commit focused on a behavior or a small refactor. Propose releases to `main` through a reviewed pull request.

## Setup

```bash
git fetch origin
git switch dev
git pull --ff-only origin dev
npm ci --ignore-scripts
npm run dev
```

For a fork, add the upstream project as a remote and keep your fork’s `dev` in sync before starting. Work in short commits on `dev`. Push the reviewed changes to your fork and open a pull request against the project’s `dev`. Maintainers promote a tested `dev` revision to `main`.

Use fictional records. Local setup and the three-account walkthrough are in [README.md](README.md). Read [the architecture](src/README.md) before changing access rules and [the database guide](migrations/README.md) before editing the schema.

## Working conventions

- Use TypeScript and explicit request validation. Resolve identity from the server session. Restrict queries by both actor and resource.
- Keep HTTP handlers small. Put writes and transaction boundaries in server services. Put interactive panels in `src/features`.
- Add a new migration for each schema change and a regression test for the affected behavior. Include denied access cases.
- Keep the light teal, white and slate palette. Preserve keyboard access, visible focus, descriptive labels, mobile layouts and RTL support.
- Keep emergency guidance independent of AI availability. Separate educational output from doctor-authored care. Obtain qualified review before changing clinical content.
- Use small commits such as `fix(visits): release cancelled slots` or `test(auth): reject revoked sessions`.
- Never commit private documents, account credentials, local database files or generated builds.

## Verification

Run `npm run format` and review the diff. Then run `npm run verify` and `git diff --check` before opening a pull request. The default database tests run in memory. To run the main visit scenario on PostgreSQL, set `TEST_DATABASE_URL` to a dedicated empty test database. That test inserts synthetic records. CI starts a disposable PostgreSQL service.

Run `bash scripts/check-container.sh` to test the production images and migrations. See [the test guide](tests/README.md) for the database and HTTP fixtures. Include the commands you ran and any skipped checks in the [pull request](.github/PULL_REQUEST_TEMPLATE.md).

### Dependency changes

Use exact direct versions. Commit the manifest and lockfile together. Check `npm outdated` and `npm audit`, review release notes for breaking changes and verify with a clean install. Keep Node’s major version aligned across `.nvmrc`, the container images and `@types/node`. See [repository automation](.github/AUTOMATION.md) for update and release jobs.

### Manual acceptance checklist

- Try mobile and desktop widths, keyboard navigation, Urdu RTL, empty searches and failed requests.
- Confirm an unapproved doctor stays out of search and cannot publish slots.
- Book one time from two sessions. Only one booking should succeed.
- Confirm unrelated accounts cannot read visit records. Check document access again after closing a visit.
- Check that a dependent visit excludes the account owner's personal profile.
- Confirm a doctor can review and sign a visit only after it starts and a patient can view the completed record.
- Disable optional provider credentials. Booking and record workflows should still work.

## Reporting issues

Include the affected role, route, steps, expected result and actual result. Redact all screenshots and logs. Follow [SECURITY.md](SECURITY.md) for confidential concerns.
