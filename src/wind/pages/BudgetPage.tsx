import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, ChartNoAxesCombined, CircleAlert, Headphones, Luggage, Plus, Wallet } from "lucide-react";
import { BudgetChart } from "../components/BudgetChart";
import { LedgerList, LedgerPeriod, LedgerTotals, SpendingBreakdown } from "../components/finance/LedgerViews";
import { TransactionList } from "../components/TransactionList";
import { WindCharacter } from "../components/WindCharacter";
import { budget, goals, overBudgetCategories } from "../data/budget";
import { formatDelta, summarizeLedger, type LedgerEntry } from "../data/ledger";
import { formatRubles, type Transaction } from "../data/transactions";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";

const goalIcons = { headphones: Headphones, trip: Luggage };

export type BudgetView = "personal" | "demo";

function PersonalBudget({ entries, onEdit, onAnalysis }: {
  entries: LedgerEntry[]; onEdit: (entry: LedgerEntry) => void; onAnalysis?: (month: string) => void;
}) {
  const [period, setPeriod] = useState("");
  const month = entries.some(({ date }) => date.startsWith(period)) ? period : "";
  const selected = month ? entries.filter(({ date }) => date.startsWith(month)) : entries;
  const summary = summarizeLedger(selected);
  return (
    <>
      <section className="budget-overview ledger-overview" aria-label="Личный бюджет">
        <div className="budget-wallet"><Wallet size={26} aria-hidden="true" /></div>
        <p>Разница по записям</p>
        <strong>{formatDelta(summary.balance)}</strong>
      </section>
      {entries.length > 0 ? <>
        <div className="ledger-period-bar">
          <LedgerPeriod entries={entries} value={month} onChange={setPeriod} />
          {onAnalysis && <button className="finance-secondary finance-dark-button" type="button" aria-haspopup="dialog"
            onClick={() => onAnalysis(month)}><ChartNoAxesCombined size={18} aria-hidden="true" /> Анализ WIND</button>}
        </div>
        <LedgerTotals summary={summary} />
        <div className="ledger-dashboard">
          <section className="transaction-section ledger-history" aria-labelledby="ledger-history-title">
            <div className="section-heading">
              <h2 id="ledger-history-title">История операций</h2>
              <span className="demo-label">Всего {selected.length}</span>
            </div>
            <div className="transaction-scroll" tabIndex={0} role="region" aria-label="Личные операции">
              <LedgerList entries={selected} onEdit={onEdit} dialog />
            </div>
          </section>
          <section className="content-card ledger-spending" aria-label="Личные расходы по категориям">
            <h2>Куда ушли деньги</h2>
            <SpendingBreakdown summary={summary} />
          </section>
        </div>
      </> : (
        <section className="content-card ledger-empty" aria-label="Личные операции">
          <h2>Операций пока нет</h2>
          <p>Добавь доход или расход. Здесь появятся история и итоги.</p>
          {onAnalysis && <button className="finance-secondary" type="button" aria-haspopup="dialog" onClick={() => onAnalysis("")}>
            <ChartNoAxesCombined size={18} aria-hidden="true" /> Анализ WIND
          </button>}
        </section>
      )}
    </>
  );
}

type DemoBudgetProps = {
  preferences: WindPreferences; mode: ControlMode; motionReduced: boolean; onGoal: (goal: typeof goals[number]) => void;
  onTransaction: (transaction: Transaction) => void;
};

