# Repository automation

[Verification and release workflow](workflows/ci.yml) runs on pushes and pull requests to `dev` and `main`. Manual dispatch runs verification only. The PostgreSQL service and smoke account are disposable. No live API keys are required.

[Dependabot](dependabot.yml) targets `dev` weekly for npm packages, Docker base images and GitHub Actions. Review major upgrades separately. Verify lockfile changes with a clean install.

[Release settings and rollback](../OPERATIONS.md#release-workflow) describe the optional GHCR and deployment jobs. Keep publication disabled for forks and local testing.
