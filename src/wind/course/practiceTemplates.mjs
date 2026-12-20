const templates = {
  "security-contact-order": {
    interaction: "sequence",
    prompt: "Укажи порядок действий.",
    pairs: [
      ["Шаг 1", "Ограничить доступ через официальный канал"],
      ["Шаг 2", "Сверить операции в своём приложении"],
      ["Шаг 3", "Сохранить результат сверки для обращения"],
    ],
  },
  "security-signs-cards": {
    interaction: "sort",
    prompt: "Распредели сведения по группам.",
    pairs: [
      ["Код подтверждения из SMS", "Хранить в секрете"],
      ["Пароль от банковского приложения", "Хранить в секрете"],
      ["Официальный телефон банка", "Можно использовать для связи"],
    ],
    hint: "Данные для входа и подтверждения операции должны оставаться только у тебя.",
    explanation: "Коды и пароли дают доступ к аккаунту или подтверждают операцию. Официальный телефон полезен для проверки.",
  },
};

export function interactionFor(id) {
  return Object.hasOwn(templates,id) ? templates[id].interaction : undefined;
}

export function applyExerciseTemplate(exercise) {
  if (!Object.hasOwn(templates,exercise.id)) return exercise;
  const { prompt,pairs,hint,explanation } = templates[exercise.id];
  return { ...exercise, prompt, activity: { kind:"cards",pairs:pairs.map(([term,meaning])=>({term,meaning})) },
    hint:hint??exercise.hint, explanation:explanation??exercise.explanation };
}
