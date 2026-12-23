// Pure helpers used at both ends. The server repeats all checks independently.
export const styles = {
  friendly: "Дружелюбный", calm: "Спокойный", strict: "Строгий",
  motivating: "Мотивирующий", funny: "С юмором",
};
export const habits = ["Не указывать", "Часто покупаю спонтанно", "Откладываю сразу после дохода", "Планирую покупки заранее"];
export const aims = ["Не указывать", "Собрать резерв", "Накопить на покупку", "Выйти из долгов", "Сократить расходы"];
export const emotions = ["neutral", "happy", "thinking", "surprised", "concerned", "encouraging", "proud", "playful"];
export const gestures = ["none", "wave", "nod", "explain", "ponder", "celebrate", "tilt"];

export function hasSecret(value) {
  const clean = value.normalize("NFKC").replace(/[\p{Cf}\p{Cc}]/gu, " ");
  if (/(?:код|смс|пароль|cvv|pin|cvc|паспорт|снилс).{0,16}\d{3,}|(?:мой пароль|пин-код|password|api[ _-]?key|ключ api|api[ -]?ключ|bearer)\s*[:=]?\s+\S+/iu.test(clean)) return true;
  return /(?:\d[\s().–—-]*){10}|[\w.%+-]+@[\w.-]+|(?:парол[ья]|пин[ -]?код|смс[ -]?код|код (?:из смс|подтверждения)|cvv|cvc|\bpin\b|password|секрет|токен|bearer|api[ _-]?key|ключ api|api[ -]?ключ|паспорт|снилс|реквизиты)\s*(?:[:=]|\S*\d|(?:это |мой )?\S{4,})|(?:sk-|y0_|t1\.|AQVN)[a-z\d_.-]{6,}|[a-z\d_-]{24,}/iu.test(clean);
}
const rub = cents => (cents / 100).toLocaleString("ru-RU", {maximumFractionDigits:2}) + " ₽";
const periods = {одну:1,один:1,две:2,два:2,три:3,четыре:4,пять:5,семь:7,десять:10};
function period(text) {
  const m = text.match(/(?:^|\s)(?:(\d{1,3}|одну|один|две|два|три|четыре|пять|семь|десять)\s+)?(недел[юиья]|дня|дней|день)(?=$|[\s,!.?])/u);
  if (!m || (!m[1] && !["неделю","день"].includes(m[2]))) return;
  const days = (periods[m[1]] ?? Number(m[1] ?? 1)) * (m[2].startsWith("нед") ? 7 : 1);
  if (days > 0 && days <= 366) return days;
}
function amount(text) {
  const matches = [...text.matchAll(/\d+(?:\s\d{3})*(?:[.,]\d+)?(?:\s*тыс[а-я.]*)?/g)];
  if (matches.length !== 1 || /[-−$€%]|доллар|евро|млн|миллион|тенге|копеек|\d\s*к(?:\s|$)/u.test(text)) return;
  const [whole, fraction=""] = matches[0][0].replace(/\s|тыс[а-я.]*/g,"").split(/[.,]/);
  if (fraction.length > 2) return;
  const cents = (Number(whole)*100 + Number(fraction.padEnd(2,"0"))) * (matches[0][0].includes("тыс") ? 1000 : 1);
  if (cents <= 99_999_999_999) return cents;
}
export function budgetStep(message, previous) {
  const text = message.toLowerCase().normalize("NFKC").replaceAll("ё","е").trim();
  const days = period(text);
  const sum = amount(text.replace(/\d+\s*(?:недел[юиья]|дня|дней|день)/u,""));
  let plan;
  if (sum && /остал[оаи]|в наличии|у меня есть|распредел|хватит ли|бюджет/.test(text)) plan = { total:sum, days };
  else if (previous && days && sum === undefined && !/\d/.test(text.replace(/\d+\s*(?:недел[юиья]|дня|дней|день)/u,""))) plan = {...previous, days};
  else if (previous && /без обязательных|нет (?:обязательных|расходов)|расходов нет|^нет[.!]?$/.test(text) && sum === undefined)
    plan = {...previous, fixed:0};
  else if (previous && sum !== undefined && /обязательн|аренд|квартир|платеж|^\d[\d\s,.]*(?:₽|рублей)?$/.test(text))
    plan = {...previous, fixed:sum, days:days ?? previous.days};
  else return;
  const {total, fixed} = plan;
  const free = total - (fixed ?? 0);
  let result = "На сколько дней должно хватить " + rub(total) + "?" + (fixed === undefined ? " Какие расходы обязательны?" : " Учту платежи на " + rub(fixed) + ".");
  if (free < 0) result = "Обязательные расходы превышают бюджет на " + rub(-free) + ". Какие платежи можно перенести без штрафов?";
  else if (plan.days) {
    const daily = Math.floor(free / plan.days);
    result = "Дней в плане — " + plan.days + ". " + (fixed === undefined ? "До вычета обязательных расходов" :
      "После вычета " + rub(fixed) + " остаётся " + rub(free) + ", значит") + " можно тратить до " + rub(daily) + " в день." +
      (fixed === undefined ? " Сколько отложим на обязательные платежи?" : "");
  }
  return {plan, result};
}
