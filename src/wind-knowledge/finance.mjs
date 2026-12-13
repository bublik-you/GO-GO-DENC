const operations = {
  difference: ([a, b]) => a - b,
  sum: (values) => values.reduce((sum, value) => sum + value, 0),
  product: (values) => values.reduce((product, value) => product * value, 1),
  divide: ([a, b]) => a / b,
  percent: ([a, rate]) => a * rate / 100,
  remaining: ([a, ...payments]) => a - payments.reduce((sum, value) => sum + value, 0),
  net: ([a, rate]) => a * (1 - rate / 100),
  compound: ([a, rate, periods]) => a * (1 + rate / 100) ** periods,
  simple: ([a, rate, periods]) => a * (1 + rate / 100 * periods),
  "real-return": ([nominal, inflation]) => ((1 + nominal / 100) / (1 + inflation / 100) - 1) * 100,
  "price-index": ([a, inflation]) => a / (1 + inflation / 100),
  "change-percent": ([before, after]) => (after / before - 1) * 100,
  "break-even": ([fixed, price, perUnit]) => Math.ceil(fixed / (price - perUnit)),
  "loan-overpayment": ([principal, payment, periods, fee]) => payment * periods + fee - principal,
  "weighted-share": ([part, total]) => part / total * 100,
};

export const roundMoney = (number) => Math.round((number + Number.EPSILON) * 100) / 100;

export function calculate(operation, numbers) {
  return Object.hasOwn(operations, operation) ? roundMoney(operations[operation](numbers)) : NaN;
}

export function parseNumber(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/[\u00a0\u202f]/g, " ").replace(",", ".").replace(/^−/, "-");
  if (!/^-?(?:\d+|\d{1,3}(?: \d{3})+)(?:\.\d+)?$/.test(cleaned)) return null;
  const number = Number(cleaned.replaceAll(" ", ""));
  return Number.isFinite(number) ? number : null;
}

export function scenarioTotals(scenario, chosen) {
  return chosen.reduce(({ cash, reserve }, choice, step) => {
    const delta = scenario.steps[step].choices[choice];
    return { cash: cash + delta.cash, reserve: reserve + delta.reserve };
  }, { cash: scenario.start, reserve: 0 });
}

export function checkActivity(activity, answer) {
  switch (activity.kind) {
    case "calculator": {
      const value = parseNumber(answer);
      return value === null ? null : Math.abs(value - activity.expected) <= .005;
    }
    case "plan":
    case "allocation": {
      if (!Array.isArray(answer) || answer.length !== activity.buckets.length) return null;
      const numbers = answer.map(parseNumber);
      if (numbers.some((value) => value === null)) return null;
      const limits = numbers.every((value, index) => Number.isInteger(value)
        && value >= activity.buckets[index].min && value <= activity.buckets[index].max);
      return limits && numbers.reduce((sum, value) => sum + value, 0) === activity.budget;
    }
    case "cards":
      if (!Array.isArray(answer) || answer.length !== activity.pairs.length || answer.some((value) => !value)) return null;
      return activity.pairs.every(({ meaning }, index) => answer[index] === meaning);
    case "dialogue":
      if (!Array.isArray(answer) || answer.length !== 2 || !answer.every(Number.isInteger)) return null;
      return answer[0] === activity.correct && answer[1] === activity.followUp.correct;
    case "multiple":
      if (!Array.isArray(answer) || !answer.length || !answer.every(Number.isInteger)) return null;
      return answer.length === activity.correct.length && activity.correct.every((option) => answer.includes(option));
    case "open":
      if (!answer?.reviewed || typeof answer.text !== "string" || answer.text.trim().length < 8) return null;
      return Array.isArray(answer.criteria) && activity.criteria.every((_, index) => answer.criteria.includes(index));
    case "story":
      // Only the scenario engine supplies the completed comparison.
      return typeof answer === "boolean" ? answer : null;
    default:
      return Number.isInteger(answer) ? answer === activity.correct : null;
  }
}
