# Mission

`mission.md`, `tech-stack.md`, and `roadmap.md` are the constitution. An agent implements the roadmap from these three files.

A claim is a **fact** (how the system is), a **decision** (what to keep or do), or **open** (stop and ask). An agent may implement a decision. An agent stops on open.

**Fact.** The product stores named media projects. A project has a catalog row and objects in the media bucket. The only stage prefix the API creates is `sources/`.

**Decision.** The catalog and the objects may diverge. The DynamoDB table is the catalog. Objects live under `projects/{code}/`. `create-project` writes both, in that order, and does not roll either side back. Agents must not add a cleanup, a sync job, or a check that both sides exist.

**Fact.** The API has no accounts. Anyone who can call the function URL can create a project and can sign a get or a put for any key.

**Decision.** Accounts, extra stage prefixes, and a project screen are out of the current slice. The current slice makes local `pnpm dev` start `sst dev --stage dev`.

**Open.** Whether callers get accounts, and whether "multistage" becomes a fixed list of stage prefixes.
