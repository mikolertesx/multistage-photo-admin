# multistage-photo-admin

pnpm monorepo. React app in `apps/web`, shared config in `packages`.

## Prerequisites

- Node 18+ and [pnpm 9](https://pnpm.io/installation)

```bash
pnpm install
```

## Local

`pnpm dev` and `pnpm build` pass `VITE_API_URL` through to the Vite app. Set it to the Hono function URL (`sst deploy` prints it; `sst.config.ts` exports it as `honoUrl`). Import project operations from `apps/web/src/projectsApi.ts`. That module calls the Hono routes for create, list, and presigned get/put.

```bash
VITE_API_URL=https://<hono-id>.lambda-url.us-east-1.on.aws pnpm dev
```

## Layout

```
apps/web/                      Vite + React
packages/eslint-config/        shared ESLint config (@repo/eslint-config)
packages/typescript-config/    shared tsconfig (@repo/typescript-config)
```
