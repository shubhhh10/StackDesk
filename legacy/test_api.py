import json, unittest, tempfile
from threading import Thread
from http.client import HTTPConnection
from server import build


class API(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        server = build(folder.name + "/test.db", 0)
        self.addCleanup(server.server_close)
        Thread(target=server.serve_forever, daemon=True).start()
        self.addCleanup(server.shutdown)
        self.client = HTTPConnection(*server.server_address, timeout=3)
        self.addCleanup(self.client.close)

    def send(self, path, status=200, **data):
        self.client.request(
            "POST" if data else "GET",
            path,
            json.dumps(data) if data else None,
            {"Content-Type": "application/json"},
        )
        response = self.client.getresponse()
        self.assertEqual(response.status, status)
        return json.loads(response.read())

    def test_conflict(self):
        self.send("/add", barcode="x", title="The Guide")
        self.send("/lend", barcode="x", reader="A")
        self.send("/lend", 409, barcode="x", reader="B")
        self.assertEqual(self.send("/copies")[0]["reader"], "A")

    def test_bad_request(self):
        self.send("/lend", 400, reader=23)
        self.send("/missing", 404)
