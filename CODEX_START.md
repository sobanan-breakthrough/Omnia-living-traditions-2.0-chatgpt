# Start or resume Omnia in Codex

Open this checkout in Codex and give it the following instruction.

> Read AGENTS.md, docs/PRODUCT_SPEC.md and tasks/progress.md. Use the
> acceptance ledger in tasks/features.json to select the next relevant item.
> Inspect the existing implementation and preserve the Sites runtime, D1
> migrations, identity boundary and private data. Run the relevant checks, then
> record what passed and what requires managed infrastructure or credentials.
> When resuming, begin with the last verified checkpoint in tasks/progress.md.

## Local checks

Use Node 24 and npm. From the repository root:

```sh
npm ci
npm run verify
npm run dev
```

The tests use an isolated SQLite harness for D1 queries. The development
server uses the local Workers development configuration. Apply the SQL
migrations in `drizzle/` to the development D1 binding before testing routes that
require storage. See [operations](docs/OPERATIONS.md) for migration and build
details.

## Managed Sites deployment

Use a separate ChatGPT Sites project with its own D1 database and trusted
dispatch identity. Set that project's identifier in `.openai/hosting.json` in
the deployment checkout and apply the migrations through that project's managed
workflow. Keep deployment identifiers and configured credentials out of public
Git commits. Use the runtime settings described by `.env.example` for optional
AI and mail providers. Leave owner bootstrap and service refresh disabled
unless the separate deployment is owner-private and those features are needed.
