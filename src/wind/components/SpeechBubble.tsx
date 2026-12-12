import { useState } from "react";
import { ChartNoAxesCombined, Send, X } from "lucide-react";
import { windTextLimit } from "../behavior/windConversation.mjs";
import { transactionCategories, type ExpenseCategory } from "../data/transactions";

export function SpeechBubble({ message, tone, revision, category, overBudget, onDismiss, onChat, onAnalysis }: {
  message: string; tone: string; revision: string; category?: ExpenseCategory; overBudget?: boolean;
  onDismiss?: () => void; onChat: (initialMessage?: string) => void; onAnalysis: () => void;
}) {
  const [draft, setDraft] = useState("");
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
      <form className="speech-actions" onSubmit={(event) => {
        event.preventDefault();
        onChat(draft.trim() || undefined);
        setDraft("");
      }}>
        <label className="visually-hidden" htmlFor="wind-question">Спросить WIND о финансах</label>
        <input id="wind-question" value={draft} maxLength={windTextLimit} placeholder="Спросить WIND о финансах…"
          autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
        <button className="speech-action" type="submit" aria-label="Написать WIND" aria-haspopup="dialog"><Send size={19} aria-hidden="true" /></button>
        <button className="finance-secondary speech-analysis" type="button" aria-label="Анализ WIND" aria-haspopup="dialog" onClick={onAnalysis}>
          <ChartNoAxesCombined size={17} aria-hidden="true" /> Анализ
        </button>
      </form>
    </div>
  );
}
