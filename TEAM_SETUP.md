# GradMap BD — Two-member team repository

This private coursework repository is separate from `Farjana-Orpy/GradMap-BD`, the production repository.

## Team responsibilities (proposal Section 11)
- **Farjana Zaman Orpy:** student profile, smart question flow, Master's/PhD guidance, readiness/gap assessment and requirement discovery. Branch: `farjana/student-features`.
- **Soni Rani Nath:** programme/faculty data, eligibility, programme matching, supervisor matching, source and evidence verification. Branch: `soni/backend-features` (existing branch name).
- **Both:** common integration, testing, research evaluation, report and presentation, plus cross-module roadmap and application tracking.

See [detailed module-to-code ownership](docs/TEAM_MODULE_OWNERSHIP.md).

## Branch workflow
- `main` is the integrated shared project.
- `gradmap-updates` is reserved for the consolidated synchronization of the latest private project.
- Each member works on their own branch and opens focused pull requests against main. Use the actual editor's identity, never invent contribution history. Shared files remain on both branches so the website is runnable.

## Baseline status
The earlier V4.6 core and programme dataset are on main. The later complete production snapshot has been prepared and tested but its full upload is still pending; do not claim that the shared repo is already synchronized.

## Working rules
Test each actual change, review before merging and sync member branches from main. Keep credentials, account databases, .env, passwords, node_modules and logs outside Git.
