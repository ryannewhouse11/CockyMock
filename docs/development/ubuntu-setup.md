# Ubuntu setup checks

Checked December 23, 2026 on Ubuntu 26.04.1 LTS. Git 2.53.0, Node 22.22.1, pnpm 10.34.10 and Docker Compose 2.40.3 are installed. The Java build uses JDK 21 and the Maven Wrapper.

From frontend, both `pnpm exec tsc --noEmit` and `pnpm build` passed. From backend, `./mvnw -o -Dtest=SecurityTest test` passed both tests. Earlier local Maven reports show six passing integration tests on December 18. Run `./mvnw clean verify` with Docker to repeat the full suite.

Before closing issue #3, confirm authenticated GitHub access, the Docker daemon, IDE and DBeaver setup, frozen-lockfile installation and the running dashboard. Keep the Spring application review separate from workstation setup.
