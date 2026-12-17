import test from "node:test";
import assert from "node:assert/strict";
import { createChat } from "../server/mentor.mjs";
import { parseOperation, sensitive } from "../src/wind/behavior/mentorIntent.mjs";

const env = { WIND_AI_KEY: "unit-test", WIND_AI_FOLDER: "unit-test-project" };
const input = { consent: true, mode: "supportive", task: "overview", concepts: ["budget"] };
const traits = { friendliness: 60, strictness: 20, humor: 40, emotion: 80, detail: 55, initiative: 80 };
const completed = { type: "response.completed" };
const delta = text => ({ type: "response.output_text.delta", delta: text });

function sse(...events) {
  const bytes = Buffer.from(events.map(event => "event: " + event.type + "\r\ndata: " + JSON.stringify(event) + "\r\n\r\n").join(""));
  // Split inside strings, Cyrillic characters and frame boundaries.
  return new Response(new ReadableStream({
    start(controller) {
      for (let i = 0; i < bytes.length; i += 5) controller.enqueue(bytes.subarray(i, i + 5));
      controller.close();
    },
  }));
}
function fixture(fetchApi, config = env) {
  const calls = [], writes = [];
  const chat = createChat({ env: config, fetchApi });
  const response = {
    writeHead(status, headers) { assert.equal(status, 200); assert.equal(headers["Cache-Control"], "no-store"); },
    write(data) { writes.push(JSON.parse(data)); },
    end() { this.closed = true; },
  };
  return {
    chat, writes, response, calls,
    run(options = {}) {
      return chat.handle({ body: input, userId: "person", response, premium: false, consume: () => calls.push(true), ...options });
    },
  };
}

test("WIND proposes single ruble entries with local dates and exact kopecks", () => {
  assert.deepEqual(parseOperation("Сегодня потратил 350 рублей на кофе"), {
    kind: "expense", daysAgo: 0, category: "cafe", cents: 35000, description: "Кофе",
  });
  assert.deepEqual(parseOperation("Позавчера получила 12 345,67 ₽ за подработку"), {
    kind: "income", daysAgo: 2, category: "freelance", cents: 1234567, description: "",
  });
  assert.deepEqual(parseOperation("Вчера спонтанно купила продукты за 900.5"), {
    kind: "expense", daysAgo: 1, category: "groceries", cents: 90050, description: "", unplanned: true,
  });
  assert.equal(parseOperation("Расход: 0,01 ₽ на метро").cents, 1);
});

test("questions, ambiguous amounts, invalid currency and private identifiers never propose a write", () => {
  for (const text of [
    "Потратил 500 рублей?", "Если потратил 500 ₽", "Не потратил 500 ₽", "Потратил 100 и 200 ₽",
    "Купил кофе за 5 евро", "Купил кофе за 100 USD", "Потратил 1000,233", "Получил -100 ₽",
    "Инфляция 5%", "Потратил 0 ₽", "Получил 10 тыс. рублей", "В пятницу потратил 50 ₽",
    "Завтра получил 10 рублей", "Получил 20 и потратил 5", "Получил 9999999999", "Мой пароль: abcdef",
  ]) assert.equal(parseOperation(text), undefined, text);
  for (const text of ["example@test.invalid", "мой пароль: abc123", "Код из СМС 9999", "1234-1111-2222-3333"]) {
    assert.equal(sensitive(text), true);
  }
});

test("no provider without server credentials, authenticated user, consent and verified concept", async () => {
  assert.equal(createChat({ env: {} }).enabled, false);
  assert.equal(createChat({ env: { ...env, WIND_AI_PROVIDER: "invalid" } }).enabled, false);
  assert.equal(createChat({ env: {
    ...env, WIND_AI_PROVIDER: "openai-compatible", WIND_AI_BASE: "http://example.test", WIND_AI_MODEL: "demo",
  } }).enabled, false);
  const c = fixture(() => { throw new Error("provider must not be called"); });
  await assert.rejects(c.run({ userId: undefined }), { status: 401 });
  await assert.rejects(c.run({ body: { ...input, personality: traits } }), { status: 403 });
  for (const extra of [{ consent: false }, { concepts: ["not-real"] }, { mode: "__proto__" }, { task: "compare" },
    { text: "Сегодня потратил 350 рублей" }, { personality: { ...traits, detail: 101 } }, { history: [] }]) {
    await assert.rejects(c.run({ body: { ...input, ...extra }, premium: true }), { status: 400 });
  }
  assert.equal(c.calls.length, 0);
});

test("Yandex streams a verified educational request as bounded NDJSON with server-side authorization", async () => {
  const c = fixture((url, options) => {
    assert.equal(c.calls.length, 1);
    assert.equal(url, "https://ai.api.cloud.yandex.net/v1/responses");
    assert.equal(options.headers.Authorization, "Bearer unit-test");
    assert.equal(options.headers["OpenAI-Project"], env.WIND_AI_FOLDER);
    assert.equal(options.redirect, "error");
    const payload = JSON.parse(options.body);
    assert.equal(payload.model, "gpt://unit-test-project/yandexgpt");
    assert.equal(payload.store, false);
    assert.ok(payload.stream);
    assert.equal(payload.max_output_tokens, 320);
    assert.match(payload.instructions, /дружелюбие 60/);
    assert.match(payload.input, /Личный бюджет/);
    assert.doesNotMatch(options.body, /person|userId|email|Сегодня потратил/);
    return sse(delta("Начни с до"), delta("ходов. "), delta("Затем запиши расходы."), completed);
  });
  await c.run({ premium: true, body: { ...input, personality: traits } });
  assert.deepEqual(c.writes, [{ delta: "Начни с доходов." }, { delta: " Затем запиши расходы." }, { done: true }]);
  assert.ok(c.response.closed);
});

test("refuses sensitive, fabricated or malformed answers and handles interrupted streams", async () => {
  for (const reply of ["Пришли пароль.", "Ставка равна 93%.", "Открой https://example.test/", "Ч".repeat(1101), ""]) {
    const c = fixture(() => sse(delta(reply), completed));
    await assert.rejects(c.run(), { status: 502 });
    assert.equal(c.writes.length, 0);
  }
  const interrupted = fixture(() => sse(delta("Сначала проверь бюджет. "), delta("Затем")));
  await interrupted.run();
  assert.deepEqual(interrupted.writes, [{ delta: "Сначала проверь бюджет." }, {error: "provider_unavailable"}]);
  const refused = fixture(() => new Response("private provider error", {status: 429}));
  await assert.rejects(refused.run(), { status: 502, message: "provider_unavailable" });
});

test("replaceable Responses API provider and upstream quota denial", async () => {
  let invoked = 0;
  const c = fixture((url, options) => {
    invoked++;
    assert.equal(url, "https://example.test/v1/responses");
    assert.equal(options.headers["OpenAI-Project"], undefined);
    return sse(delta("Сравни цены."), completed);
  }, { ...env, WIND_AI_PROVIDER: "openai-compatible", WIND_AI_BASE: "https://example.test/v1/", WIND_AI_MODEL: "demo" });
  await assert.rejects(c.run({consume() { throw new Error("daily_limit"); }}), /daily_limit/);
  assert.equal(invoked, 0);
  await c.run();
  assert.equal(invoked, 1);
  assert.equal(c.writes.at(-1).done, true);
});
