# multistage-photo-admin

pnpm monorepo. React app in `apps/web`, shared config in `packages`.

## Prerequisites

- Node 18+ and [pnpm 9](https://pnpm.io/installation)

```bash
pnpm install
```

## Local

`pnpm dev` runs `sst dev --stage dev`. SST updates the `dev` stage, runs the Hono function Live against the real DynamoDB table and media bucket, starts Vite in `apps/web`, and passes the function URL as `VITE_API_URL`. Terraform must already have published the SSM parameters, and the command needs AWS credentials. Import project operations from `apps/web/src/projectsApi.ts`. That module calls the Hono routes for create, list, and presigned get/put.

```bash
pnpm dev
```

`pnpm build` still needs `VITE_API_URL` set to the Hono function URL (`sst deploy` prints it; `sst.config.ts` exports it as `honoUrl`).

```bash
VITE_API_URL=https://<hono-id>.lambda-url.us-east-1.on.aws pnpm build
```

## Layout

```
apps/web/                      Vite + React
packages/eslint-config/        shared ESLint config (@repo/eslint-config)
packages/typescript-config/    shared tsconfig (@repo/typescript-config)
```
