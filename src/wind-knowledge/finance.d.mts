import type { Activity, Operation, Scenario } from "./types";

export function roundMoney(number: number): number;
export function calculate(operation: Operation, numbers: number[]): number;
export function parseNumber(value: unknown): number | null;
export function scenarioTotals(scenario: Scenario, chosen: number[]): { cash: number; reserve: number };
export function checkActivity(activity: Activity, answer: unknown): boolean | null;
