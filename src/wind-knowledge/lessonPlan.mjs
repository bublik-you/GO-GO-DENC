export const lessonScenes = [
  "Ты составляешь план на месяц.", "Ты планируешь поездку.", "У команды общий проект.",
  "Нужно распределить деньги после незапланированного события.", "Ты сравниваешь условия перед новым решением.",
  "Планы на ближайший месяц изменились.",
];
export const lessonFormats = ["cards", "open", "decision"];

export function readLessonPlan(value) {
  if (!value || typeof value !== "object" || Object.keys(value).length !== 2
    || !Number.isInteger(value.scene) || value.scene < 0 || value.scene >= lessonScenes.length
    || !lessonFormats.includes(value.format)) return;
  return { scene: value.scene, format: value.format };
}
