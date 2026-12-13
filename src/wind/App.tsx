import { useEffect, useRef, useState } from "react";
import { ChristmasContext, Snowfall, useChristmasMode } from "../seasonal/Christmas";
import { readDifficulty } from "../wind-knowledge/catalog";
import type { OnAttempt } from "../wind-knowledge/components/PracticeExercise";
import { StudyDialog, type StudyEntry } from "../wind-knowledge/components/StudyDialog";
import { recordAttempt } from "../wind-knowledge/training";
import type { CurriculumTopic, Difficulty } from "../wind-knowledge/types";
import type { WindChatContext } from "./behavior/localWind";
import { AppHeader } from "./components/AppHeader";
import { BottomNavigation, type AppPage } from "./components/BottomNavigation";
import { DialogSheet } from "./components/DialogSheet";
import { SettingsPanel, type SettingsProps } from "./components/SettingsPanel";
import { TransactionSheet } from "./components/TransactionSheet";
import { WindChat } from "./components/WindChat";
import { FinancialAnalysisDialog } from "./components/finance/FinancialAnalysisDialog";
import { LedgerBatchForm, LedgerEditForm } from "./components/finance/LedgerForm";
import { overBudgetCategories } from "./data/budget";
import { localLedgerDate, summarizeLedger, type LedgerEntry } from "./data/ledger";
import { readPathTopic, type LearningIntent } from "./data/adaptivePath";
import { getLearningSummary, getTopicProgress, normalizeDraft, type LearningProgress, type Lesson } from "./data/lessons";
import { readTransactionAnswers, type ExpenseCategory, type Transaction, type TransactionAnswer } from "./data/transactions";
import { defaultControlMode, defaultPreferences, readControlMode, readWindPreferences, type ControlMode } from "./data/wind";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useLedger } from "./hooks/useLedger";
import { useLearningProgress } from "./hooks/useLearningProgress";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { useWindReactions } from "./hooks/useWindReactions";
import { usePageVisibility } from "./hooks/useWindPerformance";
import { BudgetPage, type BudgetView } from "./pages/BudgetPage";
import { HomePage } from "./pages/HomePage";
import { ProfilePage } from "./pages/ProfilePage";
import { TasksPage, type PathArrival } from "./pages/TasksPage";

type Panel =
  | { type: "settings" }
  | { type: "transaction"; transaction: Transaction }
  | { type: "ledger"; entry?: LedgerEntry }
  | { type: "study"; entry: StudyEntry; revision: number };

const readBoolean = (value: unknown) => value === true;

