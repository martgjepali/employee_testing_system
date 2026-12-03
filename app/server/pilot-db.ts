import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";

let db: DatabaseSync | undefined;

export function database() {
  if (db) return db;
  // The database is deployment state on a mounted volume, not part of the build.
  const file = resolve(/* turbopackIgnore: true */ process.env.ASSESSMENT_DATABASE_PATH || ".assessment-data/pilot.sqlite");
  mkdirSync(dirname(file), { recursive: true });
  const connection = new DatabaseSync(file);
  connection.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      team TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      body TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS assessments (
      id TEXT PRIMARY KEY,
      status TEXT NOT NULL CHECK (status IN ('draft', 'open', 'closed')),
      body TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS assignments (
      assessment_id TEXT NOT NULL REFERENCES assessments(id),
      employee_id TEXT NOT NULL REFERENCES employees(id),
      PRIMARY KEY (assessment_id, employee_id)
    );
    CREATE TABLE IF NOT EXISTS attempts (
      assessment_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      started TEXT NOT NULL,
      result TEXT,
      PRIMARY KEY (assessment_id, employee_id),
      FOREIGN KEY (assessment_id, employee_id) REFERENCES assignments(assessment_id, employee_id)
    );
    CREATE TABLE IF NOT EXISTS sign_in_links (
      digest TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      created INTEGER NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sign_in_email ON sign_in_links(email, created);
    CREATE TABLE IF NOT EXISTS logins (
      digest TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
  `);
  db = connection;
  return connection;
}

export function transaction<T>(run: (db: DatabaseSync) => T) {
  const connection = database();
  connection.exec("BEGIN IMMEDIATE");
  try {
    const result = run(connection);
    connection.exec("COMMIT");
    return result;
  } catch (error) {
    connection.exec("ROLLBACK");
    throw error;
  }
}
