import { useContext, type Ref } from "react";
import { ChristmasContext } from "../../seasonal/Christmas";
import { windHatAnchor, windSilhouette } from "../behavior/windBehavior.mjs";
import type { WindChatPhase, WindEffect, WindEmotion, WindGesture } from "../data/windReactions";

const leftShoe = "M132 235C132 228 140 225 148 230L157 234C169 236 172 241 169 250C166 259 143 258 129 257C119 257 116 250 121 244C123 241 128 239 132 235Z";
const rightShoe = "M216 238C214 230 223 225 230 230L239 235C251 236 263 240 264 248C264 257 248 259 232 256C218 254 210 249 216 238Z";
const leftGlove = "M67 202C61 200 58 193 60 188C55 187 54 182 57 179C53 176 55 170 59 169C61 164 66 164 69 168L74 175C76 172 81 172 83 175C87 179 83 191 80 195C77 199 73 202 67 202Z";
const rightGlove = "M297 139C294 133 297 126 299 121C301 117 305 118 307 121L307 113C307 108 312 106 315 110C317 106 322 108 323 112C327 110 331 114 330 119C333 120 334 124 331 128C326 143 312 149 303 145C300 144 298 141 297 139Z";
const hatAnchor = windHatAnchor();

function Eye({ side }: { side: "left" | "right" }) {
  return (
    <g transform={side === "left" ? "translate(155 121)" : "translate(211 118)"}>
      <path className={`wind-brow wind-brow--${side}`} d="M-13 -28Q-1 -34 12 -28" />
      <g className={`wind-eye wind-eye--${side}`}>
        <g className="wind-blink">
          <ellipse rx="18" ry="22" fill="#fff" stroke="#111" strokeWidth="4.5" />
          <g className={`wind-pupil wind-pupil--${side}`}>
            <ellipse cx="4" cy="3" rx="8" ry="12" fill="#111" />
            <circle cx="6.5" cy="-1.5" r="2.7" fill="#fff" />
          </g>
        </g>
        <path className="wind-lid" d="M-13 1Q0 13 13 1" />
      </g>
    </g>
  );
}

function Sunshine() {
  return (
    <g className="wind-effect wind-effect--sun" data-effect="sun">
      <circle cx="248" cy="69" r="18" fill="#ffd45d" stroke="#4e3922" strokeWidth="2.5" />
      <path d="M248 44v-6m0 54v6m25-29h6m-56 0h-6m49-18 5-5m-41 5-5-5m41 41 5 5m-41-5-5 5"
        fill="none" stroke="#ffcf4d" strokeWidth="4" strokeLinecap="round" />
    </g>
  );
}

