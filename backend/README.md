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
