BEGIN;
CREATE SCHEMA desk;
REVOKE ALL ON SCHEMA desk FROM PUBLIC;
SET LOCAL search_path = desk;
CREATE TABLE roles (id text PRIMARY KEY);
INSERT INTO roles VALUES ('student'), ('librarian');
CREATE TABLE members (
 id text PRIMARY KEY, name text NOT NULL, email text NOT NULL UNIQUE,
 course text NOT NULL, active boolean NOT NULL DEFAULT true
);
CREATE UNIQUE INDEX email_unique ON members(lower(email));
CREATE TABLE users (
 id uuid PRIMARY KEY, member text UNIQUE NOT NULL REFERENCES members,
 role text NOT NULL DEFAULT 'student' REFERENCES roles, window_start timestamptz DEFAULT now(), hits int DEFAULT 0
);
CREATE TABLE settings (
 id text PRIMARY KEY CHECK(id='main'), days int NOT NULL CHECK(days BETWEEN 1 AND 180),
 rate int NOT NULL CHECK(rate BETWEEN 0 AND 1000), pickup int NOT NULL CHECK(pickup BETWEEN 1 AND 30)
);
INSERT INTO settings VALUES ('main',14,5,3);
CREATE TABLE categories(id text PRIMARY KEY);
CREATE TABLE books(
 id text PRIMARY KEY,title text NOT NULL, author text NOT NULL, isbn text NOT NULL,
 genre text NOT NULL, category text NOT NULL REFERENCES categories, publisher text NOT NULL,
 year int NOT NULL CHECK(year>=1000), cover text NOT NULL, archived boolean NOT NULL
);
CREATE UNIQUE INDEX isbn_unique ON books(isbn) WHERE isbn<>'';
CREATE TABLE copies(id text PRIMARY KEY, book text NOT NULL REFERENCES books, shelf text NOT NULL, archived boolean NOT NULL);
CREATE INDEX copy_book ON copies(book);
CREATE TABLE loans(
 id text PRIMARY KEY,copy text NOT NULL REFERENCES copies,member text NOT NULL REFERENCES members,
 issued date NOT NULL,due date NOT NULL,returned date,rate int NOT NULL CHECK(rate>=0),renewals int NOT NULL DEFAULT 0,
 CHECK(due>=issued AND (returned IS NULL OR returned>=issued))
);
CREATE UNIQUE INDEX one_open ON loans(copy) WHERE returned IS NULL;
CREATE INDEX history ON loans(member,issued DESC);
CREATE INDEX due_open ON loans(due) WHERE returned IS NULL;
CREATE TABLE reservations(
 id text PRIMARY KEY, copy text NOT NULL REFERENCES copies, member text NOT NULL REFERENCES members,
 ticket int UNIQUE NOT NULL, status text NOT NULL CHECK(status IN ('waiting','ready','expired','cancelled','collected')),expires date
);
CREATE UNIQUE INDEX one_hold ON reservations(copy,member) WHERE status IN ('waiting','ready');
CREATE UNIQUE INDEX one_ready ON reservations(copy) WHERE status='ready';
CREATE INDEX fifo ON reservations(copy,ticket);
CREATE TABLE fines(id text PRIMARY KEY,loan text UNIQUE NOT NULL REFERENCES loans,amount int NOT NULL CHECK(amount>0));
CREATE TABLE payments(id text PRIMARY KEY,fine text UNIQUE NOT NULL REFERENCES fines, amount int NOT NULL CHECK(amount>0), paid date NOT NULL);
CREATE TABLE notifications(id text PRIMARY KEY,member text NOT NULL REFERENCES members,message text NOT NULL,created date NOT NULL);
CREATE INDEX inbox ON notifications(member,created DESC);
CREATE TABLE activity(id text PRIMARY KEY,actor text NOT NULL REFERENCES members,action text NOT NULL,detail text NOT NULL,created timestamptz NOT NULL);
REVOKE ALL ON ALL TABLES IN SCHEMA desk FROM PUBLIC;
COMMIT;
