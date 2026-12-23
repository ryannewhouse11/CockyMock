# Case analysis handoff

The hosted pilot uses the React entry point in frontend/pilot. Build it with `pnpm build:pilot` in frontend. The root Docker build copies that build into Spring Boot. The browser-storage demo is excluded.

## Captain workflow

1. Use Import a PDF for the case packet, MRE or AMTA rules. Use a distinct release name for each revision. Searchable PDFs only, up to 32 MB and 600 pages. The browser reads the file locally. Check generated numbers, rows excluded as headers, and section breaks against the actual PDF. Start each witness on its first page. For a revision, match each section to its earlier identity even if its title changed.
2. Publishing makes this collection current for the active team. The original is stored privately in R2. The reviewed text, page and line mapping, annotations and drafts are in PostgreSQL. Immutable releases keep old citations accessible. A failed storage write rolls back publication. A database failure after storage can leave an unreferenced file.
3. In Compare, set up theory points and complaint elements, including parent points. Add categories, authorities and witness restrictions as needed. Link passages from the reader. Compare filters by perspective and witness. Print from the relevant view.
4. Personal annotations stay private. Submission shares a snapshot including point links and the side override. Passage connections stay private on submission. Captains review the submitted copy. Team comments are visible to team members. Questions are restricted to the author and captains.
5. Review Changes after each release. Only accept a match after checking the surrounding testimony. For ambiguous or edited text select a replacement manually. Private exam questions keep their old citations until their author changes them. Reconciliation creates another highlight and leaves the original untouched.

## Verification

Use the isolated PostgreSQL integration suite and both frontend builds. Test with fictional testimony only. The original PDF overlay matches complete spatial rows and measures character ranges in the PDF.js text layer. Unmatched passages stay in the formatted reader. The formatted reader stores exact character ranges. Verify physically printed citations before competition. Pilot exams cover private questions with a linked passage. Collaborative script editing, timing and tournament preparation are separate milestones.

Check storage with a fictional PDF in a dedicated test workspace before uploading licensed material. Never add team documents or production secrets to Git.

## Workspace update

Sign-in uses a single request, a 60-second resend countdown and a separate confirmation after opening a link. Home, Case room, Exams, Questions and Team use authenticated data. The first source is optional for drafting questions, captain setup and viewing the navigation. Dashboard collection rows open the appropriate upload form. Preserve the browser demo separately.

The hosted Docker build includes the original Block C and team photograph plus locally hosted Inter and Lora. Verify the signed-out page, onboarding, empty and populated dashboards, PDF download and the moved-citation path. The browser test used isolated fixtures and a local object store. No live member data was used in testing.

## Phase 2 validation · December 23, 2026

The isolated import test covered two consecutive case releases (193 and 215 pages), the 19-page evidence rules and the 99-page November rulebook. All 6,669 extracted numbered lines matched independent PDF extraction after normalization of spacing, punctuation and case. This check does not guarantee punctuation fidelity or coverage of unnumbered material. Review the original before relying on a citation. Confirm blank or image-only pages individually. There is no OCR.

The browser test opened all four originals, identified added and revised sections, retained an earlier citation after a change and checked the reader and dashboard at 320, 390 and 1280 pixels. The backend tests use separate fictional captain and member sessions and cover private drafts, questions and revoked memberships.

Production checks one immutable blank PDF outside the team namespace at startup. Read storageCheck on the existing health response. A new installation should report Write and read verified. Later starts may report Existing probe verified. Database health is independent. A mismatch or unavailable storage requires investigation before publishing materials. Health requests never initiate storage operations.
