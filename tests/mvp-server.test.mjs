import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createHmac, randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createMvpServer } from "../server/mvp.mjs";
import { billing, nextMonth, price } from "../server/mvp-billing.mjs";
import { backup, metrics } from "../server/mvp-admin.mjs";
import { connect } from "../server/db.mjs";

const day = 86_400_000;
const now = Date.UTC(2026, 11, 17);
const password = () => randomBytes(16).toString("base64url");
const signKey = randomBytes(32).toString("hex");
const sandbox = { WIND_TEST_PAYMENTS: "true", WIND_TEST_SIGNING_KEY: signKey };
const guest = () => ({ email: randomUUID() + "@example.test", password: password(), consent: true });
const chat = {
  enabled: true,
  async handle({consume, response, premium}) {
    await consume();
    response.end(JSON.stringify({premium}));
  },
};

async function fixture(t, options = {}) {
  const temp = await mkdtemp(join(tmpdir(), "wind-api-test-"));
  const env = { WIND_DB: join(temp, "wind.sqlite"), WIND_BACKUPS: temp, ...options };
  let clock = now;
  const server = await createMvpServer({ env, now: () => clock, chat });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await once(server, "close");
    await rm(temp, {recursive:true, force:true});
  });
  const base = "http://127.0.0.1:" + server.address().port + "/api/";
  const request = async (path, data, actor, status = 200, headers = {}) => {
    const response = await fetch(base + path, {
      method: path === "state" ? "PUT" : data !== undefined ? "POST" : "GET",
      headers: {
        "Content-Type":"application/json",
        ...(actor ? {Cookie:actor.cookie, "X-User-Id":actor.user.id} : {}), ...headers,
      },
      body: data !== undefined ? JSON.stringify(data) : undefined,
    });
    const parsed = await response.json();
    assert.equal(response.status, status, path + " returned status " + response.status + " " + (parsed.error || ""));
    assert.equal(response.headers.get("cache-control"), "no-store");
    return {...parsed, cookie:response.headers.get("set-cookie")};
  };
  return {request, env, advance: delta => { clock += delta; }};
}

async function roundtrip(t, databaseURL) {
  const {request, env, advance} = await fixture(t, {
    DATABASE_URL:databaseURL, ...sandbox, WIND_AI_FREE_DAILY:"1", WIND_AI_PREMIUM_DAILY:"2",
    WIND_AI_TOTAL_DAILY:"3", WIND_AI_CALL_CENTS:"14",
  });
  const a = guest(), b = guest(), visitor = randomUUID();
  await request("event", {name:"first_launch", visitor});
  await request("register", {...a, consent:false}, null, 400);
  const first = await request("register", {...a, visitor});
  assert.match(first.cookie, /HttpOnly; SameSite=Strict/);
  assert.equal(first.price, 296);
  assert.equal(first.subscription.premium, false);
  assert.equal(first.user.email, a.email);
  assert.equal(first.user.hash, undefined);
  const other = await request("register", b);
  const saved = {
    "denc.ledger.batch.sample":JSON.stringify([1, 2, 3, 4, 5].map(i =>
      ({kind:"expense", date:"2026-12-0" + i, cents:i * 100, unplanned:i === 1}))),
    "denc.learning.progress":JSON.stringify({completed:["budget"]}),
    "denc.mvp.premium":"true",
  };
  await request("state", {state:{outside:"x"},revision:0}, first, 400);
  await request("state", {state:saved,revision:0}, first, 401, {"X-User-Id":other.user.id});
  const result = await request("state", {state:saved,revision:0}, first);
  assert.equal(result.revision,1);
  await request("state", {state:{},revision:0}, first,409);
  assert.deepEqual((await request("session", undefined, other)).state, {});
  await request("premium/course", undefined, first, 403);
  await request("premium/simulators", undefined, other, 403);
  await request("premium/insights", {month:"",walletId:""}, first,403);
  await request("event", {name:"wind",text:"irrelevant"}, first,400);
  await request("event", {name:"payment"}, first,400);
  await request("feedback", {text:"Всё понятно"}, first);
  await request("chat", {}, first);
  await request("chat", {}, first,429);
  assert.ok((await request("premium/request", {}, first)).subscription.requested);
  await request("premium/checkout", {}, first,403);
  const checkout = await request("premium/checkout", {test:true,renew:true}, first);
  assert.ok(checkout.subscription.premium && checkout.subscription.renew);
  assert.equal(checkout.state, undefined);
  assert.equal(checkout.subscription.until,new Date(nextMonth(now)).toISOString());
  await request("premium/course", undefined, first);
  await request("premium/simulators", undefined, first);
  assert.equal((await request("premium/insights",{month:"", walletId:""}, first)).median, 300);
  assert.ok((await request("chat", {}, first)).premium);
  await request("chat", {}, first,429);
  await request("chat", {}, other);
  const third = await request("register", guest());
  await request("chat", {}, third,429);
  await request("premium/course", undefined, other,403);
  const cancelled = await request("premium/cancel",{},first);
  assert.equal(cancelled.subscription.renew,false);
  assert.equal(cancelled.subscription.premium,true);
  await request("logout",{},first);
  await request("feedback",{text:"test"},first,401);
  await request("login",{...a,password:password()},null,401);
  advance(day);
  const returning = await request("login",a);
  await request("event",{name:"return"},returning);
  assert.deepEqual(returning.state,saved);
  const db = await connect(env);
  try {
    const report = await metrics(db,now + day);
    assert.equal(report.d1,1);
    assert.equal(report.d7,null);
    assert.equal(report.sandboxPremium,1);
    assert.equal(report.aiEstimatedRubPerAiUser,0.21);
    assert.ok(!JSON.stringify(report).includes(first.user.id));
  } finally { await db.close(); }
  advance(31 * day);
  assert.equal((await request("session",undefined,returning)).user,null);
  const expired = await request("login",a);
  assert.equal(expired.subscription.premium,false);
  assert.deepEqual(expired.state,saved);
  await request("delete",{password:password()},expired,401);
  await request("delete",{password:a.password},expired);
  await request("login",a,null,401);
  const check = await connect(env);
  try {
    for (const table of ["events","feedback","ai_usage","orders","sessions"]) {
      const remaining = await check.run(q=>q("SELECT 1 FROM " + table + " WHERE account=?",first.user.id));
      assert.deepEqual(remaining,[]);
    }
  } finally { await check.close(); }
}

