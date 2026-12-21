import config from "./education.config.json" with { type: "json" };
import library from "./library/approved.json" with { type: "json" };

export const root = "budget-1";
export const practiceIds = Object.keys(config.skills);
const imported = new Map(library.lessons.map(lesson=>[lesson.id,lesson]));
export const lessonIds = [...practiceIds,...imported.keys()];
export const skillTitle = id => imported.get(id)?.title ?? (Object.hasOwn(config.skills,id) ? config.skills[id] : "");
const practiceGroups = {budget:"group_03",savings:"group_04",habits:"group_05",security:"group_08",economy:"group_09"};
const practiceDestinations = {
  "budget-2":"group_02", "budget-3":"group_02", "budget-4":"group_07", "budget-5":"group_07",
  "economy-3":"group_12", "economy-4":"group_11", "economy-5":"group_10",
  "savings-4":"group_06",
};
export const groupOf = id => imported.get(id)?.group ?? (Object.hasOwn(practiceDestinations,id)?practiceDestinations[id]:practiceGroups[id.split("-")[0]]);
const alternatives = {
  "budget-3": ["savings-2"],
  "economy-3": ["budget-2"],
  "savings-3": ["budget-3"],
  "savings-5": ["economy-3"],
  "habits-3": ["budget-2"],
  "security-4": ["security-3","budget-4"],
};

export function unlockReason(done, id, premium) {
  const lesson = imported.get(id);
  if (lesson) {
    if (done.includes(id)) return "";
    const need = lesson.prerequisites.filter(required=>!done.includes(required));
    return need.length ? "Сначала пройди: " + need.map(skillTitle).join(", ") + "." : "";
  }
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
