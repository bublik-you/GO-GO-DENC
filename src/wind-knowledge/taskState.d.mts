import type { Activity, Scenario } from "./types";

export type TaskStatus = "available" | "in-progress" | "complete" | "locked";
export type StoryDraft = { choices: number[]; balance: string };
export type ReflectionDraft = { text: string; reviewed: boolean; criteria: number[] };
export type TaskDraft = number | string | (number | null)[] | string[] | StoryDraft | ReflectionDraft;
export type Stages = { done: number; total: number };

export function taskStatus(completed: boolean, started: boolean, locked?: boolean): TaskStatus;
export function sortTaskCards<T extends { status: TaskStatus; recommended?: boolean }>(cards: readonly T[]): T[];
export function readTaskDraft(activity: Activity, value: unknown, scenario?: Scenario): TaskDraft | undefined;
export function taskStages(activity: Activity, draft: TaskDraft | undefined, complete: boolean, scenario?: Scenario): Stages;
export function gradeTask(activity: Activity, draft: TaskDraft | undefined, scenario?: Scenario): boolean | null;
