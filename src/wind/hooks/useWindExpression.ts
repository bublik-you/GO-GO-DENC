import { useLayoutEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import type { WindChatPhase, WindEmotion, WindGesture } from "../data/windReactions";
import { resetWindGaze, restingWindPose, windRig } from "./windRig";

type Expression = {
  phase: WindChatPhase; emotion: WindEmotion; gesture?:WindGesture; intensity?:number;
  revision:number; reduced:boolean; visible:boolean;
};

export function useWindExpression(art: RefObject<SVGSVGElement | null>, {
  phase, emotion, gesture, intensity=.65, revision, reduced, visible,
}: Expression) {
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

    // Only this timeline writes to the rig. Continue from the interrupted pose.
    const timeline = gsap.timeline({ defaults: { ease: "sine.inOut" }, onUpdate: () => draw(pose) });
    const still = restingWindPose;
    if (phase === "idle" || !intensity) {
      timeline.to(pose,{...still,duration:.36});
    } else if (phase === "thinking") {
      timeline.to(pose, {...still,y:5,roll:-3,sx:1.03,sy:.96,crest:-6,duration:.14})
        .to(pose, {y:1,roll:5,sx:1,sy:1,crest:9,duration:.32})
        .to(pose, {roll:2,y:-2,crest:3,duration:1.2,delay:.45});
    } else if (phase === "attentive") {
      timeline.to(pose, {...still,roll:3,y:2,crest:6,duration:.32});
    } else {
      const quiet = ["concerned","serious","thinking"].includes(emotion) || gesture==="ponder";
      const jump = !quiet && (gesture==="celebrate" || ["proud","celebrate"].includes(emotion));
      const tilt = gesture==="tilt" || emotion==="playful";
      const strength = intensity;
      const rise = jump ? 22 : emotion==="surprised" ? 14 : quiet ? -2 : 6;
      const angle = tilt ? 10 : quiet ? -6 : jump ? 7 : gesture==="nod" ? 0 : 4;
      // Brief anticipation, lift, settle. Keep quiet responses close to the ground.
      timeline.to(pose, {...still,y:5*strength,roll:-3*strength,sx:1+.04*strength,sy:1-.06*strength,crest:-6*strength,duration:.15})
        .to(pose, {y:-rise*strength,roll:angle*strength,sx:1-.022*strength,sy:1+(jump ? .065 : .02)*strength,
          crest:(quiet?-8:14)*strength,duration:quiet ? .42 : .26,ease:"power2.out"})
        .to(pose, {...still,y:(gesture==="nod"?8:3)*strength,sy:1-.03*strength,roll:angle*strength*.45,
          duration:.23,delay:quiet ? .38 : .05})
        .to(pose, {...still,duration:.34});
    }
    return () => { timeline.kill(); };
  }, [art, emotion, phase, gesture, intensity, reduced, revision, visible]);
}
