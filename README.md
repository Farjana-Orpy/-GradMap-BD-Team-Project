# GradMap Bangladesh

**Explore graduate programmes. Understand requirements. Plan your next step.**

[**Live Website**](https://gradmap-bd.farzanaorpy28.workers.dev) · [**Private production repository**](https://github.com/Farjana-Orpy/GradMap-BD) · [**Latest collected data**](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/tree/gradmap-updates/data-collection)

GradMap Bangladesh is a graduate study guidance platform for students exploring **Master’s and PhD opportunities abroad**. It brings programme information, official admission links, and personalised discovery tools into one place.

## What it offers

- **Explore programmes** — Search and filter graduate study options by university, country, and field.
- **Check requirements** — View collected admission details with links to official university sources.
- **Find relevant matches** — Discover programmes based on your academic background and interests.
- **Explore research matches** — Find related PhD research areas and indexed faculty profiles.
- **Plan applications** — Save programmes and track application steps and deadlines.

## University data and research updates

**You are viewing the research-update branch.** Open the [data collection report](data-collection/README.md) to see the detailed university-by-university status and the original verified data packages.

| Coverage | Original shared main | Latest verified collection |
| --- | ---: | ---: |
| Countries | 3 | 4 |
| Universities | 15 | 20 |
| Programme/application-route records | 3,064 | 4,674 |
| Faculty research profiles | 76 | 2,600 |

The original shared main baseline covers Germany, the United States and Canada. The latest private production-main catalogue also covers the United Kingdom. Its exact catalogue files, university-by-university comparison and successful data validation are preserved in the [gradmap-updates data collection](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/tree/gradmap-updates/data-collection). Five Australian universities and 25 proposed routes are stored there separately as pending publication, not included in the verified published totals.

### Team branches

| Branch | Responsibility |
| --- | --- |
| `main` | Integrated coursework baseline |
| [`farjana/student-features`](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/tree/farjana/student-features) | Profile, smart question flow, readiness and requirement discovery |
| [`soni/backend-features`](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/tree/soni/backend-features) | Programme data, eligibility, programme and supervisor matching, source verification |
| [`gradmap-updates`](https://github.com/Farjana-Orpy/-GradMap-BD-Team-Project/tree/gradmap-updates) | Collected data, updated university records, pending research and automated validation |

New data is validated automatically on the update branch. Reviewed data must be merged through the private production repository's existing deployment process before it can change the live website. Direct automatic deployment from this shared repository is not yet connected.

See [team responsibilities](docs/TEAM_MODULE_OWNERSHIP.md).

University admission policies may change. Always confirm current details using the linked official sources.

## Technology

JavaScript · HTML/CSS · Node.js · Cloudflare Workers · Cloudflare D1

## Repository guide

| Location | Contents |
| --- | --- |
| [`cloudflare/`](cloudflare/) | Hosted application, Worker API, and D1 integration |
| [`data/`](data/) | University and programme datasets |
| [`public/`](public/) | Web interface assets |
| [`tests/`](tests/) | Application tests |
| [`docs/`](docs/) | Supporting project documentation |

For technical setup, see [Developer Setup](DEVELOPER_SETUP.md) and [Cloudflare Deployment](CLOUDFLARE_DEPLOYMENT_README.md).

---

*GradMap Bangladesh — making graduate study exploration simpler.*
