import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, ChevronRight, Flag, LockKeyhole, Pencil, Plus, Wallet } from "lucide-react";
import { LedgerList, SpendingBreakdown } from "../components/finance/LedgerViews";
import { PlanEditor, type Editor } from "../components/finance/PlanEditor";
import { CompareMonths, SpendingInsights } from "../components/finance/Trends";
import { inWallet, mainWallet, type FinancePlan } from "../data/financePlan";
import {
  formatCents, formatDelta, formatLedgerMonth, getLedgerMonths, localLedgerDate,
  summarizeLedger, type LedgerEntry,
} from "../data/ledger";
import "../styles/finance-plan.css";

function BalanceChart({entries}:{entries:LedgerEntry[]}) {
  const perDay = new Map<string,number>();
  for(const entry of entries) perDay.set(entry.date,(perDay.get(entry.date)??0)+(entry.kind==="income"?entry.cents:-entry.cents));
  let balance=0;
  const values=[...perDay.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([,value])=>(balance+=value));
  if(!values.length) return <p className="money-chart-empty">Добавь операции, чтобы увидеть динамику.</p>;
  if(values.length===1) values.unshift(0);
  const min=values.reduce((a,b)=>Math.min(a,b),0), max=values.reduce((a,b)=>Math.max(a,b),0), span=max-min||1;
  const points=values.map((value,i)=>`${(i/(values.length-1)*100).toFixed(2)},${(42-(value-min)/span*36).toFixed(2)}`).join(" ");
  return <figure className="money-chart" aria-label="Динамика баланса по выбранным записям">
    <svg viewBox="0 0 100 46" preserveAspectRatio="none" aria-hidden="true"><polyline points={points} fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/></svg>
    <figcaption>Динамика по записям · {perDay.size} дн.</figcaption>
  </figure>;
}

type FinanceProps = {
  entries: LedgerEntry[];
  plan: FinancePlan;
  premium: boolean;
  onPlan: (plan: FinancePlan) => void;
  onAdd: (walletId?: string) => void;
  onEdit: (entry: LedgerEntry) => void;
  onAnalysis: (period?: string, walletId?: string) => void;
  onPremium: () => void;
};

