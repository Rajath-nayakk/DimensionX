# Deployment & Operations Guide (Cloudflare Pages + D1 Free Tier)

## Live Production Deployment

- **Pages Project Name**: `dimensionx`
- **Public Production URL**: `https://dimensionx-2uu.pages.dev`
- **D1 Database**: `dimensionx-analytics` (`1ea41b6a-5207-46a3-8a8f-195b2e415c39`, region `APAC`)
- **Cloudflare Account ID**: `e91f5b7c775ee6d2232aa725930f0282`

## Initial Production Setup / Reference Commands

```bash
npx wrangler login
npx wrangler d1 create dimensionx-analytics
# Copy the returned database_id into wrangler.toml
npm run cf:migrate:remote
npm run build
npx wrangler pages project create dimensionx --production-branch=main
npx wrangler pages deploy dist --project-name=dimensionx
```

Set secrets as documented in [ADMIN_SETUP.md](ADMIN_SETUP.md).

## Free-Tier Quota Monitoring & Resilience

- Cloudflare Pages Free Tier: unlimited static requests; 100,000 Workers/Functions requests/day.
- Cloudflare D1 Free Tier: 5M row reads/day, 100K row writes/day, 5 GB storage.
- Client analytics failures (`try/catch` in `src/services/analyticsClient.ts`) are silent and **never** interrupt measurement tools or local IndexedDB saves.

## Rollback Procedure

1. List recent Cloudflare Pages deployments:
   ```bash
   npx wrangler pages deployment list --project-name=dimensionx
   ```
2. Roll back in Cloudflare Dashboard (**Workers & Pages → dimensionx → Deployments → Rollback to this deployment**), or check out the previous Git commit and run:
   ```bash
   git checkout <good-commit-sha>
   npm ci && npm run build
   npx wrangler pages deploy dist --project-name=dimensionx
   ```
