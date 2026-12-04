import { useState } from "react";
import { Check, Wind } from "lucide-react";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import {
  formatRubles, signedAmount, transactionAnswerOptions, transactionCategories,
  type Transaction, type TransactionAnswer,
} from "../data/transactions";
import type { ControlMode, WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";
import { CategoryIcon } from "./TransactionList";
import { DialogSheet } from "./DialogSheet";

export function TransactionSheet({ transaction, answer, preferences, mode, onAnswer, onStudy, onChat, covered, onClose }: {
  transaction: Transaction;
  answer?: TransactionAnswer;
  preferences: WindPreferences;
  mode: ControlMode;
  onAnswer: (answer: TransactionAnswer) => void;
  onStudy: (entry: StudyEntry) => void;
  onChat: () => void;
  covered: boolean;
  onClose: () => void;
}) {
  const { date, time, category, type, amount } = transaction;
  const [discount, setDiscount] = useState<boolean>();
  const isIncome = type === "income";
  const showQuestion = !preferences.assistantOff && preferences.purchaseQuestions;
  const analysis = answer === "spontaneous"
    ? reactionFor({ type: "purchase", transaction, planned: false }, mode, preferences)?.message : undefined;
  const question = isIncome
    ? `Пополнение на ${formatRubles(amount)}. Ты его планировал?`
    : `Покупка на ${formatRubles(amount)}. Она была запланирована?`;
  const answerOptions = transactionAnswerOptions[type];

  return (
    <DialogSheet title={transaction.name} label="Демо-операция" covered={covered} onClose={onClose}>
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
                onClick={() => { onAnswer(option); if (option !== "spontaneous") setDiscount(undefined); }}>
                {answerOptions[option]}
                {answer === option && <Check aria-hidden="true" size={19} />}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {answer && <p className="answer-status">{analysis ?? "Ответ сохранён в браузере."}</p>}
          </div>
          {analysis && !isIncome && (
            <div className="knowledge-purchase-followup">
              <strong>Была ли скидка одной из причин покупки?</strong>
              <div className="knowledge-actions">
                <button type="button" aria-pressed={discount === true} onClick={() => setDiscount(true)}>Да, повлияла</button>
                <button type="button" aria-pressed={discount === false} onClick={() => setDiscount(false)}>Нет</button>
              </div>
              {discount !== undefined && <p className="knowledge-meta" role="status">{discount
                ? "Зачеркнутая цена могла повлиять на впечатление. Сравни итоговую цену с независимым предложением и задачей покупки."
                : "Можно сверить назначение покупки, цену альтернативы и доступный остаток."}</p>}
              {discount !== undefined && <button className="knowledge-link-button" type="button"
                onClick={() => onStudy({ section: "learn", exercise: discount ? "habits-price-tag" : "habits-alternative" })}>
                Попробовать учебный разбор
              </button>}
              {discount !== undefined && <Sources ids={discount ? ["heuristics", "behavior"] : ["budget"]} />}
            </div>
          )}
        </section>
      )}
      {!preferences.assistantOff && <button type="button" className="knowledge-link-button" onClick={onChat}>Обсудить с WIND</button>}
    </DialogSheet>
  );
}
