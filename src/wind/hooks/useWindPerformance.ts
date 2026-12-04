import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { idlePauses, nextWindMove, windActivity, type WindMove } from "../behavior/windBehavior.mjs";
import { resetWindGaze, restingWindPose as home, windRig } from "./windRig";

export function usePageVisibility() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

const flight = { cloud: { x: 26, y: -27, roll: -4 }, travel: { x: 52, y: -29, roll: 5 },
  breeze: { x: -43, y: -21, roll: -6 }, whirl: { x: 24, y: -29, roll: 15 } };

export function useWindPerformance(art: RefObject<SVGSVGElement | null>, {
  reduced, visible, engaged, reacting,
}: { reduced: boolean; visible: boolean; engaged: boolean; reacting: boolean }) {
  const motion = useRef({ ...home });
  const previous = useRef<WindMove | undefined>(undefined);
  const [move, setMove] = useState<WindMove | "idle">("idle");
  const activity = windActivity({ enabled: true, visible, reduced, engaged, reacting, ambient: move });
  const canPlay = visible && !reduced && !engaged && !reacting;

  useEffect(() => {
    if (!canPlay) { setMove("idle"); return; }
    if (move !== "idle") return;
    const wait = idlePauses.min + (previous.current ? Math.random() * idlePauses.range : 0);
    const timer = window.setTimeout(() => {
      const next = nextWindMove(previous.current);
      previous.current = next;
      setMove(next);
    }, wait);
    return () => window.clearTimeout(timer);
  }, [canPlay, move]);

  useLayoutEffect(() => {
    const el = art.current;
    if (!el) return;
    const draw = windRig(el);
    const pose = motion.current;
    const render = () => draw(pose);
    if (activity !== "idle" || reduced || !visible) resetWindGaze(el);

    if (reduced || !visible) {
      Object.assign(pose, home);
      render();
      return;
    }

    const timeline = gsap.timeline({ defaults: { ease: "sine.inOut" }, onUpdate: render });
    if (activity in flight) {
      const target = flight[activity as keyof typeof flight];
      timeline.to(pose, { y: 4, sx: 1.035, sy: .95, duration: .18 })
        .to(pose, { tuck: 1, shape: 1, sx: 1.04, sy: .97, y: -20, duration: .81 })
        .to(pose, { ...target, duration: .97 })
        .to(pose, { x: -target.x * .36, y: -21, roll: -target.roll * .65, duration: .97 })
        .to(pose, { ...home, y: 2, sy: .98, duration: .78 })
        .to(pose, { ...home, duration: .17 });
    } else if (activity === "resting" || activity === "look" || activity === "wave") {
      timeline.to(pose, { y: activity === "resting" ? 6 : -4, roll: activity === "look" ? 6 : -3,
        crest: activity === "resting" ? -8 : 9, sy: activity === "resting" ? .94 : 1.02, duration: .55 })
        .to(pose, { ...home, duration: .5, delay: .65 });
    } else {
      timeline.to(pose, { ...home, duration: .28, ease: "power2.out" });
    }
    if (canPlay && activity !== "idle") timeline.eventCallback("onComplete", () => setMove("idle"));
    return () => { timeline.kill(); };
  }, [activity, art, canPlay, reduced, visible]);

  return activity;
}
