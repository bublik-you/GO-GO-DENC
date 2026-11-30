import { memo } from "react";
import { Check, Gift, LockKeyhole, Play, Trophy } from "lucide-react";
import type { CityLocation } from "../../data/city";
import type { TopicStatus } from "../../data/lessons";

const outline = "#465840";
const depth = 36;

function Upgrade({ width, height, stage, roof }: { width: number; height: number; stage: number; roof: string }) {
  if (stage === 1) return null;
  return (
    <g className="city-upgrade">
      <g transform={`translate(${-width / 2 - 8} 8)`}>
        <path d="M-11-15h22L7 1H-7Z" fill="#c28157" stroke={outline} strokeWidth="1.7" />
        <path d="M0-14q-12-11-10-19 14 0 12 15 1-16 12-16 6 14-12 20Z" fill="#83aa51" stroke={outline} strokeWidth="1.7" />
      </g>
      {stage === 3 && (
        <>
          <path d={`M${width / 2 + 19} ${-height - 17}v-33l-24 7 24 7`}
            fill="#c8ff00" stroke={outline} strokeWidth="2.4" />
          <path className="city-window-light" d={`M${-width / 2 + 6} -44h${width - 14}v15h${14 - width}Z`}
            fill="#ffe696" opacity=".3" />
          <path d={`M${-width / 2 + 9} -5h${width - 18}`} stroke={roof} strokeWidth="5" strokeLinecap="round" />
        </>
      )}
    </g>
  );
}

function Windows({ width, height, style }: Pick<CityLocation, "width" | "height" | "style">) {
  const left = -width / 2;
  const wide = style === "office" || style === "vault" || style === "tower";
  const x = left + 11;
  const top = -height + 28;
  if (wide) {
    return (
      <g stroke={outline} strokeWidth="2" fill="#9dbcb1">
        <rect x={x} y={top} width={width - 22} height="32" rx="3" />
        <path d={`M0 ${top}v32M${left * .5} ${top}v32M${-left * .5} ${top}v32`} />
        <path d={`M${x + 6} ${top + 24}l14-17m11 19 9-13m29 11 12-18m14 18 8-11`}
          fill="none" stroke="#d5e3d1" strokeWidth="2.6" />
      </g>
    );
  }
  return (
    <g stroke={outline} strokeWidth="2" fill="#b3cbbb">
      <rect x={x + 2} y="-72" width="31" height="34" rx="3" />
      <rect x={-x - 33} y="-72" width="31" height="34" rx="3" />
      <path d={`M${x + 17.5}-71v32m${-2 * x - 35} -32v32m${x + 17} -15h29m${-2 * x - 35} 0h29`} fill="none" />
    </g>
  );
}

