# CockyMock backend

Java 21, Spring Boot 3.5, Spring Security, Spring Data JPA, Flyway and PostgreSQL 17. Run these commands from `backend/`. Stop any old Node server on port 3000.

## Local development

Reuse your existing .env and Compose volume. For a new checkout, copy .env.example to .env and replace REPLACE_ME with a random local password before starting PostgreSQL. Spring reads PORT and the four POSTGRES_* settings directly. Prisma's DATABASE_URL is unused. Changing .env does not reset credentials on an existing volume.

```bash
docker compose up -d postgres
docker compose exec postgres pg_isready -U cockymock -d cockymock
./mvnw spring-boot:run -Dspring-boot.run.profiles=demo
```

Run the last command after PostgreSQL accepts connections. The first build downloads Maven and dependencies. On Windows use mvnw.cmd. Flyway creates the separate cockymock schema in the configured database. Existing Prisma tables in public are left intact. No records are imported. Use new numbered migrations for later changes.

In a second terminal run

```bash
curl -i http://127.0.0.1:3000/api/v1/health
curl -i http://127.0.0.1:3000/api/v1/teams/00000000-0000-4000-8000-000000000001/members
```

The first request should return 200. The roster should include Alex and Jordan. Ctrl+C stops Spring. Use `docker compose stop postgres` to stop the database while retaining data.

## Boundaries

By default only GET /, /api/health and /api/v1/health are public. The running health endpoint returns 503 on a database failure. Startup requires a working database for migrations. Spring listens on loopback.

Use the demo profile only with fictional data. It seeds one team and two accounts at startup, then enables unauthenticated reads of any roster in that schema. It also enables the old disposable in-memory CRUD exercise. Do not expose demo through a tunnel or deployment.

| Demo endpoint | Behavior |
|---|---|
| GET /api/v1/teams/{teamId}/members | PostgreSQL roster |
| GET /api/v1/teams/{teamId}/members/{userId} | One membership by team and user UUID |
| GET /api/v1/users/{userId}/teams | Teams and roles for a user |
| GET, POST /api/members | List or create temporary members with name and email |
| GET, PATCH, DELETE /api/members/{id} | Read, rename or remove a temporary member by numeric ID |

Temporary members disappear on restart. Their email must use sc.edu or a subdomain. The Spring schema omits password hashes for the planned magic-link flow. Login, invitation delivery, semester permissions, persistent membership mutations and React integration remain open.

## Verification

Run `./mvnw clean verify` with Docker available. Tests use MockMvc and a disposable Testcontainers PostgreSQL instance. TEST_JDBC_URL is an optional override for an isolated PostgreSQL test database with username postgres and password test. Tests migrate and seed it. Never point that override at shared or personal data.

## Hosted pilot

The [Render Blueprint](../render.yaml) builds this Docker image, runs the hosted profile and tracks main after CI. The public pages are the pilot sign-in shell, its assets, CSRF and login endpoints, and health checks. The separate browser-storage prototype, roster demo and seed data stay disabled. Build from the repository root with `docker build -f backend/Dockerfile .`. The free instance is for initial verification. Check latency and memory under load before the team launch.

Set secrets in the hosting dashboard only. Never use a frontend variable or commit an environment file. The hosted configuration needs all of the following.

| Setting | Source |
|---|---|
| NEON_HOST | Direct Neon hostname only, without port, credentials or query string. The driver verifies the certificate and hostname using Java's trust store. |
| NEON_DATABASE, NEON_USER, NEON_PASSWORD | Database name (default neondb), login role and its password. Flyway needs permission to create and migrate the cockymock schema. |
| R2_ACCOUNT_ID, R2_BUCKET | Cloudflare account ID and environment-specific private bucket. |
| R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY | R2 object read/write credentials limited to that one bucket. |
| RESEND_API_KEY | Sending-only key scoped to mail.cockymock.newhouseportfolio.com. |

Keep the cockymock-dev Neon project and cockymock-dev bucket for fictional development data. Use a separate production database with cockymock-prod. Never set TEST_JDBC_URL to either hosted database. Configure the CNAME for cockymock in Spaceship using the hostname Render assigns. Leave existing mail and unrelated records intact.

After deployment, verify HTTPS and /api/v1/health, then confirm /api/members returns 403. This checks database connectivity and the public surface only. Mail is queued for eligible USC addresses after an explicit request. The worker resumes recent pending requests at startup. Object storage still needs an authorized caller. Test delivery with a designated recipient before onboarding the team.

### Team access

Set both timestamps on each team. Access begins at starts_at inclusive and ends at ends_at exclusive. Use America/New_York calendar boundaries. Spring teams begin working in mid-November of the previous year, so fall and spring memberships can overlap. A team with no dates is closed. Never bootstrap a captain by accepting a role from a browser. Provision the initial membership through a trusted database administrator outside version control.

The pilot uses same-origin requests and Secure cookies. Captains invite members. Seven-day invitations allow the recipient to request a new 15-minute email challenge. Verification consumes a challenge once, accepts eligible invitations and creates a 24-hour session. Logout, membership revocation, account disablement and term end invalidate access. Only an authenticated user can submit their own private highlight. Review publishes a copy, which stays independent from later personal edits.

The reader currently accepts one manually numbered page per source revision. Use a new source for another page. Each newline is one original line. Test only with permitted materials. PDF parsing, revision resolution, executive appointments and read-only archives are separate follow-ups.
