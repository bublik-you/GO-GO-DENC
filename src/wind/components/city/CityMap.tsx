import { Focus, LocateFixed, Minus, Plus } from "lucide-react";
import { cityLocations, citySize, entrance, locations, type CityLocation, type CityLocationId } from "../../data/city";
import { getLearningSummary, getTopicProgress, type LearningProgress, type TopicId } from "../../data/lessons";
import type { ControlMode } from "../../data/wind";
import type { WindReaction } from "../../data/windReactions";
import type { useCityCamera } from "../../hooks/useCityCamera";
import { CityBuildingArt, CityBuildingButton, type BuildingStatus } from "./CityBuilding";
import { CityScenery } from "./CityScenery";
import { CityWind, type CityWalk } from "./CityWind";

export function focusPoint(location: CityLocation) {
  return { x: location.position.x + 9, y: location.position.y - location.height * .32 };
}

export function CityMap({ camera, progress, spotlight, nextTopic, guide, walk, guideLocation, guideCaption,
  motionReduced, celebration, mode, topicReaction, onChoose }: {
  camera: ReturnType<typeof useCityCamera>;
  progress: LearningProgress;
  spotlight?: CityLocationId;
  nextTopic?: TopicId;
  guide: boolean;
  walk?: CityWalk;
  guideLocation: CityLocationId | null;
  guideCaption?: string;
  motionReduced: boolean;
  celebration?: CityLocationId;
  mode: ControlMode;
  topicReaction?: WindReaction;
  onChoose: (location: CityLocation) => void;
}) {
  const buildings = locations.map((location) => {
    const learning = location.topic ? getTopicProgress(location.topic, progress) : undefined;
    const status: BuildingStatus = learning?.status ?? (location.id === "achievement" ? "achievement" : "bonus");
    return { location, status, stage: learning?.stage ?? 1, mastered: learning?.mastered ?? false };
  });
  const target = buildings.find(({ location }) => location.id === spotlight);
  const plaques = getLearningSummary(progress).achievements.length;
  const inspectingLocked = target?.status === "locked" || target?.status === "bonus";
  const curious = mode === "maximum" ? "thinking" : mode === "demanding" ? "doubtful" : "curious";

  return (
    <div className="city-map">
      <div ref={camera.viewport} className="city-viewport" tabIndex={0} role="region"
        aria-label="Карта финансового города" aria-describedby="city-map-help"
        data-zoom={camera.view.zoom.toFixed(3)} data-center-x={camera.view.x.toFixed(2)} data-center-y={camera.view.y.toFixed(2)}
        data-moving={camera.moving || undefined} {...camera.handlers}>
        <div className="city-world" style={{ transform: camera.transform, ...citySize }}>
          <svg className="city-scenery" viewBox={`0 0 ${citySize.width} ${citySize.height}`} aria-hidden="true">
            <CityScenery />
            {buildings.map(({ location, stage, mastered }) => (
              <CityBuildingArt key={location.id} location={location} stage={stage} mastered={mastered}
                highlighted={spotlight === location.id} upgraded={celebration === location.id}
                plaques={location.id === "achievement" ? plaques : 0} />
            ))}
          </svg>
          {buildings.map(({ location, stage, status }) => (
            <CityBuildingButton key={location.id} location={location} status={status} stage={stage}
              onChoose={() => onChoose(location)} onFocus={() => camera.makeVisible(focusPoint(location))} />
          ))}
          {guide && <CityWind position={entrance(guideLocation)} walk={walk} caption={guideCaption}
            emotion={celebration ? "celebrate" : inspectingLocked ? curious : topicReaction?.emotion ?? "calm"}
            effect={celebration ? "sun" : undefined}
            gesture={celebration ? undefined : topicReaction?.gesture}
            motionReduced={motionReduced} />}
        </div>
      </div>
      <div className="city-controls" role="group" aria-label="Управление картой">
        <button className="icon-button" type="button" title="Приблизить карту" aria-label="Приблизить карту"
          disabled={!camera.canZoomIn || Boolean(spotlight)} onClick={() => camera.zoom(1.23)}><Plus size={21} /></button>
        <button className="icon-button" type="button" title="Отдалить карту" aria-label="Отдалить карту"
          disabled={!camera.canZoomOut || Boolean(spotlight)} onClick={() => camera.zoom(1 / 1.23)}><Minus size={21} /></button>
        <button className="icon-button" type="button" title="Общий вид" aria-label="Общий вид"
          disabled={Boolean(spotlight)} onClick={camera.reset}><Focus size={20} /></button>
        <button className="icon-button city-locate-button" type="button" title="Найти доступное задание"
          aria-label="Найти доступное задание" disabled={!nextTopic || Boolean(spotlight)}
          onClick={() => { if (nextTopic) camera.locate(focusPoint(cityLocations[nextTopic])); }}><LocateFixed size={20} /></button>
      </div>
    </div>
  );
}
