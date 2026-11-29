import { ListChecks, UserRound, Wallet, Wind } from "lucide-react";

const navigation = [
  { id: "budget", label: "Бюджет", Icon: Wallet },
  { id: "home", label: "WIND", Icon: Wind },
  { id: "tasks", label: "Задания", Icon: ListChecks },
  { id: "profile", label: "Профиль", Icon: UserRound },
] as const;

export type AppPage = (typeof navigation)[number]["id"];

export function BottomNavigation({ page, onNavigate }: { page: AppPage; onNavigate: (page: AppPage) => void }) {
  return (
    <nav className="bottom-nav" aria-label="Основная навигация">
      <div className="nav-track" data-active={page}>
        <span className="nav-indicator" aria-hidden="true" />
        {navigation.map(({ id, label, Icon }) => (
          <button key={id} type="button" className={`nav-item nav-item--${id}`}
            aria-current={page === id ? "page" : undefined} onClick={() => onNavigate(id)}>
            <Icon aria-hidden="true" size={id === "home" ? 24 : 21} strokeWidth={id === "home" ? 2.5 : 2} />
            <span>{label}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}
