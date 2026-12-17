import { formatRubles, transactionCategories } from "./transactions";

export const expenseCategories = {
  groceries: transactionCategories.groceries,
  cafe: transactionCategories.cafe,
  shopping: transactionCategories.shopping,
  transport: transactionCategories.transport,
  subscriptions: transactionCategories.subscriptions,
  housing: "Жильё и ЖКХ",
  health: "Здоровье",
  education: "Учёба",
  leisure: "Досуг",
  other: "Другие расходы",
} as const;

export const incomeCategories = {
  salary: "Работа",
  freelance: "Подработка",
  allowance: "Карманные деньги",
  gift: "Подарки",
  refund: "Возвраты",
  income: "Другие доходы",
} as const;

export const ledgerCategories = { expense: expenseCategories, income: incomeCategories } as const;
export const ledgerCategoryLabels = { ...expenseCategories, ...incomeCategories };

export type EntryKind = keyof typeof ledgerCategories;
export type LedgerCategory = keyof typeof ledgerCategoryLabels;
export type LedgerEntry = {
  id: string;
  kind: EntryKind;
  cents: number;
  date: string;
  category: LedgerCategory;
  description: string;
  walletId?: string;
  unplanned?: boolean;
};

const dateLabel = new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric", timeZone: "UTC" });
const rublesWithKopecks = new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", minimumFractionDigits: 2 });
const maximumCents = 99_999_999_999;

export function isEntryKind(value: unknown): value is EntryKind {
  return value === "income" || value === "expense";
}

export function isLedgerCategory(kind: EntryKind, value: unknown): value is LedgerCategory {
  return typeof value === "string" && Object.hasOwn(ledgerCategories[kind], value);
}

export function defaultCategory(kind: EntryKind): LedgerCategory {
  return kind === "income" ? "income" : "other";
}

export function isLedgerDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function localLedgerDate(now = new Date()) {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function formatLedgerDate(date: string) {
  return dateLabel.format(new Date(date + "T00:00:00Z"));
}

export function formatLedgerMonth(month: string) {
  return monthLabel.format(new Date(month + "-01T00:00:00Z"));
}

export function getLedgerMonths(entries: readonly LedgerEntry[]) {
  return [...new Set(entries.map(({ date }) => date.slice(0, 7)))].sort().reverse();
}

export function isCents(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 && value <= maximumCents;
}

export function parseLedgerAmount(value: string) {
  const normalized = value.trim().replace(/[\s\u00a0\u202f]/g, "").replace(",", ".");
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(normalized)) return undefined;
  const [whole, fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return isCents(cents) ? cents : undefined;
}

export function formatCents(cents: number) {
  const rubles = cents / 100;
  return cents % 100 ? rublesWithKopecks.format(rubles) : formatRubles(rubles);
}

export function formatDelta(cents: number) {
  return cents === 0 ? formatCents(0) : (cents > 0 ? "+" : "−") + formatCents(Math.abs(cents));
}

export function ledgerEntryName(entry: LedgerEntry) {
  return entry.description || ledgerCategoryLabels[entry.category];
}

export function readLedgerEntry(value: unknown): LedgerEntry | undefined {
  if (typeof value !== "object" || value === null) return undefined;
  const { id, kind, cents, date, category, description, walletId, unplanned } = value as Partial<LedgerEntry>;
  if (typeof id !== "string" || !id || !isEntryKind(kind) || !isCents(cents) || cents === 0
    || !isLedgerDate(date) || !isLedgerCategory(kind, category) || typeof description !== "string") return undefined;
  return {
    id, kind, cents, date, category, description: description.trim().slice(0, 120),
    ...(typeof walletId === "string" && /^[a-f0-9]{32}$/.test(walletId) ? { walletId } : {}),
    ...(kind === "expense" && unplanned === true ? { unplanned } : {}),
  };
}

export function newLedgerId() {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (part) => part.toString(16).padStart(8, "0")).join("");
}

export function sortLedger(entries: LedgerEntry[]) {
  return entries.sort((a, b) => b.date.localeCompare(a.date));
}

export function summarizeLedger(entries: readonly LedgerEntry[]) {
  let income = 0;
  let expenses = 0;
  let incomeCount = 0;
  let expenseCount = 0;
  const categories = new Map<LedgerCategory, number>();
  const incomeCategories = new Map<LedgerCategory, number>();
  for (const { kind, cents, category } of entries) {
    if (kind === "income") {
      income += cents;
      incomeCount++;
    } else {
      expenses += cents;
      expenseCount++;
    }
    const groups = kind === "income" ? incomeCategories : categories;
    groups.set(category, (groups.get(category) ?? 0) + cents);
  }
  const breakdown = (groups: Map<LedgerCategory, number>) =>
    [...groups].map(([category, cents]) => ({ category, cents })).sort((a, b) => b.cents - a.cents);
  return {
    income, expenses, balance: income - expenses, incomeCount, expenseCount,
    expenseCategories: breakdown(categories), incomeCategories: breakdown(incomeCategories),
  };
}
