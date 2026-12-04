import type { Concept } from "./types";

export function createConceptSearch(concepts: readonly Concept[]): (query: string, limit?: number) => Concept[];
