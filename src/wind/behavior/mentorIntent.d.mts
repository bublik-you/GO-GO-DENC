import type { LedgerEntry } from "../data/ledger";
export function sensitive(text: string): boolean;
export function parseOperation(text: string): (Omit<LedgerEntry, "date" | "id"> & { daysAgo: number }) | undefined;
