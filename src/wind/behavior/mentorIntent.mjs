import { hasSecret } from "../../../server/dialogue-shared.mjs";
import { classifyWindMessage, normalizeWindMessage } from "./windConversation.mjs";

const expenses = [
  [/кофе(?: |$)|капучино|латте|кофейн/, "cafe", "Кофе"],
  [/кафе|ресторан|перекус|обед|завтрак|ужин|пицц/, "cafe"],
  [/метро|такси|проезд|автобус|транспорт|бензин|электричк/, "transport"],
  [/продукт|супермаркет|молоко|хлеб|еду/, "groceries"],
  [/подписк|сервис/, "subscriptions"],
  [/аренд|квартир|коммунал|жкх/, "housing"],
  [/аптек|лекарств|врач|здоровье/, "health"],
  [/обучение|учеб|курс/, "education"],
  [/кино|театр|концерт|досуг/, "leisure"],
  [/маркетплейс|магазин|покупк|купил|одежд/, "shopping"],
];
const incomes = [
  [/зарплат|аванс|работе/, "salary"],
  [/подработ|фриланс|заказ/, "freelance"],
  [/подар/, "gift"], [/карманн/, "allowance"], [/возврат|вернул/, "refund"],
];

export function sensitive(text) {
  return hasSecret(text) || ["private", "urgent"].includes(classifyWindMessage(text)) ||
    /[\w.%+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[ ()-]*){10}|(?:смс|код|пароль|cvv|pin|cvc|паспорт|снилс).{0,16}\d{3,}/i.test(text);
}

// Ambiguous amounts and unsupported dates/currencies must never be guessed.
// This parser can only propose an entry. It has no access to the ledger.
export function parseOperation(text) {
  const clean = normalizeWindMessage(text);
  if (!clean || text.includes("?") || sensitive(clean) || /(?:^| )(?:если|не|сколько|завтра|буду|могу|хочу|допустим|представь|планирую|пример|месяц[а-я]*|недел[а-я]*|год[а-я]*|прошл[а-я]*|воскресен[а-я]*|понедельник|вторник|среду|четверг|пятницу|субботу|послезавтра|назад)(?: |$)/.test(clean)) return;
  const expense = /(?:^| )(?:потратил[аи]?|заплатил[аи]?|отдал[аи]?|купил[аи]?|оплатил[аи]?|расход|покупка|ушло|списали|истрати[лв]а?)(?: |:|$)/.test(clean);
  const income = /(?:^| )(?:получил[аи]?|заработал[аи]?|поступило|пришло|пришла|доход|зарплата|пополнение|вернули)(?: |:|$)/.test(clean);
  if (income === expense || /[$€%¥₽]\s*\d|[$€%¥]|евро|доллар|usd|eur|тенге|юан|фунт|лир[аы]? |динар|дирхам|бат |гривн|[–−-]\s*\d|[а-яa-z]\d/.test(clean)) return;
  const matches = [...clean.matchAll(/\d+(?: \d{3})*(?:[.,]\d+)?/g)];
  if (matches.length !== 1) return;
  const raw = matches[0][0];
  const amount = raw.replaceAll(" ", "").replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(amount)) return;
  const tail = clean.slice(matches[0].index + raw.length);
  if (!/^(?:\s*₽|\s*руб(?:ль|ля|лей)?(?:\.| |$)|\s*р(?:\.| |$)| |$)/.test(tail) ||
    /(?:^| )(?:тыс|миллион|млн|копе|штук|кг|литр|раза|час|день(?: |$)|дня(?: |$)|дней(?: |$)|к(?: |$))/.test(tail)) return;
  const [whole, fraction = ""] = amount.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!cents) return;
  const match = (income ? incomes : expenses).find(([pattern]) => pattern.test(clean));
  return {
    kind: income ? "income" : "expense", cents,
    category: match?.[1] ?? (income ? "income" : "other"), description: match?.[2] ?? "",
    daysAgo: clean.includes("позавчера") ? 2 : clean.includes("вчера") ? 1 : 0,
    ...(!income && /вне план|спонтанно|незапланирован/.test(clean) ? { unplanned: true } : {}),
  };
}
