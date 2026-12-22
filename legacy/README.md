# Stackdesk

A small library circulation service with a SQLite-backed hold queue, loan history and a shared CLI and JSON API.

If two volunteers lend the same copy from different terminals, only one checkout should succeed. The desk also needs to know who gets the copy when it comes back. Each barcode identifies a physical copy, even if several copies share a title.

## Run locally

Python 3.12 includes all dependencies. Run `python3 -m unittest -v` to exercise the database and HTTP endpoints. Tests use temporary databases.

## Try it

Use an empty working database for this example. The default file is desk.db in the current directory.

```sh
python3 desk.py add BK17 "The Guide"
python3 desk.py lend BK17 R1
python3 desk.py hold BK17 R2
python3 desk.py return BK17
python3 desk.py lend BK17 R2
python3 desk.py history BK17
python3 desk.py list
python3 desk.py overdue
```

The return prints `Reserve for R2`. History now contains a closed loan and an open loan. Use `python3 desk.py cancel BK17 R2` to withdraw a hold before collection. To work in a separate database, put `--db demo.db` before the subcommand.

Start the local API with `python3 server.py`. In another shell run

```sh
curl http://127.0.0.1:8080/copies
curl -H 'Content-Type: application/json' -d '{"barcode":"BK17","reader":"R3"}' http://127.0.0.1:8080/hold
```

## Design notes

Holds use increasing tickets per database and are served in ticket order for each barcode. A hold lasts until collection or cancellation. This keeps the queue simple but an absent reader can block everyone behind them.

This is a trusted local desk. There is no login or reader identity verification. Keep the server on loopback, use fictional IDs for demos and keep database files out of version control.

See [Workflow](docs/workflow.md) for the execution path and failure cases. The [CI job](.github/workflows/ci.yml) runs on pushes and pull requests.
