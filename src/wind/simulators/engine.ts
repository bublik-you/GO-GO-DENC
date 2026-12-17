import { scenarioTotals } from "../../wind-knowledge/finance.mjs";

type Option = {
  label: string;
  // All virtual cash flows are whole rubles. Transfers are explicit on both balances.
  cash: number;
  reserve?: number;
  effect: string;
  rating: number;
  tag?: string;
  requires?: string;
};
type Event = { title: string; question: string; choices: Option[] };
export type Story = {
  id: string;
  title: string;
  start: number;
  description: string;
  cushion: number;
  goals?: { label: string; amount: number }[];
  // A replay advances to a different edition of the same situation.
  steps: (Event | Event[])[];
};
export type Scenario = Omit<Story, "steps"> & {
  goal?: NonNullable<Story["goals"]>[number];
  steps: (Omit<Event, "choices"> & { choices: (Option & { reserve: number })[] })[];
};

export function scenario(story: Story, edition: number, target = 0): Scenario {
  return {
    ...story,
    goal: story.goals?.[target],
    steps: story.steps.map((item) => {
      const step = Array.isArray(item) ? item[edition % item.length] : item;
      return { ...step, choices: step.choices.map((choice) => ({ ...choice, reserve: choice.reserve ?? 0 })) };
    }),
  };
}

export function available(run: Scenario, path: number[], index: number) {
  const choice = run.steps[path.length]?.choices[index];
  if (!choice) return false;
  if (run.goal) {
    const { cash, reserve } = scenarioTotals(run, path);
    if (cash + choice.cash < 0 || reserve + choice.reserve < 0) return false;
  }
  return !choice.requires || path.some((n, i) => run.steps[i].choices[n]?.tag === choice.requires);
}

export function outcome(run: Scenario, path: number[]) {
  const { cash, reserve } = scenarioTotals(run, path);
  const rating = path.reduce((value, n, i) => value + run.steps[i].choices[n].rating, 0);
  const gap = Math.max(0, (run.goal?.amount ?? 0) - reserve);
  const safe = cash >= run.cushion;
  // Positive ratings on later purchases should not conceal a neglected need.
  const balanced = safe && !gap && rating >= path.length
    && path.every((n, i) => run.steps[i].choices[n].rating >= 0);
  return { cash, reserve, rating, gap, safe, balanced };
}

// Replay the *whole* branch. A cheaper choice may invalidate later earnings,
// reduce the family's safety margin or put the goal out of reach.
export function alternative(run: Scenario, path: number[]) {
  const score = ({ cash, gap, rating, safe }: ReturnType<typeof outcome>) =>
    rating * 2 + (safe ? 4 : cash >= 0 ? 1 : -4) - gap / 1000;
  const current = outcome(run, path);
  const variants = path.flatMap((original, step) => run.steps[step].choices.flatMap((choice, n) => {
    if (original === n) return [];
    const other = [...path];
    other[step] = n;
    if (!other.every((k, i) => available(run, other.slice(0, i), k))) return [];
    const result = outcome(run, other);
    const diff = result.cash - current.cash;
    const saved = result.reserve - current.reserve;
    if (!diff && !saved) return [];
    return [{ choice, diff, saved, step, result, score: score(result) }];
  }));
  return variants.sort((a, b) => b.score - a.score || b.diff - a.diff)[0];
}

const rubles = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
export function money(value: number) { return rubles.format(value); }
export function delta(value: number) { return (value > 0 ? "+" : "") + money(value); }

export function report(run: Scenario, path: number[]) {
  const { cash, balanced, gap, safe, reserve } = outcome(run, path);
  const selected = path.map((n, i) => run.steps[i].choices[n]);
  const tradeoff = selected.find(choice => choice.rating < 0);
  const earnings = selected.find(choice => choice.cash > 0);
  const concert = selected.at(-1);
  const title = cash < 0 ? "Бюджет ушёл в минус"
    : gap ? "Цель пока впереди"
    : !safe ? "Запас почти исчерпан"
    : balanced ? (run.goal ? "Цель достигнута!" : "Баланс найден!")
    : "Проверим приоритеты";
  const balance = cash < 0 ? `На этот план не хватило ${money(-cash)}. Перед крупной покупкой вычти все будущие счета.`
    : !safe ? `Осталось ${money(cash)}. До запаса в ${money(run.cushion)} не хватает ${money(run.cushion - cash)}.`
    : `Осталось ${money(cash)}. Удалось сохранить запас в ${money(run.cushion)} на случай неожиданностей.`;
  const message = run.goal
    ? `На цель «${run.goal.label}» отложено ${money(reserve)}. ${gap ? "До цели осталось " + money(gap) + "." : "Этого хватает на цель."}`
    : tradeoff ? `Стоит пересмотреть решение «${tradeoff.label}». ${tradeoff.effect}`
    : run.id === "salary"
      ? earnings ? `Подработка принесла ${money(earnings.cash)}. ${earnings.effect}`
        : "Ты сохранил выходной. Сравни, сколько пришлось бы работать ради запаса на непредвиденные расходы."
      : concert && concert.cash < 0 ? `На концерт ушло ${money(-concert.cash)}. ${safe ? "Запланированное удовольствие вписалось в бюджет." : "Стоит сравнить другие форматы концерта."}`
      : "Ты отложил поход на концерт. Можно выделить на него часть будущего дохода заранее.";
  const variant = alternative(run, path);
  let other = "";
  if (variant) {
    const { choice, result, step, saved } = variant;
    const final = result.cash < 0 ? `не хватило бы ${money(-result.cash)}` : `осталось бы ${money(result.cash)}`;
    other = `Если на шаге ${step + 1} выбрать «${choice.label}», в конце ${final}${saved ? ", в копилке " + money(result.reserve) : ""}. ${choice.effect}`;
  }
  return { title, balance, message, other, balanced, summary: [run.title + ".", balance, message, other].join(" ").trim() };
}
