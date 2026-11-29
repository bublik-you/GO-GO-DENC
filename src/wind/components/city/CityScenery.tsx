import { memo } from "react";
import { cityLocations, citySize, locations } from "../../data/city";

const trees = [
  [103, 163, 1.03], [125, 179, .72], [316, 133, .88], [482, 174, 1.02], [496, 223, .67],
  [602, 151, .9], [775, 139, .69], [1149, 152, .97], [1156, 210, .74],
  [108, 469, .85], [130, 493, 1.04], [86, 581, .88], [127, 651, .99], [310, 641, .84], [342, 548, .77],
  [476, 493, .9], [482, 535, .73], [503, 652, .88],
  [603, 467, 1.06], [624, 485, .68], [766, 493, .95], [788, 524, .75], [1160, 477, 1.05], [1145, 653, .73],
] as const;

function Tree({ x, y, scale, breeze }: { x: number; y: number; scale: number; breeze: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="8" cy="3" rx="22" ry="9" fill="#778d65" opacity=".25" />
      <path d="M-2 3v-27h6V3" fill="#827251" stroke="#576647" strokeWidth="1.4" />
      <g className="city-tree-crown" data-breeze={breeze || undefined} stroke="#608354" strokeWidth="1.5">
        <path d="M-17-21C-31-30-19-49-8-49C-2-68 21-63 23-46C40-36 27-21 13-19C5-15-8-16-17-21Z" fill="#82a86e" />
        <path d="M-15-29c-5-8 5-15 12-16 5-12 17-10 21-2" fill="none" stroke="#b4c990" strokeWidth="4" strokeLinecap="round" />
      </g>
    </g>
  );
}

function Lamp({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#52634d" strokeWidth="2.5" strokeLinecap="round">
      <path d="M0 0v-32q0-7 8-7h5" fill="none" />
      <path d="M8-39h9l-2 8H9Z" fill="#fff0a5" />
    </g>
  );
}

function Bench({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="#695a3f" strokeWidth="2" strokeLinejoin="round">
      <path d="M-17-3v7m28-8v7" />
      <path d="M-20-14h26l9-4H-11Z" fill="#cca975" />
      <path d="M-20-14v9H7l8-4v-9l-9 4Z" fill="#ba915e" />
    </g>
  );
}

