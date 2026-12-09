# GradMap BD — Module ownership
Aligned 9 December 2026 with the supplied **GradMap BD Project Proposal, Section 11 (Team Work)**, for CSE 323 / Project 300. This is prospective module ownership, not a claim of authorship of earlier code. Existing commits and pull requests remain the evidence of actual contributions.

## Farjana Zaman Orpy — Student readiness and requirement discovery
Working branch: `farjana/student-features`.

| Proposal module | Current shared code / relevant sections |
| --- | --- |
| Student profile and initial goal | `public/app.js` and `cloudflare/public/app.js` — profile, dashboard and goal-related UI; profile handling in `server.js` and `cloudflare/src/index.mjs` |
| Smart question flow and Master's/PhD guidance | Guide and profile UI sections of both app.js files; account helper and form presentation where needed |
| Readiness and gap analysis (What Am I Missing?) | Student guidance, readiness and preparation sections of both app.js files; profile-based preparation logic |
| Requirement discovery and next steps | Requirement presentation, student-facing guidance and readiness views |
| Student-focused testing | `tests/profile_form_regression.test.js`, `tests/profile_cache_v46.test.js`, relevant UI and account-form tests |

## Soni Rani Nath — Programme data, eligibility, matching and verification
Working branch: `soni/backend-features` (existing historical branch name; scope includes frontend matching views).

| Proposal module | Current shared code / relevant sections |
| --- | --- |
| Verified programme and faculty data | `data/`, `cloudflare/public/data/`, data-import scripts in `tools/` |
| Eligibility checking and programme matching | `match_rules.js`, `cloudflare/public/match_rules.js`, programme search/eligibility views and corresponding API sections |
| Supervisor and research matching | `faculty_match_rules.js`, `cloudflare/public/faculty_match_rules.js`, supervisor search UI and API sections |
| Source verification and Bangladesh-related evidence | Programme/faculty records, official source fields, verification dates and admin data-management sections |
| Matching and data tests | `tests/faculty_matching.test.js`, `tests/relevance.test.js`, relevant matching and integration tests |

## Shared responsibilities
Both members collaborate on authentication, common UI and API infrastructure, database schema, saved programmes, comparison, personal roadmap, application tracker, integration, testing, research evaluation, final report and presentation. Both may edit common files such as app.js, server.js, Worker index.mjs and styles.css within their assigned module; do not delete dependencies to separate branches. Review overlapping changes together. The proposal describes intended features; it does not establish that all planned features have already been implemented.

## Repository branches
- `main`: integrated course project.
- `farjana/student-features`: Farjana's student profile, smart flow, readiness and requirement discovery work.
- `soni/backend-features`: Soni's programme data, eligibility, programme/supervisor matching and verification work.
- `gradmap-updates`: consolidated synchronization from the separate private production repository, not a personal contribution branch.

Start from current main, keep changes focused by module, test, open a pull request toward main, and preserve genuine contributor history. Existing test filenames and historical PRs do not change authorship when future responsibility changes.

## Code locations in the prepared updated version
After the full production snapshot is synchronized, Soni's work also includes the catalogue and programme search modules under `lib/`, `cloudflare/public/programme-search.js`, `cloudflare/public/supervisor-search.js`, and `cloudflare/src/requirement-coverage.mjs` (data coverage). Farjana's profile persistence and student-facing UI work may also involve `lib/account-repository.js` and profile API sections. These additional paths describe the newer version, not a claim that they are already present on shared main.
