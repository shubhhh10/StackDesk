PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS copies (
  barcode TEXT PRIMARY KEY,
  title TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS loans (
  id INTEGER PRIMARY KEY,
  barcode TEXT REFERENCES copies NOT NULL,
  reader TEXT NOT NULL,
  issued TEXT NOT NULL,
  due TEXT NOT NULL,
  returned TEXT,
  CHECK (returned IS NULL OR returned >= issued)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open ON loans(barcode) WHERE returned IS NULL;
CREATE TABLE IF NOT EXISTS holds (
  ticket INTEGER PRIMARY KEY AUTOINCREMENT,
  barcode TEXT REFERENCES copies NOT NULL,
  reader TEXT NOT NULL,
  UNIQUE(barcode,reader)
);
