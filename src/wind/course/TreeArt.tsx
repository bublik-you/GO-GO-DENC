import { memo } from "react";
import type { Topic } from "../mvp/model";

// The same paths draw the branches and the illuminated route to each lesson.
const branches: Record<Topic, string> = {
  budget: "M181 447C185 421 197 399 190 354",
  economy: "M190 354C188 281 146 290 87 247",
  habits: "M190 354C174 245 274 268 295 192",
  security: "M190 354C156 211 205 198 88 122",
  savings: "M190 354C205 252 126 197 228 52",
};
const leaves = [
  [25,172,-30], [65,199,-138], [99,201,-70], [89,174,-114], [34,290,153], [84,297,57],
  [137,315,212], [141,316,-100], [140,270,-77], [111,271,-146], [158,228,-109],
  [353,102,-116], [324,141,-62], [278,142,-25], [250,152,-105], [226,114,-33], [191,114,-87],
  [146,65,-105], [105,69,-150], [85,86,-70], [59,99,-142], [27,64,-53], [145,157,-86],
  [172,198,-48], [171,156,64], [202,195,-10], [223,190,-71], [266,246,15], [303,252,-47],
  [243,272,18], [263,326,-62], [295,292,-29], [346,300,30], [303,345,-40], [305,385,10],
  [327,75,-120], [295,50,-40], [172,61,-57], [75,358,-54], [35,355,-142], [72,398,174],
];
const twigs = [
  "M179 346Q167 318 127 313T51 279M159 320Q148 291 137 280M122 312Q83 321 38 289",
  "M152 286Q142 218 74 203T17 158M106 216Q81 210 83 180M116 225L98 200",
  "M171 279Q165 206 223 194T271 145M192 210Q221 195 222 177M249 183Q285 157 281 134",
  "M185 275Q191 212 142 154T109 80M134 146Q79 94 27 93M88 123Q96 84 78 46",
  "M172 193Q146 140 166 75T209 21M167 139Q128 93 112 56M165 84Q194 62 171 36",
  "M181 189Q202 97 253 87T327 44M228 96Q265 70 274 34M263 86Q315 88 330 101",
  "M207 293Q245 264 280 266T365 222M257 267Q312 297 337 252M315 260Q348 241 369 273",
  "M286 220Q306 132 345 113M313 160Q327 112 308 83M338 121Q343 97 369 88",
  "M192 398Q238 339 271 335T363 307M250 342Q276 299 308 295M290 329Q345 328 364 363",
];

export const TreeArt = memo(function TreeArt({ unlocked, active, complete }: {
  unlocked: boolean; active: Topic; complete: string;
}) {
  return (
    <svg className="course-art" aria-hidden="true" viewBox="0 0 380 420" preserveAspectRatio="none">
      <defs>
        <radialGradient id="canopy">
          <stop stopColor="#648448" stopOpacity=".64" /><stop offset="1" stopColor="#154333" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#b6d665"/><stop offset="1" stopColor="#34794a"/>
        </linearGradient>
        <linearGradient id="trunk">
          <stop stopColor="#0d231f"/><stop offset=".6" stopColor="#3c6540"/><stop offset="1" stopColor="#0b231b"/>
        </linearGradient>
        <path id="course-leaf" d="M0 0C3-12 21-14 31 0 19 1 11 11 0 0Z" />
      </defs>
      <ellipse cx="176" cy="216" rx="247" ry="237" fill="url(#canopy)" />
      {leaves.map(([x, y], i) => <use key={i} href="#course-leaf" fill="#6aa363" opacity=".11"
        transform={`translate(${380-x} ${y-15}) rotate(${(i+8)*53}) scale(${1.7 + i%3})`} />)}
      <g fill="none" stroke="#102d25" strokeLinecap="round">
        {twigs.map((d,i)=><path key={i} d={d} strokeWidth={i%3+2}/>)}
        {Object.values(branches).map((d,i)=><path key={i} d={d} strokeWidth={i === 0 ? 34 : i+7} />)}
      </g>
      <path fill="url(#trunk)" d="M35 435Q138 397 150 374C174 335 180 309 122 281Q176 302 173 253T152 180Q165 202 171 190Q171 122 211 68Q145 198 192 276Q225 264 264 233Q203 279 209 344C206 384 233 392 353 434Z" />
      <path fill="none" stroke="#799453" opacity=".45" d="M112 406Q188 389 180 345T157 298M122 417Q196 382 185 338M292 415Q194 397 204 354M247 414Q191 395 196 362M187 266Q173 189 185 143"/>
      {leaves.map(([x,y,a],i)=><g key={i} opacity={i%3===0 ? .8 : .48}
        transform={`translate(${x} ${y}) rotate(${a}) scale(${.55+(i%6)*.12})`}>
        <use href="#course-leaf" fill="url(#leaf)" />
        <path d="M-3 2Q9-6 28-1" fill="none" stroke="#deed91" strokeWidth=".7" />
      </g>)}
      <g strokeLinecap="round" fill="none">
        {(Object.keys(branches) as Topic[]).map(topic => {
          const lit = active === topic || topic === "budget" || complete.split(" ").includes(topic);
          return <g key={topic}>
            <path d={branches[topic]} stroke={lit ? "#d6ff51" : "#bcd9bd"} strokeWidth={lit ? 2.8 : 1.7}
              opacity={lit ? .94 : unlocked ? .75 : .46} strokeDasharray={lit || unlocked ? undefined : "3 6"}
              className={lit ? "course-lit" : ""} />
            {active === topic && <path d={branches[topic]} className="course-stream" stroke="#fff" strokeWidth="4"
              pathLength="100" strokeDasharray="2 98" />}
          </g>;
        })}
      </g>
      {leaves.map(([x,y],i)=><circle key={i} fill="#eef99b" opacity={i%3 === 0 ? .77 : .38} cx={x+9} cy={y+2} r={i%5===0 ? 1.65 : .85} />)}
    </svg>
  );
});
