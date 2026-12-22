# StackDesk interview notebook

## The idea in everyday language

A title is the name on a cover. A copy is one object you can hand to a reader. If a library owns three copies of Dune, it can lend two, reserve the third and still have zero copies available for someone walking in. StackDesk keeps those facts separate.

Use the scripts as practice material. Adjust the wording to reflect the modules you understand, what you personally changed and which tests you ran. Explain any assistance you used if asked. Never present the demo dataset as usage by a real college.

## 30-second introduction

“StackDesk is a circulation system for a small campus library. It lets staff issue and return books, handle queues and record late charges. Students see their own loans and reservations. A key design decision is tracking each physical barcode separately. PostgreSQL protects checkout when two staff members request the same copy. There is also an isolated browser demo so you can try both sides of the desk without signing up.”

## Two-minute walkthrough

“Imagine two librarians trying to issue one textbook at the same time. A screen may show the book as available on both computers. I would show how StackDesk makes the final decision on the server.

The browser uses Next.js and React. In cloud mode it sends a small command containing the barcode and member ID. The API validates the input and asks Supabase to verify the login. It reads the user's role from a private database table. A student can reserve a copy for themselves, while only staff can issue it.

A PostgreSQL transaction takes a library-wide lock. After getting the lock the second transaction sees the first transaction's changes. A partial unique index also prevents a second open loan. On return, the system freezes the late charge, advances the queue and creates a message for the first eligible reader. These changes commit together.

For the demo, the same rules run on a copy of the tab's data. Browser data cannot change cloud records. The dashboard uses real loan rows from whichever mode is active. The main design compromise is loading the full library and serializing access. This simplifies correctness for a small collection. For a larger one I would measure query times, move filters to SQL and narrow the locks. I can demonstrate the current trade-off with a concurrent test and show the duplicate checkout that it prevents.”

## Read the source in this order

| Module | Follow this decision |
|---|---|
| legacy/desk.py and schema.sql | The original immediate transaction and one-open-loan index |
| lib/model.ts | Record shapes, input rules, late days and balance helpers |
| lib/desk.ts | Authorization, apply, maintain and the student projection |
| lib/store.ts | Verified identity, account lookup, lock, row comparison and commit |
| db/001_initial.sql | Primary keys, foreign keys and uniqueness |
| app/api/desk/route.ts | Bearer token to validated command to HTTP response |
| app/page.tsx | Session restoration, demo isolation and sign-in |
| app/workspace.tsx and ui.tsx | Navigation, search, dialog state and pagination |
| app/panel.tsx and views.tsx | Forms, member history, catalog CSV and loan actions |
| app/analytics.tsx and lib/stats.ts | Date filters, counting, chart series and reports |
| lib/sample.ts and db/seed.ts | Fictional seed and optional database ingestion |
| tests/ and .github/workflows | Reproduction, negative cases and automated verification |

## Whiteboard exercise

Draw Book → Copy → Loan ← Member. Add Reservation between Member and Copy. Add Fine → Payment beneath Loan. Describe a barcode B1 currently with R1. Readers R2 and R3 join in order. Returning B1 sets the return date. The server marks R2 ready and writes an inbox notice. R3 cannot jump ahead. If R2 cancels, R3 becomes ready. If R2 ignores the pickup deadline, the next request runs maintenance and advances the queue. Queue history remains.

For ACID, use the same return example. Atomicity keeps the fine, return and promotion together. Consistency uses constraints plus business rules. Isolation uses a transaction-scoped lock among cooperating writers. Durability comes from PostgreSQL's committed storage and deployment configuration.

## Technical questions and short answers

### Design and data structures

