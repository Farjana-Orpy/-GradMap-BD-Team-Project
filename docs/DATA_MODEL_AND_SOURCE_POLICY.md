# GradMap BD — website data and evidence policy

All programme records in `data/programmes.json` follow the same normalization:

- `id`: stable research-route identifier.
- `name`, `degree`, `degreeLabel`, `school`, `university`, `country`.
- `sections`: applicant-facing text grouped by published official requirements.
- `sources`: source URLs saved from university/department/graduate-admissions research.
- `deadlines`: only absolute dates with an explicit YYYY-MM-DD value from saved sources.
- `reviewed`, `dataOrigin`: internal snapshot provenance; not a student-facing certification badge.

For the initial release: **3,064 normalized routes across 15 university datasets** (Germany 624, USA 1,383, Canada 1,057). The term *route* can describe subprogrammes, tracks or application categories, not necessarily independent degrees.

On student pages, omit empty or unpublished fields, skip internal verification and audit labels, preserve substantive admission restrictions, and provide source links. Do not convert an unknown source field into a claim of exemption, admission eligibility or unavailable programme status. Archived research evidence does **not** itself prove every official page has been recently and exhaustively rechecked.

Programme matching in this build is intentionally topical/heuristic, **not** an admissions decision algorithm. Supervisor guidance must be related to the programme and supported by an official source. Avoid presenting archived funding as guaranteed new-cycle funding.

New university data must use the same schema. The admin importer uses stable IDs, duplicate updates on matching IDs and stored per-user application records; future UK/Australian records do not require a new website.
