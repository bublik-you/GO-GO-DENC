import type { PointerEvent } from "react";
import { windContour, windHatAnchor } from "../behavior/windBehavior.mjs";

export const restingWindPose = { x: 0, y: 0, roll: 0, sx: 1, sy: 1, tuck: 0, shape: 0, crest: 0 };

export function windRig(svg: SVGSVGElement) {
  const rig = svg.querySelector(".wind-rig");
  const contours = svg.querySelectorAll("[data-wind-contour]");
  let lastShape: number | undefined;
  let lastCrest: number | undefined;
  return ({ x, y, roll, sx, sy, tuck, shape, crest }: typeof restingWindPose) => {
    rig?.setAttribute("transform", `translate(${x} ${y}) translate(175 160) rotate(${roll}) scale(${sx} ${sy}) translate(-175 -160)`);
    if (shape !== lastShape || crest !== lastCrest) {
      const path = windContour(shape, crest);
      for (const element of contours) element.setAttribute("d", path);
      const hat = svg.querySelector("[data-wind-hat]");
      if (hat) {
        const { x, y } = windHatAnchor(shape, crest);
        hat.setAttribute("transform", `translate(${x} ${y})`);
      }
      lastShape = shape;
      lastCrest = crest;
    }
    svg.style.setProperty("--wind-tuck", tuck.toFixed(3));
    svg.dataset.form = tuck > .985 ? "cloud" : tuck > .008 ? "transforming" : "character";
  };
}

export function resetWindGaze(svg: SVGSVGElement | null) {
  svg?.style.removeProperty("--wind-gaze-x");
  svg?.style.removeProperty("--wind-gaze-y");
}

export function followWindPointer(svg: SVGSVGElement | null, event: PointerEvent<HTMLElement>) {
  if (!svg || event.pointerType !== "mouse") return;
  const box = event.currentTarget.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const x = Math.max(-1, Math.min(1, (event.clientX - box.left) / box.width * 2 - 1));
  const y = Math.max(-1, Math.min(1, (event.clientY - box.top) / box.height * 2 - 1));
  svg.style.setProperty("--wind-gaze-x", `${(x * 4.5).toFixed(2)}px`);
  svg.style.setProperty("--wind-gaze-y", `${(y * 3).toFixed(2)}px`);
}
