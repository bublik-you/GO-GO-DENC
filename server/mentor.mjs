import { prepareDialogue, parseDialogue } from "./dialogue.mjs";
import { readFileSync } from "node:fs";

const load = name => JSON.parse(readFileSync(new URL("../src/wind-knowledge/data/" + name + ".json", import.meta.url), "utf8"));
const sources = new Set(load("sources").filter(s => s.status === "verified").map(s => s.id));
const library = new Map(load("concepts").filter(c => c.status === "verified" && c.sources.length && c.sources.every(id => sources.has(id)))
  .map(({ id, title, summary, detail, use, example, mistake }) => [id, { title, summary, detail, use, example, mistake }]));

const tasks = {
  overview: "Объясни главную мысль простым языком.",
  compare: "Сопоставь два понятия и объясни их связь.",
  short: "Объясни проще в одном коротком предложении.",
  example: "Разбери пример из материала и объясни, что из него следует.",
  detail: "Помоги разобраться в причине и следствии.",
  use: "Объясни, как применить идею на практике.",
  mistake: "Покажи частую ошибку и как её заметить.",
};
const tones = {
  supportive: "Будь доброжелательным и ободряющим.",
  demanding: "Сохраняй нейтральный тон и говори по существу.",
  maximum: "Будь требовательным к точности рассуждений и предложи их проверить.",
};
const traits = { friendliness: "дружелюбие", strictness: "строгость", humor: "юмор",
  emotion: "эмоциональность", detail: "подробность", initiative: "инициативность" };
const allowed = new Set(["consent", "concepts", "task", "mode", "personality"]);
const fail = (status = 502, message = "provider_unavailable") => Object.assign(new Error(message), { status });
const validKey = (object, key) => typeof key === "string" && Object.hasOwn(object, key);

function personality(body,premium) {
  let style = "";
  if (body.personality !== undefined) {
    if (!premium) throw fail(403, "premium_required");
    const settings = body.personality;
    if (!settings || Object.keys(settings).length !== Object.keys(traits).length
      || Object.keys(traits).some(k => !Number.isInteger(settings[k]) || settings[k] < 0 || settings[k] > 100)) {
      throw fail(400, "invalid_request");
    }
    style += " Выраженность черт из ста. " + Object.entries(traits).map(([k, label]) => label + " " + settings[k]).join(", ") + ".";
  }
  return style;
}

// Use only server-owned material and a closed vocabulary of requests. Neither
// free text, saved conversations nor the journal is passed on to the model.
function prompt(body, premium) {
  if (body?.consent !== true || Object.keys(body).some(k => !allowed.has(k))
    || !validKey(tasks, body.task) || !validKey(tones, body.mode)
    || !Array.isArray(body.concepts) || ![1, 2].includes(body.concepts.length)
    || !body.concepts.every(id => library.has(id)) || (body.task === "compare" && body.concepts.length !== 2)) {
    throw fail(400, "invalid_request");
  }
  const references = body.concepts.map(id => library.get(id));
  const style = tones[body.mode] + personality(body,premium);
  return {
    instructions: "Ты WIND, наставник по финансовой грамотности для молодёжи. Говори на русском на ты. " +
      "Используй только факты из проверенных материалов. Не придумывай цифры, ссылки, ставки, законы или прогнозы. " +
      "Не давай индивидуальных инвестиционных советов, не проси личных данных. Не стыди, не дави. " +
      "Ответь в одном абзаце до четырёх коротких предложений без разметки. " + style,
    input: tasks[body.task] + "\n" + JSON.stringify(references),
  };
}

function responsesProvider(env, fetchApi) {
  const name = env.WIND_AI_PROVIDER || "yandex";
  const yandex = name === "yandex";
  if (!env.WIND_AI_KEY?.trim() || (!yandex && name !== "openai-compatible")) return;
  if (yandex && !env.WIND_AI_FOLDER?.trim()) return;
  const model = env.WIND_AI_MODEL?.trim() || (yandex && "gpt://" + env.WIND_AI_FOLDER + "/yandexgpt");
  const base = yandex ? "https://ai.api.cloud.yandex.net/v1" : env.WIND_AI_BASE?.replace(/\/+$/, "");
  if (!model || !base || !URL.canParse(base)) return;
  const url = new URL(base);
  if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash) return;
  return async (question, signal, usage) => {
    const response = await fetchApi(base + "/responses", {
      method: "POST", redirect: "error", signal,
      headers: { "Content-Type": "application/json", Accept: "text/event-stream",
        Authorization: "Bearer " + env.WIND_AI_KEY, ...(yandex ? { "OpenAI-Project": env.WIND_AI_FOLDER } : {}) },
      body: JSON.stringify({ model, ...question, stream: true, store: false, max_output_tokens: 320 }),
    });
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw fail();
    }
    return deltas(response.body, usage);
  };
}

