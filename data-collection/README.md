# GradMap BD — collected data and update branch

This branch (`gradmap-updates`) is dedicated to university and supervisor research. It does not replace the Farjana and Soni working branches, and it does not by itself deploy the live website. The shared main branch retains the original integrated coursework version until changes are reviewed.

## Catalogue comparison

| Coverage | Shared baseline (7 Nov 2026) | Latest private main snapshot (2 Dec 2026) |
| --- | ---: | ---: |
| Countries | 3 | 4 |
| Universities | 15 | 20 |
| Programme records | 3,064 | 4,674 |
| Faculty profiles | 76 | 2,600 |

Five newly added UK universities; fourteen existing universities have changed detail/index files; Cornell's detail/index files are unchanged. The 1,610 net additional programme records include the 1,608 UK routes and net corrections/additions elsewhere. The latest source baseline is [private production main commit](https://github.com/Farjana-Orpy/GradMap-BD/commit/dedce85f61a6c4ea7770cb80b0ab8423fe67425e). The label “published snapshot” here means the production repository main baseline; actual deployed version must be checked separately.

| University | Country | Previous routes | Current routes | Status |
| --- | --- | ---: | ---: | --- |
| Cornell University | USA | 214 | 214 | existing — unchanged |
| Columbia University | USA | 539 | 539 | existing — updated |
| Harvard University | USA | 172 | 173 | existing — updated |
| McGill University | Canada | 353 | 353 | existing — updated |
| McMaster University | Canada | 141 | 141 | existing — updated |
| RWTH Aachen University | Germany | 99 | 99 | existing — updated |
| Simon Fraser University | Canada | 126 | 125 | existing — updated |
| Stanford University | USA | 156 | 157 | existing — updated |
| The University of Texas at Austin | USA | 302 | 303 | existing — updated |
| TU Dresden | Germany | 97 | 97 | existing — updated |
| University of Bonn | Germany | 151 | 151 | existing — updated |
| University of Göttingen | Germany | 143 | 143 | existing — updated |
| University of Hamburg | Germany | 134 | 134 | existing — updated |
| University of Toronto | Canada | 213 | 213 | existing — updated |
| University of Waterloo | Canada | 224 | 224 | existing — updated |
| Imperial College London | UK | 0 | 190 | new — added |
| King's College London | UK | 0 | 292 | new — added |
| University of Cambridge | UK | 0 | 339 | new — added |
| University of Edinburgh | UK | 0 | 438 | new — added |
| University of Oxford | UK | 0 | 349 | new — added |

## Full data, not just a report
[Published package index](published/package-index.json) lists exact SHA-256 checksums for 21 compressed packages. [Packages](published/packages/) contain all 20 university detail files, all 20 search indexes, the canonical manifest, ID lookup, and both identical faculty data copies. All 44 files preserve the original source bytes. Compression avoids oversized GitHub upload requests. No student-account data or credentials are included.

Run `python data-collection/verify.py` from the repository root to verify hashes, university counts, programme IDs, detail/index consistency, lookup and faculty copies. Run `python data-collection/verify.py --export staging-data` to reconstruct the complete original data files into a new staging folder.

## Newly collected, not yet published
[Australia candidate collection](pending/australia/) contains five universities and 25 new routes from [production PR #668](https://github.com/Farjana-Orpy/GradMap-BD/pull/668), closed without merge. These are isolated from the published packages: 5 routes each at Melbourne, Sydney, UNSW Sydney, Monash and Australian National University. Do not add them to the live counts until current-source review, catalogue reconciliation, tests and deployment succeed.

## Safe update workflow
1. Collect research from official university/faculty pages; retain source URLs and verification dates.
2. Put new or revised records in this update branch, keeping candidate data separate from the published snapshot.
3. GitHub Actions validates the data package on pushes to this branch (no deployment permissions).
4. Review the changes and reconcile the canonical university JSON, index, ID lookup, faculty files and manifest together.
5. Submit the verified canonical data changes to the private production repository as a PR; merge only after its normal tests and review. Its existing Cloudflare deployment integration is the release route.
6. Confirm the running website serves the new catalogue and the admin-only research history records the change. Do not assume a push to the shared repository is automatically a live deployment.

The shared-to-private automated release connection is not installed; it would require separately approved repository-scoped credentials/integration. No paid service or new secret is introduced here.
