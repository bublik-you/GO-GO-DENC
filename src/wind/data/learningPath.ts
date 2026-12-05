import { BookOpen, CreditCard, Flag, Landmark, ReceiptText, ShieldCheck, ShoppingBag, Sprout, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { getTopicProgress, type LearningProgress, type TopicId } from "./lessons";

export const topicDetails: Record<TopicId, { short: string; filter: string; icon: LucideIcon; description: string }> = {
  budget: { short: "Бюджет", filter: "Бюджет", icon: Wallet, description: "Доходы, обязательные расходы и запас для своих планов." },
  habits: { short: "Покупки", filter: "Покупки", icon: ShoppingBag, description: "Скидки, спонтанные покупки и сравнение цен." },
  savings: { short: "Накопления", filter: "Накопления", icon: Sprout, description: "Цели, финансовый резерв, регулярные взносы и инфляция." },
  banking: { short: "Карты и счета", filter: "Банк", icon: CreditCard, description: "Банковские карты, вклады, переводы и комиссии." },
  credit: { short: "Кредиты", filter: "Кредиты", icon: Landmark, description: "Полная стоимость кредита, переплата и нагрузка на бюджет." },
  investing: { short: "Инвестиции", filter: "Инвестиции", icon: TrendingUp, description: "Устройство рынков, ценные бумаги и риски на учебных примерах." },
  taxes: { short: "Налоги", filter: "Налоги", icon: ReceiptText, description: "Налоги с доходов, вычеты и учебные расчёты." },
  security: { short: "Защита", filter: "Защита", icon: ShieldCheck, description: "Фишинг, подозрительные ссылки и безопасность банковских данных." },
};

export type TrailId = TopicId | "start" | "summit";
export type TrailStatus = "current" | "available" | "complete" | "locked";
type TrailPoint = { id: TrailId; x: number; y: number; side: "left" | "right"; tier: number };
export const trailPoints: TrailPoint[] = [
  { id: "summit", x: 258, y: 143, side: "right", tier: 0 },
  { id: "investing", x: 294, y: 266, side: "right", tier: 4 },
  { id: "credit", x: 227, y: 376, side: "left", tier: 3 },
  { id: "taxes", x: 159, y: 459, side: "left", tier: 2 },
  { id: "banking", x: 279, y: 515, side: "right", tier: 2 },
  { id: "security", x: 166, y: 598, side: "left", tier: 2 },
  { id: "savings", x: 246, y: 650, side: "right", tier: 2 },
  { id: "habits", x: 296, y: 783, side: "right", tier: 1 },
  { id: "budget", x: 215, y: 811, side: "left", tier: 1 },
  { id: "start", x: 237, y: 937, side: "left", tier: 1 },
];
export const trailSize = { width: 480, height: 1060 };

export const trailSegments: { to: TrailId; line: string; branch?: boolean }[] = [
  { to: "budget", line: "M237 937C301 904 332 853 263 849C222 845 205 839 215 811" },
  { to: "savings", line: "M215 811C223 785 196 763 178 739C146 698 237 691 246 650" },
  { to: "banking", line: "M246 650C255 621 315 612 323 581C331 550 294 537 279 515" },
  { to: "credit", line: "M279 515C267 495 258 485 273 453C301 403 275 389 227 376" },
  { to: "investing", line: "M227 376C182 354 201 326 236 319C275 311 308 300 294 266" },
  { to: "summit", line: "M294 266C286 245 244 233 253 206C259 181 281 175 258 143" },
  { to: "habits", branch: true, line: "M215 811C248 809 261 791 296 783" },
  { to: "security", branch: true, line: "M246 650C217 630 204 609 166 598" },
  { to: "taxes", branch: true, line: "M279 515C239 507 207 480 159 459" },
];

export const trailHighlights = [
  { id: "start", label: "Основы", icon: BookOpen },
  { id: "summit", label: "Достижения", icon: Flag },
] as const;

const prerequisites: Partial<Record<TopicId, TopicId>> = { credit: "banking", investing: "savings" };

export function unmetPrerequisite(topic: TopicId, progress: LearningProgress) {
  const prerequisite = prerequisites[topic];
  const current = getTopicProgress(topic, progress);
  return prerequisite && !current.finished && current.nextExercise
    && getTopicProgress(prerequisite, progress).programFinished === 0 ? prerequisite : undefined;
}

export function nextTrailTopic(progress: LearningProgress): TopicId | undefined {
  const order: readonly TopicId[] = ["budget", "habits", "savings", "banking", "security", "taxes", "credit", "investing"];
  const upcoming = order.filter((topic) => {
    const item = getTopicProgress(topic, progress);
    return !unmetPrerequisite(topic, progress) && Boolean(item.next || item.nextExercise);
  });
  return upcoming.find((topic) => getTopicProgress(topic, progress).next)
    ?? upcoming.find((topic) => {
      const exercise = getTopicProgress(topic, progress).nextExercise;
      return exercise && progress.drafts[exercise.id] !== undefined;
    }) ?? upcoming[0];
}

export function getTrailStatus(id: TrailId, progress: LearningProgress, current?: TopicId): TrailStatus {
  if (id === "start") return "complete";
  if (id === "summit") return current ? "available" : "complete";
  if (id === current) return "current";
  if (getTopicProgress(id, progress).status === "complete") return "complete";
  return unmetPrerequisite(id, progress) ? "locked" : "available";
}
