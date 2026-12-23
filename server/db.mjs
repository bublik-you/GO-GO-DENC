// SQL is intentionally shared between the local Node 24 database and PostgreSQL.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

const schema = `
CREATE TABLE IF NOT EXISTS accounts (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
  hash TEXT NOT NULL, consent_at BIGINT NOT NULL, consent_version TEXT NOT NULL,
  state TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  requested_at BIGINT, paid_until BIGINT NOT NULL DEFAULT 0,
  renew INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  digest TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
  expires BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiration ON sessions(expires);
CREATE TABLE IF NOT EXISTS feedback (
  account TEXT REFERENCES accounts ON DELETE CASCADE, at_ms BIGINT NOT NULL, message TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS events (
  account TEXT REFERENCES accounts ON DELETE CASCADE,
  visitor TEXT NOT NULL, at_ms BIGINT NOT NULL, name TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS visit_history ON events(visitor, at_ms);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY, account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE,
  amount INTEGER NOT NULL, renew INTEGER NOT NULL, created BIGINT NOT NULL, processed BIGINT
);
CREATE TABLE IF NOT EXISTS ai_usage (
  account TEXT NOT NULL REFERENCES accounts ON DELETE CASCADE, day TEXT NOT NULL, calls INTEGER NOT NULL,
  estimated_cents INTEGER NOT NULL, PRIMARY KEY (account,day)
);
CREATE TABLE IF NOT EXISTS wind_permissions (
  account TEXT PRIMARY KEY REFERENCES accounts ON DELETE CASCADE,
  terms TEXT NOT NULL, enabled INTEGER NOT NULL, changed BIGINT NOT NULL
);
CREATE TABLE IF NOT EXISTS wind_memory (
  account TEXT PRIMARY KEY REFERENCES accounts ON DELETE CASCADE, version TEXT NOT NULL, content TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS wind_provider_daily (
  day TEXT PRIMARY KEY, tokens BIGINT NOT NULL, errors INTEGER NOT NULL, unreported INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS ai_budget (
  day TEXT PRIMARY KEY, calls INTEGER NOT NULL
);`;

export async function connect(env) {
  if (env.DATABASE_URL) {
    const { Pool } = await import("pg");
    const pool = new Pool({ connectionString: env.DATABASE_URL, max: 8, connectionTimeoutMillis: 5000 });
    pool.on("error", () => console.error("WIND database connection interrupted"));
    await pool.query(schema);
    return {
      async run(fn) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const query = async (sql, ...args) => {
            let i = 0;
            const result = await client.query(sql.replaceAll("?", () => "$" + (++i)), args);
            return result.rows;
          };
          const result = await fn(query, " FOR UPDATE");
          await client.query("COMMIT");
          return result;
        } catch (error) {
          await client.query("ROLLBACK");
          throw error;
        } finally { client.release(); }
      },
      close: () => pool.end(),
    };
  }
  const file = env.WIND_DB || "data/wind.sqlite";
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const { DatabaseSync, backup } = await import("node:sqlite");
  const db = new DatabaseSync(file);
  db.exec("PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;");
  db.exec(schema);
  // Serialize callbacks so awaiting a query cannot interleave two transactions.
  let queue = Promise.resolve();
  return {
    run(fn) {
      const current = queue.then(async () => {
        db.exec("BEGIN IMMEDIATE");
        try {
          const result = await fn((sql, ...args) => db.prepare(sql).all(...args), "");
          db.exec("COMMIT");
          return result;
        } catch (error) {
          db.exec("ROLLBACK");
          throw error;
        }
      });
      queue = current.catch(() => {});
      return current;
    },
    backup: (path) => backup(db, path),
    close: async () => { await queue; db.close(); },
  };
}
