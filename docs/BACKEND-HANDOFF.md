# CockyMock backend handoff

## Run the frontend

Use Node 22.12+ and pnpm. Run `pnpm install --frozen-lockfile`, then `pnpm dev`. Run `pnpm exec tsc --noEmit` and `pnpm build` before deployment. The production static files are written to dist/. Serve the app at the site root so /assets/ resolves correctly.

## Integration boundary

The React client currently uses browser storage, sample accounts and fictional case data. The profile switch is a development aid. A hosted static build alone does not share team data between devices. Replace browser-backed reads and mutations in src/App.tsx with authenticated API calls. Return server-assigned IDs and timestamps. Existing sample data uses names and document titles as keys in several places; use immutable user, document, event and case IDs when integrating.

## Backend work in dependency order

| Service | What to build | Completion check |
|---|---|---|
| Identity and membership | UofSC-only onboarding, invited membership, verified identity, session expiry and sign-out. Bootstrap the first captain. Only captains add/remove members. Resolve role and team on the server. | A removed member loses access to the workspace and packet downloads. Test with two independent accounts. |
| Case workspace | Team, season, case type, sides, claims/charges, ordered prongs, theory and theme records. Provide team reads and captain-only writes. | A criminal case keeps each charge's elements separate. A team member receives 403 on a direct edit request. |
| Packet storage | Private object storage plus file metadata, revisions, size/type validation and authorized short-lived downloads. Associate each file with a team and case. | A captain uploads a PDF; a member can read it from another device. A user outside the team cannot download it. |
| Roster and lineups | Trial responsibilities by side, round, witness and performer. Store cross writers, performance roles and document editors explicitly. | Changing the next round's attorney preserves past lineups. Removing a member preserves draft and submission history. |
| Attorney and witness documents | CRUD, editor assignments, packet citations, captain comments, revision history and conflicting-edit detection. Cover pretrial, opening, direct, cross, closing and witness prep. | All teammates can read. Assigned authors and captains can edit. A stale save preserves the other editor's changes. |
| Calendar and agendas | Event types, timezone, start/end, venue, building, room, practice segments and event-specific links. Store tournaments with child rounds, opponents, witness calls, lineup and debrief. Allow unknown room/opponent. | Rescheduling a practice updates dashboard, calendar and agenda while keeping assignment deadlines intact. |
| Required work | Assignment definitions and one assignee row per member; optional event and work-item links; due timestamp, submission, review and per-member status. Derive overdue from server time. | Two members receive the same task; one submits and is reviewed independently. Repeated submit requests do not create duplicate attempts. |
| Practice and quizzes | Captain-authored question sets, answer options, keys, assignees and deadlines. Store versioned attempts for case law, objections and quizzes, with per-question responses, objective scoring, manual grades and feedback. | A member submits without receiving the answer key in the client payload. Captains review actual responses. Editing a quiz preserves the submitted version. |
| Dashboard queries | Return upcoming events, due work, assigned documents and outstanding reviews scoped to the authenticated member or captain. | Captain changes appear in a member's workspace without changing browsers or re-entering data. |

## Suggested API surface

- GET /me and /teams/:teamId/workspace for identity, permissions and dashboard.
- GET/POST /teams/:teamId/members; PATCH/DELETE /teams/:teamId/members/:id.
- Case-scoped endpoints for materials, claims, prongs, strategy, witnesses and documents.
- POST /documents/:id/revisions with a base revision; POST /documents/:id/comments.
- CRUD on events, practice segments, tournament rounds and round lineups.
- POST /assignments with assignee IDs; POST /assignment-recipients/:id/submissions and /reviews.
- CRUD on quizzes and exercises; POST /quizzes/:id/attempts; POST /attempts/:id/feedback.
- Return validation errors by field, 403 for unauthorized writes, and a conflict response for stale versions.

## Before launching with the team

Replace the role switch and sample sign-in with real sessions. Replace static tournament lineups, example packet pages, and sample witness/cross-matrix content with API records. Connect invitation delivery and password recovery if using password-based accounts. Replace local packet downloads with private storage. Finish the production flows for assigning several members at once, per-round lineup edits, selecting specific practice agendas, quiz grading/retakes, and editing role assignments by ID. Confirm whether members may see each other's practice answers; the proposed default is individual access plus captain review. Test keyboard and mobile flows, failed saves, permission changes, backups and restore before adding live team data.
