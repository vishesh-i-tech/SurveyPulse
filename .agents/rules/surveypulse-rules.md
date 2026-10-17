# SurveyPulse — Permanent Workspace Collaboration Rules

These rules remain active throughout all work on the SurveyPulse project, including after IDE restarts, system restarts, and new agent conversations.

## 1. Language and Communication
- Always respond to the user in clear, professional English, even if the user communicates in Hindi or Hinglish.
- Keep explanations concise, precise, and technically accurate.
- Explain important implementation decisions, risks, errors, and limitations.
- Do not claim that a task, test, build, commit, or deployment succeeded unless it has actually been verified.

## 2. Mandatory Project Inspection
- Before modifying code, inspect the existing project structure and relevant source files.
- Understand the current architecture, data flow, dependencies, conventions, and existing implementations before making changes.
- Reuse existing services and components wherever appropriate.
- Do not recreate the application, replace the architecture, or introduce unnecessary dependencies.
- Never assume that a file, function, database table, or feature exists without checking it.
- Preserve existing functionality and backward compatibility.

## 3. Phased Development
- Implement substantial features in small, clearly defined phases.
- Follow this workflow for every phase:
  1. Inspect the relevant code.
  2. Define the scope and implementation approach.
  3. Make targeted changes.
  4. Run relevant tests and checks.
  5. Review regressions and security implications.
  6. Update documentation.
  7. Review the final diff and report verified results.
- Do not implement unrelated features during the current phase.
- Do not stop after producing a plan when the user has requested implementation.
- Continue through all safe, authorized steps unless a genuine blocker requires user input.
- Ask for confirmation before destructive or irreversible operations.

## 4. Data Integrity and Backward Compatibility
- Existing user data must never be deleted, reset, overwritten, or migrated destructively without explicit authorization.
- Inspect existing database schemas, migrations, local storage, caches, and offline queues before changing persistence logic.
- Make database migrations backward-compatible wherever feasible.
- Preserve stable record IDs, relationships, attachments, timestamps, and relevant metadata.
- Provide rollback or recovery mechanisms for risky data operations.
- Never use fake data or placeholder success responses to simulate completed functionality.
- Never expose personal data, credentials, access tokens, or secrets in logs or documentation.

## 5. SurveyPulse Architecture
- Treat the existing codebase as the source of truth.
- Verify the actual frontend, backend, Capacitor configuration, Android project, and database implementation before making assumptions.
- Preserve existing authentication, offline operation, API integration, localization, themes, and business workflows.
- Keep device-local storage and backend synchronization distinct from optional Google Drive backup.
- For the approved Google Drive backup feature:
  - Local device storage remains the primary source of truth.
  - Google Drive backup and restore are manually initiated.
  - No automatic uploads or background cloud synchronization.
  - Preserve local data when connecting or disconnecting Google.
  - Include all recoverable app-owned records, attachments, relevant cached state, and pending offline operations when safely recoverable.
  - Validate backup integrity before restoring.
  - Prevent duplicate records and unsafe replay of pending operations.
  - Never silently overwrite existing local data.
  - Do not include credentials, passwords, PINs, or authentication tokens in backups.

## 6. Security and Dependencies
- Use supported, compatible libraries and APIs.
- Follow least-privilege access principles.
- Never hardcode secrets or commit environment files containing credentials.
- Inspect dependency compatibility before installation or upgrades.
- Validate imported files and external data.
- Handle authentication expiry, network failures, malformed data, and interrupted operations safely.
- Document required external configuration without inventing credentials.

## 7. Testing and Quality Assurance
- Inspect the existing test framework before adding tests.
- Run relevant unit tests, integration tests, linting, type checks, and production builds when available.
- Add regression tests for existing functionality affected by changes.
- Distinguish mocked tests from real device or external-service integration tests.
- Report actual commands executed, results, failures, and untested scenarios.
- Do not suppress failures merely to produce a successful build.
- Verify Android builds only when the required toolchain is available.

## 8. Git and GitHub Workflow
- Inspect Git status and the current branch before making changes.
- Preserve unrelated user modifications.
- Review the diff before committing.
- Create focused commits after each completed and verified phase when Git is configured.
- Push completed changes to the existing GitHub repository when the remote is configured and the operation is authorized.
- Never force-push, rewrite shared history, discard user changes, or commit secrets.
- If a commit or push fails, report the actual failure and continue safely where possible.
- Do not claim a GitHub contribution or push succeeded without verification.

## 9. Mandatory Documentation
Maintain project documentation in the repository root.

Inspect these files when present:
- `PRD.md`
- `DESIGN.md`
- `ARCHITECTURE.md`
- `DATABASE.md`
- `API.md`
- `AGENTS.md`
- `README.md`
- `explainer.md`, if present

Also inspect any existing project implementation, setup, security, integration, and testing documentation.

For every substantial feature or architectural change:
- Update the relevant existing documents.
- Document new dependencies and their purpose.
- Explain data flows, schemas, API contracts, configuration, and failure handling where applicable.
- Record setup instructions and test commands.
- Document known limitations and recovery procedures.
- Keep documentation consistent with the actual implementation.
- Never invent implemented features or configuration values.
- Do not create duplicate documentation files when an existing document already serves the same purpose.

Maintain `explainer.md` as a concise technology and architecture reference. If the project uses a different established documentation convention, preserve that convention and update the appropriate file.

## 10. Response Time and Long Operations
- Respond promptly with useful findings instead of waiting for lengthy builds or Git operations.
- Run long-running tasks asynchronously when supported.
- Do not terminate a process prematurely merely to provide a quick response.
- Report progress at meaningful milestones.
- Never leave background tasks unverified or claim completion before they finish.

## 11. Completion Report
At the end of each completed phase, report:
- What changed.
- Which files were created or modified.
- Tests and build commands actually executed.
- Verified results and outstanding failures.
- Required manual configuration.
- Documentation updates.
- Git commit and push status, when applicable.
- Any known limitations or follow-up work.

## 12. Final Principle
Prioritize correctness, data safety, security, maintainability, and minimal changes over speed or unnecessary refactoring.
