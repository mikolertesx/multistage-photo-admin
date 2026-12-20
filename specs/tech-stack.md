# Tech stack

Claim labels are defined in `mission.md`. This file restates the stack and the HTTP contract so the roadmap can be implemented from `specs/` alone.

## Workspace

**Fact.** pnpm workspace. Node `>=18.18`, pnpm `>=9` (`packageManager` `pnpm@9.15.4`). `apps/web` is Vite and React 19. `apps/api` is Hono on an SST `4.17.2` function. `packages/eslint-config` and `packages/typescript-config` are shared config. Root scripts: `pnpm dev`, `pnpm build`, `pnpm test`, `pnpm openAPI`.

**Fact.** `apps/web/src/env.ts` reads `VITE_APP_ENV` (`dev` | `staging` | `prod`), `VITE_SITE_NAME`, and `VITE_API_URL`. `configureApiClient` strips a trailing slash from `VITE_API_URL` and sets it as the client base URL. `projectsApi.ts` re-exports `createProject`, `getFile`, `getProjectList`, and `putFile`.

**Fact.** Root `pnpm dev` is `sst dev --stage dev`. SST updates the `dev` stage, runs the Hono function Live, starts Vite from `apps/web` with `dev.command` `pnpm dev`, and passes `hono.url` as `VITE_API_URL`. Root `pnpm build` still runs `scripts/run-with-outputs.mjs` and needs `VITE_API_URL`.

**Fact.** `api/openapi.json` is the client contract. `pnpm openAPI` regenerates `apps/web/src/api`. Hand-written client setup stays outside that folder.

**Decision.** Do not hand-edit `apps/web/src/api`. The frozen contract below means this slice does not change `api/openapi.json` either.

## Terraform and SST

**Decision.** Terraform owns shared durable data. One state, no stages. It creates the media bucket, the project table, and the SSM parameters that publish their names. It does not create the Hono function, the function URL, or the SPA host.

**Decision.** SST owns per-stage app runtime. It deploys the Hono function. The SPA host, when added, is an SST static site in that same stage. A stage other than `production` is removed on teardown. `production` is retained and protected. SST reads the SSM parameters and links the existing bucket and table. It does not create the media bucket or the table.

## AWS

**Fact.** Region is `us-east-1`. Terraform root is `infra/main.tf`. State bucket `terraform-locks-1447`, key `global/multistage-photo-admin`. Run `terraform` from `infra/`. No workspaces, tfvars, or env stacks.

**Fact.** Terraform creates the media bucket `multistage-photo-admin-media-bucket` and the on-demand table `project-table-terraform-mikolertesx` (hash key `projectNameKey`, string, no GSIs). SSM parameters under `/multistage-photo-admin/` publish the bucket id, the table name, and the table ARN. SST reads those parameters and links the existing bucket and table to the Hono function. The link grants `s3:*` on the bucket and `dynamodb:*` on the table. `sst.config.ts` does not create either resource.

**Fact.** The Hono function is `sst.aws.Function` named `Hono`, handler `apps/api/src/index.handler`, with `url: true`. CORS is the SST default for that URL: every origin, method, and header. Presigned URLs are signed for `us-east-1`. The S3 client sets checksum calculation and validation to `WHEN_REQUIRED`, so an upload through a presigned URL does not have to send a checksum header.

**Fact.** The public-access block on the media bucket is off. `infra/main.tf` has no bucket policy. The comment above the block still mentions one.

**Decision.** Do not add a bucket policy, and do not turn the public-access block back on, while fixing that comment. The media bucket remains the photo store.

**Decision.** Extend project operations in the Hono route.

**Open.** Whether the public-access block stays off once the comment is fixed.

## Frozen contract

**Decision.** The first slice keeps this contract. Verbs, the single scan, the 15-minute presign, signing any key, and the two README strings stay as they are.

**Fact.** `GET /` returns `{ ok: true }`.

**Fact.** All four project operations are GET with query parameters, mounted at `/projects`.

- `GET /projects/create-project?project_name=` trims the name. The code is that name with every character outside Unicode letters, numbers, `_`, and `-` removed (`"My Project!"` becomes `MyProject`). An empty name or a code that is empty returns 400 `{ message }`. It puts `projects/{code}/README.md` with body `Inicio del proyecto`, then `projects/{code}/sources/README.md` with body `Aqui van los archivos`, then the item `{ projectNameKey: code, title: name }`. Success is 200 `{ message: "Ok" }`. A missing bucket or table name returns 500 `{ message: "Server error, please try later." }`.
- `GET /projects/get-project-list` runs one DynamoDB Scan and ignores `LastEvaluatedKey`. Body `{ projectList: [{ project_code_name, project_name }] }`. A missing table name returns 500 with the same message.
- `GET /projects/get-file?key=` and `GET /projects/put-file?key=` presign that key for `ExpiresIn` 900 seconds. The key is any non-empty string. Body `{ url }`. A missing key returns 400 `{ message }`. A missing bucket name returns 500 with the server-error message.

**Fact.** `App.tsx` logs `VITE_API_URL` and says `Hosted on CloudFront.` `sst.config.ts` creates an `sst.aws.StaticSite` named `Web` in the same `run()` as the Hono function, passes `hono.url` as `VITE_API_URL`, sets `dev.command` to `pnpm dev`, and returns that site's CloudFront URL as `siteUrl`. Terraform does not deploy the SPA. `sst dev` does not deploy that CloudFront site.
