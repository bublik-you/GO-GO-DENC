export const legacyStartingXP = 240;

export const learningAchievements = [
  { id: "first", lesson: "budget-intro", title: "Первые шаги", description: "Пройден первый урок" },
  { id: "habits", lesson: "habits", title: "Держу курс", description: "Решено задание про расходы" },
] as const;

export function getLearningLevel(xp: number) {
  const range = 200;
  const level = Math.floor(xp / range) + 1;
  const next = level * range;
  return { level, next, value: xp % range, range };
}
