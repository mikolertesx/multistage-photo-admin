# Slice 1b — Local `sst dev`

Claim labels are defined in `mission.md`. This file is the Slice 1b work. An agent implements this file and does not start a later slice. Where this file is silent, `mission.md`, `tech-stack.md`, and `roadmap.md` hold.

Slice 1 hosted the SPA. This slice changes the local loop so `pnpm dev` starts SST Live on the fixed stage `dev`. It lands before the project screen.

## Local loop

**Decision.** Root `package.json` script `dev` is `sst dev --stage dev`. `pnpm dev` starts that SST session. It does not ask for a pasted `VITE_API_URL`.

**Fact.** `sst dev` deploys or updates the stage, runs the Hono function Live, and starts the static site in dev mode. Live means AWS keeps the function URL, and a stub Lambda forwards each request to the Hono code on the machine that started `sst dev`. That local code still reads the real DynamoDB table and media bucket. `sst dev` does not deploy the CloudFront site. It starts Vite and passes `VITE_API_URL` from the static site `environment`.

**Fact.** `sst.aws.StaticSite` already has a `dev` default. The omitted `dev.command` is `npm run dev`, run from `path`. This workspace uses pnpm, so the default is the wrong command.

**Decision.** In `sst.config.ts`, on the existing `Web` static site, set `dev.command` to `pnpm dev`. Leave `dev.directory` unset, so SST runs that command from `apps/web`. Do not set `link`. Leave `VITE_APP_ENV` and `VITE_SITE_NAME` unset.

**Decision.** Do not set `dev: false` on the Hono function. Live stays the SST default for this testing stage.

**Decision.** The `dev` stage is a testing stage. This slice adds no root script whose job is to put the real Lambda back on `dev` after `sst dev` stops. A stopped Live session can leave the stub in AWS until a later `sst deploy`.

## Build helper

**Decision.** Delete `scripts/run-with-outputs.mjs`. Root `pnpm build` is `pnpm --filter web build`. SST deploy still builds the site with the web package script `pnpm build` and the `VITE_API_URL` from `sst.config.ts`.

**Decision.** `pnpm lint`, `pnpm test`, and `pnpm preview` stay as they are. Remove `pnpm openAPI`, `scripts/generate-openapi.mjs`, `api/openapi.json`, `apps/web/src/api`, `apps/web/src/projectsApi.ts`, and `apps/web/src/configureApiClient.ts`.

## Docs

**Decision.** `README.md` describes `pnpm dev` as `sst dev --stage dev`. It states that Terraform must already have published the SSM parameters, and that the command needs AWS credentials. Hosted deploys use `sst deploy`, which sets `VITE_API_URL` during the site build.

**Decision.** When the new local loop is in the tree, update the facts in `specs/tech-stack.md` and `.cursor/rules/repo-map.mdc` that still say root `pnpm dev` delegates to `web` or needs a pasted `VITE_API_URL`.

## Bounds

**Decision.** An agent that implements this slice does not run `sst dev`, `sst deploy`, or `sst remove`.

**Fact.** A person runs `pnpm dev` from the repo root, after `pnpm install`, with AWS credentials, and after Terraform has published the SSM parameters.

**Decision.** This slice does not add a project screen. It does not change the four routes. It does not add a bucket policy, a table, a queue, an account, or a domain. Terraform does not change.
