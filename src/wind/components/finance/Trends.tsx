import { useState } from "react";
import { api, flush } from "../../mvp/client";
import { formatCents, formatDelta, formatLedgerMonth, getLedgerMonths, summarizeLedger, type LedgerEntry } from "../../data/ledger";
import { DialogSheet } from "../DialogSheet";

export function CompareMonths({ entries, period, walletName, onClose }: {
  entries: LedgerEntry[]; period: string; walletName: string; onClose: () => void;
}) {
  const months = getLedgerMonths(entries);
  const [first, setFirst] = useState(period || months[0]);
  const [second, setSecond] = useState(months.find((month) => month !== first)!);
  const totals = [first, second].map((month) => summarizeLedger(entries.filter(({ date }) => date.startsWith(month))));
  const max = Math.max(...totals.flatMap(({ income, expenses }) => [income, expenses]));
  return (
    <DialogSheet title="Сравнить месяцы" onClose={onClose} className="dialog-sheet--finance finance-plan-editor">
      <div className="ledger-form">
        <p className="finance-muted">{walletName} · Только внесённые записи за выбранные месяцы</p>
        <div className="finance-fields">
          {[first, second].map((value, i) => <label key={i} className="finance-field">{i ? "Сравнить с" : "Месяц"}
            <select value={value} onChange={(event) => {
              const next = event.target.value;
              if (next === (i ? first : second)) {
                setFirst(second);
                setSecond(first);
              } else (i ? setSecond : setFirst)(next);
            }}>
              {months.map((month) => <option key={month} value={month}>{formatLedgerMonth(month)}</option>)}
            </select>
          </label>)}
        </div>
        {(["income", "expenses"] as const).map((field) => <section key={field} className="finance-comparison">
          <h3>{field === "income" ? "Доходы" : "Расходы"} <span>{formatDelta(totals[0][field] - totals[1][field])}</span></h3>
          {totals.map((summary, i) => <div key={i}>
            <span>{formatLedgerMonth(i ? second : first)}</span>
            <strong>{formatCents(summary[field])}</strong>
            <progress aria-label={(field === "income" ? "Доходы" : "Расходы") + ", " + formatLedgerMonth(i ? second : first)}
              aria-valuetext={formatCents(summary[field])} value={summary[field]} max={max} />
          </div>)}
        </section>)}
        <p>Изменение баланса за {formatLedgerMonth(first)} к предыдущей выборке <strong>{formatDelta(totals[0].balance - totals[1].balance)}</strong></p>
      </div>
    </DialogSheet>
  );
}

type Insight = { available: false } | {
  available: true; averageDay: number; days: number; outside: number; count: number; median: number; share: number;
};

export function SpendingInsights({ period, walletId, walletName, onClose }: {
  period: string; walletId: string; walletName: string; onClose: () => void;
}) {
  const [data, setData] = useState<Insight>();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function calculate() {
    setBusy(true);
    setError(false);
    try {
      if (!await flush()) throw new Error("sync");
      setData(await api<Insight>("premium/insights", { month: period, walletId }));
    } catch { setError(true); }
    finally { setBusy(false); }
  }

  return (
    <DialogSheet title="Привычки в цифрах" label="WIND Premium" onClose={onClose} className="dialog-sheet--finance finance-plan-editor">
      <div className="ledger-form">
        <p className="finance-muted">{walletName} · {period ? formatLedgerMonth(period) : "Все даты"}</p>
        {!data ? <>
          <p>Узнай размер типичной покупки и долю расходов вне плана. Расчёт выполняется по сохранённым операциям на сервере приложения без передачи данных ИИ.</p>
          {error && <p className="finance-error" role="alert">Не удалось получить сводку. Проверь подключение и статус подписки.</p>}
          <button type="button" className="primary-button" disabled={busy} onClick={calculate}>
            {busy ? "Считаем…" : "Рассчитать"}
          </button>
        </> : !data.available ?
          <p role="status">Для сводки нужно хотя бы пять расходов на протяжении трёх разных дней. Попробуй выбрать более длинный период.</p>
          : <div className="finance-metrics" role="status">
            <section><strong>{formatCents(data.median)}</strong>
              <p>Медианная сумма покупки. Половина расходов была не выше этого порога.</p></section>
            <section><strong>{formatCents(data.averageDay)}</strong>
              <p>Средняя сумма за день с покупками. Дней с расходами в записях — {data.days}.</p></section>
            <section><strong>{formatCents(data.outside)} · {data.share}%</strong>
              <p>Доля трат с отметкой «Вне плана». Таких покупок — {data.count}.</p></section>
          </div>}
      </div>
    </DialogSheet>
  );
}
