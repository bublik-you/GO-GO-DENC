import { useState, type FormEvent } from "react";
import { Trash2 } from "lucide-react";
import {
  defaultCategory, isLedgerCategory, isLedgerDate, ledgerCategories, localLedgerDate, newLedgerId,
  parseLedgerAmount, type EntryKind, type LedgerCategory, type LedgerEntry,
} from "../../data/ledger";

const storageError = "Браузер не смог сохранить изменение. Проверь доступ к локальному хранилищу.";

export function LedgerForm({ entry, submitLabel, onSave, onDelete, onCancel }: {
  entry?: LedgerEntry;
  submitLabel: string;
  onSave: (entry: LedgerEntry) => boolean;
  onDelete?: (id: string) => boolean;
  onCancel?: () => void;
}) {
  const [kind, setKind] = useState<EntryKind>(entry?.kind ?? "expense");
  const [category, setCategory] = useState<LedgerCategory>(entry?.category ?? defaultCategory(kind));
  const [amount, setAmount] = useState(entry ? String(entry.cents / 100).replace(".", ",") : "");
  const [date, setDate] = useState(entry?.date ?? localLedgerDate());
  const [description, setDescription] = useState(entry?.description ?? "");
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);

  function chooseKind(next: EntryKind) {
    if (kind === next) return;
    setKind(next);
    setCategory(defaultCategory(next));
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cents = parseLedgerAmount(amount);
    if (!cents) {
      setError("Введи сумму больше нуля с точностью до двух знаков после запятой.");
      return;
    }
    if (!isLedgerDate(date)) {
      setError("Укажи дату операции.");
      return;
    }
    const id = entry?.id ?? newLedgerId();
    if (!onSave({ id, kind, category, cents, date, description: description.trim() })) {
      setError(storageError);
      return;
    }
    setError("");
    if (!entry) {
      setAmount("");
      setDescription("");
    }
  }

  return (
    <form className="ledger-form" onSubmit={save} noValidate>
      <div className="finance-switch" role="group" aria-label="Тип операции">
        <button type="button" aria-pressed={kind === "expense"} onClick={() => chooseKind("expense")}>Расход</button>
        <button type="button" aria-pressed={kind === "income"} onClick={() => chooseKind("income")}>Доход</button>
      </div>
      <div className="finance-fields">
        <label className="finance-field">Сумма, ₽
          <input required inputMode="decimal" autoComplete="off" maxLength={18} placeholder="0,00" value={amount}
            onChange={(event) => { setAmount(event.target.value); setError(""); }} />
        </label>
        <label className="finance-field">Дата
          <input required type="date" value={date} onChange={(event) => { setDate(event.target.value); setError(""); }} />
        </label>
        <label className="finance-field">Категория
          <select value={category} onChange={(event) => {
            if (isLedgerCategory(kind, event.target.value)) setCategory(event.target.value);
          }}>
            {Object.entries(ledgerCategories[kind]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="finance-field">Комментарий <span>(по желанию)</span>
          <input autoComplete="off" maxLength={120} placeholder={kind === "income" ? "Например, подработка" : "Например, продукты на неделю"}
            value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
      </div>
      {error && <p className="finance-error" role="alert">{error}</p>}
      {confirmDelete && entry && onDelete ? (
        <div className="finance-confirm" role="group" aria-label="Подтверждение удаления">
          <strong>Удалить эту операцию?</strong>
          <div className="finance-actions">
            <button type="button" className="finance-danger" onClick={() => { if (!onDelete(entry.id)) setError(storageError); }}>Удалить</button>
            <button type="button" className="finance-secondary" onClick={() => setConfirmDelete(false)}>Оставить</button>
          </div>
        </div>
      ) : (
        <div className="finance-actions">
          <button type="submit" className="primary-button">{submitLabel}</button>
          {onCancel && <button type="button" className="finance-secondary" onClick={onCancel}>Отмена</button>}
          {entry && onDelete && <button type="button" className="finance-delete" onClick={() => setConfirmDelete(true)}>
            <Trash2 size={17} aria-hidden="true" /> Удалить операцию
          </button>}
        </div>
      )}
    </form>
  );
}
