# Weekly Team Progress — GradMap BD

## Week of 11 November 2026

### Farjana Zaman Orpy — Frontend and matching
- **Responsibility:** Student interface, academic-background programme matching, supervisor matching and related tests.
- **Contribution:** Added `tests/farjana_matching_boundaries.test.js` with four boundary tests covering degree/country filters, no inferred academic background, law exclusion and faculty university filtering.
- **Verification:** All 22 combined project tests passed locally on the V4.6 package.
- **Evidence:** [PR #1 — merged](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/pull/1).
- **Next:** Review any failures in automatic GitHub checks and plan a meaningful frontend improvement.

### Soni Rani Nath — Backend and data
- **Responsibility:** `server.js`, university data, saved programmes, deadline tracking and backend tests.
- **Contribution:** Corrected the displayed Windows startup port in PR #2; added duplicate-save, invalid-ID and remove-save integration checks in `tests/integration.test.js`.
- **Verification:** Soni's changes combined with Farjana's tests passed all 22 tests locally on the V4.6 package.
- **Evidence:** [PR #2](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/pull/2) and [PR #3 — merged](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/pull/3).
- **Next:** Review automatic GitHub test results and continue a real backend task.

## Repository status
- Core V4.6 application source and the `data/programmes.json` university dataset are present.
- The dataset SHA is `8d8a51c5f652e8e0d84111a6785eb752aee322a8`.
- Additional original ZIP supporting files have **not** all been uploaded. Do not describe this checkout as a complete 60/60 ZIP reproduction.
- Automated CI: [GitHub Actions](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/actions).
- Personal `GradMap-BD` repository is separate and unchanged.