1. **Why split books from copies?** Title metadata is shared. A barcode, shelf and current borrower belong to one copy.
2. **What is the primary key of a copy?** Its unique barcode. The book foreign key tells us which title it belongs to.
3. **What is normalization here?** The title and author live once on the book. Copies point to it and loans point to the copy and member.
4. **Why store categories separately?** Books can reuse one category identifier. A foreign key prevents an unknown category from being referenced.
5. **Why separate users and members?** A librarian can register a reader before the reader has a login. A confirmed account can claim an unlinked matching email.
6. **How does FIFO work?** Active holds sort by increasing ticket. Only the first eligible hold may collect the copy.
7. **Is this a constant-time queue?** No. The current helper scans all H holds and sorts k matching ones. This costs O(H + k log k) time and O(k) additional space.
8. **How is a ticket allocated?** The command takes the largest existing ticket plus one under the transaction lock. That scan costs O(H).
9. **What is a Map used for?** The store maps row IDs to prior values to detect changes. Analytics counts occurrences using key-value pairs.
10. **How expensive are the top titles?** Given N title IDs and K distinct titles, counting takes expected O(N) and sorting takes O(K log K). The current lookup of each title adds linear scans of books and copies. Maps could remove those repeated scans.
11. **How does search work?** It joins searchable fields, compares lowercased text and filters the in-memory rows. For a fixed query it scans total text length. Large libraries would benefit from database text indexes.
12. **What does pagination save?** It limits displayed rows. The browser still receives and filters the full permitted dataset.

### Transactions and business rules

13. **What is a race condition?** Two checkout operations can both see an available copy before either writes. Without coordination both may try to lend it.
14. **How is that prevented?** Commands take the same PostgreSQL advisory lock, check fresh state and write inside one transaction. The partial unique index is a second safeguard.
15. **What is a partial index?** An index that only includes rows matching a condition. The open-loan index includes rows whose returned date is null.
16. **Why not make the barcode unique in all loans?** A copy must be borrowed many times over its lifetime. Only simultaneous active loans are forbidden.
17. **What happens if the third imported row is invalid?** Schema errors reject the input. A conflict during application rejects the draft. A database write failure rolls back the transaction.
18. **What is the isolation level?** The code relies on PostgreSQL's usual READ COMMITTED default and acquires the shared transaction lock before loading rows. It does not set SERIALIZABLE.
19. **Why not lock one barcode?** Some rules cross copies, including one active loan per title per reader. Ticket allocation is global too. More granular locking must cover those dependencies.
20. **What does the advisory lock fail to protect?** A manual database writer can ignore it. Database constraints still protect certain invariants. All business writers should follow the same transaction protocol.
21. **When is a book overdue?** From the UTC calendar day after its due date. Returning on the due date costs zero.
22. **Give a fine example.** With a ₹5 rate and a return three days late, the fine is ₹15. The stored issue-time rate protects that loan from later changes.
23. **Why freeze a fine on return?** The final late period is known. A later payment should not change the charge.
24. **Can a payment happen twice?** The domain rejects an already paid fine. A unique payment foreign key also prevents a second full settlement.
25. **Why use whole rupees?** It avoids floating point rounding at the expense of fractional charges. For paise, store integer minor units.
26. **What blocks renewal?** A closed loan, overdue status, inactive member or active queue. A successful renewal adds the current period to the old due date.
27. **Why archive copies?** Removing referenced rows could destroy history. Archive prevents new issues and retains existing loan records.
28. **How are duplicate reminders avoided?** Notification IDs use a deterministic event prefix and the related loan or reservation ID.

### Access and request flow

29. **Authentication versus authorization?** Authentication verifies who signed in. Authorization decides which commands that identity may perform.
30. **Why is hiding a button insufficient?** A caller can send a request directly. The server checks the role and ownership again.
31. **Can registration create a librarian?** New user rows default to student. Promotion requires an operator with database privileges.
32. **How is the JWT verified?** The server passes the access token to Supabase Auth getUser and requires a confirmed email. It never trusts a role supplied by the browser.
33. **Which keys can be public?** The project URL and publishable key. The database connection URI must remain server-only.
34. **How are other readers protected?** The response omits their profiles, activity, payments, messages and history. Anonymous busy markers support catalog availability.
35. **How does SQL injection prevention work here?** The driver binds values as parameters. Dynamic identifiers come from a fixed list of known tables.
36. **Why return HTTP 409?** A valid command can conflict with current state, such as a copy someone just borrowed.
37. **Why POST for a read?** The access can create a membership, advance an expired queue or write a reminder. It can change data.
38. **How is request volume limited?** An account counter inside the transaction caps successful requests per minute. Failed requests are rolled back. A public service also needs provider and edge limits.
39. **Where are demo sessions stored?** sessionStorage, scoped to the tab. Switching demo roles intentionally preserves changes. There is no production authority in demo mode.
40. **Why is the browser demo useful for recruiters?** It shows both workflows without requiring sign-up or exposing institutional records.

