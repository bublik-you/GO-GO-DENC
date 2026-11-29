import { Check, Wind } from "lucide-react";
import {
  formatRubles, signedAmount, transactionAnswerOptions, transactionCategories,
  type Transaction, type TransactionAnswer,
} from "../data/transactions";
import type { ControlMode, WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";
import { CategoryIcon } from "./TransactionList";
import { DialogSheet } from "./DialogSheet";

export function TransactionSheet({ transaction, answer, preferences, mode, onAnswer, onClose }: {
  transaction: Transaction;
  answer?: TransactionAnswer;
  preferences: WindPreferences;
  mode: ControlMode;
  onAnswer: (answer: TransactionAnswer) => void;
  onClose: () => void;
}) {
  const { date, time, category, type, amount } = transaction;
  const isIncome = type === "income";
  const showQuestion = !preferences.assistantOff && preferences.purchaseQuestions;
  const analysis = answer === "spontaneous"
    ? reactionFor({ type: "purchase", transaction, planned: false }, mode, preferences)?.message : undefined;
  const question = isIncome
    ? `Пополнение на ${formatRubles(amount)}. Ты его планировал?`
    : `Покупка на ${formatRubles(amount)}. Она была запланирована?`;
  const answerOptions = transactionAnswerOptions[type];

  return (
    <DialogSheet title={transaction.name} label="Демо-операция" onClose={onClose}>
      <div className="transaction-detail">
        <CategoryIcon category={category} />
        <div><strong>{transactionCategories[category]}</strong><span>{date}, {time}</span></div>
        <strong className={isIncome ? "income" : undefined}>{signedAmount(transaction)}</strong>
      </div>
      {showQuestion && (
        <section className="transaction-question" aria-label="Вопрос WIND">
          <p className="wind-question"><Wind size={21} aria-hidden="true" />{question}</p>
          <div className="answer-options" role="group" aria-label="Ответ на вопрос WIND">
            {(Object.keys(answerOptions) as TransactionAnswer[]).map((option) => (
              <button className="answer-button" key={option} type="button" aria-pressed={answer === option}
                onClick={() => onAnswer(option)}>
                {answerOptions[option]}
                {answer === option && <Check aria-hidden="true" size={19} />}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {answer && <p className="answer-status">{analysis ?? "Ответ сохранён в браузере."}</p>}
          </div>
        </section>
      )}
    </DialogSheet>
  );
}
