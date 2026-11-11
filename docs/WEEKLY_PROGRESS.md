# Weekly Team Progress — GradMap BD

## Week of 11 November 2026

### Farjana Zaman Orpy — Frontend and matching
- **Responsibility:** Student interface, academic-background programme matching, supervisor matching and related testing.
- **Actual new contribution:** Added `tests/farjana_matching_boundaries.test.js`, with four regression tests: degree/country filters, no inferred academic background, law programme exclusion, and faculty university filtering.
- **Verification:** Four added tests passed against the unchanged original V4.6 ZIP locally on 11 November 2026; the original 18 tests also passed separately.
- **Branch:** `farjana/student-features`.
- **Next task:** Transfer missing original V4.6 baseline assets, then run the full test suite in the GitHub checkout; review pull request before merging.

### Soni Rani Nath — Backend and data
- **Responsibility:** `server.js`, university datasets, saved programmes, deadlines, and backend tests.
- **Current status:** Branch `soni/backend-features` created. No Soni-authored code contribution recorded yet.
- **Next task:** Accept GitHub repository invitation and make a real independently tested backend contribution.

## Upload integrity
The new GitHub repository does **not yet contain every file** from the V4.6 ZIP. In particular, the large `data/programmes.json` dataset and PDF reference assets are not yet transferred. Do not describe the repository as fully runnable from a fresh clone until those files are present and tested.