export function BudgetPage({ entries, onEdit, onAnalysis, onAdd, plan, onPlan, premium, onPremium }: FinanceProps) {
  const [period, setPeriod] = useState("");
  const [id, setId] = useState("");
  const [editor, setEditor] = useState<Editor>();
  const [dialog, setDialog] = useState<"compare" | "insights">();
  const wallet = plan.wallets.find((item) => item.id === id);
  const walletId = wallet?.id ?? (id === mainWallet.id ? id : "");
  const walletName = wallet?.name ?? (walletId ? mainWallet.name : "Все кошельки");
  const inView = inWallet(entries, walletId);
  const selected = period ? inView.filter(({ date }) => date.startsWith(period)) : inView;
  const summary = summarizeLedger(selected);
  const month = period || localLedgerDate().slice(0, 7);
  const months = [...new Set([month, ...getLedgerMonths(entries), ...Object.keys(plan.limits)])].sort().reverse();
  const walletMonths = getLedgerMonths(inView);
  const limit = plan.limits[month];
  // The monthly spending limit is shared across wallets, even under a filter.
  const spent = summarizeLedger(entries.filter(({ date }) => date.startsWith(month))).expenses;
  const remaining = limit - spent;

  function updatePlan(next: FinancePlan, nextId?: string, nextMonth?: string) {
    onPlan(next);
    if (nextId !== undefined) setId(nextId);
    if (nextMonth) setPeriod(nextMonth);
    setEditor(undefined);
  }
  return (
    <div className="app-page budget-page money-page">
      <header className="page-heading">
        <h1>Финансы</h1>
        <button type="button" className="finance-secondary finance-dark-button" aria-haspopup="dialog"
          onClick={() => onAnalysis(period, walletId)}><ChartNoAxesCombined size={19} aria-hidden /> Анализ WIND</button>
      </header>

      <section className="money-panel" aria-label="Личный бюджет">
        <div className="money-filters">
          <label>
            <Wallet size={19} aria-hidden />
            <select aria-label="Кошелёк" value={walletId} onChange={(event) => setId(event.target.value)}>
              <option value="">Все кошельки</option>
              {[mainWallet, ...plan.wallets].map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {wallet && <button type="button" aria-label="Изменить кошелёк" aria-haspopup="dialog"
            onClick={() => setEditor({kind: "wallet", wallet, hasEntries: inView.length > 0})}><Pencil size={16} aria-hidden /></button>}
          <button type="button" aria-label="Создать кошелёк" title="Создать кошелёк" aria-haspopup="dialog"
            onClick={() => setEditor({kind: "wallet"})}><Plus size={19} aria-hidden /><span>Кошелёк</span></button>
          <select aria-label="Период" value={period} onChange={(event) => setPeriod(event.target.value)}>
            <option value="">Все даты</option>
            {months.map((key) => <option key={key} value={key}>{formatLedgerMonth(key)}</option>)}
          </select>
        </div>
        <div className="money-totals">
          <div className="money-balance">
            <span>{period ? "Разница за месяц" : "Баланс по записям"}</span>
            <strong>{formatDelta(summary.balance)}</strong>
          </div>
          <dl>
            <div><dt><ArrowDownLeft size={18} aria-hidden />Доходы</dt><dd>{formatCents(summary.income)}</dd></div>
            <div><dt><ArrowUpRight size={18} aria-hidden />Расходы</dt><dd>{formatCents(summary.expenses)}</dd></div>
          </dl>
          <BalanceChart entries={selected}/>
          <button className="primary-button" type="button" aria-haspopup="dialog" onClick={() => onAdd(wallet?.id)}>
            <Plus size={19} aria-hidden /> Добавить операции
          </button>
        </div>
        <button type="button" className={"money-cap"+(limit?" money-cap--set":"")} aria-haspopup="dialog"
          onClick={() => setEditor({kind: "budget", month})} data-excess={remaining < 0 || undefined}>
          <span><strong>Бюджет на месяц</strong><small>{formatLedgerMonth(month)} · Все кошельки</small></span>
          {limit ? <><span className="money-ring" aria-hidden="true" style={{background:`conic-gradient(#c8ff00 ${Math.min(100,spent/limit*100)}%, #3d5d52 0)`}}><b>{Math.min(999,Math.round(spent/limit*100))}{spent/limit>=10?"+":""}%</b></span><span>
            <span>{formatCents(spent)} из {formatCents(limit)}</span>
            <progress aria-label="Расходы за месяц" value={Math.min(spent, limit)} max={limit} />
            <small>{remaining < 0 ? "Сверх лимита " : "Можно потратить ещё "}{formatCents(Math.abs(remaining))}</small>
          </span></> : <strong>Задать лимит</strong>}
          <ChevronRight size={18} aria-hidden />
        </button>
      </section>

      <div className="money-grid">
        <section className="content-card money-history" aria-labelledby="ledger-history-title">
          <div className="section-heading">
            <h2 id="ledger-history-title">История операций</h2>
            <span className="demo-label">{selected.length}</span>
          </div>
          {selected.length ? <div className="transaction-scroll" tabIndex={0} role="region" aria-label="Личные операции">
            <LedgerList entries={selected} wallets={plan.wallets} onEdit={onEdit} dialog />
          </div> : <div className="money-empty" role="region" aria-label="Личные операции">
            <h3>Операций пока нет</h3>
            <p className="finance-muted">{entries.length
              ? "Проверь выбранный период и кошелёк. Здесь будут записи, подходящие под оба условия."
              : "Запиши первый доход или расход. Можно добавить несколько операций за раз."}</p>
            {(period || walletId) && <button className="finance-secondary" type="button"
              onClick={() => {setId(""); setPeriod("");}}>Сбросить фильтры</button>}
          </div>}
        </section>

        <div className="money-side">
          <section className="content-card money-goals" aria-label="Финансовые цели">
            <div className="section-heading">
              <h2>Мои цели</h2>
              <button type="button" className="finance-secondary" aria-haspopup="dialog"
                onClick={() => setEditor({kind: "goal"})}><Plus size={17} aria-hidden /> Новая цель</button>
            </div>
            {plan.goals.length ? plan.goals.map((goal) => <button key={goal.id} type="button" className="money-goal"
              aria-haspopup="dialog" onClick={() => setEditor({kind: "goal", goal})}>
              <Flag size={19} aria-hidden /><strong>{goal.name}</strong><Pencil size={15} aria-hidden />
              <progress value={Math.min(goal.target, goal.saved)} max={goal.target} aria-label={"Накопления на цель «" + goal.name + "»"} />
              <span>{goal.saved >= goal.target && "Цель достигнута · "}{formatCents(goal.saved)} из {formatCents(goal.target)}</span>
            </button>) : <p className="finance-muted">Выбери, на что хочешь накопить. Здесь можно отмечать, сколько уже отложено.</p>}
          </section>
          {!!entries.length && <section className="content-card ledger-spending" aria-label="Личные расходы по категориям">
            <h2>Куда ушли деньги</h2>
            <SpendingBreakdown summary={summary} />
            <div className="money-tools">
              {walletMonths.length > 1 ? <button type="button" className="finance-secondary" aria-haspopup="dialog"
                onClick={() => setDialog("compare")}>Сравнить месяцы</button>
                : <p className="finance-muted">Сравнение появится, когда в этой выборке будут записи за два месяца.</p>}
              <button type="button" className="finance-secondary" aria-haspopup="dialog"
                onClick={premium ? () => setDialog("insights") : onPremium}>Привычки в цифрах
                {!premium && <><LockKeyhole size={15} aria-hidden /> Premium</>}
              </button>
            </div>
          </section>}
        </div>
      </div>
      {editor && <PlanEditor editor={editor} plan={plan} onSave={updatePlan} onClose={() => setEditor(undefined)} />}
      {dialog === "compare" && walletMonths.length > 1 && <CompareMonths entries={inView} walletName={walletName}
        period={walletMonths.includes(period) ? period : ""} onClose={() => setDialog(undefined)} />}
      {dialog === "insights" && premium && <SpendingInsights walletId={walletId} walletName={walletName}
        period={period} onClose={() => setDialog(undefined)} />}
    </div>
  );
}