// A network chunk need not end on a character, SSE frame, or sentence boundary.
async function* deltas(stream, usage) {
  let buffer = "", received = 0;
  for await (const chunk of stream.pipeThrough(new TextDecoderStream())) {
    received += chunk.length;
    if (received > 128_000) throw fail();
    buffer += chunk;
    let end;
    while ((end = /\r?\n\r?\n/.exec(buffer))) {
      const frame = buffer.slice(0, end.index);
      buffer = buffer.slice(end.index + end[0].length);
      const data = frame.split(/\r?\n/).filter(s => s.startsWith("data:")).map(s => s.slice(5).trimStart()).join("\n");
      if (!data || data === "[DONE]") continue;
      const event = JSON.parse(data);
      if (event.type === "response.completed") {
        const counts = event.response?.usage;
        const tokens = counts?.total_tokens ?? counts?.input_tokens + counts?.output_tokens;
        if (Number.isSafeInteger(tokens) && tokens >= 0) usage.tokens = tokens;
        return;
      }
      if (["response.failed", "response.incomplete", "error", "response.refusal.delta"].includes(event.type)) throw fail();
      if (event.type === "response.output_text.delta" && typeof event.delta === "string") yield event.delta;
    }
  }
  throw fail(); // An interrupted stream is not a completed answer.
}

function checkAnswer(text, input) {
  if (!/[а-яё]/i.test(text) || text.length > 1100
    || /(?:https?:|www\.|[<>\x00-\x08]|\x60\x60\x60|(?:\d[ -]?){12,19}\d|гарантирую|гарантированная доходность|(?:советую|рекомендую|срочно) (?:купить|продать|вложиться)|(?:пришли|сообщи|укажи|введи|напиши).{0,32}(?:пароль|код|номер карты|телефон|адрес))/iu.test(text)) throw fail();
  const numbers = new Set(input.match(/\d+(?:[,.]\d+)?%?/g));
  if (text.match(/\d+(?:[,.]\d+)?%?/g)?.some(n => !numbers.has(n))) throw fail();
}

export function createChat({ env, fetchApi = fetch }) {
  const provider = responsesProvider(env, fetchApi);
  return {
    enabled: Boolean(provider),
    async dialogue(options) {
      if (!provider) throw fail(503, "not_configured");
      const {question,finish,step} = await prepareDialogue(options,library,personality);
      if (step) return finish({reply:"",local:true,emotion:(step.plan.fixed??0)>step.plan.total?"concerned":"encouraging",gesture:"nod",intensity:.55});
      await options.consume();
      const usage = {errors:0};
      let result;
      try {
        const signal = AbortSignal.any([options.signal,AbortSignal.timeout(20_000)]);
        let raw = "";
        for await (const chunk of await provider(question,signal,usage)) {
          raw += chunk;
          if (raw.length > 1800) throw fail();
        }
        result = parseDialogue(raw,checkAnswer);
      } catch {
        usage.errors++;
        throw fail();
      } finally { await options.record(usage); }
      return finish(result);
    },
    async handle({ body, response, signal, userId, premium, consume, record }) {
      if (!userId) throw fail(401, "auth");
      if (!provider) throw fail(503, "not_configured");
      const question = prompt(body, premium);
      await consume();
      const controller = new AbortController();
      const timeout = AbortSignal.timeout(20_000);
      const combined = AbortSignal.any(signal ? [signal, timeout, controller.signal] : [timeout, controller.signal]);
      let sent = "", pending = "";
      const usage = {errors:0};
      const emit = event => response.write(JSON.stringify(event) + "\n");
      const flush = sentence => {
        if (!sentence.trim()) return;
        checkAnswer(sent + sentence, question.input);
        if (!sent) response.writeHead(200, {
          "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store",
          "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff",
        });
        sent += sentence;
        emit({ delta: sentence });
      };
      try {
        const stream = await provider(question, combined, usage);
        for await (const delta of stream) {
          pending += delta;
          if (pending.length + sent.length > 1100) throw fail();
          // Hold incomplete sentences until they can be checked as a whole.
          const stop = pending.match(/^.*[.!?](?=\s)/s);
          if (stop) {
            flush(stop[0]);
            pending = pending.slice(stop[0].length);
          }
        }
        flush(pending);
        if (!sent) throw fail();
        emit({ done: true });
        response.end();
      } catch {
        usage.errors++;
        if (signal?.aborted || response.destroyed) return;
        if (!sent) throw fail();
        emit({ error: "provider_unavailable" });
        response.end();
      } finally {
        controller.abort();
        await record?.(usage);
      }
    },
  };
}
