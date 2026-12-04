import { useLayoutEffect, useRef } from "react";
import { walkRoute, type Point } from "../../data/city";
import type { WindEffect, WindEmotion, WindGesture } from "../../data/windReactions";
import { WindCharacter } from "../WindCharacter";

export type CityWalk = { from: Point; to: Point; duration: number };

const translate = ({ x, y }: Point) => `translate(${x}px, ${y}px)`;

export function CityWind({ position, walk, emotion, effect, gesture, caption, motionReduced }: {
  position: Point;
  walk?: CityWalk;
  emotion: WindEmotion;
  effect?: WindEffect;
  gesture?: WindGesture;
  caption?: string;
  motionReduced: boolean;
}) {
  const figure = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!walk || motionReduced || !figure.current) return;
    const route = walkRoute(walk.from, walk.to);
    let traveled = 0;
    const offsets = route.map((stop, index) => {
      const previous = route[Math.max(0, index - 1)];
      traveled += Math.hypot(stop.x - previous.x, stop.y - previous.y);
      return traveled;
    });
    if (!traveled) return;

    const animation = figure.current.animate(route.map((stop, index) => ({
      transform: translate(stop),
      offset: offsets[index] / traveled,
    })), { duration: walk.duration, easing: "ease-in-out" });
    return () => animation.cancel();
  }, [motionReduced, walk]);

  return (
    <div ref={figure} className="city-guide" data-walking={Boolean(walk) || undefined}
      style={{ transform: translate(walk?.to ?? position) }} aria-hidden="true">
      <div className="city-guide-body"><WindCharacter emotion={emotion} effect={effect} gesture={walk ? "walk" : gesture} /></div>
      {caption && <span className="city-guide-caption">{caption}</span>}
    </div>
  );
}