test("MVP account isolation, revision checks, quota, Premium, consent and deletion in SQLite", t=>roundtrip(t));
if (process.env.WIND_TEST_POSTGRES) {
  test("MVP account and Premium roundtrip in an isolated PostgreSQL schema", async t => {
    const {Client} = await import("pg");
    const client = new Client({connectionString:process.env.WIND_TEST_POSTGRES});
    const schema = "wind_test_" + randomUUID().replaceAll("-","");
    await client.connect();
    await client.query("CREATE SCHEMA " + schema);
    const target = new URL(process.env.WIND_TEST_POSTGRES);
    target.searchParams.set("options", "-c search_path=" + schema);
    t.after(async () => {
      await client.query("DROP SCHEMA " + schema + " CASCADE");
      await client.end();
    });
    await roundtrip(t, target.href);
  });
}

test("production only accepts configured HTTPS origin, protects cookies and disables payments by default",async t => {
  const origin = "https://wind.example.test";
  const {request} = await fixture(t,{NODE_ENV:"production",WIND_ORIGIN:origin});
  await request("register",guest(),null,403);
  await request("register",guest(),null,403,{origin:"https://other.example.test"});
  const user = await request("register",guest(),null,200,{origin});
  assert.match(user.cookie,/^__Host-wind=.*; Secure$/);
  await request("premium/checkout",{test:true},user,403,{origin});
  await request("payments/webhook",{},null,403);
});

test("signed sandbox notifications reject forgery and credit at most one calendar month", async t => {
  const {env, request, advance} = await fixture(t,sandbox);
  const a = guest();
  const user = await request("register",a);
  const db = await connect(env);
  try {
    const id = randomUUID();
    await db.run(q=>q("INSERT INTO orders (id,account,amount,renew,created) VALUES (?,?,?,?,?)",id,user.user.id,price*100,1,now));
    const event = {id,amount:price*100,currency:"RUB",status:"sandbox_paid",timestamp:now};
    const pay = billing({db,env,now:()=>now});
    const signed = data=>createHmac("sha256",signKey).update(JSON.stringify(data)).digest("hex");
    await request("payments/webhook",event,null,403,{"x-wind-signature":signed({...event, id:"changed"})});
    const changed = {...event,amount:price};
    await assert.rejects(pay.notify(JSON.stringify(changed),signed(changed)),/invalid_notification/);
    const deliveries = await Promise.all([0,1].map(()=>request("payments/webhook",event,null,200,{"x-wind-signature":signed(event)})));
    assert.deepEqual(deliveries.map(r=>r.duplicate).sort(),[false,true]);
    assert.equal(nextMonth(Date.UTC(2027,0,31)),Date.UTC(2027,1,28));
    assert.equal(nextMonth(Date.UTC(2028,0,31)),Date.UTC(2028,1,29));
    advance(32*day);
    const renewed = await request("login",a);
    assert.equal(renewed.subscription.premium,true);
    assert.equal(renewed.subscription.until,new Date(nextMonth(now + 32*day)).toISOString());
  } finally { await db.close(); }
});

test("SQLite backup is readable and contains committed progress",async t => {
  const {env, request} = await fixture(t);
  const state = {"denc.mvp.progress":"1"};
  await request("register",{...guest(),state});
  const file = await backup(env);
  const restored = await connect({WIND_DB:file});
  try {
    const [row] = await restored.run(q=>q("SELECT state FROM accounts"));
    assert.deepEqual(JSON.parse(row.state),state);
  } finally { await restored.close(); }
});

test("free MVP keeps the shared AI quota and account data while disabling payments", async t=>{
  const {request} = await fixture(t,{...sandbox,WIND_FREE_MVP:"true",WIND_AI_FREE_DAILY:"99",WIND_AI_PREMIUM_DAILY:"35"});
  assert.equal((await request("session")).freeMvp,true);
  assert.ok(Object.keys(await request("premium/course")).length > 1);
  assert.ok(Object.keys(await request("premium/simulators")).length > 1);
  const person=guest();
  const first=await request("register",person);
  assert.equal(first.freeMvp,true);
  assert.equal(first.testPayments,false);
  const snapshot={"denc.mvp.course":JSON.stringify({done:["budget-1"]}),"denc.ledger.entry.one":"{}"};
  await request("state",{state:snapshot,revision:0},first);
  await request("payments/webhook",{},undefined,403);
  await request("premium/checkout",{test:true,renew:true},first,403);
  await request("premium/request",{},first,403);
  await request("premium/cancel",{},first,403);
  await request("premium/course",undefined,first);
  await request("premium/simulators",undefined,first);
  for(let i=0;i<5;i++) await request("chat",{},first);
  await request("chat",{},first,429);
  assert.deepEqual((await request("session",undefined,first)).state,snapshot);
  await request("logout",{},first);
  const again=await request("login",person);
  assert.equal(again.freeMvp,true);
  assert.deepEqual(again.state,snapshot);
});
