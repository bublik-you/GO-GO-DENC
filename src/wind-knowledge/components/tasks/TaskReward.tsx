import { useEffect, useRef } from "react";
import { Star } from "lucide-react";

export function TaskReward({ amount, total = false }: { amount: number; total?: boolean }) {
  return (
    <span className={`task-reward${total ? " task-reward--total" : ""}`}>
      <Star size={16} fill="currentColor" aria-hidden="true" />
      <span>{total ? "" : "+"}{amount} XP</span>
    </span>
  );
}

export function TaskRewardFlight({ amount, motionReduced }: { amount: number; motionReduced: boolean }) {
  const origin = useRef<HTMLSpanElement>(null);
  const token = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const anchor = origin.current;
    const dialog = anchor?.closest("dialog");
    const target = dialog?.querySelector<HTMLElement>(".task-total-xp");
    const flight = token.current;
    if (!anchor || !flight || !target || motionReduced) return;
    const source = anchor.getBoundingClientRect();
    const destination = target.getBoundingClientRect();
    const startX = Math.max(12, Math.min(source.x, window.innerWidth - 118));
    const startY = Math.max(destination.bottom + 24, Math.min(source.y, window.innerHeight - 60));
    const x = destination.x + 8 - startX;
    const y = destination.y - startY;
    flight.style.left = `${startX}px`;
    flight.style.top = `${startY}px`;
    const move = flight.animate([
      { transform: "translate(0, 8px) scale(.77)", opacity: 0 },
      { transform: "translate(0, -8px) scale(1.13)", opacity: 1, offset: .23 },
      { transform: `translate(${x * .82}px, ${y * .76}px) scale(.96)`, opacity: 1, offset: .78 },
      { transform: `translate(${x}px, ${y}px) scale(.58)`, opacity: 0 },
    ], { duration: 710, easing: "cubic-bezier(.25,.59,.28,.96)" });
    const sparkle = target.querySelector("svg")?.animate([{ transform: "scale(1)" }, { transform: "scale(1.36)" }, { transform: "scale(1)" }],
      { duration: 350, delay: 565, easing: "ease-out" });
    return () => { move.cancel(); sparkle?.cancel(); };
  }, [amount, motionReduced]);

  return <span className="task-flight-anchor" ref={origin} aria-hidden="true">
    <span className="task-xp-flight" ref={token}><TaskReward amount={amount} /></span>
  </span>;
}
