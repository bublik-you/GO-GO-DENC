import type { Mood } from "../data/wind";

const cloud = "M78 160C57 157 33 146 17 129C35 133 59 129 77 121C62 116 49 105 42 90C57 98 75 99 91 86C111 67 133 57 156 60C167 39 194 31 215 36C203 45 198 57 199 66C225 57 251 69 262 90C270 105 268 113 283 121C300 130 308 147 304 165C299 189 280 202 250 201C229 214 187 219 156 207C119 217 84 205 77 184C74 175 74 167 78 160Z";
const leftShoe = "M132 235C132 228 140 225 148 230L157 234C169 236 172 241 169 250C166 259 143 258 129 257C119 257 116 250 121 244C123 241 128 239 132 235Z";
const rightShoe = "M216 238C214 230 223 225 230 230L239 235C251 236 263 240 264 248C264 257 248 259 232 256C218 254 210 249 216 238Z";
const leftGlove = "M67 202C61 200 58 193 60 188C55 187 54 182 57 179C53 176 55 170 59 169C61 164 66 164 69 168L74 175C76 172 81 172 83 175C87 179 83 191 80 195C77 199 73 202 67 202Z";
const rightGlove = "M297 139C294 133 297 126 299 121C301 117 305 118 307 121L307 113C307 108 312 106 315 110C317 106 322 108 323 112C327 110 331 114 330 119C333 120 334 124 331 128C326 143 312 149 303 145C300 144 298 141 297 139Z";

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
      </g>
    </g>
  );
}

export function WindCharacter({ mood, reaction = 0, miniature = false }: {
  mood: Mood;
  reaction?: number;
  miniature?: boolean;
}) {
  return (
    <svg className="wind-illustration" viewBox="0 0 350 278" data-mood={mood}
      data-miniature={miniature || undefined} aria-hidden="true" focusable="false">
      <ellipse className="wind-ground" cx="187" cy="264" rx="103" ry="9" fill="#10110e" opacity=".45" />
      <g key={reaction} className={reaction ? "wind-jump" : undefined}>
        <g className="wind-lift" strokeLinejoin="round" strokeLinecap="round">
          <g className="wind-arm wind-arm--left">
            <path d="M105 170C79 175 82 192 71 188" className="wind-limb-edge" />
            <path d="M105 170C79 175 82 192 71 188" className="wind-limb" />
            <path d={leftGlove} className="wind-sticker-edge" />
            <path d={leftGlove} fill="#f4f4ef" stroke="#111" strokeWidth="4" />
            <path d="M65 176l5 6m-10 1 6 4" fill="none" stroke="#111" strokeWidth="2.8" />
          </g>
          <g className="wind-arm wind-arm--right">
            <path d="M267 162C290 170 308 155 311 137" className="wind-limb-edge" />
            <path d="M267 162C290 170 308 155 311 137" className="wind-limb" />
            <path d={rightGlove} className="wind-sticker-edge" />
            <path d={rightGlove} fill="#f4f4ef" stroke="#111" strokeWidth="4" />
            <path d="M307 125l4 6m5-13-1 9m7-6-2 8" fill="none" stroke="#111" strokeWidth="2.7" />
          </g>
          <path d="M153 200q-13 16-7 37m76-36q12 18 5 36" className="wind-limb-edge" />
          <path d="M153 200q-13 16-7 37m76-36q12 18 5 36" className="wind-limb" />
          <path d={leftShoe} className="wind-sticker-edge" />
          <path d={rightShoe} className="wind-sticker-edge" />
          <path d={leftShoe} fill="#eaff9e" stroke="#111" strokeWidth="4.5" />
          <path d={rightShoe} fill="#eaff9e" stroke="#111" strokeWidth="4.5" />
          <path d="M123 250q17 4 42-1m54 0q21 6 41-1m-121-10 11 1m76 0 11 2" fill="none" stroke="#111" strokeWidth="2.8" />
          <path d={cloud} className="wind-sticker-edge" />
          <path d={cloud} fill="#c8ff00" stroke="#111" strokeWidth="5" />
          <path d="M85 166C91 192 124 198 155 190C181 202 220 202 248 187C278 189 293 176 302 158C300 183 275 201 250 198C228 212 185 214 156 203C123 213 92 202 82 184C78 177 79 169 85 166Z" fill="#a1d503" />
          <path d="M37 136c22 4 43-2 54-11m-3-25c14-1 22-10 32-15m82-12c15-3 28 0 37 6"
            fill="none" stroke="#377000" strokeWidth="3.5" />
          <path d="M107 156l-5 6m13-3-5 6m143-19-5 6m13-5-5 6"
            stroke="#669300" strokeWidth="3.4" />
          <Eye side="left" />
          <Eye side="right" />
          <g className="wind-mouth wind-mouth--loyal">
            <path d="M167 156q16 19 35-2" fill="none" stroke="#111" strokeWidth="5" />
          </g>
          <g className="wind-mouth wind-mouth--friendly">
            <path d="M164 151q21 8 40-4c-4 17-22 26-35 16q-4-4-5-12Z" fill="#111" stroke="#111" strokeWidth="3" />
            <path d="M171 154q13 4 27-3l-4 5q-12 5-23 1Z" fill="#f4f4ef" />
          </g>
          <g className="wind-mouth wind-mouth--direct">
            <path d="M170 157l28-2" fill="none" stroke="#111" strokeWidth="5" />
          </g>
          <g className="wind-mouth wind-mouth--demanding">
            <path d="M166 162q14-13 31-6" fill="none" stroke="#111" strokeWidth="5" />
          </g>
          <g className="wind-mouth wind-mouth--strict">
            <path d="M167 160q15-2 30-11" fill="none" stroke="#111" strokeWidth="5" />
            <path d="M195 147l4 7" fill="none" stroke="#111" strokeWidth="3" />
          </g>
        </g>
      </g>
    </svg>
  );
}
