import { ArrowUpRight, Settings2 } from "lucide-react";
import { WindLines } from "./WindLines";

export function AppHeader({ onSettings }: { onSettings: () => void }) {
  return (
    <header className="app-header">
      <div className="wordmark" role="img" aria-label="Деньги на ветер">
        <span aria-hidden="true">ДЕНЬГИ<br />НА ВЕТЕР</span>
        <span className="wordmark-mark" aria-hidden="true"><ArrowUpRight size={18} strokeWidth={3} /></span>
        <WindLines />
      </div>
      <button className="icon-button header-settings" aria-label="Настройки" aria-haspopup="dialog" onClick={onSettings}>
        <Settings2 size={22} strokeWidth={2.1} />
      </button>
    </header>
  );
}
