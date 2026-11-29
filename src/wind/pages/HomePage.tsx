import { useEffect, useState } from "react";
import { Settings2, Wind } from "lucide-react";
import { ControlModeSelector } from "../components/ControlModeSelector";
import { SpeechBubble } from "../components/SpeechBubble";
import { TransactionList } from "../components/TransactionList";
import { WindCharacter } from "../components/WindCharacter";
import { WindLines } from "../components/WindLines";
import type { Transaction } from "../data/transactions";
import { getControlMode, windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import type { ActiveWindReaction } from "../hooks/useWindReactions";

function WindShowcase({ mode, onMode, reaction, initiativeMessages, panelOpen, onChat }: {
  mode: ControlMode;
  onMode: (mode: ControlMode) => void;
  reaction?: ActiveWindReaction;
  initiativeMessages: boolean;
  panelOpen: boolean;
  onChat: () => void;
}) {
  const [lineIndex, setLineIndex] = useState(0);
  const [taps, setTaps] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const [initiated, setInitiated] = useState(false);
  const tone = getControlMode(mode);
  const showInitiative = initiativeMessages && initiated && !interacted && !reaction;

  useEffect(() => {
    if (!initiativeMessages || panelOpen || interacted || initiated || reaction) return;
    const timer = window.setTimeout(() => setInitiated(true), tone.pause);
    return () => window.clearTimeout(timer);
  }, [initiativeMessages, panelOpen, interacted, initiated, reaction?.id, tone.pause]);

  function tap() {
    setInteracted(true);
    setTaps((previous) => previous + 1);
    setLineIndex((previous) => (previous + 1) % tone.lines.length);
  }

  function choose(nextMode: ControlMode) {
    setInteracted(true);
    setLineIndex(0);
    onMode(nextMode);
  }

  return (
    <section className="wind-showcase" aria-labelledby="wind-title" data-control-mode={mode}>
      <div className="wind-identity">
        <span className="wind-kicker">Нейропомощник</span>
        <h1 id="wind-title">WIND<span>.</span><WindLines className="wind-title-lines" /></h1>
      </div>
      <div className="wind-stage">
        <svg className="wind-orbit" viewBox="0 0 370 270" aria-hidden="true">
          <ellipse cx="187" cy="137" rx="151" ry="91" transform="rotate(-15 187 137)" />
          <ellipse cx="187" cy="137" rx="179" ry="112" transform="rotate(-15 187 137)" />
          <path className="orbit-accent" d="M14 78h35M5 87h25m285 112h38m-31 9h23M306 45h16m-8-8v16" />
          <path d="M106 34v12m-6-6h12m208 132v12m-6-6h12" />
        </svg>
        <button type="button" className="mascot-button" aria-label="Нажать на WIND" onClick={tap}>
          <WindCharacter emotion={reaction?.emotion} effect={reaction?.effect} revision={reaction?.id}
            taps={reaction ? 0 : taps} />
        </button>
      </div>
      <SpeechBubble message={reaction?.message ?? (showInitiative ? windMessages.initiative : tone.lines[lineIndex])}
        tone={tone.label} revision={`${mode}:${lineIndex}:${showInitiative}:${reaction?.id ?? 0}`}
        category={reaction?.category} overBudget={reaction?.overBudget}
        chatOffered={taps > 0} onTap={tap} onChat={onChat} />
      <div className="wind-moods"><ControlModeSelector mode={mode} onChoose={choose} /></div>
    </section>
  );
}

export function HomePage({ mode, onMode, preferences, reaction, panelOpen, onChat, onSettings, onTransaction }: {
  mode: ControlMode;
  onMode: (mode: ControlMode) => void;
  preferences: WindPreferences;
  reaction?: ActiveWindReaction;
  panelOpen: boolean;
  onChat: () => void;
  onSettings: () => void;
  onTransaction: (transaction: Transaction) => void;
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
      ) : (
        <WindShowcase mode={mode} onMode={onMode} initiativeMessages={preferences.initiativeMessages} reaction={reaction}
          panelOpen={panelOpen} onChat={onChat} />
      )}
      <TransactionList onOpen={onTransaction} />
    </div>
  );
}
