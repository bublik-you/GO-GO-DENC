import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ChristmasContext, Snowfall, useChristmasMode } from "../seasonal/Christmas";
import { StudyDialog, type StudyEntry } from "../wind-knowledge/components/StudyDialog";
import { readDifficulty } from "../wind-knowledge/catalog";
import type { WindChatContext } from "./behavior/localWind";
import { AppHeader } from "./components/AppHeader";
import { BottomNavigation, type AppPage } from "./components/BottomNavigation";
import { DialogSheet } from "./components/DialogSheet";
import { ChatErrorBoundary } from "./components/ChatErrorBoundary";
import { WindChat } from "./components/WindChat";
import { FinancialAnalysisDialog } from "./components/finance/FinancialAnalysisDialog";
import { LedgerBatchForm, LedgerEditForm } from "./components/finance/LedgerForm";
import { CoursePage } from "./course/CoursePage";
import { courseSummary, initialCourse, migrateCourse, readCourse, type Course } from "./course/model";
import { emptyPlan, financeHint, readFinancePlan } from "./data/financePlan";
import type { LedgerEntry } from "./data/ledger";
import { getLearningSummary } from "./data/lessons";
import { defaultPreferences, readControlMode, readWindPreferences } from "./data/wind";
import { useLedger } from "./hooks/useLedger";
import { useLearningProgress } from "./hooks/useLearningProgress";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { usePageVisibility } from "./hooks/useWindPerformance";
import { Account, type AccountAction } from "./mvp/Account";
import { Breeze } from "./mvp/Breeze";
import { attachSync, flush, getSyncError, profileStore, subscribeSync, track, type Session } from "./mvp/client";
import { goals, initialLearner, readGames, readLearner, rewards } from "./mvp/model";
import { Onboarding } from "./mvp/Onboarding";
import { Profile, Preferences } from "./mvp/Profile";
import { BudgetPage } from "./pages/BudgetPage";
import { HomePage } from "./pages/HomePage";
import { PwaStatus } from "./pwa/PwaStatus";
import { Simulator } from "./simulators/Simulator";

const flag = (value:unknown) => value === true;
type Panel = {type:"add";wallet?:string} | {type:"edit";entry:LedgerEntry} | {type:"study";entry:StudyEntry} | {type:"meet"|"settings"};

