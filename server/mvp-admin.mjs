import { mkdir, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import { connect } from "./db.mjs";

const day = 86_400_000;
const rate = (n, d) => d ? Number((n / d).toFixed(4)) : null;

// Aggregate from a consented launch cohort. Remove identifiers before display.
// A D7 cohort excludes visitors first seen less than 7 UTC calendar days ago.
export async function metrics(db, now = Date.now()) {
  return db.run(async q => {
    const rows = await q("SELECT visitor,at_ms,name FROM events ORDER BY at_ms");
    const counts = {};
    const cohort = new Map();
    for (const {visitor, at_ms, name} of rows) {
      counts[name] = (counts[name] ?? 0) + 1;
      const date = Math.floor(Number(at_ms) / day);
      if (name === "first_launch" && !cohort.has(visitor)) {
        cohort.set(visitor, {start: date, names: new Set(), visits: new Set(), tasks: 0, turns: 0});
      }
      const person = cohort.get(visitor);
      if (!person) continue;
      person.names.add(name);
      if (name === "return") person.visits.add(date - person.start);
      if (name === "task") person.tasks++;
      if (name === "wind") person.turns++;
    }
    const people = [...cohort.values()];
    const convert = name => rate(people.filter(p => p.names.has(name)).length, people.length);
    const mean = field => rate(people.reduce((sum, p) => sum + p[field], 0), people.length);
    const retention = n => {
      const mature = people.filter(p => Math.floor(now / day) - p.start >= n);
      return rate(mature.filter(p => p.visits.has(n)).length, mature.length);
    };
    const [usage] = await q(`SELECT COUNT(DISTINCT account) AS users, SUM(calls) AS calls,
      SUM(estimated_cents) AS cents FROM ai_usage`);
    const [provider] = await q("SELECT SUM(tokens) AS tokens, SUM(errors) AS errors, SUM(unreported) AS missing FROM wind_provider_daily");
    const [waiting] = await q("SELECT COUNT(*) AS n FROM accounts WHERE requested_at IS NOT NULL");
    return {
      events: counts, visitors: people.length, registration: convert("registration"),
      freeCompletion: convert("free_complete"), sandboxPremium: convert("payment"),
      d1: retention(1), d7: retention(7), tasksPerVisitor: mean("tasks"), windTurnsPerVisitor: mean("turns"),
      requestsForPremium: Number(waiting.n), aiReservedCalls: Number(usage.calls),
      aiTokens:Number(provider.tokens), aiErrors:Number(provider.errors), aiMissingUsage:Number(provider.missing),
      aiEstimatedRubPerAiUser: rate(Number(usage.cents), Number(usage.users) * 100),
    };
  });
}

// Never pass credentials as process arguments or log database errors verbatim.
export async function backup(env) {
  const dir = env.WIND_BACKUPS || "backups";
  await mkdir(dir, {recursive: true, mode: 0o700});
  const file = join(dir, "wind-" + new Date().toISOString().slice(0, 10) + "-" + randomUUID()
    + (env.DATABASE_URL ? ".dump" : ".sqlite"));
  try {
    if (env.DATABASE_URL) {
      const url = new URL(env.DATABASE_URL);
      const childEnv = {
        PATH: process.env.PATH,
        PGHOST: url.hostname, PGPORT: url.port || "5432", PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
        PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
        PGSSLMODE: url.searchParams.get("sslmode") || "prefer",
      };
      await promisify(execFile)("pg_dump", ["--format=custom", "--no-owner", "--no-acl", "--file", file], {env:childEnv});
    } else {
      const db = await connect(env);
      try { await db.backup(file); } finally { await db.close(); }
    }
    return file;
  } catch (error) {
    await unlink(file).catch(() => {});
    throw error;
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  try {
    if (process.argv[2] === "backup") console.log(await backup(process.env));
    else if (process.argv[2] === "metrics") {
      const db = await connect(process.env);
      try { console.log(JSON.stringify(await metrics(db), null, 2)); } finally { await db.close(); }
    } else throw new Error("unknown_command");
  } catch (error) {
    console.error("WIND admin command failed", error.code || error.name);
    process.exitCode = 1;
  }
}
