# GradMap BD — Developer handover and expansion guide

## Start and test

- Requires Node.js 22.13+ (tested under Node.js 22.16). No packages to install.
- Windows: run `START_WINDOWS.bat`. All systems: `npm start` or `node server.js`.
- Open `http://localhost:8145` when started with `START_WEBSITE_WINDOWS.bat` or `START_MAC_LINUX.sh` (direct `npm start` defaults to port 8080).
- `npm test` checks API and persistence; source data is not modified.
- Browser-only review: double-click `OPEN_PREVIEW.html` in Chrome/Edge. That file is not a secure-account deployment.

## How to demonstrate the complete student flow

1. Create a student account with a **test** email and unique password.
2. Open **My profile** and enter a relevant academic field, such as CSE; add interests and Germany/USA/Canada preferences.
3. Open **My matches**; show that results correspond to the academic field, rather than simply listing all programmes.
4. Open **Explore programmes**, choose Canada and McGill or Waterloo, then select a degree and open a programme.
5. Show the academic requirements, English tests, documents, fees, funding and programme-specific deadlines actually recorded; open a linked university page.
6. Mark one requirement group **In progress** or **Done** and reload to show the state persists for this account.
7. Save the programme and show it in **Saved programmes**, then use **Compare options**.
8. Track the programme in **Applications**, change its stage, and save application notes.
9. Open **My roadmap** and tick tasks; visit **Deadlines** and **Notifications** for programmes with specific exact dates.
10. Open **Supervisors** to show saved research-programme supervision guidance and official faculty links.
11. Sign out and in to demonstrate persistent user-specific data.

Note: only browser preview uses localStorage; the running server's accounts/progress are stored in SQLite.

## Normalised programme import format

Save a JSON file, for example `new_university_batch.json`:

```json
{
  "programmes": [
    {
      "id": "EXAMPLE-UNIVERSITY-MSC-CSE",
      "name": "Computer Science — MSc",
      "university": "Example University",
      "country": "UK",
      "degree": "Master's",
      "degreeLabel": "MSc",
      "school": "School of Computing",
      "sections": [
        {"title": "Academic qualifications", "text": "A relevant honours bachelor's degree according to its official entry criteria."},
        {"title": "Required application documents", "text": "Transcripts and a statement of purpose, if published by the programme."}
      ],
      "sources": ["https://www.example.edu/graduate/programme"],
      "deadlines": [{"date": "2027-01-15", "label": "Fall 2027 application deadline"}]
    }
  ]
}
```

**This is a format example, not a real university listing.** Replace every value with verified official-source data. Omit unpublished data and avoid inventing dates. A date under `deadlines` must be an explicitly sourced YYYY-MM-DD date for the correct cycle. Source URLs must use HTTPS.

## How to add 5 UK and 5 Australian universities later

1. Keep the original research archives and prepare student-facing normalized JSON records, retaining stable IDs for each programme.
2. Set `ADMIN_EMAIL` in the environment **before** registering a new administrator account. On Windows Command Prompt: `set ADMIN_EMAIL=your.admin@email.example` then `node server.js` from the project folder. Do not share this configuration in a public repository. Existing users are not automatically promoted.
3. Sign in as that admin, open **Admin data importer** from the lower sidebar.
4. Import batches of at most 500 records. Each batch is checked for IDs, country, degree, section structure and HTTPS sources.
5. Reload the site. University and country filters automatically include the new institutions; existing students retain their accounts, saved items and notes.
6. Run `npm test` and verify several new programme pages, source links, deadlines and matching outcomes before allowing students to see the new data.
7. Back up `storage/gradmap.sqlite` regularly. Imports are stored persistently in the `added_programmes` table and reloaded on restart.

## Teacher handover note

The course proposal names **React/Vite + Express + MongoDB Atlas**. The executable first build uses **vanilla JavaScript + Node HTTP + SQLite** so it can run locally without external credentials. This is a *functional implementation* with a *stack difference*. Do not claim MongoDB or React is connected unless you actually implement that integration. If the instructor requires the exact stack, budget an additional migration and regression-test milestone. The backend and normalized data model support such a migration.
