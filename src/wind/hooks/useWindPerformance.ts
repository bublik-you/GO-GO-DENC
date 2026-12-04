import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import gsap from "gsap";
import { idlePauses, nextWindMove, windActivity, windContour, type WindMove } from "../behavior/windBehavior.mjs";

export function usePageVisibility() {
  const [visible, setVisible] = useState(!document.hidden);
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);
  return visible;
}

const home = { x: 0, y: 0, roll: 0, sx: 1, sy: 1, tuck: 0, shape: 0 };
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
    const rig = el?.querySelector(".wind-rig");
    if (!el || !rig) return;
    const paths = el.querySelectorAll("[data-wind-contour]");
    const pose = motion.current;
    let drawn = -1;

    function render() {
      const { x, y, roll, sx, sy, tuck, shape } = pose;
      rig!.setAttribute("transform", `translate(${x} ${y}) translate(175 160) rotate(${roll}) scale(${sx} ${sy}) translate(-175 -160)`);
      if (shape !== drawn) {
        const path = windContour(shape);
        for (const element of paths) element.setAttribute("d", path);
        drawn = shape;
      }
      el!.style.setProperty("--wind-tuck", tuck.toFixed(3));
      el!.dataset.form = shape > .985 ? "cloud" : shape > .008 ? "transforming" : "character";
    }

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
      timeline.to(pose, { y: activity === "resting" ? 5 : -3, roll: activity === "look" ? 4 : -2,
        sy: activity === "resting" ? .965 : 1, duration: .55 }).to(pose, { ...home, duration: .5, delay: .65 });
    } else {
      timeline.to(pose, { ...home, duration: .28, ease: "power2.out" });
    }
    if (canPlay && activity !== "idle") timeline.eventCallback("onComplete", () => setMove("idle"));
    return () => { timeline.kill(); };
  }, [activity, art, canPlay, reduced, visible]);

  return activity;
}
