# Publish StackDesk from GitHub to Vercel

Start with the isolated demo. Add Supabase after obtaining a stable public URL. One Next.js deployment serves both the homepage and the Node API. The Python reference under legacy is excluded from that execution path. The Mac can be off after deployment.

## 1 · Create an empty GitHub repository

Sign in to [GitHub](https://github.com/new). Create a new repository named stackdesk-web. Choose visibility and leave the README, license and ignore template unchecked. This preserves any earlier Stackdesk repository. Copy its HTTPS URL. In VS Code open the extracted StackDesk folder itself and open Terminal → New Terminal.

```sh
ls package.json
git init -b main
git add .
git status --short
```

Check staged names. You should see package.json, package-lock.json, app, lib, public, docs and .github/workflows/ci.yml. The ZIP, node_modules, .env.local, .next and database files should be absent. Set your name and GitHub email locally if Git asks. Replace the two strings below with your own values.

```sh
git config user.name "YOUR NAME"
git config user.email "YOUR GITHUB EMAIL"
git commit -m "Add circulation workspace, reader portal and PostgreSQL adapter"
git remote add origin https://github.com/YOUR_USERNAME/stackdesk-web.git
git push -u origin main
```

Replace YOUR_USERNAME or paste your copied repository URL. Use the GitHub sign-in prompt or the VS Code Source Control sign-in option. Keep tokens out of the remote URL. Refresh GitHub, open the Actions tab and inspect the run. If origin already exists, inspect git remote -v before doing anything else. Avoid force pushing an older project.

## 2 · Deploy a credential-free demo

1. Sign in at [Vercel](https://vercel.com/new) with GitHub. Allow access to stackdesk-web. Import that repository.
2. Use the settings below. Leave all environment variables absent for the first deployment. Click Deploy.
3. When the deployment is Ready, choose Visit. Copy the production domain from the project's Domains panel. Test it in a separate private window. If protected, review Deployment Protection for the intended public production domain. Never share an admin or preview dashboard URL as the demo.
4. Try both roles, issue a copy and reset. Each visitor starts with separate tab storage.

| Setting | Value |
|---|---|
| Framework Preset | Next.js |
| Root Directory | ./ when package.json is at the repository root. If you uploaded an outer folder, select the folder containing package.json. |
| Node.js | 24.x |
| Install Command | npm ci |
| Build Command | npm run build |
| Output Directory | Automatic Next.js default. Leave Override off. |
| Server route | POST /api/desk |
| Start command | None on Vercel |
| Environment variables | None for demo. All three below for cloud. |

The repository supplies a Next.js configuration and lockfile. Avoid a static export, rewrite to index.html or separate Python deployment. No vercel.json is required.

## 3 · Add persistent data and sign-in

Create a new [Supabase project](https://supabase.com/dashboard). Choose a region near your users and Vercel functions. Save the database password privately. Open SQL Editor, create a new query, paste the entire db/001_initial.sql file and run once in a new database. This creates the private desk schema and a default policy row. Keep desk outside the Data API exposed schemas. Do not grant browser roles access.

From the project Connect panel and Settings → API Keys obtain the following values. In Vercel open Project → Settings → Environment Variables. Enter each variable separately for Production. For a preview use a separate test project or leave all absent.

| Name | Value |
|---|---|
| NEXT_PUBLIC_SUPABASE_URL | Project API URL beginning with https:// from Connect. |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Client publishable key beginning sb_publishable_. Never use a secret or service role key. |
| DATABASE_URL | Server-only PostgreSQL connection URI from Connect → Transaction pooler, port 6543. Replace the password placeholder with the URL-encoded database password. Use the provider hostname. |

For a long-lived deployment use a dedicated restricted database login. A project owner can run the following once after creating a strong private password in the database role manager for a login named desk_runtime. Create a login without elevated privileges. Use its role name in the pooler username, keeping the project suffix.

```sql
grant usage on schema desk to desk_runtime;
grant select, insert, update on all tables in schema desk to desk_runtime;
revoke insert, update on desk.roles from desk_runtime;
revoke update on desk.users from desk_runtime;
grant update (hits, window_start) on desk.users to desk_runtime;
revoke insert on desk.users from desk_runtime;
grant insert (id, member) on desk.users to desk_runtime;
```

Use a separate owner connection for migrations. Do not put the server URL in any NEXT_PUBLIC variable or source file. The driver uses verified TLS for remote hosts and disables named prepared statements for transaction pooling. Keep database credentials out of screenshots.

## 4 · Configure authentication

Enable Email and password in Authentication → Providers. Enable email confirmation. In URL Configuration set Site URL to your actual HTTPS production origin. Add both exact redirect URLs below, replacing YOUR_DOMAIN with the production hostname.

- https://YOUR_DOMAIN/
- http://localhost:3000/

The browser SDK handles confirmation and password recovery on the root page. For a different local port or a custom domain add its exact URL too. Configure an email provider in Supabase for external delivery. Check Auth email limits and sender restrictions before inviting users. For a private institution, restrict registration or use invitations. By default any confirmed signup gets a student account.

Redeploy from Vercel → Deployments after saving variables. Public client settings are built into the web bundle. Open the production site, register with your own email, follow the confirmation link and sign in once. The first read creates the account mapping. In Supabase Authentication → Users copy your verified user UUID. Using the owner SQL Editor, replace YOUR_AUTH_UUID below with that UUID and check that exactly one row is returned.

```sql
update desk.users set role = 'librarian'
where id = 'YOUR_AUTH_UUID'::uuid
returning id, member, role;
```

Refresh or sign out and sign in again. Add books and members. A confirmed student email can link to an existing unclaimed matching membership. Test a second account, forgot-password link, payment history and persistence after reload. Do not promote accounts by trusting a form field. Use a separate test database for synthetic data. The seed command in README requires explicit opt-in.

## 5 · Update later

Run local checks before committing. Review git status before each push.

```sh
npm run lint
npm run typecheck
npm test
npm run build
git add .
git status --short
git commit -m "Update catalog search and tests"
git push
```

Use a message describing your actual change. A push to the production branch normally triggers a new deployment. Review the build log and production URL. For schema changes, back up data, apply compatible migrations first and verify existing clients. A Vercel code rollback does not roll back database writes.

## Diagnostics

| Symptom | Check |
|---|---|
| Homepage returns 404 | Confirm correct production domain, Next.js preset, root containing app/page.tsx and automatic output. Redeploy. |
| API gives 405 in browser | Direct navigation sends GET. The route accepts POST with a bearer token. |
| Build fails | Check first failing log line, Node 24, case-sensitive file paths and committed lockfile. Reproduce with npm ci and npm run build. |
| Only demo visible | Both public variables must be valid and set at build time. Redeploy after edits. |
| Sign-in fails | Confirm the email, redirect path, sender setup and matching project URL and publishable key. |
| No librarian sidebar | Complete first login before promotion, check the UUID and reload. |
| 503 | Check pooler credentials, URL encoding, TLS hostname, migration, grants, project availability and function logs. Never disable certificate verification to fix a hostname error. |
| 409 | Reload to see the latest queue, duplicate barcode or active checkout. |
| 429 | Wait one minute. Review account and provider quotas. |
| Demo resets in another tab | Each tab has isolated session storage. Sign in to a configured cloud instance for persistence. |

## Official references

- [Next.js on Vercel](https://vercel.com/docs/frameworks/full-stack/nextjs)
- [Build settings](https://vercel.com/docs/builds/configure-a-build)
- [Node versions](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
- [Route handlers](https://nextjs.org/docs/app/getting-started/route-handlers)
- [Postgres pooler](https://supabase.com/docs/guides/database/connecting-to-postgres)
- [API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Password authentication](https://supabase.com/docs/guides/auth/passwords)
- [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
