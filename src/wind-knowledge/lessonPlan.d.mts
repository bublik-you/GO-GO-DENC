export type LessonFormat = "cards" | "open" | "decision";
export type LessonPlan = { scene: number; format: LessonFormat };
export const lessonScenes: readonly string[];
export const lessonFormats: readonly LessonFormat[];
export function readLessonPlan(value: unknown): LessonPlan | undefined;
