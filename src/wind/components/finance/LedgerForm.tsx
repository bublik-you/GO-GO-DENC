import { useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Plus, Trash2 } from "lucide-react";
import {
  defaultCategory, isLedgerCategory, isLedgerDate, ledgerCategories, localLedgerDate, newLedgerId,
  parseLedgerAmount, type EntryKind, type LedgerEntry,
} from "../../data/ledger";
import { mainWallet, type Wallet } from "../../data/financePlan";
import { LedgerPeriod } from "./LedgerViews";

type Draft = Omit<LedgerEntry, "cents"> & { amount: string };
type FieldError = { field: "amount" | "date"; message: string };
const storageError = "Не получилось сохранить операции. Проверь подключение и доступное место.";
const editError = "Не удалось изменить запись. Проверь подключение и наличие записи в истории.";

function newDraft(kind: EntryKind = "expense", walletId?: string): Draft {
  return { id: newLedgerId(), kind, walletId: walletId || undefined, category: defaultCategory(kind), amount: "", date: localLedgerDate(), description: "" };
}

function validateDraft({ amount, ...values }: Draft): { entry: LedgerEntry } | FieldError {
  const cents = parseLedgerAmount(amount);
  if (!cents) return { field: "amount", message: "Введи сумму больше нуля с точностью до двух знаков после запятой." };
  if (!isLedgerDate(values.date)) return { field: "date", message: "Укажи дату операции." };
  return { entry: { ...values, cents, description: values.description.trim() } };
}

