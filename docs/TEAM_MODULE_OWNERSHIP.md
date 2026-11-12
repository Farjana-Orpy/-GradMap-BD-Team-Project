# GradMap Bangladesh — Team Responsibilities

This is the agreed module ownership plan for the course project, not evidence that each member originally authored all files in their area. Use actual commits and demonstrations to establish individual contributions.

## Farjana Zaman Orpy — Frontend and Student Experience
- Frontend design and user experience: `public/`.
- Student programme search and filters.
- Programme matching: `match_rules.js`.
- Supervisor and research matching: `faculty_match_rules.js`.
- Matching-related tests and student-facing guidance.

Working branch: `farjana/student-features`.

## Sony Rani Nath — Backend and Programme Data
- Backend server and APIs: `server.js`.
- University/programme database: `data/`.
- Data imports and validation: `tools/`.
- Saved programmes and deadline tracking.
- Backend and integration tests.

Working branch: `soni/backend-features`.

## Shared responsibilities
- Requirements, proposal, SRS, documentation, integration, final testing and teacher demonstration.
- The `main` branch contains the integrated runnable website. Each working branch may contain shared files as dependencies; ownership does not require removing them.
- Both students should make genuine commits in their own branches and submit pull requests for review. Do not manufacture contribution history.

## Teacher demonstration
Farjana: UI, filters, programme matching and research matching.
Sony: backend, data, saving/deadline functionality and tests.
Together: local setup, integration, and full website walkthrough.

## Verification
This document does not certify 100% coverage of the original V4.6 ZIP. Verify against the original archive before making that claim.
