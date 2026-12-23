# CockyMock development handoff

**Updated December 23, 2026** · Sprint 1 — Backend Foundations · [GitHub project](https://github.com/users/ryannewhouse11/projects/2)

## Resume here on Ubuntu

Spring Boot and the first migration are prepared for `feature/spring-backend`. See the [backend guide](../backend/README.md) and [Ubuntu checks](development/ubuntu-setup.md). Verify the branch and GitHub state before publishing. Keep [Ubuntu issue #3](https://github.com/ryannewhouse11/CockyMock/issues/3) separate from the backend pull request.

**Sprint 1 priority** — Walk through case analysis with Ryan before coding the feature. Confirm how he records a fact, finds its source again, uses it in preparation and controls visibility. Use fictional examples in the repository. The existing Case room has no dedicated analysis tool. Authentication, scoped authorization, persistent membership writes and frontend integration are still open.

## Original Ubuntu handoff (December 14)

Start by checking the Ubuntu release, processor architecture, free disk space, network and Git availability. Explain these read-only commands in Bash before moving on.

```bash
cat /etc/os-release
uname -m
df -h "$HOME"
git --version
```

Configure Git identity and GitHub access on Ubuntu. Clone the private repository into the Linux home directory using an authenticated method. GitHub defaults to `main`. Switch to `develop` to pick up the merged Sprint 1 work. If a checkout already exists, inspect it before cloning again.

```bash
git clone --branch develop https://github.com/ryannewhouse11/CockyMock.git
cd CockyMock
git status --short --branch
git log -1 --oneline
```

These files travel with Git. A new chat may need this prompt after the repository is open.

> Read AGENTS.md, docs/DEVELOPMENT-CONTEXT.md and ADR-001. Continue Sprint 1, Issue #3 on Ubuntu. Check what is already installed, then teach me one step at a time. Let me run the commands and explain my output before we move on.

## Where we stopped

- [Issue #1](https://github.com/ryannewhouse11/CockyMock/issues/1) is complete. [PR #2](https://github.com/ryannewhouse11/CockyMock/pull/2) merged the README and architecture record into `develop` as `86f5313`. The old feature branch was cleaned up. This handoff was prepared afterward on `docs/ubuntu-handoff`.
- The [README](../README.md) describes project scope. [ADR-001](decisions/ADR-001-technology-stack.md) records the approved stack, alternatives, permissions and workflows. [BACKEND-HANDOFF.md](BACKEND-HANDOFF.md) identifies frontend integration points. Use ADR-001 for updated executive authority and term rules.
- The existing React client uses browser storage, demo accounts and fictional cases. Browser data and local tool installations do not transfer through Git. The backend is a placeholder. Database integration, real authentication, CI and live editing remain planned.

## Issue #3 walkthrough

1. Verify Git access and a clean checkout on `develop`. Start a dedicated setup branch before changing repository files.
2. Select a compatible JDK for the intended Spring Boot release. Verify `java` and `javac` and use that JDK in IntelliJ IDEA. The Maven Wrapper arrives with backend initialization.
3. Set up VS Code, Node.js and pnpm. Check [package.json](../frontend/package.json) and [the lockfile](../frontend/pnpm-lock.yaml) before choosing versions. The existing handoff specifies Node 22.12 or newer.
4. Verify Docker Engine with a disposable hello-world container and check the Compose plugin. Launch DBeaver Community and verify PostgreSQL support. Defer cloud provisioning.
5. From `frontend/`, run `pnpm install --frozen-lockfile`, `pnpm exec tsc --noEmit`, `pnpm build`, then `pnpm dev`. Open the URL Vite reports and check the demo dashboard. Record any pre-existing failures separately.
6. Document tested versions and results in `docs/development/ubuntu-setup.md`. Review the diff for secrets and generated files. Open a pull request into `develop` and verify the merged guide before closing #3.

Keep partitions, Windows and macOS configuration, production deployment, provisioning and application generation outside this issue.

## Learning context

Ryan is strongest in Java. He has written SQL directly in PHP, used MySQL and phpMyAdmin, and used some JUnit in a UofSC software engineering project. Introduce Ubuntu, Docker, ORM and GitHub Actions from the beginning. Explain tradeoffs and leave implementation exercises to him during walkthroughs. His goals include full-stack engineering, backend engineering and eventually AI/ML.

The primary laptop dual-boots Windows and Ubuntu on separate SSDs. It has an Intel Core Ultra 9 386H, 32 GB RAM, an RTX 5080 Laptop GPU with 16 GB VRAM and a 1 TB Ubuntu SSD. A secondary M2 Pro MacBook has 16 GB memory. The app requires no GPU-specific setup. Use shared development data and separate OS-native clones.

## Product and engineering reference

- **Scope.** UofSC first, up to 24 simultaneous participants. Support regular practice, scrimmages, tournaments, schedules and attendance. Cover civil and criminal cases, prongs, packet revisions, objections, case law, assignments, quizzes and reviews.
- **Authority.** A permanent technical administrator and outgoing president can appoint the next president. The president appoints other officers. Executives serve by academic year and manage teams, captains and organization events. Captains and rosters reset each semester. Only captains control their team's practices, trial roles, theories and themes. Keep authorized historical access read-only.
- **Documents.** Teammates can view and comment. Assigned attorneys and witnesses can edit questions and answers. Captains manage team document access. Support live coediting, suggestions and revisions for directs, crosses, openings, closings and pretrial work. Reevaluate permissions on open connections.
- **Architecture.** React, TypeScript, Vite, pnpm and Tailwind CSS. Java and Spring Boot modular monolith, Maven, REST under `/api/v1`, OpenAPI, DTOs, validation and Problem Details. PostgreSQL with Hibernate, Spring Data JPA, custom SQL and Flyway. A separate Node.js service uses Hocuspocus, Yjs and WebSockets with Tiptap.
- **Identity and storage.** Invitation-only university email verification, seven-day invitations, passwordless magic links, 24-hour server sessions and Spring Security. Resend for email, transactional outbox for retries, private R2 for files. Recover deleted documents, quizzes and assignments for 30 days with scoped authority.
- **Delivery.** Neon for shared development, isolated Testcontainers for testing, independent production data. Render hosting and manual releases initially. GitHub Actions for planned CI. Aim for zero additional development spend and roughly $10–20 monthly production cost. Measure both services before deployment.

## After workstation setup

Plan Spring Boot initialization and the Maven Wrapper, relational schema design, PostgreSQL connectivity and Flyway, then identity, membership and permission tests. Connect the React client incrementally. Use hybrid TDD with JUnit, Mockito, Spring Boot Test, MockMvc, Spring Security Test and Testcontainers. Add Vitest, React Testing Library and Playwright for browser workflows. Verify scope against the project board before opening more issues.

### December 23 · Original pages and competition printing

PDF import and highlights share row ordering. Check printed line numbers, repeated testimony, edited lines and multi-page selections when changing extraction. Examination printouts use Letter pages with page numbers in browsers that support CSS margin boxes. Check Full, Witness and Questions only separately. Physical printer verification remains open.

### December 23 · Workspace design

The hosted workspace uses frontend/src/pilot and its build:pilot script. The original prototype remains a visual reference. The home photo, schedule and assignments now use the signed-in workspace. Search current sections and jump to testimony through the magnifying glass or Ctrl/Command K. The account menu holds team switching and sign-out. In Case room, open Add material to import a PDF or enter numbered text. In Writing, use More filters for theory and side filters and expand each question’s preparation notes as needed.

Use fictional browser fixtures at 320, 390, 820, 1024 and 1280 pixels. Recheck the witness and questions-only printouts whenever changing per-question controls. The next review covers team management.

### December 23 · Case room and examinations

Case room opens a current witness with a personal highlight first, then one with team evidence, then the first current section. Direct citations and newly published sections still open their own source. Captains add complaint elements and theories in their own tabs. Select testimony, choose a category and use Link to connect it to a point as Supports, Challenges or Context. Existing highlights have the same action under Link evidence. A link opens the point across witnesses. Its citation returns to the selected lines. Overview summarizes visible highlights by section and Compare counts evidence for the selected point. On phones, use Filters to narrow the list.

In Exams → Writing, select a question and open Case analysis. Linked shows its current citation. Choose a relationship to see evidence across witnesses. Inserting a quote appends the text and attaches the citation. Existing citations require confirmation before replacement. Historical citations stay in the revision review flow.

Verification uses the regular and hosted frontend builds, TypeScript and isolated fictional browser checks. Recheck reader links in both directions, sidebar filters, narrow screens and the three print layouts when editing this flow. Physical printer verification remains open.

### December 23 · Direct and cross editors

Exams opens the Plaintiff and Defense lists. Direct shows a continuous script with numbered sections, questions and italic expected answers. Select a question to link a highlight in Case analysis or attach a specific passage from the Affidavit tab. Highlights default to the current witness. Searching includes other witnesses. Phones open the panel inline. Rehearse opens presentation mode. Cross places the affidavit beside collapsible pockets. Click a line number, Shift-click an end line or select text, then link it to the active question or draft another. Drag a handle or use its arrow keys to change order.

Open full exam retains revision review, comments, timing, printing and captain controls. Private quick drafts remain under Other documents in Private. Earlier manuscripts still open from the lists. Flyway V7 adds the optional witness document ID. A new passage stores the source revision and character offsets independently of any personal annotations. Existing annotation links still work. Incomplete crosses can be saved. Approval requires a question and source on every row.

Recheck both editors with fictional sources, including an earlier release, a missing citation, shared revision approval, reordering, narrow screens and all three print layouts. The questions-only cross copy includes references. Witness copies omit sources. Physical printing remains unverified.

### December 23 · Examinations home

Choose Plaintiff or Defense, then Private or Team. The page opens in Private and keeps visibility when changing sides. Each list opens the selected revision directly. Counts use the latest saved version and exclude blank prompts. Both highlight IDs and source passages count as citations. The server returns totals without sending full scripts. A previously approved document shows In revision after an edit.

New direct and New cross inherit the selected side and visibility. Other witnesses lists current witnesses without an exam in that view. When a draft already exists, the form offers to open it or create another. Other documents includes openings, closings, pretrial, templates and archived documents of those types. Captains manage time budgets under Settings. Team templates are copied into independent drafts. Openings, closings and pretrial use a script area with optional section headings. Earlier answer text remains editable.

Verify with fictional personal and team drafts on both sides, including revision counts, assignments, duplicate choices, creating from a template, timing, search, narrow screens and the three exam print layouts.