export function WindCharacter({ emotion = "calm", effect, revision, animated = true, gesture, activity, expression, artRef }: {
  emotion?: WindEmotion;
  effect?: WindEffect;
  revision?: number;
  gesture?: WindGesture;
  activity?: string;
  expression?: WindChatPhase;
  artRef?: Ref<SVGSVGElement>;
  animated?: boolean;
}) {
  const christmasMode = useContext(ChristmasContext);
  return (
    <svg ref={artRef} className="wind-illustration" viewBox="0 0 350 278" data-emotion={emotion} data-gesture={gesture} data-activity={activity} data-expression={expression}
      data-static={!animated || undefined} aria-hidden="true" focusable="false">
      <ellipse className="wind-ground" cx="187" cy="264" rx="103" ry="9" fill="#10110e" opacity=".45" />
      <g className="wind-air" fill="none" strokeLinecap="round">
        <path d="M12 114c24-14 40 4 64-5m209 84c15-4 30-17 53-10" />
        <path d="M37 193c13-7 27 3 48-5m201-91c12-4 25-16 46-13" />
      </g>
      <g className="wind-rig">
        <g className="wind-body">
          <g className="wind-lift" strokeLinejoin="round" strokeLinecap="round">
            {effect === "sun" && <Sunshine key={revision} />}
            <g className="wind-tuck wind-tuck--left">
              <g className="wind-arm wind-arm--left">
                <path d="M105 170C79 175 82 192 71 188" className="wind-limb-edge" />
                <path d="M105 170C79 175 82 192 71 188" className="wind-limb" />
                <path d={leftGlove} className="wind-sticker-edge" />
                <path d={leftGlove} fill="#f4f4ef" stroke="#111" strokeWidth="4" />
                <path d="M65 176l5 6m-10 1 6 4" fill="none" stroke="#111" strokeWidth="2.8" />
              </g>
            </g>
            <g className="wind-tuck wind-tuck--right">
              <g className="wind-arm wind-arm--right">
                <path d="M267 162C290 170 308 155 311 137" className="wind-limb-edge" />
                <path d="M267 162C290 170 308 155 311 137" className="wind-limb" />
                <path d={rightGlove} className="wind-sticker-edge" />
                <path d={rightGlove} fill="#f4f4ef" stroke="#111" strokeWidth="4" />
                <path d="M307 125l4 6m5-13-1 9m7-6-2 8" fill="none" stroke="#111" strokeWidth="2.7" />
              </g>
            </g>
            <g className="wind-tuck wind-tuck--feet">
              <g className="wind-feet">
                <g className="wind-leg wind-leg--left">
                  <path d="M153 200q-13 16-7 37" className="wind-limb-edge" />
                  <path d="M153 200q-13 16-7 37" className="wind-limb" />
                  <path d={leftShoe} className="wind-sticker-edge" />
                  <path d={leftShoe} fill="#eaff9e" stroke="#111" strokeWidth="4.5" />
                  <path d="M123 250q17 4 42-1" fill="none" stroke="#111" strokeWidth="3" />
                </g>
                <g className="wind-leg wind-leg--right">
                  <path d="M222 201q12 18 5 36" className="wind-limb-edge" />
                  <path d="M222 201q12 18 5 36" className="wind-limb" />
                  <path d={rightShoe} className="wind-sticker-edge" />
                  <path d={rightShoe} fill="#eaff9e" stroke="#111" strokeWidth="4.5" />
                  <path d="M219 249q21 6 41-1" fill="none" stroke="#111" strokeWidth="3" />
                </g>
              </g>
            </g>
            <path data-wind-contour="edge" d={windSilhouette} className="wind-sticker-edge" />
            <path data-wind-contour="body" d={windSilhouette} fill="#c8ff00" stroke="#111" strokeWidth="5" />
            {christmasMode && <g data-wind-hat="" transform={`translate(${hatAnchor.x} ${hatAnchor.y})`} stroke="#57312b" strokeWidth="2.1">
              <path d="M-23 0C-17-12-9-24 5-28C14-32 25-26 27-16C13-19 10-10 15-4L18 2Z" fill="#b9433b" />
              <path d="M-24-3Q-6-10 16-6Q22-5 20 1Q19 5 15 5Q-4 3-20 8Q-28 9-28 4Q-29 0-24-3Z" fill="#fffcf0" />
              <circle cx="27" cy="-16" r="6.4" fill="#fffcf0" />
            </g>}
            <path className="wind-body-shade" d="M85 166C91 192 124 198 155 190C181 202 220 202 248 187C278 189 293 176 302 158C300 183 275 201 250 198C228 212 185 214 156 203C123 213 92 202 82 184C78 177 79 169 85 166Z" fill="#a1d503" />
            <path d="M37 136c22 4 43-2 54-11m-3-25c14-1 22-10 32-15m82-12c15-3 28 0 37 6"
              fill="none" stroke="#377000" strokeWidth="3.5" />
            <path d="M107 156l-5 6m13-3-5 6m143-19-5 6m13-5-5 6"
              stroke="#669300" strokeWidth="3.4" />
            <Eye side="left" />
            <Eye side="right" />
            <g className="wind-mouth wind-mouth--gentle">
              <path d="M167 156q16 19 35-2" fill="none" stroke="#111" strokeWidth="5" />
            </g>
            <g className="wind-mouth wind-mouth--smile">
              <path d="M164 151q21 8 40-4c-4 17-22 26-35 16q-4-4-5-12Z" fill="#111" stroke="#111" strokeWidth="3" />
              <path d="M171 154q13 4 27-3l-4 5q-12 5-23 1Z" fill="#f4f4ef" />
            </g>
            <g className="wind-mouth wind-mouth--flat">
              <path d="M170 157l28-2" fill="none" stroke="#111" strokeWidth="5" />
            </g>
            <g className="wind-mouth wind-mouth--frown">
              <path d="M166 162q14-13 31-6" fill="none" stroke="#111" strokeWidth="5" />
            </g>
            <g className="wind-mouth wind-mouth--doubt">
              <path d="M167 160q15-2 30-11" fill="none" stroke="#111" strokeWidth="5" />
              <path d="M195 147l4 7" fill="none" stroke="#111" strokeWidth="3" />
            </g>
            <ellipse className="wind-mouth wind-mouth--surprised" cx="184" cy="157" rx="8" ry="10" fill="#111" />
            <g className="wind-crossed-arms" fill="none" strokeLinecap="round">
              <path d="M119 176q25 28 86 11m57-10q-24 26-83 10" stroke="#111" strokeWidth="11" />
              <path d="M126 178q27 22 79 9m49-9q-24 20-68 9" stroke="#f4f4ef" strokeWidth="4" />
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
