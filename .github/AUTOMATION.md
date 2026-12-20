# Repository automation

| Workflow | When it runs | What to inspect |
| --- | --- | --- |
| [Verify TabeebCare](workflows/ci.yml) | Pull requests to `dev` or `main`, pushes to those branches, and manual runs | Formatting, lint, route types, tests, a production build and an isolated container smoke test |
| [Dependency maintenance](workflows/dependencies.yml) | Monday at 04:17 UTC, manual runs and relevant dependency pull requests | Installed and available versions, plus npm advisories. High and critical findings fail the audit job. |
| [Dependabot](dependabot.yml) | Weekly on `dev` | npm, Docker and GitHub Actions proposals. Compatible npm patches and minor versions share a group. |

Keep the Node.js runtime, Docker images and `@types/node` on the same major version. Dependabot leaves major upgrades of the Node image and type definitions for a coordinated runtime change. Upgrade Tailwind across major versions together with the PostCSS plugin and application stylesheets. TypeScript 7.0.2 is excluded because the current lint integration requires TypeScript below 6.1. Review the exclusion when upgrading `typescript-eslint`.

## Review and release

1. Require **Check, test and build** on pull requests. The dependency job only runs for matching files, so leave it out of unconditional branch checks.
2. Inspect changes to actions, container definitions, lockfiles and scripts. Compare pinned action SHAs to their upstream release commits. Verify major upgrades in separate pull requests.
3. Keep both delivery switches off for a checks-only installation. Only an opted-in push to `main` can publish to GitHub Container Registry (GHCR). The release job runs the container check itself and tags the exact images it tested.
4. Configure the [production environment and rollback process](../OPERATIONS.md#release-workflow) before enabling the deployment webhook.

For failures, reproduce the [local checks](../tests/README.md) using synthetic records. Avoid logging credentials, uploaded documents or provider payloads.
