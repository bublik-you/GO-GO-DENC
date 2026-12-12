import {
  defaultCategory, isLedgerDate, ledgerCategories, parseLedgerAmount, sortLedger,
  type EntryKind, type LedgerCategory, type LedgerEntry,
} from "./ledger";

type Cell = string | number | boolean | Date | null;
type TableRow = { line: number; cells: Cell[] };
type ImportIssue = { line: number; message: string };
export type ImportedTable = { name: string; entries: LedgerEntry[]; issues: ImportIssue[] };

const rowLimit = 10_000;
const headerSearchLimit = 40;
const tooManyRows = "На одном листе может быть до 10 000 строк с операциями.";
const fileLimit = 5 * 1024 * 1024;
const workbookLimit = 24 * 1024 * 1024;
const normalize = (value: Cell | undefined) => String(value ?? "").trim().toLowerCase().replace(/ё/g, "е").replace(/\s+/g, " ");
const blank = (value: Cell | undefined) => value == null || (typeof value === "string" && !value.trim());

const headers = {
  date: ["дата операции", "дата", "дата платежа", "transaction date", "date", "posted date"],
  amount: ["сумма в валюте счета", "сумма платежа", "сумма операции в рублях", "сумма операции", "сумма", "amount", "transaction amount"],
  income: ["доход", "доходы", "приход", "поступление", "зачисление", "кредит", "income", "credit", "deposit"],
  expense: ["расход", "расходы", "списание", "дебет", "expense", "debit", "withdrawal"],
  kind: ["тип", "тип операции", "вид операции", "направление", "операция", "type", "direction", "kind"],
  category: ["категория", "категория операции", "раздел", "category"],
  description: ["описание", "комментарий", "назначение платежа", "название", "контрагент", "description", "memo", "name"],
  status: ["статус", "состояние", "status"],
} as const;

const categoryAliases: Partial<Record<LedgerCategory, string[]>> = {
  groceries: ["супермаркеты", "groceries", "продукты питания"],
  cafe: ["кафе", "рестораны", "фастфуд", "еда вне дома", "dining"],
  shopping: ["одежда", "маркетплейсы", "shopping", "одежда и обувь"],
  transport: ["такси", "топливо", "transport"],
  subscriptions: ["сервисы", "subscriptions"],
  housing: ["жкх", "квартплата", "аренда", "коммунальные услуги", "housing"],
  health: ["аптеки", "медицина", "health"],
  education: ["образование", "education"],
  leisure: ["развлечения", "хобби", "entertainment"],
  salary: ["зарплата", "salary"],
  freelance: ["фриланс", "freelance"],
  allowance: ["allowance"],
  gift: ["подарок", "gift"],
  refund: ["возврат", "refund", "кэшбэк", "кешбэк"],
};

const kindNames: Record<EntryKind, string[]> = {
  income: ["доход", "приход", "зачисление", "пополнение", "поступление", "возврат", "кредит", "income", "credit", "deposit", "in", "+"],
  expense: ["расход", "списание", "покупка", "оплата", "дебет", "expense", "debit", "purchase", "out", "-"],
};
const internalTransfers = new Set(["между своими счетами", "перевод между счетами", "перевод между своими счетами", "внутренний перевод", "internal transfer"]);
const unfinished = new Set(["отклонено", "отменено", "ожидает", "не проведено", "отказ", "failed", "declined", "cancelled", "canceled", "pending"]);
const rubCurrencies = new Set(["руб", "руб.", "рубль", "рубли", "российский рубль", "₽", "rub", "rur", "643"]);

function findColumn(fields: string[], aliases: readonly string[]) {
  for (const alias of aliases) {
    const index = fields.indexOf(alias);
    if (index >= 0) return index;
  }
  return -1;
}

function findColumns(cells: Cell[]) {
  const fields = cells.map(normalize);
  const date = findColumn(fields, headers.date);
  const amount = findColumn(fields, headers.amount);
  const income = findColumn(fields, headers.income);
  const expense = findColumn(fields, headers.expense);
  if (date < 0 || (amount < 0 && income < 0 && expense < 0)) return undefined;
  const currencyFirst = fields[amount] === "сумма платежа" || fields[amount] === "сумма в валюте счета"
    ? ["валюта платежа", "валюта счета", "валюта", "currency"]
    : ["валюта операции", "валюта", "currency", "валюта счета"];
  return {
    date, amount, income, expense, currency: findColumn(fields, currencyFirst),
    kind: findColumn(fields, headers.kind), category: findColumn(fields, headers.category),
    description: findColumn(fields, headers.description), status: findColumn(fields, headers.status),
  };
}

