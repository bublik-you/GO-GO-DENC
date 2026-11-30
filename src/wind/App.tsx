import { useRef, useState } from "react";
import { readDifficulty } from "../wind-knowledge/catalog";
import type { OnAttempt } from "../wind-knowledge/components/PracticeExercise";
import { StudyDialog, type StudyEntry } from "../wind-knowledge/components/StudyDialog";
import { recordAttempt } from "../wind-knowledge/training";
import type { Difficulty } from "../wind-knowledge/types";
import { AppHeader } from "./components/AppHeader";
import { BottomNavigation, type AppPage } from "./components/BottomNavigation";
import { DialogSheet } from "./components/DialogSheet";
import { SettingsPanel, type SettingsProps } from "./components/SettingsPanel";
import { TransactionSheet } from "./components/TransactionSheet";
import { WindChat } from "./components/WindChat";
import { overBudgetCategories } from "./data/budget";
import { getTopicProgress, readLearningProgress, readLegacyLearningProgress, type LearningProgress, type Lesson } from "./data/lessons";
import { readTransactionAnswers, type ExpenseCategory, type Transaction, type TransactionAnswer } from "./data/transactions";
import { defaultControlMode, defaultPreferences, readControlMode, readWindPreferences } from "./data/wind";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { useWindReactions } from "./hooks/useWindReactions";
import { BudgetPage } from "./pages/BudgetPage";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import { TasksPage, type CityArrival } from "./pages/TasksPage";

type Panel =
  | { type: "chat" | "settings" }
  | { type: "transaction"; transaction: Transaction }
  | { type: "study"; entry: StudyEntry };

const readBoolean = (value: unknown) => value === true;

