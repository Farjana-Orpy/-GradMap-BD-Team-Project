# GradMap BD — Cloudflare deployment (V4.6 / 15 universities)

This package keeps the original V4.6 local Node.js website at the repository root and adds a Cloudflare deployment project in `cloudflare/`.

## What is included

- 15 universities: Germany (5), USA (5), Canada (5)
- 3,064 programme/application-route records
- 76 indexed faculty research profiles for the PhD supervisor matcher
- Existing UI, programme matching rules, supervisor matching rules, programme detail pages and official-source links
- Cloudflare Worker API and D1 schema for accounts, profiles, saved programmes, applications, tasks, requirement progress and notifications
- Static data split by university. The Worker does not parse the full 14 MB programme archive on every request.
- Original local V4.6 website remains at the repository root and can still be started with `START_WEBSITE_WINDOWS.bat`.

## Important before deployment

1. Do not upload `storage/gradmap.sqlite`, passwords, `.env`, `.dev.vars`, or other personal data/secrets. The root and Cloudflare `.gitignore` files exclude these.
2. The local SQLite account database is not migrated to Cloudflare D1. The hosted website will have a new, shared D1 database; users create new hosted accounts on the public URL. Your local account remains on your laptop.
3. Cloudflare Worker project root directory is `cloudflare/`. The Worker name in `cloudflare/wrangler.jsonc` is `gradmap-bd`.
4. The D1 database ID placeholder in `cloudflare/wrangler.jsonc` must be replaced with the real ID from your Cloudflare account before the first deploy.
5. Add a Cloudflare Worker secret named `SESSION_SECRET` (at least 32 characters) before enabling registration. Do not put it in GitHub or in this ZIP. Optional variable `ADMIN_EMAIL` assigns admin-import access to the matching email address at registration.
6. The password verifier uses PBKDF2-SHA256 with 210,000 iterations. Cloudflare Workers Free has a 10 ms CPU limit per request; if account registration/login hits Error 1102, stop and check the Worker CPU plan before changing anything. Cloudflare Workers Paid starts at US$5/month and has a much higher CPU allowance. Do not weaken the password hashing iterations to bypass a limit.

## Deployment steps

### 1. Put the project in GitHub

- Use GitHub Desktop and your existing GitHub account.
- Add the extracted `GradMap_BD_Cloudflare_Deployment_15_Universities` folder to your private `GradMap-BD` repository (or create the private repository if it does not exist yet).
- Commit and push the complete project folder contents. Do not upload the ZIP file itself.
- Confirm that `cloudflare/`, `public/`, `data/`, `tests/`, `server.js`, and `README.md` are visible in the repository. Confirm that `storage/gradmap.sqlite`, `.env`, `.dev.vars`, and `node_modules/` are not present.

### 2. Create the Cloudflare D1 database

- Sign in to the same Cloudflare account used for MU Transit.
- Open **Workers & Pages → D1 SQL Database** (or **Storage & Databases → D1** in the current dashboard).
- Create a database named `gradmap-bd-db`.
- Copy its Database ID.
- In the GitHub repository, open `cloudflare/wrangler.jsonc` and replace `REPLACE_WITH_YOUR_D1_DATABASE_ID` with that exact Database ID. Commit and push the change.
- Open the new D1 database's **Console** tab. Copy all SQL from `cloudflare/migrations/0001_initial_schema.sql`, paste it into the Console, and execute it once. This creates the hosted account and student-data tables.

### 3. Connect the GitHub repository to a Cloudflare Worker

- In Cloudflare, open **Workers & Pages → Create application → Workers → Import a repository / GitHub**.
- Authorize the Cloudflare Workers and Pages GitHub App if asked, and select the private `GradMap-BD` repository.
- Set the project root directory to `cloudflare`.
- Set the Worker name to `gradmap-bd` (it must match `name` in `wrangler.jsonc`).
- Use `npm install` as the build/install command if Cloudflare asks for one.
- Use `npx wrangler deploy` as the deploy command.
- Select the `main` branch for production and save/deploy.
- Cloudflare will provide a `workers.dev` URL after a successful deployment. Keep this URL; it is the public GradMap BD website address.

### 4. Add the account security secret

- Open the deployed Worker → **Settings → Variables and Secrets**.
- Add a **Secret** named `SESSION_SECRET` with a randomly generated value of at least 32 characters.
- Do not share this value and do not commit it to GitHub.
- Optionally add a text variable named `ADMIN_EMAIL` with the email address that should receive the admin data-import role when that account is registered.
- Save. If Cloudflare requires a redeploy to apply the secret, redeploy the Worker.

### 5. Test the public website

Use the deployed `workers.dev` URL in Chrome. Test in this order:

1. Open the homepage and confirm the university directory loads.
2. Open Explore Programmes and search/filter across the 15 universities.
3. Open a programme and check its requirements and official links.
4. Create a new hosted account, sign in and save a profile.
5. Check My Matches and PhD Supervisor Matching.
6. Save a programme, add an application, update roadmap tasks and check the deadline tracker.
7. Sign out and sign back in.

Do not enter a real password until `SESSION_SECRET` is configured and HTTPS is active on the deployed `workers.dev` URL.

## How GitHub updates deploy

- Farjana and Soni each work in their own GitHub branch.
- Each member commits and pushes actual code changes to her branch.
- The other member reviews the pull request; merge approved changes into `main`.
- Cloudflare Workers Builds watches `main` and automatically builds/deploys after a push to that branch.
- Both laptops can use the same public website URL. Each laptop's local V4.6 server remains separate from the hosted website.

## Local validation of the Cloudflare Worker package

From the `cloudflare/` directory, run:

```bash
node tests/local-worker-smoke.mjs
```

This local smoke test uses Node's SQLite only as a test double for D1. The deployed Worker uses Cloudflare D1.
