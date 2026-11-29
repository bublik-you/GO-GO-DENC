import { useState } from "react";
import { AppHeader } from "./components/AppHeader";
import { BottomNavigation, type AppPage } from "./components/BottomNavigation";
import { DialogSheet } from "./components/DialogSheet";
import { LessonSheet } from "./components/LessonSheet";
import { SettingsPanel, type SettingsProps } from "./components/SettingsPanel";
import { TransactionSheet } from "./components/TransactionSheet";
import { WindChat } from "./components/WindChat";
import type { Lesson } from "./data/lessons";
import { readTransactionAnswers, type Transaction } from "./data/transactions";
import { defaultMood, defaultPreferences, readMood, readWindPreferences } from "./data/wind";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { BudgetPage } from "./pages/BudgetPage";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import { TasksPage } from "./pages/TasksPage";

type Panel =
  | { type: "chat" | "settings" }
  | { type: "transaction"; transaction: Transaction }
  | { type: "lesson"; lesson: Lesson };

const readBoolean = (value: unknown) => value === true;

export default function App() {
  const [page, setPage] = useState<AppPage>("home");
  const [panel, setPanel] = useState<Panel>();
  const [mood, setMood] = useLocalStorage("denc.wind.mood", defaultMood, readMood);
  const [preferences, setPreferences] = useLocalStorage("denc.wind.preferences", defaultPreferences, readWindPreferences);
  const [answers, setAnswers] = useLocalStorage("denc.transactions.answers", {}, readTransactionAnswers);
  const [complete, setComplete] = useLocalStorage("denc.lessons.habits", false, readBoolean);
  const [reduceMotion, setReduceMotion] = useLocalStorage("denc.app.reduceMotion", false, readBoolean);

  const settings: SettingsProps = {
    preferences,
    reduceMotion,
    onPreference: (setting, checked) => setPreferences((previous) => ({ ...previous, [setting]: checked })),
    onReduceMotion: setReduceMotion,
  };

  function navigate(nextPage: AppPage) {
    if (nextPage === page) return;
    setPage(nextPage);
    window.scrollTo(0, 0);
  }

  const openSettings = () => setPanel({ type: "settings" });
  const closePanel = () => setPanel(undefined);

  return (
    <div className="app-shell" data-reduce-motion={reduceMotion || undefined}>
      <AppHeader onSettings={openSettings} />
      <main>
        {page === "home" && <HomePage mood={mood} onMood={setMood} preferences={preferences}
          panelOpen={Boolean(panel)} onChat={() => setPanel({ type: "chat" })} onSettings={openSettings}
          onTransaction={(transaction) => setPanel({ type: "transaction", transaction })} />}
        {page === "budget" && <BudgetPage preferences={preferences} />}
        {page === "tasks" && <TasksPage complete={complete} mood={mood} preferences={preferences}
          onLesson={(lesson) => setPanel({ type: "lesson", lesson })} />}
        {page === "profile" && <ProfilePage complete={complete} settings={settings} />}
      </main>
      <BottomNavigation page={page} onNavigate={navigate} />
      {panel?.type === "settings" && (
        <DialogSheet title="Настройки" onClose={closePanel}><SettingsPanel {...settings} /></DialogSheet>
      )}
      {panel?.type === "chat" && !preferences.assistantOff && (
        <WindChat preferences={preferences} onClose={closePanel} />
      )}
      {panel?.type === "transaction" && (
        <TransactionSheet transaction={panel.transaction} preferences={preferences} answer={answers[panel.transaction.id]}
          onAnswer={(answer) => setAnswers((previous) => ({ ...previous, [panel.transaction.id]: answer }))}
          onClose={closePanel} />
      )}
      {panel?.type === "lesson" && (
        <LessonSheet lesson={panel.lesson} complete={complete} onComplete={() => setComplete(true)} onClose={closePanel} />
      )}
    </div>
  );
}
