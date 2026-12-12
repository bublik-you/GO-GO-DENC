import { useState, type Ref } from "react";
import {
  formatCents, formatDelta, formatLedgerDate, formatLedgerMonth, ledgerCategoryLabels,
  ledgerEntryName, parseLedgerAmount, summarizeLedger, type LedgerCategory, type LedgerEntry,
} from "../../data/ledger";
import { LedgerTotals, SpendingBreakdown } from "./LedgerViews";

type Summary = ReturnType<typeof summarizeLedger>;

function ScenarioOutcome({ balance, change }: { balance: number; change: number }) {
  return (
    <dl className="scenario-outcome" aria-live="polite">
      <div><dt>Новая разница</dt><dd data-negative={balance + change < 0 || undefined}>{formatDelta(balance + change)}</dd></div>
      <div><dt>К исходному итогу</dt><dd data-negative={change < 0 || undefined}>{formatDelta(change)}</dd></div>
    </dl>
  );
}

function WhatIf({ entries, summary }: { entries: LedgerEntry[]; summary: Summary }) {
  const expenses = entries.filter(({ kind }) => kind === "expense").sort((a, b) => b.cents - a.cents);
  const examples = expenses.filter(({ category }) => category === "shopping" || category === "cafe" || category === "leisure");
  const first = examples.at(0) ?? expenses.at(0);
  const [expenseId, setExpenseId] = useState(first?.id ?? "");
  const [alternative, setAlternative] = useState(first ? String(Math.round(first.cents * .8) / 100).replace(".", ",") : "");
  const [category, setCategory] = useState<LedgerCategory | undefined>(summary.expenseCategories.at(0)?.category);
  const [cut, setCut] = useState(10);
  const [incomeDrop, setIncomeDrop] = useState(10);

  const expense = expenses.find(({ id }) => id === expenseId);
  const alternativeCents = parseLedgerAmount(alternative);
  const categorySum = summary.expenseCategories.find((item) => item.category === category)?.cents ?? 0;
  const savings = Math.round(categorySum * cut / 100);
  const lostIncome = Math.round(summary.income * incomeDrop / 100);

  return (
    <section className="finance-scenarios" aria-labelledby="what-if-title">
      <div>
        <h3 id="what-if-title">Что было бы, если…</h3>
        <p className="finance-muted">Каждый сценарий пересчитывает одну сумму за этот же период.</p>
      </div>
      {expense && (
        <div className="finance-scenario">
          <label className="finance-field">Расход для сравнения
            <select value={expenseId} onChange={(event) => {
              const next = expenses.find(({ id }) => id === event.target.value);
              if (!next) return;
              setExpenseId(next.id);
              setAlternative(String(Math.round(next.cents * .8) / 100).replace(".", ","));
            }}>
              {expenses.map((item) => (
                <option key={item.id} value={item.id}>
                  {ledgerEntryName(item)} · {formatCents(item.cents)} · {formatLedgerDate(item.date)}
                </option>
              ))}
            </select>
          </label>
          <div className="scenario-options">
            <section aria-label="Пропустить расход">
              <h4>Пропустить этот расход</h4>
              <p>Расход на {formatCents(expense.cents)} исключён из сценария.</p>
              <ScenarioOutcome balance={summary.balance} change={expense.cents} />
            </section>
            <section aria-label="Выбрать другую цену">
              <h4>Выбрать другую цену</h4>
              <label className="finance-field">Цена альтернативы, ₽
                <input inputMode="decimal" autoComplete="off" maxLength={18} value={alternative}
                  onChange={(event) => setAlternative(event.target.value)} />
              </label>
              {alternativeCents === undefined
                ? <p className="finance-error" role="status">Введи цену в рублях, например 250,50.</p>
                : <ScenarioOutcome balance={summary.balance} change={expense.cents - alternativeCents} />}
            </section>
          </div>
        </div>
      )}
      {category !== undefined && (
        <section className="finance-scenario" aria-label="Снизить расходы по категории">
          <h4>Снизить расходы по категории</h4>
          <div className="finance-fields">
            <label className="finance-field">Категория для сценария
              <select value={category} onChange={(event) => {
                const next = summary.expenseCategories.find(({ category }) => category === event.target.value);
                if (next) setCategory(next.category);
              }}>
                {summary.expenseCategories.map(({ category }) => <option key={category} value={category}>{ledgerCategoryLabels[category]}</option>)}
              </select>
            </label>
            <label className="finance-field">Сократить на {cut}%
              <input aria-label="На сколько процентов сократить расходы" type="range" min={0} max={100} value={cut}
                onChange={(event) => setCut(Number(event.target.value))} />
            </label>
          </div>
          <ScenarioOutcome balance={summary.balance} change={savings} />
        </section>
      )}
      {summary.income > 0 && (
        <section className="finance-scenario" aria-label="Получить меньше дохода">
          <h4>Получить меньше дохода</h4>
          <label className="finance-field">Доход ниже на {incomeDrop}%
            <input aria-label="На сколько процентов снизить доход" type="range" min={0} max={100} value={incomeDrop}
              onChange={(event) => setIncomeDrop(Number(event.target.value))} />
          </label>
          <ScenarioOutcome balance={summary.balance} change={-lostIncome} />
        </section>
      )}
    </section>
  );
}

