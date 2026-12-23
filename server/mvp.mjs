import { memoryFor, editMemory } from "./wind-context.mjs";
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import { connect } from "./db.mjs";
import { billing, price, HttpError } from "./mvp-billing.mjs";
import { createChat } from "./mentor.mjs";

const derive = promisify(scrypt);
const hash = (value) => createHash("sha256").update(value).digest("hex");
const terms = "wind-dialogue-v1";
const day = 86_400_000;
const maxState = 5 * 1024 * 1024;
const dist = fileURLToPath(new URL("../dist/", import.meta.url));
const events = new Set(["first_launch", "diagnosis", "wind_first", "first_lesson", "simulator", "first_operation",
  "premium_view", "return", "free_complete", "task", "wind"]);
const types = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "application/javascript",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp",
  ".woff2": "font/woff2", ".woff": "font/woff", ".webmanifest": "application/manifest+json",
  ".json": "application/json", ".md": "text/plain; charset=utf-8",
};

async function staticFile(request, response, path) {
  if (!["GET", "HEAD"].includes(request.method)) throw new HttpError(405, "method_denied");
  const file = resolve(join(dist, path === "/" ? "index.html" : path));
  const contentType = types[extname(file)];
  if (!file.startsWith(resolve(dist) + sep) || !contentType) throw new HttpError(404, "not_found");
  let bytes;
  try { bytes = await readFile(file); }
  catch { throw new HttpError(404, "not_found"); }
  response.writeHead(200, {
    "Content-Type": contentType, "Content-Length": bytes.length,
    "Cache-Control": /^\/assets\/.+-[a-zA-Z0-9_-]{8,}\./.test(path) ? "public, max-age=31536000, immutable" : "no-cache",
  });
  response.end(request.method === "HEAD" ? undefined : bytes);
}

async function bodyText(request, limit) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"] ?? "")) throw new HttpError(415, "content_type");
  if (Number(request.headers["content-length"]) > limit) throw new HttpError(413, "body_too_large");
  let size = 0;
  const chunks = [];
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, "body_too_large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

function readBody(raw) {
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error();
    return data;
  } catch { throw new HttpError(400, "invalid_body"); }
}

function stateJSON(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)
    || Object.entries(value).some(([k, v]) => !/^denc\.[A-Za-z0-9._:-]{1,160}$/.test(k) || typeof v !== "string"))
    throw new HttpError(400, "invalid_state");
  const state = JSON.stringify(value);
  if (Buffer.byteLength(state) > maxState) throw new HttpError(413, "body_too_large");
  return state;
}

function readEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  if (typeof value !== "string" || email.length > 254 || !/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/u.test(email))
    throw new HttpError(400, "invalid_email");
  return email;
}

