import { conceptById } from "../../wind-knowledge/catalog";
import { searchConcepts } from "../../wind-knowledge/search";
import { formatCents, formatLedgerDate, ledgerCategoryLabels, localLedgerDate, newLedgerId, type LedgerEntry } from "../data/ledger";
import type { ControlMode } from "../data/wind";
import { apiFetch } from "../mvp/client";
import type { Personality } from "../mvp/model";
import type { WindReply } from "./windApi";
import { normalizeWindMessage, type WindFollowUp } from "./windConversation.mjs";
import { parseOperation, sensitive } from "./mentorIntent.mjs";

export type Destination = "tasks" | "budget" | "profile";
export type ChatLine = {
  from: "user" | "wind";
  text: string;
  conceptIds?: string[];
  source?: WindReply["source"];
};
export function readConversation(data: unknown): ChatLine[] {
  if (!Array.isArray(data)) return [];
  return data.slice(-120).flatMap((record): ChatLine[] => {
    if (!record || !["wind", "user"].includes(record.from) || typeof record.text !== "string"
      || !record.text.trim() || record.text.length > 1500 || (record.from === "user" && sensitive(record.text))) return [];
    const ids = Array.isArray(record.conceptIds) ? record.conceptIds.filter((id: unknown) =>
      typeof id === "string" && conceptById.has(id)).slice(0, 2) : [];
    return [{ from: record.from, text: record.text, conceptIds: ids,
      source: ["library", "local", "ai"].includes(record.source) ? record.source : undefined }];
  });
}

export function propose(text: string): LedgerEntry | undefined {
  const operation = parseOperation(text);
  if (!operation) return;
  const { daysAgo, ...entry } = operation;
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return { ...entry, date: localLedgerDate(date), id: newLedgerId() };
}

export function confirmation(entry: LedgerEntry) {
  const kind = entry.kind === "income" ? "доход" : "расход";
  return {
    message: "Добавить " + kind + " " + formatCents(entry.cents) + " в категорию «" + ledgerCategoryLabels[entry.category] + "»?",
    detail: [formatLedgerDate(entry.date), "Кошелёк «Основной»", entry.description, entry.unplanned && "Вне плана"].filter(Boolean).join(" · "),
  };
}

export function shortcut(text: string, goal?: string, lastReport?: string): { text: string; page: Destination } | undefined {
  const query = normalizeWindMessage(text);
  if (/разбор игр|результат игр|как я сыграл|симулятор/.test(query)) return {
    text: lastReport || "В «Обучении» можно потренироваться на виртуальном бюджете. После игры разберём твои решения.", page: "tasks",
  };
  if (/профил|мои достиж|мой прогресс|настройк|подписк[ау] wind/.test(query)) return {
    text: "В профиле можно увидеть прогресс и настроить, как я отвечаю.", page: "profile",
  };
  if (/моя цель|мои цели|какая у меня цель/.test(query)) return {
    text: goal ? "Ты выбрал цель «" + goal + "». Давай посмотрим, какой урок приблизит тебя к ней."
      : "В профиле можно выбрать цель для обучения. Так мне будет проще подобрать урок.", page: goal ? "tasks" : "profile",
  };
  if (/откро[йю] финанс|кошелек|добавить (?:операц|расход|доход)|история операц|как (?:записать|добавить)|мои финанс/.test(query)) return {
    text: "В «Финансах» можно вести несколько кошельков. Одну операцию запишу и здесь, если укажешь сумму и подтвердишь запись.",
    page: "budget",
  };
  if (/задани|что пройти|откро[йю] обучен|следующий урок|начать учиться|как пройти урок|где урок|финансовый путь/.test(query)
    && !/решить|подсказк|помоги|объясни|разбер/.test(query)) {
    return { text: "В «Обучении» я отметил следующий шаг. Там же можно выбрать другую открытую ветку.", page: "tasks" };
  }
}

function questionType(text: string, facet?: WindFollowUp) {
  if (facet) return facet;
  const query = normalizeWindMessage(text);
  if (/пример|в жизни/.test(query)) return "example";
  if (/разниц|влияет|и чем|отлич|сравни|связан/.test(query)) return "compare";
  if (/почему|зачем|из-за чего/.test(query)) return "detail";
  if (/как |практик/.test(query)) return "use";
  if (/ошибк|ловушк/.test(query)) return "mistake";
  return "overview";
}

export async function explain({ text, concept, facet, mode, personality, signal, onProgress }: {
  text: string; concept: string; facet?: WindFollowUp; mode: ControlMode; personality?: Personality;
  signal: AbortSignal; onProgress: (partial: string) => void;
}): Promise<WindReply> {
  const concepts = [concept];
  let task = questionType(text, facet);
  if (task === "compare") {
    const second = searchConcepts(text, 2).find(item => item.id !== concept);
    if (second) concepts.push(second.id);
    else task = "detail";
  }
  // Serialize only IDs and fixed options. User text and numbers stay out of /chat.
  const response = await apiFetch("chat", { consent: true, concepts, task, mode, personality }, signal);
  if (!response.ok || !response.body) {
    const code = (await response.json().catch(() => undefined))?.error;
    throw new Error(code || "provider_unavailable");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "", answer = "";
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error("provider_unavailable");
      buffer += value;
      const lines = buffer.split("\n");
      buffer = lines.pop()!;
      for (const line of lines) {
        const event = JSON.parse(line);
        if (event.done && answer.trim()) return { text: answer.trim(), source: "ai", conceptIds: concepts };
        if (typeof event.delta !== "string") throw new Error("provider_unavailable");
        answer += event.delta;
        onProgress(answer);
      }
    }
  } finally { await reader.cancel().catch(() => undefined); }
}

export function explainError(error: unknown) {
  const key = error instanceof Error ? error.message : "";
  if (key === "origin_denied") return "Сервер отклонил запрос из-за проверки источника. Проверь настройки подключения.";
  if (key === "consent_required") return "Нужно заново подтвердить согласие на диалог в настройках WIND.";
  if (key === "not_configured") return "Сервер сообщает, что ИИ не настроен. Проверь настройки сервера.";
  if (key === "memory_changed") return "Память изменилась в другом окне. Открой чат заново.";
  if (key === "sync") return "Не удалось сверить журнал. Сводка не отправлена.";
  if (key === "invalid_request") return "Проверь сообщение и убери личные данные.";
  if (key === "daily_limit") return "На сегодня лимит ИИ исчерпан.";
  if (key === "rate_limit" || key === "busy") return "ИИ занят.";
  if (key === "auth") return "Для ИИ нужно снова войти.";
  return "ИИ сейчас недоступен.";
}
