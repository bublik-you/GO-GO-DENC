export const profile = {
  name: "Саша Ветров",
  level: 2,
  xp: 240,
  nextLevelXp: 400,
  achievements: [
    { id: "first", lesson: "budget-intro", title: "Первые шаги", description: "Пройден первый урок" },
    { id: "habits", lesson: "habits", title: "Держу курс", description: "Решено задание про расходы" },
  ],
} as const;

export function getLearningLevel(xp: number) {
  const earned = xp < profile.nextLevelXp ? 0 : 1 + Math.floor((xp - profile.nextLevelXp) / 200);
  const next = profile.nextLevelXp + earned * 200;
  const start = earned ? next - 200 : 0;
  return { level: profile.level + earned, next, value: xp - start, range: next - start };
}