function importDate(value: Cell | undefined) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === "number" && value > 0 && value <= 2_958_465) {
    const wholeDay = Math.floor(value);
    const epoch = wholeDay < 60 ? Date.UTC(1899, 11, 31) : Date.UTC(1899, 11, 30);
    return new Date(epoch + wholeDay * 86_400_000).toISOString().slice(0, 10);
  }
  const text = String(value ?? "").trim();
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ].*)?$/.exec(text);
  if (iso) return isLedgerDate(iso[1]) ? iso[1] : undefined;
  const european = /^(\d{1,2})[./](\d{1,2})[./](\d{4})(?:[ ,]+\d{1,2}:\d{2}.*)?$/.exec(text);
  if (!european) return undefined;
  const [, day, month, year] = european;
  const date = [year, month.padStart(2, "0"), day.padStart(2, "0")].join("-");
  return isLedgerDate(date) ? date : undefined;
}

function importAmount(value: Cell | undefined) {
  if (blank(value) || typeof value === "boolean" || value instanceof Date) return undefined;
  if (typeof value === "number" && !Number.isFinite(value)) return undefined;
  let text = (typeof value === "number" ? value.toFixed(2) : String(value).trim())
    .replace(/[−–]/g, "-").replace(/\s*(?:₽|rub|руб\.?)$/iu, "").trim();
  const negative = text.startsWith("-") || /^\(.*\)$/.test(text);
  text = text.replace(/^[+-]/, "").replace(/^\((.*)\)$/, "$1");
  if (text.includes(",") && text.includes(".")) {
    const englishGrouping = /^\d{1,3}(?:,\d{3})+\.\d{1,2}$/;
    const europeanGrouping = /^\d{1,3}(?:\.\d{3})+,\d{1,2}$/;
    if (englishGrouping.test(text)) text = text.replace(/,/g, "");
    else if (europeanGrouping.test(text)) text = text.replace(/\./g, "");
  }
  const cents = parseLedgerAmount(text);
  return cents === undefined ? undefined : (negative ? -cents : cents);
}

function importCategory(kind: EntryKind, name: string): LedgerCategory | undefined {
  const match = Object.entries(ledgerCategories[kind]).find(([id, label]) =>
    id === name || normalize(label) === name || categoryAliases[id as LedgerCategory]?.includes(name));
  return match?.[0] as LedgerCategory | undefined;
}

function parseRow({ cells, line }: TableRow, columns: NonNullable<ReturnType<typeof findColumns>>): LedgerEntry[] | string {
  const status = normalize(cells[columns.status]);
  const rawKind = normalize(cells[columns.kind]);
  const rawCategory = normalize(cells[columns.category]);
  if (unfinished.has(status)) return "Операция отменена или ещё в обработке.";
  if (internalTransfers.has(rawKind) || internalTransfers.has(rawCategory)) return "Перевод между своими счетами.";
  const date = importDate(cells[columns.date]);
  if (!date) return "Не удалось прочитать дату.";
  const currency = normalize(cells[columns.currency]);
  if (currency && !rubCurrencies.has(currency)) return "Поддерживаются только суммы в рублях.";
  const makeEntry = (kind: EntryKind, cents: number): LedgerEntry => {
    const category = importCategory(kind, rawCategory);
    const description = String(cells[columns.description] ?? "").trim()
      || (category ? "" : String(cells[columns.category] ?? "").trim());
    return { id: line + "-" + kind, date, kind, cents, category: category ?? defaultCategory(kind), description: description.slice(0, 120) };
  };
  const income = importAmount(cells[columns.income]);
  const expense = importAmount(cells[columns.expense]);
  if ((!blank(cells[columns.income]) && income === undefined) || (!blank(cells[columns.expense]) && expense === undefined)) {
    return "Проверь сумму в колонках доходов и расходов.";
  }
  if (income || expense) {
    const entries: LedgerEntry[] = [];
    if (income) entries.push(makeEntry("income", Math.abs(income)));
    if (expense) entries.push(makeEntry("expense", Math.abs(expense)));
    return entries;
  }
  const signed = importAmount(cells[columns.amount]);
  if (!signed) return signed === 0 || income === 0 || expense === 0 ? "Сумма равна нулю." : "Не удалось прочитать сумму.";
  const kind = rawKind ? (Object.keys(kindNames) as EntryKind[]).find((key) => kindNames[key].includes(rawKind)) : undefined;
  if (rawKind && !kind) return "Неизвестный тип операции. Укажи «Доход» или «Расход».";
  return [makeEntry(kind ?? (signed < 0 ? "expense" : "income"), Math.abs(signed))];
}