export const CityBuildingArt = memo(function CityBuildingArt({ location, stage, mastered, highlighted, upgraded, plaques = 0 }: {
  location: CityLocation;
  stage: number;
  mastered: boolean;
  highlighted: boolean;
  upgraded: boolean;
  plaques?: number;
}) {
  const { position: { x, y }, width, height, style, walls, side, roof, icon: Icon } = location;
  const left = -width / 2;
  const right = width / 2;
  const top = -height;
  const door = style === "store" ? right - 33 : 0;
  const isHouse = style === "house";
  const isGift = style === "gift";
  const isMonument = style === "monument";

  return (
    <g transform={`translate(${x} ${y})`} data-stage={stage}
      data-highlighted={highlighted || undefined} data-upgraded={upgraded || undefined}
      data-mastered={mastered || undefined} className="city-building-art">
      <ellipse className="city-building-highlight" cx="10" cy="-10" rx={right + 52} ry="55" fill="#d4ee81" />
      <path d={`M${left - 12} 9H${right + 14}l${depth + 10}-20H${left + 18}Z`} fill="#567254" opacity=".21" />
      <g stroke={outline} strokeWidth="2.4" strokeLinejoin="round">
        <path d={`M${right} 0l${depth}-20v${top}l-${depth} 20Z`} fill={side} />
        <path d={`M${left} 0H${right}V${top}H${left}Z`} fill={walls} />
        {isHouse ? (
          <>
            <path d={`M${left - 8} ${top + 6}L0 ${top - 41}l${right + 8} 47Z`} fill={roof} />
            <path d={`M0 ${top - 41}l${depth}-20 ${right + 8} 47-${depth} 20Z`} fill={side} />
            <path d={`M${left + 3} ${top + 7}L0 ${top - 33}l${right - 3} 40`} fill="none" stroke="#edf4b5" strokeWidth="2" />
          </>
        ) : (
          <path d={`M${left - 3} ${top}H${right + 3}l${depth}-20H${left + depth - 3}Z`} fill={roof} />
        )}
      </g>
      {isGift && (
        <g stroke="#9e583f" strokeWidth="2" fill="#e89565">
          <path d={`M-10 0v${top}l${depth}-20h18l-${depth} 20V0Z`} />
          <path d="M0-70Q-40-85-29-105-16-119 0-70Q34-121 43-103 51-86 0-70Z" />
        </g>
      )}
      {isMonument && (
        <g stroke={outline} strokeWidth="2.4" fill="#d5cf86">
          <path d={`M${left - 6}-6H${right + 7}v8H${left - 6}Z`} />
          {Array.from({ length: Math.min(plaques, 3) }, (_, index) => (
            <g key={index} transform={`translate(${(index - (Math.min(plaques, 3) - 1) / 2) * 30} -53)`}>
              <rect x="-12" width="24" height="33" rx="4" />
              <path d="M-6 10H6m-12 8H3" stroke="#8b864d" strokeWidth="1.8" />
            </g>
          ))}
        </g>
      )}
      {!isGift && !isMonument && (
        <>
          <Windows width={width} height={height} style={style} />
          {style === "civic" && <path d={`M${left + 11}-83L0-99 ${right - 11}-83Zm10 11v70m26-67v60m45-60v60m24-63v70`}
            stroke="#c79475" strokeWidth="4" fill="none" strokeLinejoin="round" />}
          {style === "store" && (
            <g stroke={outline} strokeWidth="2">
              <rect x={left + 10} y="-59" width={width - 56} height="42" rx="3" fill="#a5c3b4" />
              <path d={`M${left + 15}-26l16-24m42 23 13-22`} stroke="#e2e8c2" strokeWidth="4" />
              <path d={`M${left + 2}-79H${right + 1}l8 26H${left - 8}Z`} fill="#e8b384" />
              {[0, 2, 4, 6].map((stripe) => {
                const start = left + stripe * 22 + 2;
                return <path key={stripe} d={`M${start}-78h14l1 24h-18Z`} fill={roof} stroke="none" />;
              })}
            </g>
          )}
          <path d={`M${door - 13} 0v-36h26V0Z`} fill="#667b61" stroke={outline} strokeWidth="2" />
          <path d={`M${door + 6}-14v6`} stroke="#e9dcaf" strokeWidth="2.5" strokeLinecap="round" />
          <path d={`M${door - 20} 2h40m-43 5h46`} stroke="#798670" strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {style === "tower" && (
        <g className="city-ticker">
          <rect x="-58" y={top + 12} width="116" height="51" rx="7" fill="#314d3c" stroke={outline} strokeWidth="2.4" />
          <path d={`M-50 ${top + 46}h99M-50 ${top + 32}h99M-28 ${top + 19}v35m27-35v35m27-35v35`} stroke="#5f7651" fill="none" />
          <path className="city-ticker-line" d={`M-47 ${top + 52}l21-15 16 7 15-21 19 9 22-14`}
            stroke="#c8ff00" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
      {style !== "tower" && !isGift && (
        <g transform={`translate(${isHouse ? 0 : 13} ${isHouse ? top - 5 : top - 6})`}>
          <circle r="17" fill={stage >= 2 ? "#e8fca4" : "#e8e7ba"} stroke={outline} strokeWidth="2" />
          {location.id === "budget"
            ? <text y="7.5" textAnchor="middle" fontSize="22" fontWeight="850" fill={outline}>₽</text>
            : <Icon x={-10} y={-10} width={20} height={20} stroke={outline} strokeWidth={2.25} />}
        </g>
      )}
      <Upgrade width={width} height={height} stage={stage} roof={roof} />
      {mastered && <g transform={`translate(${left - 14} ${top - 12})`}>
        <circle r="14" fill="#ffe289" stroke={outline} strokeWidth="2.5" />
        <path d="m0-8 2.5 5 5.5 1-4 4 .8 5.5L0 5l-4.8 2.5L-4 2l-4-4 5.5-1Z" fill="#946817" />
      </g>}
    </g>
  );
});

export type BuildingStatus = TopicStatus | "bonus" | "achievement";

const buildingStatuses = {
  available: { label: "Доступно", Icon: Play },
  complete: { label: "Пройдено", Icon: Check },
  locked: { label: "В разработке", Icon: LockKeyhole },
  bonus: { label: "В разработке", Icon: Gift },
  achievement: { label: "Достижения", Icon: Trophy },
};

export function CityBuildingButton({ location, status, stage, onChoose, onFocus }: {
  location: CityLocation;
  status: BuildingStatus;
  stage: number;
  onChoose: () => void;
  onFocus: () => void;
}) {
  const { position, width, height } = location;
  const { label, Icon } = buildingStatuses[status];
  const hitWidth = width + 28;
  const hitHeight = height + 58;
  return (
    <button type="button" className="city-building-button" data-building={location.id} data-stage={stage}
      data-status={status} aria-haspopup="dialog" aria-label={`${location.name}, ${label}`}
      style={{ left: position.x - hitWidth / 2, top: position.y + 13 - hitHeight, width: hitWidth, height: hitHeight }}
      onClick={onChoose} onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) onFocus(); }}>
      <span className="city-sign">
        <span className="city-sign-icon"><Icon size={15} strokeWidth={2.6} aria-hidden="true" /></span>
        <span>{location.sign}</span>
      </span>
    </button>
  );
}
