import { useLayoutEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import type { WindChatPhase, WindEmotion } from "../data/windReactions";
import { resetWindGaze, restingWindPose, windRig } from "./windRig";

export function useWindExpression(art: RefObject<SVGSVGElement | null>, {
  phase, emotion, revision, reduced, visible,
}: { phase: WindChatPhase; emotion: WindEmotion; revision: number; reduced: boolean; visible: boolean }) {
  const motion = useRef({ ...restingWindPose });
  useLayoutEffect(() => {
    const svg = art.current;
    if (!svg) return;
    const pose = motion.current;
    const draw = windRig(svg);
    resetWindGaze(svg);
    if (reduced || !visible) {
      Object.assign(pose, restingWindPose);
      draw(pose);
      return;
    }

    const timeline = gsap.timeline({ defaults: { ease: "sine.inOut" }, onUpdate: () => draw(pose) });
    if (phase === "thinking") {
      timeline.to(pose, { y: 6, roll: -4, sx: 1.035, sy: .95, crest: -7, duration: .15 })
        .to(pose, { y: 3, roll: 5, sx: 1.01, sy: .98, crest: 10, duration: .28 });
    } else if (phase === "attentive") {
      timeline.to(pose, { ...restingWindPose, roll: 4, y: 2, crest: 7, duration: .34 });
    } else {
      const joyful = emotion === "happy" || emotion === "celebrate";
      const quiet = emotion === "concerned" || emotion === "serious";
      timeline.to(pose, { ...restingWindPose, y: 5, roll: quiet ? -2 : -4, sx: 1.035, sy: .96, crest: -6, duration: .15 })
        .to(pose, { y: joyful ? -15 : quiet ? 3 : -7, roll: joyful ? 6 : quiet ? -5 : 6,
          sx: .98, sy: joyful ? 1.065 : 1.015, crest: quiet ? -9 : 15, duration: .27, ease: "power2.out" })
        .to(pose, { ...restingWindPose, y: joyful ? 4 : 1, sy: .98, crest: quiet ? -6 : 4, duration: .23 })
        .to(pose, { ...restingWindPose, roll: quiet ? -2 : 0, duration: .29 });
    }
    return () => { timeline.kill(); };
  }, [art, emotion, phase, reduced, revision, visible]);
}
