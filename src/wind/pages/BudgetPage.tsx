import { ArrowDownLeft, ArrowUpRight, CircleAlert, Headphones, Luggage, Wallet } from "lucide-react";
import { BudgetChart } from "../components/BudgetChart";
import { budget, goals, overBudgetCategories } from "../data/budget";
import { formatRubles } from "../data/transactions";
import { windMessages, type WindPreferences } from "../data/wind";

const goalIcons = { headphones: Headphones, trip: Luggage };

export function BudgetPage({ preferences }: { preferences: WindPreferences }) {
  const subscriptions = overBudgetCategories.find(({ category }) => category === "subscriptions");

  return (
    <div className="app-page budget-page">
      <div className="page-heading">
        <h1>Бюджет</h1>
        <span className="demo-label">{budget.month} · Демо</span>
      </div>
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
                  <div className="goal-name"><Icon size={21} aria-hidden="true" /><strong>{name}</strong></div>
                  <progress value={saved} max={target} aria-label={`Накопления на цель «${name}»`} />
                  <span>{formatRubles(saved)} из {formatRubles(target)}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}
