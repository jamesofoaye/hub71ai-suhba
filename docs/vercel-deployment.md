# Deploy Suhba on Vercel

## What this fixes

The original build ran Vinext and generated Cloudflare Worker output, not the `.next/routes-manifest.json` required by Vercel's Next.js adapter. Changing only the build command then failed loading `cloudflare:workers` during page-data collection. The new runtime uses Next.js builds and route handlers, libSQL/Turso for durable SQLite data, Auth.js GitHub OAuth sessions, and a **private** Vercel Blob store for evidence. No in-memory or `/tmp` production database and no header-based sign-in are provided.

Without service credentials, the application still serves the checked-in public source catalogue, search, filters and source details. Sign-in explains that private workspaces need setup. This is intentional guest behavior, not a claim that private persistence works without a database. Once a database URL is configured, public discovery uses its moderated catalogue; database errors return 503 rather than silently reverting to potentially withdrawn sources.

## Required private configuration

Copy `.env.example` to `.env.local` for local development. For deployments, enter the following variables privately in Vercel (or run `vercel env add VARIABLE_NAME production` yourself). Do not put their values in GitHub, PRs, chat, or `NEXT_PUBLIC_*` variables. Configure Preview separately using isolated resources.

| Variable | Purpose |
| --- | --- |
| `TURSO_DATABASE_URL` | New remote libSQL/Turso database URL (`libsql://…` or HTTPS in production) |
| `TURSO_AUTH_TOKEN` | Database credential |
| `AUTH_SECRET` | Strong random session-encryption secret, generated and stored privately |
| `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub OAuth application credentials |
| `AUTH_URL` | Canonical origin of the app, e.g. `http://localhost:3000` locally or your HTTPS production origin |
| `BLOB_READ_WRITE_TOKEN` | Token for a **private** Vercel Blob store, needed for evidence upload/download |
| `ADMIN_USER_IDS` (optional) | Comma-separated `github:<numeric GitHub user ID>` moderator subjects; no email-based admin grants |
| `OPENAI_API_KEY` (optional) | Server-only key for AI proposals; requires authenticated database-backed rate limits |

Register the GitHub OAuth callback as `<your-origin>/api/auth/callback/github`. Use a separate OAuth application and stable callback origin for previews: GitHub does not support arbitrary callback hosts in one OAuth app. Never disable OAuth verification or trust `oai-authenticated-user-*` headers on Vercel. The old ChatGPT sign-in gateway is not present there. Auth.js handles CSRF, OAuth state, and encrypted session cookies; mutations use POST actions or same-origin JSON routes.

Connect only a **private** Blob store. Evidence is streamed through `/api/files` after the existing owner/member authorization checks, never via public Blob URLs. Server uploads are limited to **4 MiB**, leaving multipart overhead beneath Vercel's default 4.5 MB request-body limit. File uploads need Blob configuration, but other workspace operations do not.

## Initialize once, then deploy

1. Install the locked dependencies with `npm ci`.
2. Configure a **new, empty** database using the variables above, then run `npm run db:migrate` from a trusted local terminal. The script loads `.env.local` if present, applies checked-in migrations atomically, and records checksums. It is safe to rerun; migrations are deliberately **not** run during build or on public requests.
3. Run `npm test` and `npm run build`.
4. Merge the PR. Keep the Vercel framework preset as Next.js, build command at its default (`npm run build`), and output directory at the Next.js default. Environment-variable changes require a new deployment.
5. Check public discovery/search, sign in with GitHub, save a goal, reload it, and test owner/editor/viewer access with two real accounts. Upload and download a small evidence file. Confirm a live AI proposal only if an AI key is configured.

The build does not require secrets or network access to a database. It must emit `.next/routes-manifest.json`. `npm run dev` uses Next.js; original Sites/Vinext build tooling is retained under `npm run dev:sites` and `npm run build:sites` for reference, but it is not the Vercel runtime or a supported substitute for the new OAuth setup.

## Existing Sites data

This change does **not** copy or delete D1 records, R2 evidence, secrets, or ChatGPT account identities. It initializes a separate deployment. Existing users have new `github:<id>` subjects; old ChatGPT IDs must not be inferred or linked by email. Moving existing private records requires a separately reviewed export/import and explicit identity mapping. Do not point the initial migration command at an imported/nonempty database. Keep the old Site and data until that migration has been verified.

## Verification scope

`tests/vercel-runtime.test.mjs` exercises real local libSQL queries and migrations, transaction rollback, optimistic concurrency, private-note exclusion, owner/editor/viewer boundaries, one-use invitations, session-derived subjects, private Blob adapter options, production ephemeral-storage rejection, and credential-free public discovery. Existing planner, AI, embed and creator-profile regression suites remain in place. Blob SDK calls and authenticated sessions in these tests are controlled fixtures, not live provider verification. Live OAuth, remote libSQL, Blob and AI acceptance checks require the owner's credentials and real accounts; no successful live integration is claimed until those checks are run.

References: [Auth.js GitHub configuration](https://authjs.dev/guides/configuring-github?framework=next-js), [libSQL client](https://docs.turso.tech/sdk/ts/reference), [private Blob SDK](https://vercel.com/docs/vercel-blob/using-blob-sdk), [Vercel request limits](https://vercel.com/docs/functions/limitations).

## Optional CI addition

The PR publisher cannot change GitHub Actions workflows. The existing workflow still runs the original checks and Next.js build. To run the new backend regression suite in CI too, add this step before `npm run build` in `.github/workflows/verify.yml`:

```yaml
      - run: node --test tests/vercel-runtime.test.mjs
```

`npm test` already runs both the original public suites and these new cases locally. No GitHub App permission change is needed.
