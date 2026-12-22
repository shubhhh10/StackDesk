import unittest, sqlite3, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from desk import change, connect, report


class Lending(unittest.TestCase):
    def setUp(self):
        self.db = connect(":memory:")
        self.addCleanup(self.db.close)
        change(self.db, "add", "B", "Dune")

    def act(self, action, who=""):
        return change(self.db, action, "B", who, date(2026, 1, 1))

    def test_queue(self):
        self.act("lend", "r1")
        self.act("hold", "r2")
        self.act("hold", "r3")
        self.assertEqual(self.act("return"), "Reserve for r2")
        with self.assertRaises(ValueError):
            self.act("lend", "r3")
        self.act("lend", "r2")
        self.assertEqual(report(self.db)[0]["next"], "r3")

    def test_due_boundary(self):
        self.act("lend", "r1")
        self.assertFalse(report(self.db, True, date(2026, 1, 15)))
        self.assertEqual(len(report(self.db, True, date(2026, 1, 16))), 1)

    def test_duplicate_rollback(self):
        self.act("hold", "r1")
        with self.assertRaises(sqlite3.IntegrityError):
            self.act("hold", "r1")
        self.act("cancel", "r1")
        self.assertIsNone(report(self.db)[0]["next"])

    def test_invalid_return(self):
        with self.assertRaises(ValueError):
            self.act("return")

    def test_competing_desks(self):
        with tempfile.TemporaryDirectory() as folder:
            path = folder + "/test.db"
            db = connect(path)
            change(db, "add", "B", "Dune")
            db.close()

            def lend(reader):
                connection = connect(path)
                try:
                    change(connection, "lend", "B", reader)
                    return True
                except ValueError:
                    return False
                finally:
                    connection.close()

            with ThreadPoolExecutor(2) as pool:
                self.assertEqual(sum(pool.map(lend, ["r1", "r2"])), 1)