function MonthBreakdown({ entries }: { entries: LedgerEntry[] }) {
  const months = new Map<string, { income: number; expense: number }>();
  for (const { date, kind, cents } of entries) {
    const month = date.slice(0, 7);
    const totals = months.get(month) ?? { income: 0, expense: 0 };
    totals[kind] += cents;
    months.set(month, totals);
  }
  if (months.size < 2) return null;
  return (
    <details className="finance-months">
      <summary>Суммы по месяцам</summary>
      <ul>
        {[...months].sort(([a], [b]) => a.localeCompare(b)).map(([month, { income, expense }]) => (
          <li key={month}><strong>{formatLedgerMonth(month)}</strong>
            <span>Доходы {formatCents(income)}</span><span>Расходы {formatCents(expense)}</span>
            <span>Разница {formatDelta(income - expense)}</span></li>
        ))}
      </ul>
    </details>
  );
}

export function FinancialReport({ entries, focusRef }: { entries: LedgerEntry[]; focusRef: Ref<HTMLElement> }) {
  const summary = summarizeLedger(entries);
  const first = entries.at(-1);
  const last = entries[0];
  if (!first || !last) return null;
  const period = first.date === last.date ? formatLedgerDate(first.date)
    : formatLedgerDate(first.date) + " — " + formatLedgerDate(last.date);
  const biggest = summary.expenseCategories.at(0);
  const income = summary.incomeCategories.at(0);
  const coverage = summary.income > 0 ? Math.round(summary.expenses / summary.income * 100) : undefined;
  const conclusion = summary.balance < 0
    ? "Записанных доходов меньше, чем расходов, на " + formatCents(-summary.balance) + "."
    : summary.balance > 0
      ? "По внесённым операциям осталось " + formatCents(summary.balance) + "."
      : "Доходы и расходы в записях совпали.";

  return (
    <section className="finance-report" ref={focusRef} tabIndex={-1} aria-labelledby="finance-report-title">
      <div>
        <h3 id="finance-report-title">Итоги за период</h3>
        <p className="finance-muted">{period} · Операций {entries.length}</p>
      </div>
      <LedgerTotals summary={summary} />
      <ol className="finance-findings">
        <li><div><h4>Разница доходов и расходов</h4><p>{conclusion}</p></div></li>
        <li><div><h4>Доходы</h4>
          <p>{income
            ? "Поступлений " + summary.incomeCount + ". Больше всего по категории «" + ledgerCategoryLabels[income.category] + "» — " + formatCents(income.cents) + "."
            : "В записях за этот период нет доходов."}</p>
          {coverage !== undefined && coverage > 0 && <p>На расходы ушло {coverage}% записанных доходов.</p>}
        </div></li>
        <li><div><h4>Куда ушли деньги</h4>
          {biggest && <p>Самая крупная категория — «{ledgerCategoryLabels[biggest.category]}», {Math.round(biggest.cents / summary.expenses * 100)}% записанных расходов.</p>}
          <SpendingBreakdown summary={summary} />
        </div></li>
      </ol>
      <MonthBreakdown entries={entries} />
      <WhatIf entries={entries} summary={summary} />
    </section>
  );
}