export const CityScenery = memo(function CityScenery() {
  return (
    <>
      <defs>
        <pattern id="city-lawn-pattern" width="28" height="28" patternUnits="userSpaceOnUse">
          <path d="M6 20l3-4m13-11 3 2" stroke="#9bb483" strokeOpacity=".25" strokeWidth="1.5" strokeLinecap="round" />
        </pattern>
        <pattern id="city-pavers" width="22" height="14" patternUnits="userSpaceOnUse">
          <path d="M0 0h22M0 7h22M6 0v7m11 0v7" stroke="#9da38b" strokeOpacity=".33" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={citySize.width} height={citySize.height} rx="26" fill="#dce9ca" />
      <path d="M0 170Q154 84 324 104T702 34Q932-20 1240 58V0H0ZM0 697q175-45 303-16t562 28q203 25 375-38v99H0Z"
        fill="#cdddb5" />
      <path d="M25 122q66-89 260-81m673 1q117 4 208 56M40 717q108-38 208-22m733 38q136-7 230-43"
        fill="none" stroke="#a7bd8b" strokeDasharray="3 8" strokeWidth="2.5" strokeLinecap="round" />
      <rect width={citySize.width} height={citySize.height} fill="url(#city-lawn-pattern)" />
      <g fill="#edf1da" stroke="#becda8" strokeWidth="2">
        <rect x="66" y="107" width="461" height="251" rx="25" />
        <rect x="598" y="107" width="575" height="251" rx="25" />
        <rect x="66" y="426" width="461" height="276" rx="24" />
        <rect x="598" y="426" width="575" height="276" rx="24" />
      </g>
      <g fill="#d6e4bd" opacity=".66">
        <path d="M72 322Q247 273 509 327v19q0 9-17 10H90q-18-2-18-17Z" />
        <path d="M627 334q260-75 538-18v18q0 24-26 24H620Z" />
        <path d="M77 574q237-80 431 52v55q0 16-17 16H89q-13-1-12-19Z" />
        <path d="M605 610q271-82 560 4v64q1 20-21 19H622q-17-1-17-14Z" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M-20 392H1260M562-20V790" stroke="#f9f6dd" strokeWidth="73" />
        <path d="M-20 392H1260M562-20V790" stroke="#afba9d" strokeWidth="65" />
        <path d="M-20 392H1260M562-20V790" stroke="#687969" strokeWidth="50" />
        <path d="M-20 392H526m72 0h662M562-20V354m0 75v362"
          stroke="#e1e5c5" strokeWidth="2" strokeDasharray="17 11" />
        <path d="M90 366h444v321H96m438-321h603M534 687h609M404 470h130"
          stroke="#e4dcc1" strokeWidth="12" strokeLinejoin="round" />
        {locations.map(({ id, position }) => (
          <path key={id} d={`M${position.x} ${position.y + 6} V${position.y < 400 ? 366 : 687}`}
            stroke="#e4dcc1" strokeWidth="11" />
        ))}
      </g>
      <g stroke="#f0efd0" strokeWidth="4">
        <path d="M540 358h44m-44-7h44m-44-7h44m-44 90h44m-44 7h44m-44 7h44" />
        <path d="M513 370v44m-7-44v44m-7-44v44m113-44v44m-7-44v44m-7-44v44" />
      </g>
      <g className="city-districts" fill="#5e7453" fontSize="17" fontWeight="800" letterSpacing="2">
        <text x="145" y="87">ЖИЛОЙ КВАРТАЛ</text>
        <text x="673" y="87">ДЕЛОВОЙ КВАРТАЛ</text>
        <text x="661" y="477">ОБЩЕСТВЕННЫЙ КВАРТАЛ</text>
      </g>
      <g>
        <path d="M87 539c2-24 42-41 79-27 30 11 21 38 2 45-36 15-85 6-81-18Z" fill="#9dc3b7" stroke="#759e91" strokeWidth="2.5" />
        <path d="M101 542q17-19 44-16m-27 23q15-8 34-5m-8-28q16 0 24 9" fill="none" stroke="#c8ddd0" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="406" cy="471" rx="78" ry="37" fill="#e8e2c9" stroke="#b4b494" strokeWidth="2" />
        <ellipse cx="406" cy="471" rx="76" ry="35" fill="url(#city-pavers)" />
        <ellipse cx="406" cy="471" rx="42" ry="20" fill="none" stroke="#c3c1a2" strokeWidth="2" />
        <path d="M423 463q-8-17-17-16-11 9-15 16 16 10 32 0Z" fill="#a9c887" stroke="#8aa96c" strokeWidth="2" />
        <text x="406" y="513" textAnchor="middle" fill="#55674d" fontSize="15" fontWeight="750">Центральная площадь</text>
      </g>
      {trees.map(([x, y, scale], index) => <Tree key={x + ":" + y} x={x} y={y} scale={scale} breeze={index % 4 === 0} />)}
      {[{ x: 124, y: 359 }, { x: 319, y: 358 }, { x: 473, y: 360 }, { x: 635, y: 360 },
        { x: 805, y: 359 }, { x: 1010, y: 359 }, { x: 582, y: 523 }, { x: 580, y: 652 }].map(({ x, y }) => (
        <Lamp key={x} x={x} y={y} />
      ))}
      <Bench x={152} y={579} />
      <Bench x={356} y={490} />
      <Bench x={764} y={670} />
      <g className="city-car" aria-hidden="true">
        <g transform="translate(146 384)" stroke="#4b5d4d" strokeWidth="2">
          <rect x="-26" y="-10" width="47" height="20" rx="7" fill="#e8bd76" />
          <rect x="-14" y="-8" width="22" height="16" rx="4" fill="#d4e4d1" />
          <path d="M-11 0H6m-25-7v14m32-14v14" stroke="#799181" />
          <path d="M18-5v10" stroke="#fff1b8" />
        </g>
      </g>
      <g className="city-walker" aria-hidden="true">
        <circle cx={cityLocations.habits.position.x + 48} cy="350" r="4" fill="#f4c396" />
        <path d="M456 355h9l2 10h-13Z" fill="#7c8e59" />
      </g>
      <g className="city-cloud" fill="#f5f4db" opacity=".75">
        <path d="M892 50c-8-11 3-20 14-16 8-10 23-6 27 4 10-1 14 10 8 15h-51q-6-1 2-3Z" />
        <path d="M328 57c-4-10 6-15 13-13 9-10 25-5 27 4 10 0 12 9 7 12h-50Z" />
      </g>
    </>
  );
});
