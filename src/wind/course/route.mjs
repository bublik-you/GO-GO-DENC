import config from "./education.config.json" with { type: "json" };

export const root = "budget-1";
export const lessonIds = Object.keys(config.skills);
export const skillTitle = id => Object.hasOwn(config.skills,id) ? config.skills[id] : "";
const alternatives = {
  "budget-3": ["savings-2"],
  "economy-3": ["budget-2"],
  "savings-3": ["budget-3"],
  "savings-5": ["economy-3"],
  "habits-3": ["budget-2"],
  "security-4": ["security-3","budget-4"],
};

export function unlockReason(done, id, premium) {
  if (!Object.hasOwn(config.skills,id)) return "Этот урок пока недоступен.";
  if (id === root || (done.includes(id) && premium)) return "";
  if (!done.includes(root)) return "Сначала пройди вводный урок о доступной сумме.";
  const [track, year] = id.split("-");
  const level = Number(year);
  if (level <= config.freeQuestsPerTrack) return "";
  if (!premium) return "Этот урок входит в WIND Premium.";
  const prior = track + "-" + (level - 1);
  const related = [...new Set([prior,...(alternatives[id] ?? [])])];
  if (!related.some(id => done.includes(id))) {
    return "Изучи один из навыков: " + related.map(skillTitle).join(" или ") + ".";
  }
  return "";
}

export const canOpenSimulator = (id, premium) => Number.isInteger(id) && id >= 0 && id < 3
  && (id < config.freeSimulators || premium);
