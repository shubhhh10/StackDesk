# Stackdesk workflow

## Transaction boundary

1. The CLI or HTTP handler parses the operation. Each HTTP request gets a separate connection.
2. `desk.change` begins an immediate transaction before reading the active borrower and first hold. A concurrent writer waits for the transaction to finish.
3. Lending checks availability and reservation order, inserts a loan with a 14-day term and removes the collected hold. Returning stamps the active row and reports the next reader.
4. Exiting the connection context commits success or rolls back an exception. The partial unique index in schema.sql independently prevents two active loans.
5. Reports join copies to open loans. The due date itself is still on time. Overdue starts the following local calendar day.

## HTTP contract

| Method | Path | JSON request | Result |
|---|---|---|---|
| GET | /copies | none | All copies with reader, due and next |
| GET | /overdue | none | Past-due loans |
| POST | /add | barcode, title | Register one copy |
| POST | /lend | barcode, reader | New due date |
| POST | /hold | barcode, reader | Join queue |
| POST | /cancel | barcode, reader | Remove own ticket |
| POST | /return | barcode | Reshelve or reserve |

POST fields are nonempty strings. Send application/json up to 4096 bytes. An invalid body returns 400, an unknown endpoint 404, a state conflict such as double checkout 409, and an unsupported media type 415. Successful writes return a message. History is available through the CLI.

## Reproduce contention

Run `python3 -m unittest test_desk.Lending.test_competing_desks -v`. Two workers use separate connections to a temporary file. Either reader may win but the successful checkout count must be one.
