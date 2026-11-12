# GradMap BD — Cloudflare Worker project

This directory is the Cloudflare deployment root. Set the Cloudflare Workers Builds **Root directory** to `cloudflare`.

- `src/index.mjs`: Worker API and account backend.
- `public/`: website assets, static programme research and faculty profiles.
- `migrations/0001_initial_schema.sql`: D1 tables.
- `wrangler.jsonc`: Worker, static assets and D1 binding configuration.
- `tests/local-worker-smoke.mjs`: local D1-compatible smoke test.

Read `../CLOUDFLARE_DEPLOYMENT_README.md` for the deployment sequence. Replace the D1 ID placeholder and set the `SESSION_SECRET` Worker secret before allowing registration.
