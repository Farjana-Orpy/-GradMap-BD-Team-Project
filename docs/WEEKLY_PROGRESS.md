# Weekly Team Progress — GradMap BD

## Week of 11 November 2026

### Farjana Zaman Orpy — Frontend and matching
- **Responsibility:** Student interface, academic-background programme matching, supervisor matching and related tests.
- **Actual new contribution:** Added `tests/farjana_matching_boundaries.test.js` with four regression tests: degree/country filters, no inferred academic background, law programme exclusion and faculty university filtering.
- **Verification:** Four additional tests passed locally against the original V4.6 package. All 18 original tests also passed locally; together that is 22 passing tests.
- **Branch:** `farjana/student-features`; pull request #1.
- **Next task:** Review the PR, validate a fresh complete checkout, and continue genuine frontend/matching improvements.

### Soni Rani Nath — Backend and data
- **Responsibility:** `server.js`, university data, saved programmes, deadline tracking and integration testing.
- **Current status:** `soni/backend-features` branch created. No Soni-authored code contribution recorded yet.
- **Next task:** Accept the GitHub collaborator invitation and start a real backend change on her own GitHub account.

## Repository baseline status
- The original V4.6 application source, matching code and tests were transferred directly to this temporary repository.
- The original `data/programmes.json` was checksum verified and reconstructed on GitHub (SHA: `8d8a51c5f652e8e0d84111a6785eb752aee322a8`).
- Some supplementary ZIP materials, notably `OPEN_PREVIEW.html`, the large UI Design PDF, and historical version reports, have not yet been transferred. Do not describe the GitHub checkout as a complete byte-for-byte ZIP copy until that is resolved.
- The original personal `GradMap-BD` repository remains separate and unchanged.

## Evidence
- [Farjana's pull request #1](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/pull/1)
- [Dataset verification workflow](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/actions/runs/42972403046)
