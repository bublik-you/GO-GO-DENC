import { budget, budgetCategories } from "../data/budget";
import { formatRubles, transactionCategories } from "../data/transactions";
import { CategoryIcon } from "./TransactionList";

let share = 0;
const segments = budgetCategories.map(({ amount, color }) => {
  const start = share;
  share += amount / budget.expenses * 100;
  return `${color} ${start}% ${share}%`;
});
const chartStyle = { background: `conic-gradient(${segments.join(", ")})` };

export function BudgetChart() {
  return (
    <section className="content-card budget-chart-card" aria-labelledby="distribution-title">
      <h2 id="distribution-title">Куда ушли деньги</h2>
      <div className="budget-chart-body">
        <div className="budget-chart" style={chartStyle} role="img" aria-label="Круговая диаграмма расходов по категориям">
          <div className="chart-center">
            <span>Расходы</span>
            <strong>{formatRubles(budget.expenses)}</strong>
          </div>
        </div>
        <ul className="budget-legend">
          {budgetCategories.map(({ category, amount, limit }) => (
            <li key={category} data-over-budget={amount > limit || undefined}>
              <CategoryIcon category={category} />
              <div className="category-spending">
                <span>{transactionCategories[category]}</span>
                <progress value={Math.min(amount, limit)} max={limit} aria-label={`Лимит категории «${transactionCategories[category]}»`}
                  aria-valuetext={`${formatRubles(amount)} из ${formatRubles(limit)}`} />
              </div>
              <div className="category-amount"><strong>{formatRubles(amount)}</strong><small>из {formatRubles(limit)}</small></div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
