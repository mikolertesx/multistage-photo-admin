# multistage-photo-admin

pnpm monorepo. React app in `apps/web`, shared config in `packages`.

## Prerequisites

- Node 18+ and [pnpm 9](https://pnpm.io/installation)

```bash
pnpm install
```

## Local

`pnpm dev` runs `sst dev --stage dev`. SST updates the `dev` stage, runs the Hono function Live against the real DynamoDB table and media bucket, starts Vite in `apps/web`, and passes the function URL as `VITE_API_URL`. Terraform must already have published the SSM parameters, and the command needs AWS credentials. The four project routes live on the Hono function. A typed web client is not in the tree yet.

```bash
pnpm dev
```

Hosted deploys use `sst deploy`. SST builds the site and sets `VITE_API_URL` from the Hono function URL.

## Layout

```
apps/web/                      Vite + React
packages/eslint-config/        shared ESLint config (@repo/eslint-config)
packages/typescript-config/    shared tsconfig (@repo/typescript-config)
```
