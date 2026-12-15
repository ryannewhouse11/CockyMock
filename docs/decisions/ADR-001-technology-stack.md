# ADR-001 — CockyMock backend technology stack

**Accepted December 14, 2026** · [Issue #1](https://github.com/ryannewhouse11/CockyMock/issues/1) · Sprint 1

## Context

UofSC Mock Trial needs shared records across practices, scrimmages and tournaments. The React prototype currently stores sample data in the browser. Up to 24 participants may sign in, submit work or edit documents together several times a week. Aim for zero additional development cost and roughly $10–20 per month in additional production spending. These are targets. Capacity and cost still need verification.

## Decision

Keep business rules in one Java application organized by feature. Run a separate Node.js service for collaborative editing. Spring Boot owns identity, authorization, document metadata and business transactions. The collaboration service synchronizes edits and persists document state under those permissions.

| Area | Choice | Why |
|---|---|---|
| Web client | React, TypeScript, Vite, pnpm, Tailwind CSS, Lucide React | Keep the existing interface and replace browser-backed operations incrementally. |
| Core API | Java, Spring Boot, Spring Security, Maven Wrapper | Build on existing Java experience and use one framework for validation, transactions and access checks. |
| Persistence | PostgreSQL, Spring Data JPA, Hibernate, Flyway | Enforce relationships and atomic updates while keeping schema changes reviewable in SQL. |
| Shared editing | Tiptap, ProseMirror, Yjs, Hocuspocus, TypeScript, WebSockets | Merge concurrent edits and reconnect clients without replacing entire documents on each save. |
| Storage and messaging | Cloudflare R2, Resend | Keep private files outside database backups and delegate email delivery. |
| Hosting | Render for the web client, API and collaboration service. Neon for shared development PostgreSQL | Use managed services to reduce server maintenance. Isolate production data and credentials. |

### Alternatives considered

NestJS could share TypeScript across the stack. FastAPI offers a natural path to Python-based ML. Java best matches current experience and the transaction-heavy workload. A future Python service can handle AI features if needed. Splitting each business module into a microservice would add deployment and coordination work for a small team.

MySQL was familiar. PostgreSQL supports the constraints, partial indexes and SQL queries needed for memberships and submissions. A document database would move more relationship management into application code. Use custom SQL or projections when ORM queries fetch excessive data.

Local files would tie uploads to a particular deployment. Storing PDFs in PostgreSQL would enlarge backups. R2 provides independent object storage with an S3-compatible interface. A self-managed VPS offers more control than Render but adds server maintenance. Revisit hosting if two running services exceed the budget.

## Implementation boundaries

- Keep `frontend/`, `backend/`, `collaboration/` and `docs/` in the same repository. Add packages as features are implemented under `com.newhouseportfolio.cockymock`.
- Expose versioned JSON resources under `/api/v1`. Controllers validate Java record DTOs with Jakarta Bean Validation. Services check permissions and business rules. Repositories handle persistence. Map entities explicitly and return only authorized fields.
- Document endpoints with OpenAPI and Swagger UI. Support bounded pagination, filtering, search and sorting. Centralize errors using RFC 9457 Problem Details.
- Keep versioned SQL migrations in `backend/src/main/resources/db/migration/`. Correct shared migrations with a new migration. Use Hibernate schema validation. Enforce keys, uniqueness and required relationships in PostgreSQL.
- Use optimistic locking for ordinary concurrent updates and Yjs for live document content. Use stable IDs in place of sample names and titles. Store instants as `TIMESTAMPTZ`, exchange ISO 8601 timestamps and preserve event time zones. Default to `America/New_York`.

## Identity and academic terms

Invite verified university email addresses directly into established teams. Invitations expire after seven days. Use single-use email login links, hashed tokens and 24-hour server-side sessions with Secure, HttpOnly cookies. Apply CSRF protection, explicit allowed origins, login rate limits and session revocation. University SSO can be reconsidered if available.

Evaluate each action against active appointments, membership, the resource and its semester. A person can hold multiple roles. Removing one appointment preserves authority granted independently by another.

| Authority | Scope and duration |
|---|---|
| System administrator | Permanent technical account. Handles configuration, recovery, permanent deletion and presidential succession. |
| President | Academic year. Holds executive permissions and assigns other executive officers. The outgoing president or administrator can appoint the successor. |
| Executive board | President, vice president, finance, tournament, social and secretary serve for one academic year. See all teams, create teams, appoint or remove captains, prepare rosters and manage organization-wide events. |
| Captain | One team for one semester. Manages practices, trial roles, theory, themes, document assignments and all team document edits. |
| Member | One semester per membership. Views shared team work, edits assigned content and completes assigned work. |

Executives and captains can invite or remove members, upload materials, configure civil or criminal cases and prongs, create assignments and quizzes, review submissions and practice results, and leave feedback within scope. Executive office alone grants no control over team strategy, trial roles, team practices or document text.

Create separate fall and spring teams, rosters, captain appointments, lineups, schedules and assignments. Appointments never renew automatically. Executives may prepare draft semesters in advance. Activate access on the effective date and archive at term end. Preserve authorized read-only history for previous participants and organization-wide visibility for current executives. Distinguish normal term completion from explicit access revocation. Associate cases with academic years and retain revisions and competition-specific cases.

## Workflows the architecture must support

- **Documents.** Support directs, crosses, openings, closings, pretrial and witness preparation. Multiple assigned contributors can prepare a document with a separate delivering attorney. Assigned attorneys and witnesses may edit questions and answers. Team members may comment and suggest changes. Captains manage permissions. Restrict theory and theme editing to captains.
- **Live editing.** Include presence, cursors, autosave, reconnection, comment threads, suggestions, revision history and restoration. Support formatted questions, objections, case citations, exhibit and page references, impeachment notes, delivery estimates, practice mode, printing and PDF export. Recheck permissions on open connections. Retain accepted edits, reject newly unauthorized writes and keep unsent work separate for recovery.
- **Assignments.** Commit the assignment, recipient records and pending notifications together. Track completion independently. Support group and individual work, event links, extensions, late policies, drafts, resubmissions, attachments, linked documents, grading and revisions.
- **Quizzes and practice.** Version questions and attempts. Support draft, published, closed and archived states, duplication, attempt limits, timers, randomization, multiple choice, true/false, matching, short and written responses, automatic and manual grading. Withhold answers until authorized. Preserve case law and objection practice results.
- **Schedules.** Track practices, scrimmages, tournaments, rounds and organization events with times, venue, building, room, agenda, attendance, deadlines and lineups.
- **Delivery.** A Spring worker processes a transactional outbox after commit. Track attempts, next retry, expiry and errors. Use capped exponential backoff with jitter, duplicate protection and terminal failure handling. Skip expired login links. Use in-app updates for routine events.
- **Recovery.** Allow 30 days to restore documents, quizzes and assignments. Members may restore their own authorized documents, captains their team's content and executives content across teams. Respect archive restrictions. Reserve permanent deletion for the administrator. Audit appointments, permission changes, membership, semester transitions, uploads, deletion and recovery without recording credentials.

## Delivery and verification

Develop primarily on Ubuntu using IntelliJ IDEA, VS Code and DBeaver Community. Support macOS and Windows. Use fictional data in shared Neon development, isolated PostgreSQL Testcontainers in CI, separate staging when needed and independent production PostgreSQL. Package services with Docker and use Compose for optional local dependencies. Keep secrets outside Git and use YAML profiles and environment variables.

Use hybrid TDD with JUnit Jupiter, Mockito, Spring Boot Test, MockMvc, Spring Security Test, Testcontainers and JaCoCo. Use Vitest, React Testing Library and Playwright for the client. Run builds and checks in GitHub Actions, including formatting and static analysis with Spotless, SpotBugs, ESLint and Prettier. Use Dependabot for dependency updates.

Merge reviewed feature branches into `develop` and release through `main`. Deploy manually through Render initially. Automate after validating the release process. Plan HTTPS and WSS under `cockymock.newhouseportfolio.com` with DNS managed through Spaceship.

Before launch, test 24 simultaneous users, permission changes during live edits, semester rollover, rollback on partial failures, private downloads and backup restoration. Measure memory, connection use, email quotas and total hosting cost for both services. Production sizing and deployment remain implementation work.