export default function App() {
  const [page, setPage] = useState<AppPage>("home");
  const [panel, setPanel] = useState<Panel>();
  const [chat, setChat] = useState<{ context?: WindChatContext; initialMessage?: string }>();
  const [analysis, setAnalysis] = useState<{ period?: string }>();
  const { progress, current: currentProgress, save: saveProgress } = useLearningProgress();
  const ledger = useLedger();
  const [savedBudgetView, setBudgetView] = useLocalStorage<BudgetView | null>(
    "denc.budget.view", null, (value) => value === "personal" || value === "demo" ? value : null,
  );
  const budgetView = savedBudgetView ?? (ledger.entries.length || progress.startingXP === 0 ? "personal" : "demo");
  const personalEntries = budgetView === "personal" ? ledger.entries : undefined;
  const studyRevision = useRef(0);
  const [pathArrival, setPathArrival] = useState<PathArrival>();
  const pathPosition = useRef<number | null>(null);
  const [mode, setMode] = useLocalStorage("denc.wind.mood", defaultControlMode, readControlMode);
  const [preferences, setPreferences] = useLocalStorage("denc.wind.preferences", defaultPreferences, readWindPreferences);
  const [answers, setAnswers] = useLocalStorage("denc.transactions.answers", {}, readTransactionAnswers);
  const [learningGoal, setLearningGoal] = useLocalStorage<CurriculumTopic | null>(
    "denc.learning.goal", null, (value) => readPathTopic(value) ?? null,
  );
  const [useBudgetForLearning, setUseBudgetForLearning] = useLocalStorage("denc.learning.useBudget", false, readBoolean);
  const [lessonAI, setLessonAI] = useState(false);
  const [lessonCode, setLessonCode] = useState("");
  const [difficulty, setDifficulty] = useLocalStorage<Difficulty>("denc.learning.difficulty", 2, readDifficulty);
  const [reduceMotion, setReduceMotion] = useLocalStorage("denc.app.reduceMotion", false, readBoolean);
  const motionReduced = useReducedMotion(reduceMotion);
  const christmas = useChristmasMode();
  const pageVisible = usePageVisibility();
  const reactions = useWindReactions(mode, preferences, page === "home" && !panel && !chat && !analysis && pageVisible);
  const reportedOverruns = useRef(new Set<ExpenseCategory>());
  const visitLogged = useRef(false);

  useEffect(() => {
    if (visitLogged.current) return;
    visitLogged.current = true;
    try {
      const current = Date.now();
      const last = Number(localStorage.getItem("denc.wind.lastVisit"));
      if (last > 0 && current - last > 86_400_000) reactions.enqueue({ type: "welcome" });
      localStorage.setItem("denc.wind.lastVisit", String(current));
    } catch { /* The assistant stays available without local storage. */ }
  }, [reactions]);

  function chooseMode(next: ControlMode) {
    if (mode === next) return;
    setMode(next);
    reactions.enqueue({ type: "settings" });
  }

  const settings: SettingsProps = {
    preferences,
    reduceMotion,
    mode,
    onMode: chooseMode,
    onPreference: (setting, checked) => setPreferences((previous) => ({ ...previous, [setting]: checked })),
    onReduceMotion: setReduceMotion,
    difficulty,
    onDifficulty: setDifficulty,
    christmasMode: christmas.mode,
    onChristmasMode: christmas.setMode,
    learningGoal: learningGoal ?? undefined,
    onLearningGoal: (topic) => setLearningGoal(topic ?? null),
    useBudgetForLearning,
    onUseBudgetForLearning: setUseBudgetForLearning,
    lessonAI,
    onLessonAI: setLessonAI,
    lessonCode,
    onLessonCode: setLessonCode,
  };

  function reportDemoOverruns() {
    if (!preferences.budgetAlerts || preferences.assistantOff) return;
    for (const { category } of overBudgetCategories) {
      if (reportedOverruns.current.has(category)) continue;
      reportedOverruns.current.add(category);
      reactions.enqueue({ type: "budget", category });
    }
  }

  function navigate(nextPage: AppPage) {
    if (nextPage === page) return;
    if (nextPage === "budget" && budgetView === "demo") reportDemoOverruns();
    if (nextPage === "profile") reactions.enqueue({ type: "profile", xp: getLearningSummary(progress).xp });
    if (nextPage !== "tasks") setPathArrival(undefined);
    setPage(nextPage);
    window.scrollTo(0, 0);
  }

  const openSettings = () => setPanel({ type: "settings" });
  const openStudy = (entry: StudyEntry = {}) => {
    setChat(undefined);
    setPanel({ type: "study", entry, revision: ++studyRevision.current });
  };
  const closePanel = () => setPanel(undefined);
  const openChat = (context?: WindChatContext) => {
    if (!preferences.assistantOff) setChat({ context });
  };
  const askWind = (initialMessage?: string) => {
    if (!preferences.assistantOff) setChat({ initialMessage });
  };
  const openAnalysis = (period?: string) => {
    if (!preferences.assistantOff) setAnalysis({ period });
  };
  const addEntry = () => setPanel({ type: "ledger" });
  const editEntry = (entry: LedgerEntry) => setPanel({ type: "ledger", entry });

  function chooseBudgetView(next: BudgetView) {
    if (next === "demo") reportDemoOverruns();
    else if (budgetView === "demo") reactions.clearDemoEvents();
    setBudgetView(next);
  }

  function saveEntries(entries: LedgerEntry[]) {
    if (!ledger.addBatch(entries)) return false;
    chooseBudgetView("personal");
    closePanel();
    return true;
  }

  async function finishEntryChange(operation: Promise<boolean>) {
    if (!await operation) return false;
    setPanel((current) => current === panel ? undefined : current);
    return true;
  }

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

  function updateProgress(change: (previous: LearningProgress) => LearningProgress) {
    saveProgress(change(currentProgress.current));
  }

  function saveDraft(id: string, value: unknown) {
    const previous = currentProgress.current;
    const draft = normalizeDraft(id, value);
    if (draft === undefined && !(id in previous.drafts)) return;
    const drafts = { ...previous.drafts };
    if (draft === undefined) delete drafts[id];
    else drafts[id] = draft;
    saveProgress({ ...previous, drafts });
  }

  function completeLesson(lesson: Lesson) {
    const previous = currentProgress.current;
    if (!lesson.exercise || previous.completed.includes(lesson.id)) return false;
    const drafts = { ...previous.drafts };
    delete drafts[lesson.id];
    saveProgress({ ...previous, drafts, completed: [...previous.completed, lesson.id] });
    reactions.enqueue({ type: "lesson", id: lesson.id, name: lesson.name });
    return true;
  }

  const submitExercise: OnAttempt = (exercise, correct) => {
    const previous = currentProgress.current;
    const firstCompletion = correct && !previous.completed.includes(exercise.id);
    const earned = firstCompletion ? exercise.reward : 0;
    const drafts = { ...previous.drafts };
    if (correct) delete drafts[exercise.id];
    const next = {
      ...previous,
      drafts, training: recordAttempt(previous.training, exercise.id, correct, Date.now()),
      completed: firstCompletion ? [...previous.completed, exercise.id] : previous.completed,
    };
    saveProgress(next);
    if (!firstCompletion) return { earned, improved: false, topicComplete: false };
    reactions.enqueue({ type: "lesson", id: exercise.id, name: exercise.title, difficult: exercise.difficulty >= 4 });
    const before = getTopicProgress(exercise.topic, previous);
    const after = getTopicProgress(exercise.topic, next);
    const topicComplete = after.mastered && !before.mastered;
    return { earned, improved: topicComplete || after.stage > before.stage, topicComplete };
  };

  function returnToPath(topic: PathArrival["topic"], earned: number) {
    closePanel();
    navigate("tasks");
    setPathArrival({ topic, earned });
  }

  const intent: LearningIntent = { difficulty, goal: learningGoal ?? undefined };
  if (page === "tasks" && useBudgetForLearning && !preferences.assistantOff) {
    const month = localLedgerDate().slice(0, 7);
    const personal = summarizeLedger(ledger.entries.filter(({ date }) => date.startsWith(month)));
    if (personal.expenseCount >= 3) {
      const discretionary = personal.expenseCategories.filter(({ category }) => ["shopping", "cafe", "leisure"].includes(category))
        .reduce((sum, item) => sum + item.cents, 0);
      intent.budget = discretionary >= personal.expenses * .4 ? "habits" : "budget";
    }
  }

  return (
    <ChristmasContext.Provider value={christmas.enabled}>
    <div className="app-shell" data-reduce-motion={reduceMotion || undefined} data-wind-hidden={!pageVisible || undefined}>
      <Snowfall enabled={christmas.enabled} reduced={motionReduced} paused={!pageVisible} />
      <AppHeader onSettings={openSettings} xp={page === "home" ? getLearningSummary(progress).xp : undefined}
        onChat={page !== "home" && !preferences.assistantOff ? () => openChat() : undefined} />
      <main key={page} className="app-view">
        {page === "home" && <HomePage mode={mode} preferences={preferences} reaction={reactions.active}
          panelOpen={Boolean(panel || chat || analysis)} conversationOpen={Boolean(chat || analysis)} pageVisible={pageVisible} motionReduced={motionReduced}
          onDismiss={reactions.dismiss} onChat={askWind} onSettings={openSettings}
          onTransaction={openTransaction} onAnalysis={openAnalysis} personalEntries={personalEntries}
          onAdd={addEntry} onEdit={editEntry} />}
        {page === "budget" && <BudgetPage mode={mode} preferences={preferences} motionReduced={motionReduced}
          onGoal={(goal) => openChat({ type: "goal", ...goal })} onTransaction={openTransaction} view={budgetView}
          onView={chooseBudgetView} entries={ledger.entries} onAdd={addEntry} onEdit={editEntry}
          onAnalysis={preferences.assistantOff ? undefined : openAnalysis} />}
        {page === "tasks" && <TasksPage progress={progress} mode={mode} preferences={preferences}
          motionReduced={motionReduced} chatOpen={Boolean(chat)} onCompleteLesson={completeLesson}
          difficulty={difficulty} onStudy={openStudy} onAttempt={submitExercise} onDraft={saveDraft} arrival={pathArrival} onChat={openChat}
          position={pathPosition} intent={intent} onProgress={updateProgress}
          lessonCode={lessonAI && !preferences.assistantOff && lessonCode.trim().length >= 24 ? lessonCode.trim() : undefined} />}
        {page === "profile" && <ProfilePage progress={progress} settings={settings} demoBudget={budgetView === "demo"}
          onStudy={openStudy} onBudget={() => navigate("budget")} />}
      </main>
      <BottomNavigation page={page} onNavigate={navigate} />
      {panel?.type === "settings" && (
        <DialogSheet title="Настройки" className="dialog-sheet--settings" onClose={closePanel}><SettingsPanel {...settings} /></DialogSheet>
      )}
      {panel?.type === "transaction" && (
        <TransactionSheet transaction={panel.transaction} preferences={preferences} mode={mode} answer={answers[panel.transaction.id]}
          onAnswer={(answer) => answerTransaction(panel.transaction, answer)}
          onStudy={openStudy} covered={Boolean(chat)} onChat={() => openChat({ type: "transaction", transaction: panel.transaction })}
          onClose={closePanel} />
      )}
      {panel?.type === "ledger" && (
        <DialogSheet title={panel.entry ? "Редактировать операцию" : "Добавить операции"} className="dialog-sheet--finance" onClose={closePanel}>
          {panel.entry
            ? <LedgerEditForm entry={panel.entry} onSave={(entry) => finishEntryChange(ledger.update(entry))}
              onDelete={(id) => finishEntryChange(ledger.remove(id))} onCancel={closePanel} />
            : <LedgerBatchForm onSave={saveEntries} onCancel={closePanel} />}
        </DialogSheet>
      )}
      {panel?.type === "study" && (
        <StudyDialog key={panel.revision} entry={panel.entry} difficulty={difficulty} onDifficulty={setDifficulty} onReturnToPath={returnToPath}
          progress={progress} onAttempt={submitExercise} onDraft={saveDraft} motionReduced={motionReduced}
          showWind={!preferences.assistantOff} onClose={closePanel} onChat={openChat} chatOpen={Boolean(chat)} />
      )}
      {chat && !preferences.assistantOff && (
        <WindChat preferences={preferences} mode={mode} context={chat.context} initialMessage={chat.initialMessage} difficulty={difficulty}
          personalEntries={personalEntries}
          motionReduced={motionReduced} pageVisible={pageVisible} onStudy={openStudy} onClose={() => setChat(undefined)}
          onAnalysis={openAnalysis} covered={Boolean(analysis)} />
      )}
      {analysis && !preferences.assistantOff && <FinancialAnalysisDialog entries={ledger.entries} initialPeriod={analysis.period}
        onClose={() => setAnalysis(undefined)} />}
    </div>
    </ChristmasContext.Provider>
  );
}
