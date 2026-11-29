import { budget, budgetCategories } from "../data/budget";
import { formatRubles, transactionCategories } from "../data/transactions";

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
          {budgetCategories.map(({ category, amount, color }) => (
            <li key={category}>
              <span className="chart-dot" style={{ backgroundColor: color }} aria-hidden="true" />
              <span>{transactionCategories[category]}</span>
              <strong>{formatRubles(amount)}</strong>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
