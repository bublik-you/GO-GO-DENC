import { useRef } from "react";
import { Settings2, Wind } from "lucide-react";
import { SpeechBubble } from "../components/SpeechBubble";
import { TransactionList } from "../components/TransactionList";
import { LedgerList } from "../components/finance/LedgerViews";
import { WindCharacter } from "../components/WindCharacter";
import { WindLines } from "../components/WindLines";
import type { Transaction } from "../data/transactions";
import type { LedgerEntry } from "../data/ledger";
import { getControlMode, type ControlMode, type WindPreferences } from "../data/wind";
import type { WindGesture } from "../data/windReactions";
import type { ActiveWindReaction } from "../hooks/useWindReactions";
import { useWindPerformance } from "../hooks/useWindPerformance";
import { followWindPointer, resetWindGaze } from "../hooks/windRig";

type WindShowcaseProps = {
  mode: ControlMode;
  reaction?: ActiveWindReaction;
  panelOpen: boolean;
  conversationOpen: boolean;
  pageVisible: boolean;
  motionReduced: boolean;
  onDismiss: (id: number) => void;
  onChat: (initialMessage?: string) => void;
  onAnalysis: () => void;
};

function WindShowcase({ mode, reaction, panelOpen, conversationOpen, pageVisible, motionReduced, onDismiss, onChat, onAnalysis, emptyBudget }:
  WindShowcaseProps & { emptyBudget: boolean }) {
  const avatar = useRef<SVGSVGElement>(null);
  const tone = getControlMode(mode);
  const activity = useWindPerformance(avatar, { reduced: motionReduced, visible: pageVisible, engaged: panelOpen, reacting: Boolean(reaction) });
  const emotion = conversationOpen ? "listening" : reaction?.emotion
    ?? (activity === "resting" ? "resting" : activity === "look" || activity === "breeze" ? "curious" : "calm");
  const gesture: WindGesture | undefined = conversationOpen ? "listen" : reaction?.gesture
    ?? (activity === "wave" ? "wave" : activity === "look" ? "point" : undefined);
  const message = reaction?.message ?? (emptyBudget ? "Добавь операцию, и я помогу с разбором." : tone.lines[0]);

  return (
    <section className="wind-showcase" aria-labelledby="wind-title" data-control-mode={mode}>
      <div className="wind-identity">
        <span className="wind-kicker">Финансовый помощник</span>
        <h1 id="wind-title">WIND<span>.</span><WindLines className="wind-title-lines" /></h1>
      </div>
      <div className="wind-stage">
        <svg className="wind-orbit" viewBox="0 0 370 270" aria-hidden="true">
          <ellipse cx="187" cy="137" rx="151" ry="91" transform="rotate(-15 187 137)" />
          <ellipse cx="187" cy="137" rx="179" ry="112" transform="rotate(-15 187 137)" />
          <path className="orbit-accent" d="M14 78h35M5 87h25m285 112h38m-31 9h23M306 45h16m-8-8v16" />
          <path d="M106 34v12m-6-6h12m208 132v12m-6-6h12" />
        </svg>
        <button type="button" className="mascot-button" aria-label="Нажать на WIND" aria-haspopup="dialog" onClick={() => onChat()}
          onPointerMove={(event) => { if (!motionReduced && activity === "idle") followWindPointer(avatar.current, event); }}
          onPointerLeave={() => resetWindGaze(avatar.current)} onBlur={() => resetWindGaze(avatar.current)}>
          <WindCharacter emotion={emotion} effect={reaction?.effect} revision={reaction?.id} gesture={gesture}
            activity={activity} artRef={avatar} />
        </button>
      </div>
      <SpeechBubble message={message} tone={tone.label} revision={`${mode}:${reaction?.id ?? 0}:${emptyBudget}`}
        category={reaction?.category} overBudget={reaction?.overBudget} onDismiss={reaction && (() => onDismiss(reaction.id))}
        onChat={onChat} onAnalysis={onAnalysis} />
    </section>
  );
}

export function HomePage({ preferences, onSettings, onTransaction, personalEntries, onEdit, onAdd, ...showcase }: WindShowcaseProps & {
  preferences: WindPreferences;
  onSettings: () => void;
  onTransaction: (transaction: Transaction) => void;
  personalEntries?: LedgerEntry[];
  onEdit: (entry: LedgerEntry) => void;
  onAdd: () => void;
}) {
  return (
    <div className="home-page">
      {preferences.assistantOff ? (
        <section className="wind-showcase wind-showcase--off" aria-labelledby="wind-title">
          <div>
            <span className="wind-off-icon"><Wind size={34} aria-hidden="true" /></span>
            <h1 id="wind-title">WIND выключен</h1>
            <button className="primary-button" type="button" onClick={onSettings} aria-haspopup="dialog">
              <Settings2 size={19} aria-hidden="true" /> Настройки WIND
            </button>
          </div>
        </section>
      ) : <WindShowcase {...showcase} emptyBudget={personalEntries?.length === 0} />}
      {personalEntries ? (
        <section className="transaction-section ledger-history" aria-labelledby="home-ledger-title">
          <div className="section-heading">
            <h2 id="home-ledger-title">Мои операции</h2>
            <button type="button" className="finance-secondary" aria-haspopup="dialog" onClick={onAdd}>Добавить</button>
          </div>
          <div className="transaction-scroll" tabIndex={0} role="region" aria-label="Личные операции">
            {personalEntries.length ? <LedgerList entries={personalEntries} onEdit={onEdit} dialog />
              : <p className="finance-muted">Операций пока нет.</p>}
          </div>
        </section>
      ) : <TransactionList onOpen={onTransaction} />}
    </div>
  );
}
