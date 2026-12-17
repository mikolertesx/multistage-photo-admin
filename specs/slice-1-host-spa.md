# Slice 1 — Host the SPA

Claim labels are defined in `mission.md`. This file is the Slice 1 work. An agent implements this file and does not start a later slice. Where this file is silent, `mission.md`, `tech-stack.md`, and `roadmap.md` hold.

## Site

**Decision.** In `sst.config.ts`, after the Hono function, add one `sst.aws.StaticSite` named `Web` in the same `run()` and the same stage.

**Fact.** Vite reads `VITE_API_URL` while `vite build` runs and inlines it into the bundle. The browser does not ask SST for the URL later. SST waits for `hono.url` before it runs the site build.

**Decision.** `path` is `apps/web`. `build.command` is `pnpm build`. `build.output` is `dist`. That command is the web package script `tsc -b && vite build`.

**Decision.** `environment` contains one entry, `VITE_API_URL`, set to `hono.url`. Leave `VITE_APP_ENV` and `VITE_SITE_NAME` unset. Unset, `env.ts` keeps `dev` and `Multistage Admin`.

**Decision.** Do not set `domain`. The site URL is the CloudFront domain SST assigns. Return it as `siteUrl` beside the existing `honoUrl`.

**Decision.** Do not set `dev` or `link`. The site is not linked to the media bucket or the project table. Local `pnpm dev` stays as the README describes it.

## Page

**Decision.** In `apps/web/src/App.tsx`, replace `React app deployed with Terraform to S3 and CloudFront.` with `Hosted on CloudFront.`

**Decision.** When that sentence and the static site are in the tree, update the facts in `specs/tech-stack.md` that still say `App.tsx` names Terraform and that `sst.config.ts` creates no static site and no CloudFront.

## Deploy

**Decision.** An agent that implements this slice does not run `sst deploy`.

**Fact.** A person runs `sst deploy --stage <stage>` from the repo root, after `pnpm install`, with AWS credentials, and after Terraform has published the SSM parameters. The command prints `honoUrl` and `siteUrl`. `siteUrl` is the CloudFront URL of this site. A stage other than `production` is removed on teardown. `production` is retained and protected.

## Bounds

**Decision.** The site serves the Vite `dist` with SST's default static-site behavior. This slice adds no client router and no CloudFront error response.

**Decision.** This slice does not add a project screen. It does not change the four routes, `api/openapi.json`, or `apps/web/src/api`. It does not add a bucket policy, a table, a queue, or an account. Terraform does not gain a site bucket or a distribution.