function LedgerFields({ draft, onChange, error, focusAmount, wallets, manual }: {
  wallets?: Wallet[]; manual?: boolean;
  draft: Draft; onChange: (draft: Draft) => void; error?: FieldError; focusAmount?: boolean;
}) {
  const { id, kind, category, amount, date, description } = draft;
  const errorId = "ledger-error-" + id;
  function chooseKind(next: EntryKind) {
    if (kind !== next) onChange({ ...draft, kind: next, category: defaultCategory(next), unplanned: undefined });
  }
  return (
    <>
      <div className="finance-switch" role="group" aria-label="Тип операции">
        <button type="button" aria-pressed={kind === "expense"} onClick={() => chooseKind("expense")}>Расход</button>
        <button type="button" aria-pressed={kind === "income"} onClick={() => chooseKind("income")}>Доход</button>
      </div>
      <div className="finance-fields">
        <label className="finance-field">Сумма, ₽
          <input required name={"amount-" + id} inputMode="decimal" autoComplete="off" maxLength={18} placeholder="0,00"
            autoFocus={focusAmount} value={amount} aria-invalid={error?.field === "amount" || undefined}
            aria-describedby={error?.field === "amount" ? errorId : undefined}
            onChange={(event) => onChange({ ...draft, amount: event.target.value })} />
        </label>
        <label className="finance-field">Дата
          <input required name={"date-" + id} type="date" value={date} aria-invalid={error?.field === "date" || undefined}
            aria-describedby={error?.field === "date" ? errorId : undefined}
            onChange={(event) => onChange({ ...draft, date: event.target.value })} />
        </label>
        <label className="finance-field">Категория
          <select value={category} onChange={(event) => {
            if (isLedgerCategory(kind, event.target.value)) onChange({ ...draft, category: event.target.value });
          }}>
            {Object.entries(ledgerCategories[kind]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="finance-field">Комментарий
          <input autoComplete="off" maxLength={120} placeholder={kind === "income" ? "Например, подработка" : "Например, продукты на неделю"}
            value={description} onChange={(event) => onChange({ ...draft, description: event.target.value })} />
        </label>
        {!!wallets?.length && <label className="finance-field">Кошелёк
          <select value={draft.walletId ?? mainWallet.id}
            onChange={(event) => onChange({ ...draft, walletId: event.target.value === mainWallet.id ? undefined : event.target.value })}>
            {[mainWallet, ...wallets].map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>}
        {!manual && kind === "expense" && <label className="finance-unplanned">
          <input type="checkbox" checked={Boolean(draft.unplanned)}
            onChange={(event) => onChange({ ...draft, unplanned: event.target.checked || undefined })} />
          Покупка вне плана
        </label>}
      </div>
      {error && <p id={errorId} className="finance-error" role="alert">{error.message}</p>}
    </>
  );
}

function focusInvalidField(form: HTMLFormElement, id: string, field: FieldError["field"]) {
  const input = form.elements.namedItem(field + "-" + id);
  if (input instanceof HTMLInputElement) input.focus();
}

export function LedgerBatchForm({ onSave, onCancel, onChange, analysisPeriod, wallets, walletId }: {
  wallets?: Wallet[]; walletId?: string;
  onSave: (entries: LedgerEntry[]) => boolean;
  onCancel?: () => void;
  onChange?: () => void;
  analysisPeriod?: { value: string; onChange: (month: string) => void };
}) {
  const [drafts, setDrafts] = useState(() => [newDraft("expense", walletId)]);
  const [lastAdded, setLastAdded] = useState<string>();
  const [showErrors, setShowErrors] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const results = drafts.map(validateDraft);
  const valid = results.flatMap((result) => "entry" in result ? [result.entry] : []);
  const selectedMonth = analysisPeriod?.value;
  const month = selectedMonth && valid.some(({ date }) => date.startsWith(selectedMonth)) ? selectedMonth : "";

  function changeDrafts(update: (previous: Draft[]) => Draft[]) {
    setDrafts(update);
    setSaveFailed(false);
    onChange?.();
  }

  function addRow(kind: EntryKind) {
    const row = newDraft(kind, walletId);
    setLastAdded(row.id);
    setShowErrors(false);
    changeDrafts((previous) => [...previous, row]);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const index = results.findIndex((result) => "field" in result);
    const invalid = results[index];
    if (invalid && "field" in invalid) {
      setShowErrors(true);
      focusInvalidField(event.currentTarget, drafts[index].id, invalid.field);
      return;
    }
    const selected = month ? valid.filter(({ date }) => date.startsWith(month)) : valid;
    setSaveFailed(!onSave(selected));
  }

  return (
    <form className="ledger-form" onSubmit={save} noValidate>
      <div className="ledger-draft-list">
        {drafts.map((draft, index) => {
          const label = "Операция " + (index + 1);
          const result = results[index];
          return (
            <fieldset key={draft.id} className="ledger-draft-row" aria-label={label}>
              {drafts.length > 1 && <div className="ledger-row-heading">
                <strong>{label}</strong>
                <button className="icon-button ledger-remove-row" type="button" aria-label={"Убрать строку " + (index + 1)}
                  onClick={() => changeDrafts((previous) => previous.filter(({ id }) => id !== draft.id))}>
                  <Trash2 size={17} aria-hidden="true" />
                </button>
              </div>}
              <LedgerFields draft={draft} wallets={wallets} manual={Boolean(analysisPeriod)} focusAmount={lastAdded === draft.id}
                error={showErrors && "field" in result ? result : undefined}
                onChange={(next) => changeDrafts((previous) => previous.map((entry) => entry.id === next.id ? next : entry))} />
            </fieldset>
          );
        })}
      </div>
      <div className="finance-actions ledger-add-rows" role="group" aria-label="Добавить строку">
        <button type="button" className="finance-secondary" onClick={() => addRow("income")}><Plus size={18} aria-hidden="true" /> Добавить доход</button>
        <button type="button" className="finance-secondary" onClick={() => addRow("expense")}><Plus size={18} aria-hidden="true" /> Добавить расход</button>
      </div>
      {saveFailed && <p className="finance-error" role="alert">{storageError}</p>}
      <div className={analysisPeriod ? "finance-analysis-actions" : "finance-actions"}>
        {analysisPeriod && <LedgerPeriod entries={valid} value={month} onChange={analysisPeriod.onChange} />}
        <button type="submit" className="primary-button" disabled={Boolean(analysisPeriod && drafts.every(({ amount }) => !amount.trim()))}>
          {analysisPeriod ? <><ChartNoAxesCombined size={19} aria-hidden="true" /> Получить анализ</> : "Сохранить операции"}
        </button>
        {onCancel && <button type="button" className="finance-secondary" onClick={onCancel}>Отмена</button>}
      </div>
    </form>
  );
}

export function LedgerEditForm({ entry, onSave, onDelete, onCancel, wallets }: {
  wallets?: Wallet[];
  entry: LedgerEntry; onSave: (entry: LedgerEntry) => Promise<boolean>; onDelete: (id: string) => Promise<boolean>; onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => {
    const { cents, ...fields } = entry;
    return { ...fields, amount: String(cents / 100).replace(".", ",") };
  });
  const [error, setError] = useState<FieldError>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function apply(operation: () => Promise<boolean>) {
    if (busy) return;
    setBusy(true);
    setSaveFailed(false);
    try {
      setSaveFailed(!await operation());
    } finally {
      setBusy(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = validateDraft(draft);
    if ("field" in result) {
      setError(result);
      focusInvalidField(event.currentTarget, draft.id, result.field);
      return;
    }
    void apply(() => onSave(result.entry));
  }

  return (
    <form className="ledger-form" onSubmit={save} noValidate>
      <fieldset className="ledger-draft-row" disabled={busy}>
        <LedgerFields draft={draft} wallets={wallets} error={error} onChange={(next) => { setDraft(next); setError(undefined); setSaveFailed(false); }} />
      </fieldset>
      {saveFailed && <p className="finance-error" role="alert">{editError}</p>}
      {confirmDelete ? (
        <div className="finance-confirm" role="group" aria-label="Подтверждение удаления">
          <strong>Удалить эту операцию?</strong>
          <div className="finance-actions">
            <button type="button" className="finance-danger" disabled={busy} onClick={() => { void apply(() => onDelete(entry.id)); }}>Удалить</button>
            <button type="button" className="finance-secondary" disabled={busy} onClick={() => setConfirmDelete(false)}>Оставить</button>
          </div>
        </div>
      ) : (
        <div className="finance-actions">
          <button type="submit" className="primary-button" disabled={busy}>Сохранить изменения</button>
          <button type="button" className="finance-secondary" onClick={onCancel}>Отмена</button>
          <button type="button" className="finance-delete" disabled={busy} onClick={() => setConfirmDelete(true)}>
            <Trash2 size={17} aria-hidden="true" /> Удалить операцию
          </button>
        </div>
      )}
    </form>
  );
}
