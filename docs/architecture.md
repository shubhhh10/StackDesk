# Architecture and invariants

## Original and upgraded service

The Python command line, loopback server, SQLite schema, tests and notes remain under legacy. They run separately. The web version ports the original rules to TypeScript so that a browser demo and a Node route can execute the same commands. No Python process or shared local disk is needed on Vercel. No automatic transfer of existing SQLite records occurs. An old barcode and title alone cannot supply the new author, year and category fields. Enrich these before importing. Preserve the original database for historical reference.

## Data paths

The client sends a command, never an authoritative state object. In a demo the UI parses it with Zod, reads a draft from sessionStorage and stores the result only on success. Switching roles intentionally shares a single tab's example records. A copied tab may inherit an initial snapshot, then evolves independently. Closing the tab normally removes the sample. A user can inspect or change their own sample through developer tools. This store is never sent to the production endpoint.

In cloud mode the server verifies the bearer token with Supabase Auth on each call. A confirmed Auth UUID maps to one desk.users row. On initial access an unlinked membership with the verified email is reused or a new student is created. Later access uses the UUID. Editing a member's contact email does not change their Auth email. Staff assignment is an operator-only SQL action. Active users can change their display name and department. Student responses contain their records plus anonymous availability markers for other open loans and holds. Staff receive the circulation dataset. The app has one public route and a guarded workspace. The private API independently authorizes every command.

## Checkout transaction

1. Acquire a transaction-scoped PostgreSQL advisory lock for the library. All web writers use the same key, including maintenance reads. Under READ COMMITTED each subsequent statement sees the previous committed writer.
2. Resolve membership and apply a database-backed limit of 80 successful requests per account per minute. Rollbacks release counter increments. Use a platform firewall for pre-authentication volume and repeated failing requests.
3. Load normalized rows into a small-library snapshot. Keep an unchanged baseline and apply changes to a draft. Check active member, copy status, title-level duplicates and queue head. A partial unique index enforces one open loan per barcode even for a conflicting direct insert.
4. Persist only changed rows in foreign-key order. The lock covers ticket allocation across copies. A rejected row in an import aborts the batch. Returning stamps the loan, finalises its fine, advances the next reader and writes an inbox item in one commit. SQL parameters carry values. Table names come from fixed state keys.
5. Return a role-filtered projection. If the response is lost after commit, refresh before retrying. There is no general idempotency key.

## Time, history and money

Dates use UTC calendar days. A 14-day checkout is due on issue date plus 14 days. An open loan is late from the following day. The original rate in whole rupees stays with the loan. Open balances are calculated on demand. On return one positive fine can be finalised per loan. A single payment record acknowledges full manual collection. There is no card handling, partial payment or refund feature. An active borrower may renew an on-time, unreserved loan by the currently configured period. Renewals are counted and logged. No renewal cap is imposed.

Holds belong to a barcode. The same member cannot hold two copies of a title. Only the first eligible hold becomes ready and its pickup deadline is exclusive. Inactive accounts lose active holds. Returning, cancelling, collecting or expiring advances the queue. Maintenance runs on access, including the refresh button. In-app notifications are deduplicated by event and ID. No cron, background SMS or email reminders are required. Supabase handles authentication emails separately.

## Limits

The coarse lock and full reads make reasoning about races easier but limit throughput. Data tables paginate after retrieval. Several joins scan arrays and are quadratic at worst. Keep this deployment small. For sustained load, query only affected rows, lock member and title in a fixed order, add server paging, database aggregates and retry handling, and move reminders to a worker. Activity logs track successful desk commands, not every read or failed access. Treat external cover URLs as third-party requests and use trusted image hosts. Session tokens use the Supabase browser SDK. Avoid untrusted scripts and keep the app on HTTPS. Configure invitation policy and database backups before storing real reader records.
