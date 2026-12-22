import argparse
import sqlite3
from pathlib import Path
from datetime import date, timedelta


def connect(path):
    db = sqlite3.connect(path, timeout=5)
    db.row_factory = sqlite3.Row
    db.executescript(Path(__file__).with_name("schema.sql").read_text())
    return db


def change(db, action, code, value="", today=None):
    today = today or date.today()
    code, value = code.strip(), value.strip()
    if not code or (action != "return" and not value):
        raise ValueError("Missing barcode or value")
    with db:
        # A second terminal must wait before reading the queue head.
        db.execute("BEGIN IMMEDIATE")
        if action == "add":
            db.execute("INSERT INTO copies VALUES (?,?)", (code, value))
            return "Catalogued " + code
        if not db.execute("SELECT 1 FROM copies WHERE barcode=?", (code,)).fetchone():
            raise ValueError("Unknown barcode")
        loan = db.execute(
            "SELECT * FROM loans WHERE barcode=? AND returned IS NULL", (code,)
        ).fetchone()
        first = db.execute(
            "SELECT reader FROM holds WHERE barcode=? ORDER BY ticket LIMIT 1", (code,)
        ).fetchone()
        if action == "return":
            if not loan:
                raise ValueError("Already on shelf")
            db.execute(
                "UPDATE loans SET returned=? WHERE id=?",
                (today.isoformat(), loan["id"]),
            )
            return "Reserve for " + first[0] if first else "Reshelve"
        if action == "cancel":
            if not db.execute(
                "DELETE FROM holds WHERE barcode=? AND reader=?", (code, value)
            ).rowcount:
                raise ValueError("No such hold")
            return "Hold cancelled"
        if action == "hold":
            if loan and loan["reader"] == value:
                raise ValueError("Already borrowing")
            db.execute("INSERT INTO holds(barcode,reader) VALUES (?,?)", (code, value))
            return "Queued"
        if action != "lend":
            raise ValueError("Unknown action")
        if loan:
            raise ValueError("Copy out until " + loan["due"])
        if first and first[0] != value:
            raise ValueError("Reserved for " + first[0])
        due = (today + timedelta(days=14)).isoformat()
        db.execute(
            "INSERT INTO loans(barcode,reader,issued,due) VALUES (?,?,?,?)",
            (code, value, today.isoformat(), due),
        )
        db.execute("DELETE FROM holds WHERE barcode=? AND reader=?", (code, value))
        return "Due " + due


def report(db, overdue=False, today=None):
    cutoff = (today or date.today()).isoformat()
    return db.execute(
        """SELECT c.barcode,title,l.reader,due,
 (SELECT reader FROM holds h WHERE h.barcode=c.barcode ORDER BY ticket LIMIT 1) AS next
 FROM copies c LEFT JOIN loans l ON c.barcode=l.barcode AND returned IS NULL
 WHERE ?=0 OR due<? ORDER BY due,c.barcode""",
        (int(overdue), cutoff),
    ).fetchall()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Campus lending desk")
    parser.add_argument("--db", default="desk.db")
    commands = parser.add_subparsers(dest="action", required=True)
    for name in [
        "add",
        "lend",
        "hold",
        "return",
        "cancel",
        "list",
        "overdue",
        "history",
    ]:
        sub = commands.add_parser(name)
        if name not in ["list", "overdue"]:
            sub.add_argument("barcode")
        if name in ["add", "lend", "hold", "cancel"]:
            sub.add_argument("value", metavar="TITLE" if name == "add" else "READER")
    args = parser.parse_args()
    db = connect(args.db)
    try:
        if args.action in ["list", "overdue", "history"]:
            rows = (
                db.execute(
                    "SELECT * FROM loans WHERE barcode=? ORDER BY id", (args.barcode,)
                )
                if args.action == "history"
                else report(db, args.action == "overdue")
            )
            for row in rows:
                print(
                    " | ".join(
                        f'{key}={row[key] if row[key]!=None else "-"}'
                        for key in row.keys()
                    )
                )
        else:
            print(change(db, args.action, args.barcode, getattr(args, "value", "")))
    except (ValueError, sqlite3.Error) as error:
        parser.error(str(error))
    finally:
        db.close()
