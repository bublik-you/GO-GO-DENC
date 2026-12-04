import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { pathToFileURL } from "node:url";
import { createConceptSearch } from "../src/wind-knowledge/conceptSearch.mjs";
import { classifyWindMessage, cleanWindText, localWindLine, windTextLimit } from "../src/wind/behavior/windConversation.mjs";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const library = JSON.parse(read("../src/wind-knowledge/data/concepts.json"));
const byId = new Map(library.map((row) => [row.id, row]));
const search = createConceptSearch(library);
const instructions = read("./wind-v3.instructions.md");
const defaultApi = "https://api.openai.com/v1";
const sampleRate = 16_000;
const maxVoiceSeconds = 12;
const sessionMs = 180_000;
const maxAudioBytes = 44 + maxVoiceSeconds * sampleRate * 2;
const voiceBytes = Math.ceil(maxAudioBytes / 3) * 4 + 128;
const minute = 60_000;
const deploymentLimit = 200;
const allowedRoutes = new Set(["/status", "/chat", "/voice/start", "/voice/turn", "/voice/end"]);
const modes = new Set(["supportive", "demanding", "maximum"]);
const moods = ["answer", "clarify", "redirect"];

class RequestError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
  }
}

const hashed = (value) => createHash("sha256").update(value).digest();
const dateKey = (now) => new Date(now).toISOString().slice(0, 10);

function originSet(env) {
  return new Set((env.WIND_ALLOWED_ORIGINS ?? "").split(",").map((value) => value.trim()).filter((value) => {
    if (!value) return false;
    try { return new URL(value).origin === value && /^https:\/\/|^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(value); }
    catch { return false; }
  }));
}

function createQuota(file, maxCalls, now) {
  let state = { day: "", calls: 0 };
  if (file) {
    try {
      const data = JSON.parse(readFileSync(file, "utf8"));
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data.day) || !Number.isSafeInteger(data.calls) || data.calls < 0) throw new Error("invalid quota");
      state = data;
    } catch (error) {
      if (error.code !== "ENOENT") throw new Error("Cannot read WIND quota state");
    }
  }
  return () => {
    const day = dateKey(now());
    const calls = state.day === day ? state.calls : 0;
    if (calls >= maxCalls) throw new RequestError(429, "daily_limit");
    const next = { day, calls: calls + 1 };
    if (file) {
      writeFileSync(`${file}.tmp`, JSON.stringify(next), { mode: 0o600 });
      renameSync(`${file}.tmp`, file);
    }
    state = next;
  };
}

async function bodyJson(request, maxBytes) {
  if (!(request.headers["content-type"] ?? "").toLowerCase().startsWith("application/json")) throw new RequestError(415, "content_type");
  const advertised = Number(request.headers["content-length"]);
  if (advertised > maxBytes) throw new RequestError(413, "body_too_large");
  // Keep the connection alive long enough to reply even for a chunked, oversized upload.
  const bytes = await new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    request.on("error", reject);
    request.on("data", (part) => {
      size += part.length;
      if (size > maxBytes) reject(new RequestError(413, "body_too_large"));
      else chunks.push(part);
    });
    request.on("end", () => { if (size <= maxBytes) resolve(Buffer.concat(chunks)); });
    request.on("aborted", () => reject(new RequestError(400, "invalid_request")));
  });
  try {
    const value = JSON.parse(bytes.toString("utf8"));
    if (!value || Array.isArray(value) || typeof value !== "object") throw new Error("invalid body");
    return value;
  } catch { throw new RequestError(400, "invalid_request"); }
}

function validatedWave(input) {
  if (typeof input !== "string" || input.length > voiceBytes || !/^[A-Za-z0-9+/]+={0,2}$/.test(input)) throw new RequestError(400, "invalid_audio");
  const data = Buffer.from(input, "base64");
  if (data.length < 44 + sampleRate * .22 * 2 || data.length > maxAudioBytes || (data.length - 44) % 2 !== 0
      || data.toString("ascii", 0, 4) !== "RIFF" || data.readUInt32LE(4) !== data.length - 8
      || data.toString("ascii", 8, 16) !== "WAVEfmt " || data.readUInt32LE(16) !== 16
      || data.readUInt16LE(20) !== 1 || data.readUInt16LE(22) !== 1 || data.readUInt32LE(24) !== sampleRate
      || data.readUInt32LE(28) !== sampleRate * 2 || data.readUInt16LE(32) !== 2 || data.readUInt16LE(34) !== 16
      || data.toString("ascii", 36, 40) !== "data" || data.readUInt32LE(40) !== data.length - 44) throw new RequestError(400, "invalid_audio");
  return data;
}

function educationalReply(references, mode) {
  const item = references[0];
  return item ? { text: `${item.summary} ${mode === "supportive" ? item.example : item.detail}`, conceptIds: [item.id], source: "library" }
    : { text: localWindLine("clarify"), conceptIds: [], source: "local" };
}

