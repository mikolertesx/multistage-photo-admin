# Roadmap

Claim labels are defined in `mission.md`. Slice 1 is the only authorized work. Later slices are the order to follow after it. An agent does not start a later slice early.

The frozen contract in `tech-stack.md` holds through slice 2. SST may add a site bucket and a CDN for the SPA. Terraform does not. Hosting does not add a bucket policy on the media bucket, a new table, a queue, or an account.

## Slice 1 — Host the SPA

**Decision.** The steps are in `specs/slice-1-host-spa.md`. Implement that file. An agent does not run `sst deploy` while implementing it.

**Decision.** Host the existing Vite app before any project UI. The build receives `VITE_API_URL` set to the Hono function URL. The sentence in `App.tsx` is `Hosted on CloudFront.`

**Decision.** The host is an SST static site in the same stage as the Hono function. SST creates the site bucket and CloudFront. The media bucket stays the Terraform photo store. Terraform does not gain a site bucket or a distribution.

**Decision.** This slice does not add a project screen and does not change the four routes.

## Slice 2 — Project screen

**Decision.** After the SPA is hosted, the screen uses the four existing calls as they are: list projects, create one, upload a file, open a file. Response shapes stay as frozen, including the single scan.

## Later

**Open.** Accounts. Limiting a signed key to a project that exists in the table. Following `LastEvaluatedKey`. Changing create and put from GET to POST. Naming stage prefixes. Reconciling the table and the bucket. Setting the public-access block on the media bucket.
