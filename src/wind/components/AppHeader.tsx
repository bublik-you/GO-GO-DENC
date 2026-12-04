import { ArrowUpRight, MessageCircle, Settings2 } from "lucide-react";
import { WindLines } from "./WindLines";

export function AppHeader({ onSettings, onChat }: { onSettings: () => void; onChat?: () => void }) {
  return (
    <header className="app-header">
      <div className="wordmark" role="img" aria-label="Деньги на ветер">
        <span aria-hidden="true">ДЕНЬГИ<br />НА ВЕТЕР</span>
        <span className="wordmark-mark" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={3} /></span>
        <WindLines />
      </div>
      <div className="wind-header-actions">
        {onChat && <button type="button" className="icon-button" aria-label="Написать WIND" aria-haspopup="dialog" onClick={onChat}><MessageCircle size={21} /></button>}
        <button className="icon-button header-settings" aria-label="Настройки" aria-haspopup="dialog" onClick={onSettings}>
          <Settings2 size={22} strokeWidth={2.1} />
        </button>
      </div>
    </header>
  );
}
