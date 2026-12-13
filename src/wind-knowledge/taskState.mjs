import { checkActivity, parseNumber, scenarioTotals } from "./finance.mjs";

const order = { "in-progress": 1, available: 2, complete: 3, locked: 4 };
const rank = (card) => card.recommended ? 0 : order[card.status];
const optionIndex = (value, options) => Number.isInteger(value) && value >= 0 && value < options.length;
const inputText = (value, limit = 24) => typeof value === "string" ? value.slice(0, limit) : "";

export function taskStatus(completed, started, locked = false) {
  return locked ? "locked" : completed ? "complete" : started ? "in-progress" : "available";
}

export function sortTaskCards(cards) {
  return [...cards].sort((a, b) => rank(a) - rank(b));
}

export function readTaskDraft(activity, value, scenario) {
  switch (activity.kind) {
    case "story": {
      if (!scenario || !value || !Array.isArray(value.choices)) return;
      const choices = [];
      for (const [index, step] of scenario.steps.entries()) {
        if (!optionIndex(value.choices[index], step.choices)) break;
        choices.push(value.choices[index]);
      }
      if (choices.length) return { choices, balance: choices.length === scenario.steps.length ? inputText(value.balance) : "" };
      return;
    }
    case "dialogue":
      if (Array.isArray(value) && optionIndex(value[0], activity.options)) {
        return [value[0], optionIndex(value[1], activity.followUp.options) ? value[1] : null];
      }
      return;
    case "cards": {
      if (!Array.isArray(value)) return;
      const values = activity.pairs.map((_, index) => activity.pairs.some(({ meaning }) => meaning === value[index]) ? value[index] : "");
      return values.some(Boolean) ? values : undefined;
    }
    case "plan":
    case "allocation": {
      if (!Array.isArray(value)) return;
      const values = activity.buckets.map((_, index) => inputText(value[index]));
      return values.some((entry) => entry.trim()) ? values : undefined;
    }
    case "calculator": {
      const draft = inputText(value);
      return draft.trim() ? draft : undefined;
    }
    case "multiple": {
      if (!Array.isArray(value)) return;
      const options = [...new Set(value.filter((index) => optionIndex(index, activity.options)))];
      return options.length ? options : undefined;
    }
    case "open": {
      const text = inputText(value?.text, 600);
      if (!text.trim()) return;
      const criteria = value?.reviewed === true && Array.isArray(value.criteria)
        ? [...new Set(value.criteria.filter((index) => optionIndex(index, activity.criteria)))] : [];
      return { text, reviewed: value?.reviewed === true, criteria };
    }
    default:
      return optionIndex(value, activity.options) ? value : undefined;
  }
}

export function taskStages(activity, draft, complete, scenario) {
  const total = activity.kind === "story" && scenario ? scenario.steps.length + 1 : activity.kind === "dialogue" ? 2 : 1;
  const done = complete ? total : activity.kind === "story" ? draft?.choices?.length ?? 0
    : activity.kind === "dialogue" && Array.isArray(draft) ? 1 : 0;
  return { done, total };
}

export function gradeTask(activity, draft, scenario) {
  if (activity.kind !== "story") return checkActivity(activity, draft);
  if (!scenario || draft?.choices?.length !== scenario.steps.length) return null;
  const answer = parseNumber(draft.balance);
  return answer === null ? null : answer === scenarioTotals(scenario, draft.choices).cash;
}