### Deployment, tests and growth

41. **Why Next.js route handlers?** They share TypeScript domain functions with the demo and let the interface and API deploy as one project.
42. **Why preserve the Python version?** It shows the earlier rules and offers executable regression examples. Its SQLite file is separate from the cloud service.
43. **Why a transaction pooler?** Short-lived function instances can otherwise open many independent database connections. Pooling reuses database resources.
44. **Why disable named prepared statements?** A transaction pooler may assign the next transaction to another backend. Parameter binding still works.
45. **How do you test concurrent checkout?** Start two commands with different members for one barcode. Verify exactly one succeeds and exactly one open loan remains.
46. **What is mocked in API tests?** The hosted identity provider. The integration test uses real PostgreSQL tables, constraints and transactions.
47. **What is the difference between issued and returned report counts?** One counts issue events within the range. The other counts returns in the range, even if issued earlier.
48. **Can a ready hold expire overnight without a request?** Its deadline passes, but the stored transition and notice are processed on the next access. A scheduled job could make this proactive.
49. **How would you scale this system?** Measure contention, replace full loads with targeted queries, page on the server, narrow the locks and aggregate reports in SQL.
50. **What if the network fails after commit?** Refresh and inspect current state before retrying. A durable idempotency key would make retried commands safer.

## Practical challenges and next improvements

The key migration challenge is keeping the same rules in a browser sandbox and a transaction-backed service. A common pure command handler avoids duplicating business decisions. Only the authenticated adapter persists real data. Another challenge is displaying dense loans on phones. The compact view labels each value beside its row instead of relying on a distant table header. Full snapshots, UTC-only dates and access-triggered notifications remain limitations. A useful first extension is a configurable renewal cap with a regression test.

## Portfolio wording

Use these bullets only after you have verified the functions yourself. Describe your own role accurately.

- StackDesk combines a Next.js and TypeScript circulation workspace with a PostgreSQL schema for title records, physical copies, member accounts and lending history.
- Checkout and return workflows use transactional locking, a partial unique index, FIFO reservations and rate snapshots for overdue charges.
- The project includes a credential-free demo, role-filtered API responses, CSV reporting and automated regression tests for concurrent lending and rollback.

**GitHub description** — Campus library circulation with barcode-level checkout, FIFO reservations, a reader portal and an isolated browser demo.

**Topics** — nextjs, typescript, postgresql, supabase, library-management, concurrency, react, vercel, software-engineering

**LinkedIn draft**

I’m sharing StackDesk, a campus library project I’m using to study full-stack engineering. My favourite scenario is two librarians trying to issue the same copy. It connects a simple UI action to transaction boundaries, queue fairness and database constraints. The browser demo uses fictional data, and the repository includes the original Python version alongside the Next.js implementation. I’d welcome feedback on how to move from one library-wide lock to narrower locks while keeping reservations fair.

## One-week learning plan

- [ ] Day 1 — Run the demo and write down a checkout, a failed checkout and a return.
- [ ] Day 2 — Draw the tables and explain why a title can have multiple barcodes.
- [ ] Day 3 — Trace reserve, cancel and expire with three readers. Add one test for cancellation.
- [ ] Day 4 — Trace a POST request and identify the exact staff-only guard. Verify the student response.
- [ ] Day 5 — Run the database race test against a new test database. Explain what changes if the lock is removed.
- [ ] Day 6 — Add a small improvement such as a renewal cap. Update tests, documentation and your own commit message.
- [ ] Day 7 — Record a two-minute demo, review the 50 questions and highlight anything you cannot yet explain.
