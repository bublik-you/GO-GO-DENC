import { useMemo } from "react";
import type { LearningProgress, Lesson } from "../../wind/data/lessons";
import { activityNames, scenarioById, topicNames } from "../catalog";
import { taskStages, taskStatus } from "../taskState.mjs";
import type { CurriculumTopic, Difficulty, Exercise } from "../types";
import { AnimatedTaskCard } from "./tasks/AnimatedTaskCard";
import { TaskList, useTaskLaunch, type TaskListItem } from "./tasks/TaskList";

type LegacyTask = { lesson: Lesson; topic: CurriculumTopic; onStart: (lesson: Lesson) => void };

function exerciseCard(exercise: Exercise, progress: LearningProgress, complete: boolean) {
  const { id, title, situation, topic, difficulty, reward, activity, skill } = exercise;
  const draft = progress.drafts[id];
  return {
    id, title, topic, difficulty, reward, description: situation, topicLabel: topicNames[topic],
    status: taskStatus(complete, draft !== undefined || Boolean(progress.training.results[id]?.attempts)),
    steps: taskStages(activity, draft, complete, activity.kind === "story" ? scenarioById.get(activity.scenario) : undefined),
    search: `${title} ${skill} ${activityNames[activity.kind]}`,
  };
}

export function ProgramList({ items, progress, preferredLevel, recommendedId, legacy, motionReduced, showWind, onChoose }: {
  items: readonly Exercise[]; progress: LearningProgress; preferredLevel: Difficulty; recommendedId?: string;
  legacy?: LegacyTask; motionReduced: boolean; showWind: boolean; onChoose: (exercise: Exercise) => void;
}) {
  const completed = useMemo(() => new Set(progress.completed), [progress.completed]);
  const cards: TaskListItem[] = items.map((exercise) => ({
    ...exerciseCard(exercise, progress, completed.has(exercise.id)), onStart: () => onChoose(exercise),
  }));
  if (legacy?.lesson.exercise) {
    const { lesson, topic, onStart } = legacy;
    const status = taskStatus(completed.has(lesson.id), progress.drafts[lesson.id] !== undefined);
    cards.unshift({
      id: lesson.id, title: lesson.name, topic, description: legacy.lesson.exercise.question,
      difficulty: 1, reward: lesson.reward, status, search: lesson.name,
      accessibleAction: status === "available" ? "Начать урок" : undefined,
      onStart: () => onStart(lesson),
    });
  }

  return <TaskList cards={cards} preferredLevel={preferredLevel} recommendedId={recommendedId}
    motionReduced={motionReduced} showWind={showWind} />;
}

export function PracticeRecommendation({ exercise, progress, actionLabel, showWind, motionReduced, onChoose }: {
  exercise: Exercise; progress: LearningProgress; actionLabel: string; showWind: boolean; motionReduced: boolean; onChoose: () => void;
}) {
  const { search: _, id, ...card } = exerciseCard(exercise, progress, progress.completed.includes(exercise.id));
  const { opening, launch } = useTaskLaunch(motionReduced);
  return <AnimatedTaskCard {...card} description={exercise.skill} showWind={showWind} recommended={card.status === "available"}
    actionLabel={card.status === "in-progress" && actionLabel === "Начать урок" ? undefined : actionLabel}
    opening={opening === id} inactive={opening !== undefined} onStart={() => launch(id, onChoose)} />;
}
