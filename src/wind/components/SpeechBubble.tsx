import { Hand, MessageCircle } from "lucide-react";
import { transactionCategories, type ExpenseCategory } from "../data/transactions";

export function SpeechBubble({ message, tone, revision, category, overBudget, chatOffered, onTap, onChat }: {
  message: string;
  tone: string;
  revision: string;
  category?: ExpenseCategory;
  overBudget?: boolean;
  chatOffered: boolean;
  onTap: () => void;
  onChat: () => void;
}) {
  return (
    <div className="wind-speech">
      <div className="speech-copy">
        <span className="speech-tone">{tone}</span>
        <div className="speech-live" aria-live="polite" aria-atomic="true">
          <p key={revision}>{message}</p>
          {category && <span className="speech-category" data-over-budget={overBudget || undefined}>{transactionCategories[category]}</span>}
        </div>
      </div>
      <button className="speech-action" type="button" onClick={chatOffered ? onChat : onTap}
        aria-haspopup={chatOffered ? "dialog" : undefined}>
        {chatOffered ? <MessageCircle size={17} /> : <Hand size={17} />}
        {chatOffered ? "Открыть чат" : "Нажми на WIND"}
      </button>
    </div>
  );
}
