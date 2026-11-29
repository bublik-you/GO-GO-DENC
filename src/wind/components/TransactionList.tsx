import {
  ArrowDownLeft, ChevronRight, Coffee, ShoppingBag, ShoppingBasket, TrainFront, TvMinimalPlay,
} from "lucide-react";
import { signedAmount, transactionCategories, transactions, type Transaction, type TransactionCategory } from "../data/transactions";

const categoryIcons = {
  cafe: Coffee,
  shopping: ShoppingBag,
  transport: TrainFront,
  subscriptions: TvMinimalPlay,
  groceries: ShoppingBasket,
  income: ArrowDownLeft,
};

export function CategoryIcon({ category }: { category: TransactionCategory }) {
  const Icon = categoryIcons[category];
  return (
    <span className={`category-icon category-icon--${category}`} aria-hidden="true">
      <Icon size={22} strokeWidth={2} />
    </span>
  );
}

function TransactionItem({ transaction, onOpen }: { transaction: Transaction; onOpen: (transaction: Transaction) => void }) {
  const { name, category, date, time, type } = transaction;
  return (
    <li>
      <button type="button" className="transaction-item" aria-haspopup="dialog" onClick={() => onOpen(transaction)}>
        <CategoryIcon category={category} />
        <span className="transaction-name">
          <strong>{name}</strong>
          <span>{transactionCategories[category]}</span>
        </span>
        <span className="transaction-value">
          <strong className={type === "income" ? "income" : undefined}>{signedAmount(transaction)}</strong>
          <span>{date}, {time}</span>
        </span>
        <ChevronRight className="transaction-chevron" aria-hidden="true" size={17} />
      </button>
    </li>
  );
}

export function TransactionList({ onOpen }: { onOpen: (transaction: Transaction) => void }) {
  return (
    <section className="transaction-section" aria-labelledby="transaction-title">
      <div className="section-heading">
        <h2 id="transaction-title">Операции по карте</h2>
        <span className="demo-label">Демо-данные</span>
      </div>
      <div className="transaction-scroll" tabIndex={0} role="region" aria-label="История операций">
        <ul className="transaction-list">
          {transactions.map((transaction) => (
            <TransactionItem key={transaction.id} transaction={transaction} onOpen={onOpen} />
          ))}
        </ul>
      </div>
    </section>
  );
}