function verifyReply(value, references) {
  if (!value || !moods.includes(value.kind) || typeof value.reply !== "string" || !Array.isArray(value.conceptIds)) return;
  const text = value.reply.trim();
  if (!text || text.length > 700 || !/[а-яё]/i.test(text) || /https?:|www\.|```|<\/?[a-z]|(?:\d[ -]?){12,19}\d/i.test(text)
    || /(?:советую|рекомендую|срочно) (?:купить|покупать|продать|вложиться)|(?:гарантирую|гарантированная) доходност|пришли.{0,28}(?:пароль|код|номер карты)/i.test(text)) return;
  const ids = [...new Set(value.conceptIds)];
  if (ids.length > 3 || ids.some((id) => !references.some((item) => item.id === id))) return;
  if (value.kind === "redirect") return { text: localWindLine("redirect"), conceptIds: [], source: "local" };
  if (value.kind === "answer" && ids.length === 0) return;
  return { text, conceptIds: ids, source: "ai" };
}

export function createWindServer({ env = process.env, fetchApi = globalThis.fetch, now = Date.now, apiBase = defaultApi } = {}) {
  const origins = originSet(env);
  const access = env.WIND_ACCESS_CODE?.trim();
  const key = env.OPENAI_API_KEY?.trim();
  const enabled = Boolean(key && access && access.length >= 24 && origins.size);
  const voice = enabled && env.WIND_VOICE_ENABLED === "true";
  const maximum = Number(env.WIND_DAILY_API_CALLS ?? 80);
  const cap = Number.isSafeInteger(maximum) && maximum > 0 ? Math.min(maximum, deploymentLimit) : 80;
  const consume = createQuota(env.WIND_QUOTA_FILE, cap, now);
  const sessions = new Map();
  const clients = new Map();
  let activeCalls = 0;

  function authenticate(request) {
    if (!enabled) throw new RequestError(503, "not_configured");
    const bearer = request.headers.authorization;
    if (!bearer?.startsWith("Bearer ") || !timingSafeEqual(hashed(bearer.slice(7)), hashed(access))) throw new RequestError(401, "access_denied");
  }

  function rateLimit(remote) {
    const time = now();
    for (const [ip, counter] of clients) if (counter.until <= time) clients.delete(ip);
    const current = clients.get(remote) ?? { count: 0, until: time + minute };
    if (current.count >= 18 || clients.size >= 300 && !clients.has(remote)) throw new RequestError(429, "rate_limit");
    current.count++;
    clients.set(remote, current);
  }

  async function provider(path, body, signal) {
    if (activeCalls >= 4) throw new RequestError(429, "busy");
    consume();
    activeCalls++;
    const multipart = body instanceof FormData;
    try {
      const response = await fetchApi(`${apiBase}/${path}`, {
        method: "POST", headers: { Authorization: `Bearer ${key}`, ...(!multipart && { "Content-Type": "application/json" }) },
        body: multipart ? body : JSON.stringify(body), signal: AbortSignal.any([signal, AbortSignal.timeout(17_000)]),
      });
      if (!response.ok) throw new RequestError(502, "provider_unavailable");
      if (path === "audio/speech") return Buffer.from(await response.arrayBuffer());
      return await response.json();
    } finally { activeCalls--; }
  }

  async function reply({ text, mode, context, contextAllowed, turn }, signal) {
    const previous = contextAllowed === true && typeof context === "string" ? byId.get(context) : undefined;
    const intent = classifyWindMessage(text, Boolean(previous));
    if (intent === "app") return { text: "В «Заданиях» открой нужное здание Финансового города. Сложность и повторение доступны в разделе «Обучение с WIND». Режим контроля можно изменить в настройках.", conceptIds: [], source: "local" };
    if (intent !== "finance" && intent !== "follow-up") return { text: localWindLine(intent, turn), conceptIds: [], source: "local", protected: intent === "private" || intent === "urgent" };
    const matches = search(text, 3);
    const references = [...new Set([...matches, ...(previous ? [previous] : [])])].slice(0, 3);
    if (!references.length) return educationalReply(references, mode);
    const validMode = modes.has(mode) ? mode : "supportive";
    const data = await provider("responses", {
      model: env.WIND_TEXT_MODEL || "gpt-4.1-mini", store: false, instructions, max_output_tokens: 360,
      input: JSON.stringify({ question: text, mode: validMode, concepts: references.map(({ id, title, summary, detail, use, example }) => (
        { id, title, summary, detail, use, example }
      )) }),
      text: { format: { type: "json_schema", name: "wind_reply", strict: true, schema: {
        type: "object", properties: { kind: { type: "string", enum: moods }, reply: { type: "string" },
          conceptIds: { type: "array", items: { type: "string" } } }, additionalProperties: false, required: ["kind", "reply", "conceptIds"],
      } } },
    }, signal);
    const output = data.output?.flatMap((entry) => entry.content ?? []).find((entry) => entry.type === "output_text")?.text;
    if (typeof output === "string") {
      try {
        const checked = verifyReply(JSON.parse(output), references);
        if (checked?.source === "local") return checked;
        if (checked) {
          const moderation = await provider("moderations", { model: "omni-moderation-latest", input: checked.text }, signal);
          if (moderation.results?.[0]?.flagged === false) return checked;
        }
      } catch { /* The verified local explanation remains available. */ }
    }
    return educationalReply(references, validMode);
  }

  const server = createServer({ requestTimeout: 24_000, headersTimeout: 10_000 }, async (request, response) => {
    const origin = request.headers.origin;
    const route = request.url;
    const remote = request.socket.remoteAddress ?? "unknown";
    const abort = new AbortController();
    response.on("close", () => abort.abort());
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Vary", "Origin");
    response.setHeader("X-Content-Type-Options", "nosniff");

    function json(status, data) {
      if (response.destroyed) return;
      response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...(status === 413 && { Connection: "close" }) });
      response.end(JSON.stringify(data));
    }

    try {
      if (!allowedRoutes.has(route)) throw new RequestError(404, "not_found");
      if (origin && !origins.has(origin)) throw new RequestError(403, "origin_denied");
      if (origin) response.setHeader("Access-Control-Allow-Origin", origin);
      if (request.method === "OPTIONS") {
        response.writeHead(204, { "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
          "Access-Control-Allow-Headers": "Authorization, Content-Type", "Access-Control-Max-Age": "600" });
        response.end();
        return;
      }
      if (route === "/status" && request.method === "GET") return json(200, { text: enabled, voice });
      if (request.method !== "POST" || route === "/status") throw new RequestError(405, "method_denied");
      rateLimit(remote);
      if (route === "/chat" || route === "/voice/start") authenticate(request);
      if (route.startsWith("/voice/") && !voice) throw new RequestError(503, "voice_unavailable");
      const input = await bodyJson(request, route === "/voice/turn" ? voiceBytes + 1024 : 4096);
      const time = now();
      for (const [token, session] of sessions) if (session.until <= time) sessions.delete(token);
      if (route === "/chat") {
        if (typeof input.text !== "string" || input.text.trim().length > windTextLimit || !input.text.trim()) throw new RequestError(400, "invalid_text");
        const turn = Number.isInteger(input.turn) && input.turn >= 0 ? Math.min(20, input.turn) : 0;
        return json(200, await reply({ ...input, text: cleanWindText(input.text), turn }, abort.signal));
      }
      if (route === "/voice/start") {
        if (sessions.size >= 8) throw new RequestError(429, "busy");
        const token = randomBytes(24).toString("base64url");
        sessions.set(token, { until: time + sessionMs, origin, rounds: 0, active: false, contextAllowed: input.contextAllowed === true });
        return json(201, { token, remainingMs: sessionMs });
      }
      const token = request.headers.authorization?.replace(/^Bearer /, "");
      const session = sessions.get(token);
      if (!session || session.origin !== origin) throw new RequestError(401, "session_expired");
      if (route === "/voice/end") {
        session.cancel?.abort();
        sessions.delete(token);
        return json(200, { ended: true });
      }
      if (session.rounds >= 10 || session.active) throw new RequestError(429, "session_limit");
      const audio = validatedWave(input.audio);
      const speech = new FormData();
      speech.set("model", env.WIND_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe");
      speech.set("language", "ru");
      speech.set("response_format", "json");
      speech.set("file", new Blob([audio], { type: "audio/wav" }), "voice.wav");
      session.rounds++;
      session.active = true;
      session.cancel = new AbortController();
      const signal = AbortSignal.any([abort.signal, session.cancel.signal, AbortSignal.timeout(session.until - time)]);
      try {
        const heard = cleanWindText((await provider("audio/transcriptions", speech, signal)).text);
        if (!heard) return json(200, { transcript: "", text: "Не расслышал. Попробуй сказать ещё раз или напиши.", conceptIds: [] });
        const result = await reply({ text: heard, mode: input.mode, context: session.concept,
          contextAllowed: session.contextAllowed, turn: session.rounds }, signal);
        session.concept = result.conceptIds[0] ?? session.concept;
        let output;
        if (input.speak === true && !result.protected) {
          try {
            const sound = await provider("audio/speech", { model: env.WIND_SPEECH_MODEL || "gpt-4o-mini-tts",
              voice: env.WIND_VOICE || "marin", input: result.text.slice(0, 700), response_format: "mp3",
              instructions: "Speak in Russian, naturally, gently, at a moderate pace, with short pauses." }, signal);
            if (sound.length < 1_000_000) output = sound.toString("base64");
          } catch { /* The transcript and text reply are still delivered. */ }
        }
        return json(200, { ...result, transcript: result.protected ? "Реплика скрыта" : heard, audio: output,
          speakFailed: input.speak === true && !result.protected && !output });
      } finally { session.active = false; session.cancel = undefined; }
    } catch (error) {
      const status = error instanceof RequestError ? error.status : 502;
      json(status, { error: error instanceof RequestError ? error.message : "provider_unavailable" });
    }
  });
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT ?? 8787);
  const host = process.env.HOST ?? "127.0.0.1";
  createWindServer().listen(port, host, () => process.stdout.write(`WIND API listening on ${host}:${port}\n`));
}