export default function App({initialSession}:{initialSession:Session}) {
  const [session, setSession] = useState(initialSession);
  const [page, setPage] = useState<AppPage>("home");
  const [panel,setPanel] = useState<Panel>();
  const [account,setAccount] = useState<AccountAction>();
  const [chat,setChat] = useState<{text?:string;context?:WindChatContext}>();
  const [analysis,setAnalysis] = useState<{period?:string;wallet?:string}>();
  const [sim,setSim] = useState<0|1|2>();
  const [autoStart,setAutoStart] = useState(false);
  const { progress } = useLearningProgress();
  const ledger = useLedger();
  const [plan,setPlan] = useLocalStorage("denc.finance.plan",emptyPlan,readFinancePlan);
  const [learner,setLearner] = useLocalStorage("denc.mvp.learner", () => {
    const mode = readControlMode(JSON.parse(profileStore.getItem("denc.wind.mood") ?? "null"));
    const base = initialLearner(mode);
    if (progress.startingXP || progress.completed.length || progress.path?.history.length || ledger.entries.length) base.started = true;
    return base;
  }, readLearner);
  const [preferences,setPreferences] = useLocalStorage("denc.wind.preferences",defaultPreferences,readWindPreferences);
  const [enrich,setEnrich] = useLocalStorage("denc.learning.useBudget",false,flag);
  const [analytics,setAnalytics] = useLocalStorage("denc.mvp.analytics",false,flag);
  const [motion,setMotion] = useLocalStorage("denc.app.reduceMotion",false,flag);
  const [course,setCourse] = useLocalStorage("denc.mvp.course",initialCourse,readCourse);
  const [games,setGames] = useLocalStorage("denc.mvp.games",{done:[],report:""},readGames);
  const [expiryTick, setExpiryTick] = useState(0);
  const syncError = useSyncExternalStore(subscribeSync,getSyncError);
  const reduced = useReducedMotion(motion);
  const visible = usePageVisibility();
  const christmas = useChristmasMode();
  const premium = session.freeMvp || session.subscription.premium && (!session.subscription.until || Date.parse(session.subscription.until) > Date.now());
  const hint = enrich ? financeHint(ledger.entries,plan) : undefined;
  const intent = {goal:learner.goal,interests:learner.interests,weak:learner.weak,level:learner.level,habit:hint?.topic,habitReason:hint?.reason};
  const mergedCourse = useMemo(() => migrateCourse(course,progress.completed),[course,progress.completed]);
  const summary = courseSummary(mergedCourse,intent,premium);
  const legacy = getLearningSummary(progress);
  const xp = legacy.xp + summary.xp + games.done.length * rewards.simulator;
  const active = !preferences.assistantOff;
  const difficulty = readDifficulty(learner.level);
  const closePanel = () => setPanel(undefined);
  const openChat = (text?:string,context?:WindChatContext) => {if(active)setChat({text,context});};
  const openAnalysis = (period?:string,wallet?:string) => setAnalysis({period,wallet});
  const showPremium = () => {track("premium_view");setAccount("premium");};

  useEffect(attachSync, []);
  useEffect(() => {
    if (!session.subscription.until || !premium) return;
    const remaining = Date.parse(session.subscription.until) - Date.now();
    const timer = window.setTimeout(() => setExpiryTick(expiryTick + 1), Math.min(remaining + 20, 2147483647));
    return () => clearTimeout(timer);
  }, [session.subscription.until,premium,expiryTick]);
  useEffect(() => {
    if (!analytics) return;
    track("first_launch",true);
    const date = new Date().toDateString();
    try {
      const prior = profileStore.getItem("denc.mvp.visitDate");
      if (prior && prior !== date) track("return");
      profileStore.setItem("denc.mvp.visitDate",date);
    } catch { /* Optional visit metrics. */ }
  }, [analytics]);
  useEffect(() => { if (session.user) void flush(); }, [course, games, learner, ledger.entries, plan, preferences, session.user]);

  function navigate(next:AppPage) {
    setChat(undefined);
    setPage(next);
    if (next !== "tasks") setAutoStart(false);
    window.scrollTo(0,0);
  }

  function startLesson() {navigate("tasks");setAutoStart(true);}
  function openSimulator(id:0|1|2) {
    if (id > 0 && !premium) showPremium();
    else setSim(id);
  }
  function saveBatch(entries:LedgerEntry[]) {
    const saved = ledger.addBatch(entries);
    if (saved) track("first_operation",true);
    return saved;
  }
  function updateCourse(next:Course) {
    const nextSummary=courseSummary(next,intent,premium);
    if(nextSummary.tasks > summary.tasks) track("task");
    if(nextSummary.lessons) track("first_lesson",true);
    if(nextSummary.freeComplete) track("free_complete",true);
    setCourse(next);
  }
  function openStudy(entry:StudyEntry = {section:"library"}) {
    setChat(undefined);setPanel({type:"study",entry});
  }

  return <ChristmasContext.Provider value={christmas.enabled}>
    {page!=="tasks"&&<Breeze/>}
    <div className="app-shell m-shell" data-reduce-motion={motion || undefined} data-wind-hidden={!visible || undefined} data-page={page}>
      <Snowfall enabled={christmas.enabled} reduced={reduced} paused={!visible}/>
      <AppHeader onSettings={()=>setPanel({type:"settings"})} xp={learner.started?xp:undefined}
        onChat={active&&page!=="home"?()=>openChat():undefined}/>
      <PwaStatus/>
      {syncError&&<aside className="m-sync" role="status">{syncError} <button className="m-text" onClick={()=>void flush()}>Повторить</button>
        <button className="m-text" onClick={()=>setAccount("privacy")}>Скачать копию</button></aside>}
      <main key={page} className="app-view">
        {page==="home"&&<HomePage learner={learner} summary={summary} xp={xp} active={active} reduced={reduced}
          paused={Boolean(panel||chat||analysis||account||sim!==undefined)} visible={visible} onChat={openChat} onAnalysis={openAnalysis}
          onStart={()=>setPanel({type:"meet"})} onSkip={()=>setLearner({...learner,started:true})} onLesson={startLesson}
          onPlay={()=>openSimulator(0)} onSettings={()=>setPanel({type:"settings"})} remind={preferences.learningReminders}
          hasReport={games.done.includes(0)} onNavigate={navigate}/>}
        {page==="tasks"&&<CoursePage course={mergedCourse} intent={intent} premium={premium} reduced={reduced} xp={xp}
          legacy={progress.completed} onChange={updateCourse} onLibrary={()=>openStudy()} onAsk={openChat} onPremium={showPremium}
          autoStart={autoStart} onStarted={()=>setAutoStart(false)} onSimulator={openSimulator}/>}
        {page==="budget"&&<BudgetPage entries={ledger.entries} plan={plan} onPlan={setPlan} premium={premium} onPremium={showPremium}
          onAdd={wallet=>setPanel({type:"add",wallet})} onEdit={entry=>setPanel({type:"edit",entry})} onAnalysis={openAnalysis}/>}
        {page==="profile"&&<Profile learner={learner} session={session} summary={summary} xp={xp} achievements={legacy.achievements}
          games={games} plan={plan} onMeet={()=>setPanel({type:"meet"})} onSettings={()=>setPanel({type:"settings"})}
          onBudget={()=>navigate("budget")} onAccount={setAccount} onPremium={showPremium}/>}
      </main>
      <BottomNavigation page={page} onNavigate={navigate}/>
      {panel?.type==="meet"&&<Onboarding initial={learner} onClose={closePanel} onComplete={(next,start)=>{
        setLearner(next);closePanel();
        if (next.score!==undefined)track("diagnosis",true);
        if (start)startLesson();
      }}/>}
      {panel?.type==="settings"&&<DialogSheet title="Настройки" className="dialog-sheet--settings" onClose={closePanel}>
        <Preferences learner={learner} onLearner={setLearner} preferences={preferences} onPreferences={setPreferences}
          enrich={enrich} onEnrich={setEnrich} analytics={analytics} onAnalytics={setAnalytics} motion={motion} onMotion={setMotion}
          christmas={christmas} premium={premium} onPremium={()=>{closePanel();showPremium();}}/>
      </DialogSheet>}
      {panel?.type==="add"&&<DialogSheet title="Добавить операции" className="dialog-sheet--finance" onClose={closePanel}>
        <LedgerBatchForm wallets={plan.wallets} walletId={panel.wallet} onCancel={closePanel}
          onSave={entries=>{const ok=saveBatch(entries);if(ok) closePanel();return ok;}}/>
      </DialogSheet>}
      {panel?.type==="edit"&&<DialogSheet title="Редактировать операцию" className="dialog-sheet--finance" onClose={closePanel}>
        <LedgerEditForm wallets={plan.wallets} entry={panel.entry} onCancel={closePanel}
          onSave={async entry=>{const ok=await ledger.update(entry);if(ok)closePanel();return ok;}}
          onDelete={async id=>{const ok=await ledger.remove(id);if(ok)closePanel();return ok;}}/>
      </DialogSheet>}
      {panel?.type==="study"&&<StudyDialog entry={panel.entry} readingsOnly difficulty={difficulty} onDifficulty={()=>{}}
        progress={progress} onAttempt={()=>({earned:0,improved:false,topicComplete:false})} onDraft={()=>{}}
        showWind={active} motionReduced={reduced} onClose={closePanel} onReturnToPath={()=>{closePanel();navigate("tasks");}}
        chatOpen={Boolean(chat)} onChat={context=>openChat(undefined,context)}/>}
      {sim!==undefined&&<Simulator key={sim} id={sim} premium={premium} reduced={reduced} onClose={()=>setSim(undefined)}
        onComplete={report=>{
          setGames(prev=>({done:prev.done.includes(sim)?prev.done:[...prev.done,sim],report}));track("simulator");
        }} onNext={()=>{
          setSim(undefined);navigate("tasks");
          if(sim===0&&summary.freeComplete&&!premium)showPremium();
        }}/>}
      {chat&&active&&<ChatErrorBoundary onClose={()=>setChat(undefined)}><WindChat preferences={preferences} mode={learner.tone} context={chat.context} initialMessage={chat.text}
        difficulty={difficulty} personalEntries={enrich?ledger.entries:[]} motionReduced={reduced} pageVisible={visible}
        onStudy={openStudy} onClose={()=>setChat(undefined)} onAnalysis={openAnalysis} covered={Boolean(analysis)}
        onConfirm={entry=>saveBatch([entry])} onNavigate={navigate} onMessage={()=>{track("wind");track("wind_first",true);}}
        aiAvailable={!!session.user&&session.ai} premium={premium} personality={learner.persona}
        onLogin={()=>{setChat(undefined);setAccount("login");}}
        name={learner.name} goal={goals[learner.goal]} lastReport={games.report} allowHabits={enrich}/></ChatErrorBoundary>}
      {analysis&&<FinancialAnalysisDialog entries={ledger.entries} wallets={plan.wallets} initialPeriod={analysis.period} walletId={analysis.wallet}
        onClose={()=>setAnalysis(undefined)}/>}
      {account&&<Account key={account} action={account} session={session} analytics={analytics}
        onUpdate={setSession} onClose={()=>setAccount(undefined)}/>}
    </div>
  </ChristmasContext.Provider>;
}
