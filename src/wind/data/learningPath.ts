import { CreditCard, Landmark, ReceiptText, ShieldCheck, ShoppingBag, Sprout, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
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

const prerequisites: Partial<Record<TopicId, TopicId>> = { credit: "banking", investing: "savings" };

export function unmetPrerequisite(topic: TopicId, progress: LearningProgress) {
  const prerequisite = prerequisites[topic];
  const current = getTopicProgress(topic, progress);
  return prerequisite && !current.finished && current.nextExercise
    && getTopicProgress(prerequisite, progress).programFinished === 0 ? prerequisite : undefined;
}
