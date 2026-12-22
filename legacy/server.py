"""Loopback JSON adapter for the same lending operations as the terminal."""

import json
import sqlite3
from contextlib import closing
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from desk import change, connect, report


class DeskHandler(BaseHTTPRequestHandler):
    def respond(self, code, data):
        body = json.dumps(data).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path not in ("/copies", "/overdue"):
            return self.respond(404, {"error": "Unknown path"})
        with closing(connect(self.server.database)) as db:
            self.respond(
                200, [dict(row) for row in report(db, self.path == "/overdue")]
            )

    def do_POST(self):
        if self.path not in ("/add", "/lend", "/hold", "/return", "/cancel"):
            return self.respond(404, {"error": "Unknown path"})
        if self.headers.get_content_type() != "application/json":
            return self.respond(415, {"error": "Expected application/json"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= 4096:
                raise ValueError("Expected 1–4096 bytes")
            payload = json.loads(self.rfile.read(length))
            fields = ["barcode"]
            if self.path != "/return":
                fields.append("title" if self.path == "/add" else "reader")
            if (
                not isinstance(payload, dict)
                or set(payload) != set(fields)
                or not all(isinstance(v, str) and v.strip() for v in payload.values())
            ):
                raise ValueError("Expected nonempty strings for " + ", ".join(fields))
        except ValueError as error:
            return self.respond(400, {"error": str(error)})
        try:
            with closing(connect(self.server.database)) as db:
                message = change(db, self.path[1:], *(payload[key] for key in fields))
        except (sqlite3.IntegrityError, ValueError) as error:
            return self.respond(409, {"error": str(error)})
        self.respond(200, {"message": message})


def build(database="desk.db", port=8080):
    server = ThreadingHTTPServer(("127.0.0.1", port), DeskHandler)
    server.database = database
    return server


if __name__ == "__main__":
    with build() as server:
        print("Desk listening on http://127.0.0.1:8080")
        server.serve_forever()
