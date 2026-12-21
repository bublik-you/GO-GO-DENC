import approved from "./approved.json" with { type:"json" };
import type { Difficulty, Exercise, CurriculumTopic } from "../../../wind-knowledge/types";
import type { Topic } from "../../mvp/model";
import type { ModelName } from "../Models";

export type Lesson = {
  id:string; title:string; article:string; example:string; concepts:string[]; tasks:string[];
  sources?:string[]; group?:string; difficulty?:Difficulty; model?:ModelName;
};

export type StudyGroup = { id:string; title:string; ids:string[]; topic:CurriculumTopic; intent:Topic };
export const libraryGroups = approved.groups as StudyGroup[];
export const libraryLessons = approved.lessons as Lesson[];
export const libraryLessonById = new Map(libraryLessons.map(lesson=>[lesson.id,lesson]));
export const libraryExercises = approved.exercises as Exercise[];
export const librarySourceList = approved.sources;
export const libraryGroupById = new Map(libraryGroups.map(group=>[group.id,group]));
