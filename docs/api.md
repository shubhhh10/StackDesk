# HTTP contract

The web app uses **POST /api/desk** with Content-Type application/json and Authorization Bearer followed by a Supabase user access token. Never send the database password. A read can expire a hold or generate a notification, so it is also a POST. The browser demo never calls this endpoint.

Example with two shell variables defined privately in your own terminal

```sh
curl -sS "$ORIGIN/api/desk" \
  -H "Authorization: Bearer $ACCESS_TOKEN" \
  -H 'Content-Type: application/json' \
  --data '{"type":"lend","copy":"BK1001","member":"M102"}'
```

HTTP 200 returns an object with actor (id and role) and state (settings, categories, books, copies, members, loans, reservations, fines, payments, notifications and activity). IDs are strings. Dates are YYYY-MM-DD except activity timestamps. A student projection replaces unrelated active checkouts with availability markers whose member is blank. The caller should discard its previous snapshot on success.

| type | Additional fields | Who |
|---|---|---|
| read | none | Either |
| profile | name, course | Self |
| reserve | copy, member | Self or staff |
| cancel | id of active reservation | Owner or staff |
| member | id, name, email, course, active boolean, edit boolean | Staff |
| add | Complete CSV row below | Staff |
| import | rows array of 1 to 300 complete rows | Staff |
| edit | Same metadata as add with copy in place of barcode | Staff |
| copy | book title ID, barcode, shelf | Staff |
| archive | copy | Staff |
| lend | copy barcode, member ID | Staff |
| return, renew, pay | id of loan | Staff |
| settings | days 1–180, rate 0–1000, pickup 1–30 | Staff |

```json
{"type":"add","title":"The Guide","author":"R. K. Narayan","year":1958,"category":"Fiction","genre":"","isbn":"","publisher":"","cover":"","barcode":"BK1001","shelf":"F-2"}
```

A barcode or member ID has 1–45 letters, digits, underscores or hyphens. Leave optional strings empty. ISBN accepts 10 or 13 characters without punctuation and does not validate checksums. Equal nonblank ISBNs with identical metadata add copies. Use the Copy action for an existing title without an ISBN. Metadata edits affect all copies, shelf edits affect one. Archive retains history. Export includes the filtered catalog across pages. The report CSV includes loans issued in the selected interval, current return dates and late days. Spreadsheet formula escaping is enabled. Use text import for barcodes with leading zeros.

Errors use a JSON error string. HTTP 400 covers malformed commands, 401 missing or unverifiable login, 403 insufficient permissions, 409 state conflicts, 413 payloads above 500,000 characters, 429 account limits and 503 missing configuration or unavailable storage. Refresh before retrying an uncertain write. The database URL and raw server errors are never returned.
