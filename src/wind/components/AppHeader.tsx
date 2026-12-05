import { ArrowUpRight, MessageCircle, Settings2, Sparkles } from "lucide-react";
import { WindLines } from "./WindLines";

export function AppHeader({ onSettings, onChat, xp }: { onSettings: () => void; onChat?: () => void; xp?: number }) {
  return (
    <header className="app-header">
      <div className="wordmark" role="img" aria-label="Деньги на ветер">
        <span aria-hidden="true">ДЕНЬГИ<br />НА ВЕТЕР</span>
        <span className="wordmark-mark" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={3} /></span>
        <WindLines />
      </div>
      <div className="wind-header-actions">
        {xp !== undefined && <span className="header-xp"><Sparkles size={16} aria-hidden="true" /> {xp} XP</span>}
        {onChat && <button type="button" className="icon-button" aria-label="Написать WIND" aria-haspopup="dialog" onClick={onChat}><MessageCircle size={21} /></button>}
        <button type="button" className="icon-button header-settings" aria-label="Настройки" aria-haspopup="dialog" onClick={onSettings}>
          <Settings2 size={22} strokeWidth={2.1} />
        </button>
      </div>
    </header>
  );
}