async function passwordHash(password, stored) {
  if (typeof password !== "string" || password.length < 10 || password.length > 256)
    throw new HttpError(400, "weak_password");
  const salt = stored?.split(":")[0] ?? randomBytes(16).toString("hex");
  const key = await derive(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return salt + ":" + key.toString("hex");
}

async function verify(password, account) {
  // Derive a password even if the account is absent.
  const actual = await passwordHash(password, account?.hash);
  if (!account || !timingSafeEqual(Buffer.from(actual), Buffer.from(account.hash)))
    throw new HttpError(401, "invalid_credentials");
}

function visitorId(visitor) {
  return typeof visitor === "string" && /^[A-Za-z0-9_-]{8,100}$/.test(visitor) ? hash(visitor) : undefined;
}

function limiter(now) {
  const counters = new Map();
  return (key, max) => {
    const time = now();
    if (counters.size >= 1000) {
      for (const [k, item] of counters) if (time >= item.end) counters.delete(k);
    }
    const current = counters.get(key);
    if (!current && counters.size >= 20000) throw new HttpError(429, "busy");
    const entry = current && time < current.end ? current : { count: 0, end: time + 60_000 };
    if (++entry.count > max) throw new HttpError(429, "rate_limit");
    counters.set(key, entry);
  };
}

function integer(value, fallback) {
  const n = Number(value ?? fallback);
  if (!Number.isSafeInteger(n) || n < 0 || n > 1000000) throw new Error("Invalid daily quota or AI price");
  return n;
}

function aiMeter(db, env, now) {
  const free = integer(env.WIND_AI_FREE_DAILY, 5);
  const premium = integer(env.WIND_AI_PREMIUM_DAILY, 35);
  const total = integer(env.WIND_AI_TOTAL_DAILY, 200);
  const estimate = integer(env.WIND_AI_CALL_CENTS, 0);
  return (id, paid) => db.run(async (query) => {
    const date = new Date(now()).toISOString().slice(0, 10);
    if (!total || !(paid ? premium : free)) throw new HttpError(429, "daily_limit");
    // Reserve both counters in a transaction before contacting the provider.
    // The global counter persists even after an individual account is deleted.
    const [global] = await query(`INSERT INTO ai_budget (day,calls) VALUES (?,1)
      ON CONFLICT(day) DO UPDATE SET calls=ai_budget.calls+1 WHERE ai_budget.calls < ? RETURNING calls`, date, total);
    if (!global) throw new HttpError(429, "daily_limit");
    const [user] = await query(`INSERT INTO ai_usage (account,day,calls,estimated_cents) VALUES (?,?,1,?)
      ON CONFLICT(account,day) DO UPDATE SET calls=ai_usage.calls+1, estimated_cents=ai_usage.estimated_cents+?
      WHERE ai_usage.calls < ? RETURNING calls`, id, date, estimate, estimate, paid ? premium : free);
    if (!user) throw new HttpError(429, "daily_limit");
  });
}

function origins(env) {
  if (env.WIND_ORIGIN) {
    const url = new URL(env.WIND_ORIGIN);
    if (url.protocol !== "https:" || url.origin !== env.WIND_ORIGIN) throw new Error("WIND_ORIGIN must be an HTTPS origin");
    return [url.origin];
  }
  if (env.NODE_ENV === "production") throw new Error("WIND_ORIGIN required in production");
  return ["127.0.0.1", "localhost"].flatMap(host =>
    [8788, 4173, 5173, 5174, 5183, Number(env.PORT ?? 8788)].map(port => "http://" + host + ":" + port));
}

export async function createMvpServer({ env = process.env, now = Date.now, chat = createChat({ env }) } = {}) {
  const allowed = origins(env);
  const limit = limiter(now);
  const db = await connect(env);
  const pay = billing({ env, db, now });
  const freeMvp = env.WIND_FREE_MVP === "true";
  const charge = aiMeter(db, freeMvp ? {...env, WIND_AI_FREE_DAILY:"5"} : env, now);
  const name = env.WIND_ORIGIN ? "__Host-wind" : "wind_sid";
  const cookie = (token = "") => name + "=" + token + "; Path=/; HttpOnly; SameSite=Strict; Max-Age="
    + (token ? 14 * 86400 : 0) + (env.WIND_ORIGIN ? "; Secure" : "");
  const find = (digest) => db.run(async query => (await query(`SELECT a.* FROM accounts a
    JOIN sessions s ON a.id=s.account WHERE s.digest=? AND s.expires>?`, digest, now()))[0]);
  const view = (account, full = true) => ({
    user: account ? { id: account.id, email: account.email } : null,
    ...(full ? { state: account ? JSON.parse(account.state) : {} } : {}),
    revision: account?.revision ?? 0, subscription: pay.subscription(account), price,
    testPayments: !freeMvp && pay.enabled, ai: chat.enabled, freeMvp,
  });

  async function authenticate(body, register, digest, response) {
    const email = readEmail(body.email);
    const token = randomBytes(32).toString("hex");
    let account;
    if (register) {
      if (body.consent !== true) throw new HttpError(400, "consent_required");
      const state = stateJSON(body.state ?? {});
      account = { id: randomUUID(), hash: await passwordHash(body.password), state };
    } else {
      account = await db.run(async q => (await q("SELECT * FROM accounts WHERE email=?", email))[0]);
      await verify(body.password, account);
    }
    await db.run(async query => {
      if (register) {
        const [created] = await query(`INSERT INTO accounts (id,email,hash,consent_at,consent_version,state)
          VALUES (?,?,?,?,'mvp-2026-12',?) ON CONFLICT(email) DO NOTHING RETURNING id`,
          account.id, email, account.hash, now(), account.state);
        if (!created) throw new HttpError(409, "email_exists");
        const visitor = visitorId(body.visitor);
        if (visitor) await query("UPDATE events SET account=?,visitor=? WHERE account IS NULL AND visitor=?", account.id, account.id, visitor);
        await query("INSERT INTO events VALUES (?,?,?,?)", account.id, account.id, now(), "registration");
      }
      await query("DELETE FROM sessions WHERE expires<=? OR digest=?", now(), digest);
      await query("INSERT INTO sessions VALUES (?,?,?)", hash(token), account.id, now() + day * 14);
    });
    response.setHeader("Set-Cookie", cookie(token));
    return renew(await find(hash(token)), hash(token));
  }

  async function renew(account, digest) {
    if (!freeMvp && pay.enabled && account?.renew && !pay.subscription(account).premium) {
      await pay.checkout(account, true, true);
      return find(digest);
    }
    return account;
  }

  const server = createServer({ headersTimeout: 10000, requestTimeout: 30000 }, async (request, response) => {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Referrer-Policy", "no-referrer");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("X-Frame-Options", "DENY");
    response.setHeader("Permissions-Policy", "microphone=(), camera=(), geolocation=()");
    response.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'self'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; form-action 'self'");
    if (env.WIND_ORIGIN) response.setHeader("Strict-Transport-Security", "max-age=31536000");
    const json = (data, status = 200) => {
      if (response.destroyed) return;
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...(status === 413 && { Connection: "close" }) });
      response.end(JSON.stringify(data));
    };
    try {
      const path = request.url.split("?")[0];
      if (!path.startsWith("/api/")) return await staticFile(request, response, path);
      const route = path.slice(5);
      const method = request.method;
      const origin = request.headers.origin;
      const browserWrite = ["POST", "PUT"].includes(method) && route !== "payments/webhook";
      if ((env.WIND_ORIGIN && browserWrite && !origin) || (origin && !allowed.includes(origin))
        || request.headers["sec-fetch-site"] === "cross-site")
        throw new HttpError(403, "origin_denied");
      const ip = (env.WIND_TRUST_PROXY === "true" && request.headers["x-real-ip"]) || request.socket.remoteAddress;
      limit("all:" + ip, 480);
      if (route === "health" && method === "GET") {
        await db.run(q => q("SELECT 1"));
        return json({ ok: true });
      }
      const token = (request.headers.cookie ?? "").split(/;\s*/).find(part => part.startsWith(name + "="))?.slice(name.length + 1);
      const digest = hash(token || "");
      const full = route === "register" || route === "state";
      const raw = ["PUT", "POST"].includes(method) ? await bodyText(request, full ? maxState + 8192 : 8192) : "";
      if (route === "payments/webhook" && method === "POST") {
        if (freeMvp) throw new HttpError(403,"free_mvp");
        return json(await pay.notify(raw, request.headers["x-wind-signature"]));
      }
      const body = raw ? readBody(raw) : {};
      if ((route === "register" || route === "login") && method === "POST") {
        limit("auth:" + ip, 15);
        const account = await authenticate(body, route === "register", digest, response);
        return json(view(account));
      }
      const account = token ? await find(digest) : undefined;
      if (route === "session" && method === "GET") return json(view(await renew(account, digest)));
      const id = account?.id;
      if ((account || request.headers["x-user-id"]) && (!id || id !== request.headers["x-user-id"]))
        throw new HttpError(401, "auth");
      if (route === "feedback" && method === "POST") {
        limit("feedback:" + ip, 5);
        if (typeof body.text !== "string" || !body.text.trim() || body.text.length > 2000) throw new HttpError(400, "invalid_feedback");
        await db.run(query => query("INSERT INTO feedback VALUES (?,?,?)", id ?? null, now(), body.text.trim()));
        return json({ ok: true });
      }
      if (route === "event" && method === "POST") {
        const visitor = id ?? visitorId(body.visitor);
        if (!visitor || !events.has(body.name) || Object.keys(body).some(k => k !== "visitor" && k !== "name"))
          throw new HttpError(400, "invalid_event");
        await db.run(query => query("INSERT INTO events VALUES (?,?,?,?)", id ?? null, visitor, now(), body.name));
        return json({ ok: true });
      }
      if (freeMvp && method === "GET" && ["premium/course", "premium/simulators"].includes(route)) {
        const source = route === "premium/course" ? "./mvp-course.json" : "./simulators.json";
        return json(JSON.parse(await readFile(new URL(source, import.meta.url), "utf8")));
      }
      if (!account) throw new HttpError(401, "auth");
      if (route === "state" && method === "PUT") {
        const state = stateJSON(body.state);
        if (!Number.isSafeInteger(body.revision) || body.revision < 0) throw new HttpError(400, "invalid_revision");
        const [saved] = await db.run(query => query("UPDATE accounts SET state=?,revision=revision+1 WHERE id=? AND revision=? RETURNING revision",
          state, id, body.revision));
        if (!saved) throw new HttpError(409, "revision_conflict");
        return json(saved);
      }
      if ((route === "logout" || route === "delete") && method === "POST") {
        if (route === "delete") {
          limit("auth:" + ip, 15);
          await verify(body.password, account);
          await db.run(query => query("DELETE FROM accounts WHERE id=?", id));
        } else await db.run(query => query("DELETE FROM sessions WHERE digest=?", digest));
        response.setHeader("Set-Cookie", cookie());
        return json({ ok: true });
      }
      const premium = freeMvp || pay.subscription(account).premium;
      const permission = async () => {
        const [row] = await db.run(q=>q("SELECT enabled FROM wind_permissions WHERE account=? AND terms=?",id,terms));
        return {terms,enabled:row?.enabled===1,decided:!!row};
      };
      if (route === "wind/permission" && ["GET","POST"].includes(method)) {
        if (method==="POST") {
          if (body.terms!==terms || typeof body.enabled!=="boolean") throw new HttpError(409,"terms_changed");
          await db.run(q=>q(`INSERT INTO wind_permissions(account,terms,enabled,changed) VALUES (?,?,?,?)
            ON CONFLICT(account) DO UPDATE SET terms=excluded.terms, enabled=excluded.enabled, changed=excluded.changed`,
            id,terms,Number(body.enabled),now()));
        }
        return json(await permission());
      }
      if (route==="wind/dialogue" && (!(await permission()).enabled || body.terms!==terms))
        throw new HttpError(403,"consent_required");
      if (route === "wind/memory" && ["GET","POST"].includes(method)) {
        limit("memory:"+id,40);
        return json(method === "GET" ? await memoryFor(db,account) : await editMemory(db,account,body));
      }
      if ((route === "chat" || route === "wind/dialogue") && method === "POST") {
        if (!chat.enabled) throw new HttpError(503, "not_configured");
        limit("chat:" + id, 12);
        const cancel = new AbortController();
        response.on("close", () => cancel.abort());
        const date = new Date(now()).toISOString().slice(0,10);
        const record = ({tokens,errors}) => db.run(q=>q(`INSERT INTO wind_provider_daily(day,tokens,errors,unreported)
          VALUES (?,?,?,?) ON CONFLICT(day) DO UPDATE SET tokens=wind_provider_daily.tokens+excluded.tokens,
          errors=wind_provider_daily.errors+excluded.errors,unreported=wind_provider_daily.unreported+excluded.unreported`,
          date,tokens ?? 0,errors,Number(tokens === undefined)));
        const options = {body,premium,signal:cancel.signal,consume:()=>charge(id,freeMvp ? false : premium),record};
        if (route === "wind/dialogue") return json(await chat.dialogue({...options,account,db}));
        return await chat.handle({...options,response,userId:id});
      }
      if (freeMvp && ["premium/request","premium/checkout","premium/cancel"].includes(route)) throw new HttpError(403,"free_mvp");
      if (route === "premium/request" && method === "POST") {
        await db.run(query => query("UPDATE accounts SET requested_at=? WHERE id=?", now(), id));
      } else if (route === "premium/checkout" && method === "POST") {
        if (body.test !== true) throw new HttpError(403, "test_disabled");
        await pay.checkout(account, body.renew);
      } else if (route === "premium/cancel" && method === "POST") {
        await db.run(async query => {
          const [changed] = await query("UPDATE accounts SET renew=0 WHERE id=? AND renew=1 RETURNING id", id);
          if (changed) await query("INSERT INTO events VALUES (?,?,?,?)", id, id, now(), "cancel");
        });
      } else if (route.startsWith("premium/")) {
        if (!premium) throw new HttpError(403, "premium_required");
        if (route === "premium/insights" && method === "POST") {
          if (typeof body.month !== "string" || (body.month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.month))
            || typeof body.walletId !== "string")
            throw new HttpError(400, "invalid_body");
          const { insights } = await import("./insights.mjs");
          return json(insights(JSON.parse(account.state), body.month, body.walletId));
        }
        if (method !== "GET" || !["premium/course", "premium/simulators"].includes(route)) throw new HttpError(404, "not_found");
        const source = route === "premium/course" ? "./mvp-course.json" : "./simulators.json";
        return json(JSON.parse(await readFile(new URL(source, import.meta.url), "utf8")));
      } else throw new HttpError(404, "not_found");
      return json(view(await find(digest), false));
    } catch (error) {
      if (response.headersSent) { response.end(); return; }
      if (error instanceof HttpError || (Number.isInteger(error.status) && error.status >= 400 && error.status < 600 && /^[a-z_]{1,40}$/.test(error.message)))
        return json({ error: error.message }, error.status);
      // Do not log request content, tokens, SQL arguments or provider responses.
      console.error("WIND request failed", error.name);
      json({ error: "service_unavailable" }, 503);
    }
  });
  server.once("close", () => void db.close());
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.umask(0o077);
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.env.PORT ?? 8788);
  const server = await createMvpServer();
  server.listen(port, host, () => console.log("WIND MVP listening on", host, port));
  for (const name of ["SIGINT", "SIGTERM"]) process.once(name, () => server.close());
}
