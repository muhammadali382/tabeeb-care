# Security and clinical safety

This is a development build. Use synthetic data during evaluation. Do not assume clinical validation, compliance certification or production readiness.

## Reporting a concern

Contact the repository maintainers privately through GitHub private vulnerability reporting if enabled, or request a private contact without disclosing details publicly. Include the affected version, route, account role and impact. Use synthetic examples. Omit passwords, session tokens, health data and identifying screenshots.

## Current controls

- Passwords use salted scrypt hashes. Signed HTTP-only cookies are checked against a revocable database session and the account's current status.
- Doctor access requires an assigned visit. File access also requires an active booking and an explicit attachment. Public listings require approval.
- Profile sharing and optional AI intake summaries have separate controls. Sensitive profile fields are no longer kept in browser local storage.
- The system logs care commands, document downloads and AI visit-draft requests. Logging currently does not cover every read.
- The application uses request limits within each process. Distributed limits and provider-level controls are still needed.

## Deployment responsibilities

Use TLS, least-privilege database roles, encrypted storage and tested backup recovery. Separate application, migration and provider credentials. Restrict administrative access. Review file handling, consent, data retention and clinical escalation procedures before live use.

Session signing protects integrity. It does not encrypt profile data. Uploaded documents are stored as database bytes. The application does not supply field-level encryption, malware scanning or an independent medical credential verification service. See [operations](OPERATIONS.md) for the deployment checklist.