function parseTable(name: string, rows: TableRow[]): ImportedTable | undefined {
  for (const [index, row] of rows.slice(0, headerSearchLimit).entries()) {
    const columns = findColumns(row.cells);
    if (!columns) continue;
    const data = rows.slice(index + 1).filter(({ cells }) => cells.some((cell) => !blank(cell)));
    if (data.length > rowLimit) throw new Error(tooManyRows);
    const entries: LedgerEntry[] = [];
    const issues: ImportIssue[] = [];
    for (const item of data) {
      const result = parseRow(item, columns);
      if (typeof result === "string") issues.push({ line: item.line, message: result });
      else entries.push(...result);
    }
    return { name, entries: sortLedger(entries), issues };
  }
}

function parseDelimited(text: string, separator: string) {
  const rows: TableRow[] = [];
  let cells: string[] = [];
  let cell = "";
  let quoted = false;
  let line = 1;
  let rowLine = line;
  const appendRow = () => {
    if (!cell.trim() && !cells.some((value) => value.trim())) return;
    rows.push({ line: rowLine, cells: [...cells, cell] });
    if (rows.length > rowLimit + headerSearchLimit) throw new Error(tooManyRows);
  };
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (char === '"' && (quoted || !cell)) {
      if (quoted && text[index + 1] === '"') {
        cell += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (char === separator && !quoted) {
      cells.push(cell);
      cell = "";
    } else if (char === "\r" || char === "\n") {
      if (char === "\r" && text[index + 1] === "\n") index++;
      line++;
      if (quoted) {
        cell += "\n";
      } else {
        appendRow();
        rowLine = line;
        cells = [];
        cell = "";
      }
    } else {
      cell += char;
    }
  }
  if (quoted) return undefined;
  appendRow();
  return rows;
}

export function parseLedgerCsv(text: string) {
  for (const separator of [";", "\t", ","]) {
    const rows = parseDelimited(text.replace(/^\uFEFF/, ""), separator);
    const table = rows && parseTable("Таблица", rows);
    if (table) return table;
  }
  throw new Error("Добавь заголовки «Дата» и «Сумма» или колонки «Доход» и «Расход». Проверь кавычки в CSV.");
}

function decodeTable(bytes: ArrayBuffer) {
  const head = new Uint8Array(bytes, 0, Math.min(2, bytes.byteLength));
  if (head[0] === 255 && head[1] === 254) return new TextDecoder("utf-16le").decode(bytes);
  if (head[0] === 254 && head[1] === 255) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1251").decode(bytes);
  }
}

function checkWorkbookSize(bytes: ArrayBuffer) {
  const zip = new DataView(bytes);
  const invalid = () => { throw new Error("Не удалось открыть XLSX. Сохрани таблицу заново или выгрузи её в CSV."); };
  // The ZIP central directory stores expanded sizes, so a small compressed file cannot request a large allocation.
  for (let footer = zip.byteLength - 22; footer >= Math.max(0, zip.byteLength - 65_557); footer--) {
    if (zip.getUint32(footer, true) !== 0x06054b50 || footer + 22 + zip.getUint16(footer + 20, true) !== zip.byteLength) continue;
    const count = zip.getUint16(footer + 10, true);
    let offset = zip.getUint32(footer + 16, true);
    let expanded = 0;
    if (count > 2048) return invalid();
    for (let index = 0; index < count; index++) {
      if (offset + 46 > footer || zip.getUint32(offset, true) !== 0x02014b50) return invalid();
      expanded += zip.getUint32(offset + 24, true);
      if (expanded > workbookLimit) throw new Error("Таблица слишком велика после распаковки. Раздели её на несколько файлов.");
      offset += 46 + zip.getUint16(offset + 28, true) + zip.getUint16(offset + 30, true) + zip.getUint16(offset + 32, true);
    }
    if (!count || offset > footer) return invalid();
    return;
  }
  return invalid();
}

export async function readLedgerFile(file: File): Promise<ImportedTable[]> {
  if (!/\.(csv|tsv|xlsx)$/i.test(file.name)) throw new Error("Выбери таблицу в формате CSV, TSV или XLSX.");
  if (!file.size) throw new Error("Файл пуст.");
  if (file.size > fileLimit) throw new Error("Файл больше 5 МБ. Раздели операции на несколько таблиц.");
  const bytes = await file.arrayBuffer();
  if (!/\.xlsx$/i.test(file.name)) return [parseLedgerCsv(decodeTable(bytes))];
  checkWorkbookSize(bytes);
  const { default: readWorkbook } = await import("read-excel-file/universal-single-thread");
  const sheets = await readWorkbook(bytes).catch(() => {
    throw new Error("Не удалось прочитать XLSX. Сохрани таблицу заново или выбери CSV.");
  });
  const tables = sheets.flatMap(({ sheet, data }) => {
    const table = parseTable(sheet, data.map((cells, index) => ({ cells, line: index + 1 })));
    return table ? [table] : [];
  });
  if (!tables.length) throw new Error("На листе нужны колонки «Дата» и «Сумма» или «Доход» и «Расход».");
  return tables;
}
