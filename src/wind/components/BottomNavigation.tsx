import { GitFork, UserRound, Wallet, Wind } from "lucide-react";

const navigation = [
  { id: "home", label: "WIND", Icon: Wind },
  { id: "tasks", label: "Обучение", Icon: GitFork },
  { id: "budget", label: "Финансы", Icon: Wallet },
  { id: "profile", label: "Профиль", Icon: UserRound },
] as const;
export type AppPage = (typeof navigation)[number]["id"];

export function BottomNavigation({ page, onNavigate }: { page: AppPage; onNavigate: (page: AppPage) => void }) {
  return <nav className="bottom-nav" aria-label="Основная навигация">
    <div className="nav-track" data-active={page}>
      <span className="nav-indicator" aria-hidden="true"/>
      {navigation.map(({ id, label, Icon }) => (
        <button key={id} type="button" className={`nav-item nav-item--${id}`}
          aria-current={page === id ? "page" : undefined} onClick={() => onNavigate(id)}>
          <Icon aria-hidden="true" size={21} strokeWidth={2.15}/><span>{label}</span>
        </button>
      ))}
    </div>
  </nav>;
}
