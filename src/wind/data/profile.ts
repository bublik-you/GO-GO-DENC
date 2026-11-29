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
