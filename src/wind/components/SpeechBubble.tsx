import { MessageCircle, Mic, X } from "lucide-react";
import { transactionCategories, type ExpenseCategory } from "../data/transactions";

export function SpeechBubble({ message, tone, revision, category, overBudget, onDismiss, onVoice, onChat }: {
  message: string; tone: string; revision: string; category?: ExpenseCategory; overBudget?: boolean;
  onDismiss?: () => void; onVoice?: () => void; onChat: () => void;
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
      {onDismiss && <button className="speech-dismiss" type="button" aria-label="Скрыть сообщение" onClick={onDismiss}><X size={15} /></button>}
      <div className="speech-actions">
        <button className="speech-action" type="button" onClick={onChat} aria-haspopup="dialog">
          <MessageCircle size={16} aria-hidden="true" /> <span>Написать WIND</span>
        </button>
        {onVoice && <button className="speech-mic" type="button" onClick={onVoice} aria-label="Голосовой чат с WIND" aria-haspopup="dialog">
          <Mic size={18} />
        </button>}
      </div>
    </div>
  );
}
