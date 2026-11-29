import { useEffect, useState } from "react";
import { Settings2, Wind } from "lucide-react";
import { EmotionSelector } from "../components/EmotionSelector";
import { SpeechBubble } from "../components/SpeechBubble";
import { TransactionList } from "../components/TransactionList";
import { WindCharacter } from "../components/WindCharacter";
import type { Transaction } from "../data/transactions";
import { moods, windMessages, type Mood, type WindPreferences } from "../data/wind";

function WindShowcase({ mood, onMood, initiativeMessages, panelOpen, onChat }: {
  mood: Mood;
  onMood: (mood: Mood) => void;
  initiativeMessages: boolean;
  panelOpen: boolean;
  onChat: () => void;
}) {
  const [lineIndex, setLineIndex] = useState(0);
  const [reaction, setReaction] = useState(0);
  const [interacted, setInteracted] = useState(false);
  const [initiated, setInitiated] = useState(false);
  const tone = moods.find(({ id }) => id === mood)!;
  const showInitiative = initiativeMessages && initiated && !interacted;

  useEffect(() => {
    if (!initiativeMessages || panelOpen || interacted || initiated) return;
    const timer = window.setTimeout(() => setInitiated(true), 14_000);
    return () => window.clearTimeout(timer);
  }, [initiativeMessages, panelOpen, interacted, initiated]);

  function tap() {
    setInteracted(true);
    setReaction((previous) => previous + 1);
    setLineIndex((previous) => (previous + 1) % tone.lines.length);
  }

  function choose(nextMood: Mood) {
    setInteracted(true);
    setLineIndex(0);
    onMood(nextMood);
  }

  return (
    <section className="wind-showcase" aria-labelledby="wind-title">
      <div className="wind-identity">
        <span className="wind-kicker">Нейропомощник</span>
        <h1 id="wind-title">WIND<span>.</span></h1>
      </div>
      <div className="wind-stage">
        <svg className="wind-orbit" viewBox="0 0 370 270" aria-hidden="true">
          <ellipse cx="187" cy="137" rx="151" ry="91" transform="rotate(-15 187 137)" />
          <ellipse cx="187" cy="137" rx="179" ry="112" transform="rotate(-15 187 137)" />
          <path className="orbit-accent" d="M14 78h35M5 87h25m285 112h38m-31 9h23M306 45h16m-8-8v16" />
          <path d="M106 34v12m-6-6h12m208 132v12m-6-6h12" />
        </svg>
        <button type="button" className="mascot-button" aria-label="Нажать на WIND" onClick={tap}>
          <WindCharacter mood={mood} reaction={reaction} />
        </button>
      </div>
      <SpeechBubble message={showInitiative ? windMessages.initiative : tone.lines[lineIndex]}
        tone={tone.label} revision={`${mood}:${lineIndex}:${showInitiative}`}
        chatOffered={reaction > 0} onTap={tap} onChat={onChat} />
      <div className="wind-moods"><EmotionSelector mood={mood} onChoose={choose} /></div>
    </section>
  );
}

export function HomePage({ mood, onMood, preferences, panelOpen, onChat, onSettings, onTransaction }: {
  mood: Mood;
  onMood: (mood: Mood) => void;
  preferences: WindPreferences;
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
        <WindShowcase mood={mood} onMood={onMood} initiativeMessages={preferences.initiativeMessages}
          panelOpen={panelOpen} onChat={onChat} />
      )}
      <TransactionList onOpen={onTransaction} />
    </div>
  );
}
