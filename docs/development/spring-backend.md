# Sprint 1 • Spring backend handoff

[Run the application and tests](../../backend/README.md) · [Project board](https://github.com/users/ryannewhouse11/projects/2) · [New issue](https://github.com/ryannewhouse11/CockyMock/issues/new)

## Update the project

Check for an existing Spring initialization issue before opening one. Keep [#3](https://github.com/ryannewhouse11/CockyMock/issues/3) separate for Ubuntu setup. Assign the backend issue to yourself, add it to the Sprint 1 milestone and project, then move it to In Progress. Use the nearest equivalent status if the board differs.

### Suggested issue

```markdown
Initialize the Spring Boot API and port the membership prototype

Implement the first backend slice from ADR-001.

- [ ] Build with Java 21 and the Maven Wrapper.
- [ ] Apply Flyway migrations without changing existing Prisma tables.
- [ ] Verify health, team roster, individual membership and user-team lookups.
- [ ] Verify member routes are blocked by default.
- [ ] Run the PostgreSQL integration tests and document local startup.

Track authentication, persistent roster writes and frontend integration separately.
```

## Publish the local changes

The commands assume the migration files are still untracked on main. Run from the repository root. The local express-prototype folder is ignored. Back it up separately if you want an off-machine copy. Avoid git clean with ignored files enabled.

```bash
git status --short --branch
git fetch origin
git switch --no-track -c feature/spring-backend origin/develop
git status --short --branch
```

If fetch or switch fails, stop before staging. Do not force a checkout. Confirm the active branch is feature/spring-backend. With Docker running, verify and review the files.

```bash
(cd backend && ./mvnw clean verify)
git add backend/.gitattributes backend/.env.example backend/.gitignore backend/.mvn/wrapper/maven-wrapper.properties backend/mvnw backend/mvnw.cmd backend/pom.xml backend/compose.yaml backend/src backend/README.md docs/development/spring-backend.md
git diff --cached --stat
git diff --cached --check
git diff --cached --name-only
```

Check that .env, target, prototype files, secrets and personal data are absent. Follow the wrapper's platform-specific line endings. Once the review passes, run

```bash
git commit -m "feat(backend): initialize Spring Boot and port membership queries"
git push -u origin feature/spring-backend
```

[Open the pull request into develop](https://github.com/ryannewhouse11/CockyMock/compare/develop...feature/spring-backend?expand=1). Replace NUMBER with the backend issue number. Move the card to review, squash merge after review and confirm the issue closes. GitHub may leave it open when develop is not the default branch. Move it to Done after the merge.

### Suggested pull request

```markdown
feat(backend): initialize Spring Boot and port membership queries

Refs #NUMBER

- Add the Java 21 API, Maven Wrapper and isolated Flyway schema.
- Port three membership queries to Spring Data JPA.
- Keep the temporary CRUD exercise and seeded roster reads behind the local demo profile.
- Preserve existing Prisma data in its original schema.

Verification
- Eight tests passed with isolated PostgreSQL 17, including health, access restrictions, roster lookups and temporary CRUD.
- Local Docker/Testcontainers verification pending. Update this line after running the wrapper.

Next work covers passwordless login, scoped permissions and persistent membership changes.
```