function DemoBudget({ preferences, mode, motionReduced, onGoal, onTransaction }: DemoBudgetProps) {
  const [goalId, setGoalId] = useState<string>();
  const selectedGoal = goals.find(({ id }) => id === goalId);
  const reaction = selectedGoal && reactionFor({ type: "goal", ...selectedGoal }, mode, preferences);
  const subscriptions = overBudgetCategories.find(({ category }) => category === "subscriptions");

  return (
    <>
      <section className="budget-overview" aria-label="Доступный бюджет">
        <div className="budget-wallet"><Wallet size={26} aria-hidden="true" /></div>
        <p>Доступные деньги</p>
        <strong>{formatRubles(budget.available)}</strong>
      </section>
      <dl className="budget-totals">
        <div>
          <dt><ArrowDownLeft size={19} aria-hidden="true" />Доходы</dt>
          <dd className="income">+{formatRubles(budget.income)}</dd>
        </div>
        <div>
          <dt><ArrowUpRight size={19} aria-hidden="true" />Расходы</dt>
          <dd>−{formatRubles(budget.expenses)}</dd>
        </div>
        <div>
          <dt>Баланс за месяц</dt>
          <dd>{formatRubles(budget.monthBalance)}</dd>
        </div>
      </dl>
      {!preferences.assistantOff && preferences.budgetAlerts && subscriptions && (
        <aside className="budget-notice" aria-label="Предупреждение WIND о бюджете">
          <CircleAlert size={21} aria-hidden="true" />
          <div><strong>WIND заметил</strong><p>{windMessages.budgetAlert(subscriptions.amount - subscriptions.limit)}</p></div>
        </aside>
      )}
      <div className="budget-lower">
        <BudgetChart />
        <section className="content-card" aria-labelledby="goals-title">
          <h2 id="goals-title">Финансовые цели</h2>
          <ul className="goal-list">
            {goals.map(({ id, name, saved, target }) => {
              const Icon = goalIcons[id];
              return (
                <li key={id}>
                  {preferences.assistantOff ? <div className="goal-name"><Icon size={21} aria-hidden="true" /><strong>{name}</strong></div>
                    : <button className="goal-name goal-wind-button" type="button" aria-pressed={goalId === id}
                      onClick={() => setGoalId(goalId === id ? undefined : id)}><Icon size={21} aria-hidden="true" /><strong>{name}</strong></button>}
                  <progress value={saved} max={target} aria-label={`Накопления на цель «${name}»`} />
                  <span>{formatRubles(saved)} из {formatRubles(target)}</span>
                </li>
              );
            })}
          </ul>
          {reaction && selectedGoal && <aside className="wind-context-note wind-goal-note">
            <WindCharacter key={selectedGoal.id} emotion={reaction.emotion} effect={reaction.effect}
              gesture={reaction.gesture} activity="engaged" animated={!motionReduced} />
            <div>
              <p role="status">{reaction.message}</p>
              <button type="button" className="knowledge-link-button" onClick={() => onGoal(selectedGoal)}>Обсудить цель с WIND</button>
            </div>
          </aside>}
        </section>
      </div>
      <TransactionList onOpen={onTransaction} />
    </>
  );
}

export function BudgetPage({ view, onView, entries, onAdd, onEdit, onAnalysis, ...demo }: DemoBudgetProps & {
  view: BudgetView; onView: (view: BudgetView) => void; entries: LedgerEntry[];
  onAdd: () => void; onEdit: (entry: LedgerEntry) => void; onAnalysis?: (month: string) => void;
}) {
  return (
    <div className="app-page budget-page">
      <div className="page-heading">
        <h1>Бюджет</h1>
        {view === "demo" && <span className="demo-label">{budget.month} · Демо</span>}
      </div>
      <div className="ledger-toolbar">
        <div className="finance-switch" role="group" aria-label="Вид бюджета">
          <button type="button" aria-pressed={view === "personal"} onClick={() => onView("personal")}>Мои операции</button>
          <button type="button" aria-pressed={view === "demo"} onClick={() => onView("demo")}>Демо</button>
        </div>
        <button className="primary-button" type="button" aria-haspopup="dialog" onClick={onAdd}>
          <Plus size={19} aria-hidden="true" /> Добавить операцию
        </button>
      </div>
      {view === "personal"
        ? <PersonalBudget entries={entries} onEdit={onEdit} onAnalysis={onAnalysis} />
        : <DemoBudget {...demo} />}
    </div>
  );
}
