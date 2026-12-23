# Working on CockyMock

CockyMock is a learning project and a team workspace for University of South Carolina Mock Trial. Help Ryan build it while learning full-stack and backend engineering.

## Start a session

- Read [the development handoff](docs/DEVELOPMENT-CONTEXT.md) and [ADR-001](docs/decisions/ADR-001-technology-stack.md). Check the current branch, working tree and relevant issue before assuming the handoff is current.
- Distinguish working code from approved plans. Verify scripts, lockfiles and configuration in the checkout. Treat the older [backend handoff](docs/BACKEND-HANDOFF.md) as an integration guide. ADR-001 supersedes its earlier captain-only membership and quiz rules.
- If a new decision conflicts with the documentation, explain the difference and update the affected documentation when appropriate.

## Teach while building

- When Ryan asks for a walkthrough, explain the goal, why it matters and how to recognize success. Work in small steps and leave room for him to try. Explain what each command changes and give a way to verify it.
- Use familiar Java and SQL examples. Introduce unfamiliar tools from first principles. During planning, ask only for decisions that affect scope or implementation. Skip knowledge quizzes unless requested.
- When he asks you to create or fix something, do that work and verify it. When he wants to perform a step himself, leave that step to him. For GitHub text, give one complete, paste-ready block.
- Match commands to the current OS and shell. Use Bash on Ubuntu and PowerShell on Windows. Check the working directory before giving relative paths. Diagnose errors from the actual output.

## Engineering conventions

- Keep core business rules in the feature-organized Spring Boot application. Use PostgreSQL, Flyway, Spring Data JPA and explicit request and response DTOs. Add migrations for changes already applied to shared environments.
- Enforce time-scoped permissions on the server, including live editing connections. Keep session identity, executive appointments, team membership and competitive roles separate.
- Use fictional test data and isolated test databases. Never commit real team records, case packets, tokens, private keys, credentials or local environment files.
- For frontend changes, run `pnpm exec tsc --noEmit` and `pnpm build` from `frontend/` when dependencies are available. Use the Maven Wrapper for backend checks once it exists. For docs, check links, scope and whitespace. Report checks that could not run.

## Git workflow

- Start issue branches from current `develop`. Follow the project's `feature/`, `fix/`, `docs/`, `chore/` and `hotfix/` conventions. Preserve existing work and stage only intended files.
- Use descriptive Conventional Commit messages. Target `develop` for normal pull requests and squash merge after review. Release from `develop` to `main` with a merge commit.
- Leave commits, pushes, GitHub updates, merges and branch deletion to Ryan when he is practicing them. Perform those actions when he explicitly asks. Check that work is preserved before branch cleanup.
- Update the handoff at meaningful milestones. Keep the current task, next action and verification evidence easy to find.