export default function App() {
  const [page, setPage] = useState<AppPage>("home");
  const [panel, setPanel] = useState<Panel>();
  const [cityArrival, setCityArrival] = useState<CityArrival>();
  const [mode, setMode] = useLocalStorage("denc.wind.mood", defaultControlMode, readControlMode);
  const [preferences, setPreferences] = useLocalStorage("denc.wind.preferences", defaultPreferences, readWindPreferences);
  const [answers, setAnswers] = useLocalStorage("denc.transactions.answers", {}, readTransactionAnswers);
  const [progress, setProgress] = useLocalStorage<LearningProgress>(
    "denc.learning.progress", readLegacyLearningProgress, readLearningProgress,
  );
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>("denc.learning.difficulty", 2, readDifficulty);
  const [reduceMotion, setReduceMotion] = useLocalStorage("denc.app.reduceMotion", false, readBoolean);
  const motionReduced = useReducedMotion(reduceMotion);
  const reactions = useWindReactions(mode, preferences, page === "home" && !panel);
  const reportedOverruns = useRef(new Set<ExpenseCategory>());

  const settings: SettingsProps = {
    preferences,
    reduceMotion,
    mode,
    onMode: setMode,
    onPreference: (setting, checked) => setPreferences((previous) => ({ ...previous, [setting]: checked })),
    onReduceMotion: setReduceMotion,
  };

  function navigate(nextPage: AppPage) {
    if (nextPage === page) return;
    if (nextPage === "budget" && preferences.budgetAlerts && !preferences.assistantOff) {
      for (const { category } of overBudgetCategories) {
        if (reportedOverruns.current.has(category)) continue;
        reportedOverruns.current.add(category);
        reactions.enqueue({ type: "budget", category });
      }
    }
    if (nextPage !== "tasks") setCityArrival(undefined);
    setPage(nextPage);
    window.scrollTo(0, 0);
  }

  const openSettings = () => setPanel({ type: "settings" });
  const openStudy = (entry: StudyEntry = {}) => setPanel({ type: "study", entry });
  const closePanel = () => setPanel(undefined);

  function openTransaction(transaction: Transaction) {
    setPanel({ type: "transaction", transaction });
    if (transaction.type === "income") reactions.enqueue({ type: "income", transaction });
  }

  function answerTransaction(transaction: Transaction, answer: TransactionAnswer) {
    if (answers[transaction.id] === answer) return;
    setAnswers((previous) => ({ ...previous, [transaction.id]: answer }));
    reactions.clearPurchase(transaction.id);
    if (answer !== "skip") reactions.enqueue({ type: "purchase", transaction, planned: answer === "planned" });
  }

  function completeLesson(lesson: Lesson) {
    if (!lesson.exercise || progress.completed.includes(lesson.id)) return false;
    setProgress((previous) => previous.completed.includes(lesson.id) ? previous : {
      ...previous,
      completed: [...previous.completed, lesson.id],
    });
    reactions.enqueue({ type: "lesson", id: lesson.id, name: lesson.name });
    return true;
  }

  const submitExercise: OnAttempt = (exercise, correct) => {
    const earned = correct && !progress.completed.includes(exercise.id) ? exercise.reward : 0;
    const at = Date.now();
    setProgress((previous) => ({
      training: recordAttempt(previous.training, exercise.id, correct, at),
      completed: correct && !previous.completed.includes(exercise.id) ? [...previous.completed, exercise.id] : previous.completed,
    }));
    if (!earned) return { earned, improved: false, topicComplete: false };
    reactions.enqueue({ type: "lesson", id: exercise.id, name: exercise.title });
    const before = getTopicProgress(exercise.topic, progress);
    const after = getTopicProgress(exercise.topic, { ...progress, completed: [...progress.completed, exercise.id] });
    const topicComplete = after.mastered && !before.mastered;
    return { earned, improved: topicComplete || after.stage > before.stage, topicComplete };
  };

  function returnToCity(topic: CityArrival["topic"], earned: number) {
    closePanel();
    navigate("tasks");
    setCityArrival({ topic, earned });
  }

  return (
    <div className="app-shell" data-reduce-motion={reduceMotion || undefined}>
      <AppHeader onSettings={openSettings} />
      <main>
        {page === "home" && <HomePage mode={mode} onMode={setMode} preferences={preferences} reaction={reactions.active}
          panelOpen={Boolean(panel)} onChat={() => setPanel({ type: "chat" })} onSettings={openSettings}
          onTransaction={openTransaction} />}
        {page === "budget" && <BudgetPage preferences={preferences} />}
        {page === "tasks" && <TasksPage progress={progress} mode={mode} preferences={preferences}
          motionReduced={motionReduced} panelOpen={Boolean(panel)} onCompleteLesson={completeLesson}
          difficulty={difficulty} onStudy={openStudy} onAttempt={submitExercise} arrival={cityArrival} />}
        {page === "profile" && <ProfilePage progress={progress} settings={settings} onStudy={openStudy} />}
      </main>
      <BottomNavigation page={page} onNavigate={navigate} />
      {panel?.type === "settings" && (
        <DialogSheet title="Настройки" className="dialog-sheet--settings" onClose={closePanel}><SettingsPanel {...settings} /></DialogSheet>
      )}
      {panel?.type === "chat" && !preferences.assistantOff && (
        <WindChat preferences={preferences} mode={mode} onStudy={openStudy} onClose={closePanel} />
      )}
      {panel?.type === "transaction" && (
        <TransactionSheet transaction={panel.transaction} preferences={preferences} mode={mode} answer={answers[panel.transaction.id]}
          onAnswer={(answer) => answerTransaction(panel.transaction, answer)}
          onStudy={openStudy}
          onClose={closePanel} />
      )}
      {panel?.type === "study" && (
        <StudyDialog entry={panel.entry} difficulty={difficulty} onDifficulty={setDifficulty} onReturnToCity={returnToCity}
          training={progress.training} completed={progress.completed} onAttempt={submitExercise}
          showWind={!preferences.assistantOff} onClose={closePanel} />
      )}
    </div>
  );
}
