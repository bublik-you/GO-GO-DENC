export const lessons = [
  { id: "budget", name: "Основы личного бюджета", x: 50 },
  { id: "habits", name: "Финансовые привычки", x: 33 },
  { id: "savings", name: "Накопления", x: 57 },
  { id: "bonus", name: "Дополнительное задание", x: 70 },
  { id: "credit", name: "Кредиты и долги", x: 51 },
  { id: "banking", name: "Банковские продукты", x: 35 },
  { id: "investing", name: "Инвестиционная грамотность", x: 31 },
  { id: "taxes", name: "Налоги", x: 54 },
  { id: "security", name: "Финансовая безопасность", x: 67 },
  { id: "achievement", name: "Первые шаги", x: 48 },
] as const;

export type Lesson = (typeof lessons)[number];
export type LessonState = "complete" | "current" | "locked" | "bonus" | "achievement";
export const lessonCount = lessons.length - 2;

export function getLessonState(lesson: Lesson, demoComplete: boolean): LessonState {
  switch (lesson.id) {
    case "budget": return "complete";
    case "habits": return demoComplete ? "complete" : "current";
    case "bonus": return "bonus";
    case "achievement": return "achievement";
    default: return "locked";
  }
}

export function completedLessonCount(demoComplete: boolean) {
  return lessons.filter((lesson) => getLessonState(lesson, demoComplete) === "complete").length;
}

export const habitsExercise = {
  question: "Ты выделил 1 500 ₽ на покупки и уже потратил 950 ₽. Сколько осталось в этой категории?",
  answers: [450, 550, 650],
  correct: 550,
  retry: "Попробуй вычесть 950 ₽ из 1 500 ₽.",
  explanation: "1 500 ₽ − 950 ₽ = 550 ₽. Столько ещё можно потратить по плану.",
  reward: 60,
};
