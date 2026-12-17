import { mainWallet, type Wallet } from "../../data/financePlan";
import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import {
  formatCents, formatDelta, formatLedgerDate, formatLedgerMonth, getLedgerMonths, ledgerCategoryLabels,
  ledgerEntryName, type LedgerEntry, type summarizeLedger,
} from "../../data/ledger";

type Summary = ReturnType<typeof summarizeLedger>;

export function LedgerTotals({ summary }: { summary: Summary }) {
  return (
    <dl className="budget-totals ledger-totals">
      <div><dt>Доходы</dt><dd className="income">{formatCents(summary.income)}</dd></div>
      <div><dt>Расходы</dt><dd>{formatCents(summary.expenses)}</dd></div>
      <div><dt>Разница</dt><dd data-negative={summary.balance < 0 || undefined}>{formatDelta(summary.balance)}</dd></div>
    </dl>
  );
}

export function LedgerPeriod({ entries, value, onChange }: { entries: LedgerEntry[]; value: string; onChange: (month: string) => void }) {
  const months = getLedgerMonths(entries);
  if (value && !months.includes(value)) months.unshift(value);
  if (months.length < 2 && !value) return null;
  return (
    <label className="finance-field finance-period">Период
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Все даты</option>
        {months.map((month) => <option key={month} value={month}>{formatLedgerMonth(month)}</option>)}
      </select>
    </label>
  );
}

export function LedgerList({ entries, onEdit, dialog, wallets }: { wallets?: Wallet[]; entries: LedgerEntry[]; onEdit?: (entry: LedgerEntry) => void; dialog?: boolean }) {
  return (
    <ul className="transaction-list ledger-list">
      {entries.map((entry) => {
        const { id, kind, category, date, cents } = entry;
        const wallet = wallets?.length ? wallets.find(({ id }) => id === entry.walletId) ?? mainWallet : undefined;
        const Icon = kind === "income" ? ArrowDownLeft : ArrowUpRight;
        const content = <>
          <span className={"ledger-direction ledger-direction--" + kind}><Icon size={20} aria-hidden="true" /></span>
          <span className="transaction-name">
            <strong>{ledgerEntryName(entry)}</strong>
            <span>{entry.description ? ledgerCategoryLabels[category] : kind === "income" ? "Доход" : "Расход"}
              {wallet && <> · {wallet.name}</>}{entry.unplanned && " · Вне плана"}</span>
          </span>
          <span className="transaction-value">
            <strong className={kind === "income" ? "income" : undefined}>{formatDelta(kind === "income" ? cents : -cents)}</strong>
            <span>{formatLedgerDate(date)}</span>
          </span>
          {onEdit && <ChevronRight className="transaction-chevron" size={17} aria-hidden="true" />}
        </>;
        return (
          <li key={id}>{onEdit
            ? <button className="transaction-item" type="button" aria-haspopup={dialog ? "dialog" : undefined} onClick={() => onEdit(entry)}>{content}</button>
            : <div className="transaction-item">{content}</div>}</li>
        );
      })}
    </ul>
  );
}

export function SpendingBreakdown({ summary }: { summary: Summary }) {
  if (!summary.expenses) return <p className="finance-muted">Расходов за этот период пока нет.</p>;
  return (
    <ul className="ledger-breakdown">
      {summary.expenseCategories.map(({ category, cents }) => {
        const percentage = Math.round(cents / summary.expenses * 100);
        const label = ledgerCategoryLabels[category];
        return (
          <li key={category}>
            <div><span>{label}</span><strong>{formatCents(cents)}</strong></div>
            <progress value={cents} max={summary.expenses} aria-label={label + ", доля расходов"} aria-valuetext={percentage + "%"} />
          </li>
        );
      })}
    </ul>
  );
}
