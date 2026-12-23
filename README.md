<img src="public/mark.svg" alt="StackDesk open book logo" width="52">

# StackDesk
## Live Demo

[Launch StackDesk](https://stack-desk-one.vercel.app/)

Explore the application using the Librarian or Student demo.
No registration required.

A library circulation desk and student portal for small collections. Two readers can want the same book at the same time. StackDesk distinguishes a title from its physical copies, protects each checkout and shows who can collect a returned copy next.

![Librarian dashboard with copy counts, circulation trends and transactions](docs/Dashboard.png)

## Try the two roles

Use Node.js 24 and npm. Open the folder containing package.json in VS Code and choose Terminal → New Terminal. The demo needs no database.

```sh
npm ci
npm run dev
```

Keep the terminal open. Press Ctrl+C when you want to stop the server.

Open [StackDesk Live Demo](https://stack-desk-one.vercel.app/) and select Librarian demo. No account or connection string is needed. Search BK1002 in Loans, return it and inspect the first reservation. Switch to student in the sidebar and try joining another queue. Reset demo restores the sample library. Changes live in sessionStorage for the current tab. The seed contains 55 titles, 64 copies, 24 fictional member profiles and dated borrowing records. Charts use those records and change after transactions.

| Welcome | Weekly report |
|---|---|
| ![Role selection](docs/Welcome.png) | ![Reports](docs/Reports.png) |

<details><summary>Student view on mobile</summary>

<img src="docs/Student.png" width="320" alt="Student loan and notification screen">

</details>

## Workflows

- **Catalog** — Search titles, authors, shelf codes and ISBNs. Sort, filter and page through copies. Edit shared title metadata or add another barcode. Archive a copy once loans and holds are cleared. Import with the [CSV template](public/books.csv) and export filtered rows.
- **People** — Manage membership IDs, contact information, departments and active status. Review history and outstanding balances.
- **Circulation** — Issue, renew and return by barcode. Preserve history, enforce a single current borrower, advance a FIFO queue and notify the next eligible reader.
- **Accounts** — Calculate daily late charges, finalise on return and acknowledge a full payment at the desk. No payment processor is connected.
- **Reports** — Compare issues and returns, category mix, borrower activity and overdue counts. Use rolling 1-, 7- or 30-day windows or a custom inclusive range. Print or download the underlying issue rows.
- **Reader portal** — Browse the catalog, view personal history, reserve unavailable copies, cancel holds, see charges and read notices. The demo role switch is unavailable in production accounts.

## Architecture

```mermaid
flowchart TD
  UI[Next.js workspace] --> Mode{Session}
  Mode -->|Demo| Draft[Browser draft]
  Draft --> Rules[TypeScript circulation rules]
  Draft --> Tab[Tab storage]
  Mode -->|Cloud| API[POST /api/desk]
  API --> Auth[Supabase Auth]
  API --> Tx[PostgreSQL transaction]
  Tx --> Rules
  Tx --> DB[(Private desk schema)]
```

React, TypeScript, Tailwind CSS, Inter, Lucide and Recharts power the interface. Papa Parse handles CSV. Next.js App Router hosts a Node route with Zod validation, Supabase token verification and a Postgres.js transaction. The same domain code runs on a local demo draft. Production mutations always run on the server.

```mermaid
erDiagram
  ROLES ||--o{ USERS : grants
  MEMBERS ||--o| USERS : links
  MEMBERS ||--o{ ACTIVITY : performs
  MEMBERS ||--o{ NOTIFICATIONS : receives
  CATEGORIES ||--o{ BOOKS : groups
  BOOKS ||--o{ COPIES : contains
  COPIES ||--o{ LOANS : circulates
  MEMBERS ||--o{ LOANS : borrows
  MEMBERS ||--o{ RESERVATIONS : requests
  COPIES ||--o{ RESERVATIONS : queues
  LOANS ||--o| FINES : incurs
  FINES ||--o| PAYMENTS : settles
```

The independent settings row contains the loan period, daily rate and pickup window. The rate is captured on each loan so a policy change cannot silently reprice an existing loan.

## Repository map

| Path | Responsibility |
|---|---|
| app/page.tsx | Auth, demo entry, API calls and session handling |
| app/workspace.tsx, ui.tsx, panel.tsx | Navigation, shared controls and dialogs |
| app/views.tsx, analytics.tsx | Workflows, reporting and charts |
| app/api/desk/route.ts | Protected HTTP endpoint |
| lib/model.ts, desk.ts | Types, validation, permissions and state transitions |
| lib/store.ts | Account mapping, transactions and row persistence |
| lib/sample.ts, stats.ts | Fictional fixtures and aggregation |
| db/ | Initial PostgreSQL migration and optional development seed |
| legacy/ | Preserved Python and SQLite implementation, tests and original notes |
| tests/ | Unit, API, PostgreSQL and browser checks |
| docs/ | Screenshots, API and engineering details |

## Connect a real library

1. Create a new Supabase project. Run [db/001_initial.sql](db/001_initial.sql) once. Keep the desk schema private.
2. For local development, run `cp -n .env.example .env.local` on macOS. Fill in the values below in `.env.local`. Keep this file out of Git. For a hosted site, add the same variables in Vercel under Settings → Environment Variables for Production.

| Variable | Supabase value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key from API Keys |
| `DATABASE_URL` | Server-only transaction pooler URI on port 6543 with the URL-encoded database password |

3. In Supabase Authentication, enable email and password sign-in and email confirmation. Set the Site URL to the deployed HTTPS address or your local URL during development. Allow the exact redirect URLs for each environment, including `http://localhost:3000/` for local use. Configure email delivery before inviting users.
4. Restart the local server or redeploy on Vercel. Register, confirm your email and sign in once to create your student account. To grant the first librarian access, copy your verified account UUID from Authentication → Users. Replace `YOUR_AUTH_UUID` in the following query and run it in the Supabase SQL Editor as the database owner.

```sql
update desk.users set role = 'librarian'
where id = 'YOUR_AUTH_UUID'::uuid
returning id, member, role;
```

Check that exactly one row was returned and sign in again. Verify that a second account still sees the student view.

### Optional sample data

Only for a disposable migrated database with no library records, optionally run the command below. It loads sample members and books without creating any Supabase identities. The in-browser demo never requires it.

```sh
ALLOW_SAMPLE=yes node --env-file=.env.local --import tsx db/seed.ts
```

POST /api/desk accepts a bearer token and a JSON command such as `{"type":"read"}`. It returns actor and a role-filtered state. See the [API contract](docs/api.md) for field names, error codes and example requests.

## Verification

```sh
npm run lint
npm run typecheck
npm test
python3 -m unittest discover -s legacy -v
npm run build
npm start
```

The PostgreSQL test needs a new, disposable database with no desk schema. Supply TEST_DATABASE_URL to npm test to enable it. It creates tables, runs concurrent commands and deliberately interrupts a table lookup. It stubs the identity provider. Never use production for tests. For browser testing keep the production server on port 3000 in demo mode. In a separate terminal run the following with Python 3.12.

```sh
python3 -m venv .venv
source .venv/bin/activate
python -m pip install playwright==1.62.0
python -m playwright install chromium
python tests/browser.py
```

The [CI workflow](.github/workflows/ci.yml) runs the suites on a disposable PostgreSQL service. Live account registration, email delivery, redirects and platform configuration need a separate hosted smoke test.

## Deployment and engineering decisions

Import the repository root into Vercel as Next.js. Use Node 24, npm ci, npm run build and automatic output. For a browser-only demo, leave all three variables unset. Open the deployed URL and try the librarian demo. For persistent circulation, follow [Connect a real library](#connect-a-real-library), redeploy and verify that a signed-in account retains changes after signing out and back in.

A single transaction-scoped advisory lock makes queue ordering and duplicate checks predictable. A database index also protects open checkouts. The trade-off is serialized library access and full-state reads. Pagination is client-side. For larger collections move filtering to SQL, scope locks to titles and members, and move access-triggered reminders to a scheduled worker. Notifications are in-app, dates use UTC and fines are whole rupees. See [architecture](docs/architecture.md) for failure modes.
