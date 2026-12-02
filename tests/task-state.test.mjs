import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gradeTask, readTaskDraft, sortTaskCards, taskStages, taskStatus } from "../src/wind-knowledge/taskState.mjs";

test("completed, begun, available and future tasks keep the correct status and priority", () => {
  assert.equal(taskStatus(true, true), "complete");
  assert.equal(taskStatus(false, true), "in-progress");
  assert.equal(taskStatus(false, false), "available");
  assert.equal(taskStatus(false, false, true), "locked");
  const cards = [
    { id: "old", status: "complete" }, { id: "future", status: "locked" },
    { id: "new", status: "available" }, { id: "started", status: "in-progress" },
    { id: "next", status: "available", recommended: true },
  ];
  assert.deepEqual(sortTaskCards(cards).map(({ id }) => id), ["next", "started", "new", "old", "future"]);
});

test("a saved scenario resumes with the original decisions and ignores invalid restored steps", () => {
  const scenarios = JSON.parse(readFileSync(new URL("../src/wind-knowledge/data/scenarios.json", import.meta.url), "utf8"));
  const month = scenarios.find(({ id }) => id === "month");
  const activity = { kind: "story", scenario: month.id };
  const stored = JSON.parse(JSON.stringify({ choices: [0, 0, 99, 1], balance: "3200" }));
  const partial = readTaskDraft(activity, stored, month);
  assert.deepEqual(partial, { choices: [0, 0], balance: "" });
  assert.deepEqual(taskStages(activity, partial, false, month), { done: 2, total: 9 });
  assert.equal(gradeTask(activity, partial, month), null);
  const draft = readTaskDraft(activity, { choices: Array(8).fill(0), balance: "3 200" }, month);
  assert.deepEqual(taskStages(activity, draft, false, month), { done: 8, total: 9 });
  assert.equal(gradeTask(activity, draft, month), true);
  assert.equal(gradeTask(activity, { ...draft, balance: "3201" }, month), false);
  assert.deepEqual(taskStages(activity, draft, true, month), { done: 9, total: 9 });
});

test("answer drafts use the activity schema and never count as completed before checking", () => {
  const choice = { kind: "choice", options: ["А", "Б"], correct: 0 };
  assert.equal(readTaskDraft(choice, 0), 0);
  assert.equal(readTaskDraft(choice, "0"), undefined);
  assert.equal(readTaskDraft(choice, 4), undefined);
  assert.deepEqual(taskStages(choice, 0, false), { done: 0, total: 1 });
  const dialogue = { kind: "dialogue", options: ["А", "Б"], correct: 0, followUp: { options: ["В", "Г"], correct: 1 } };
  assert.deepEqual(readTaskDraft(dialogue, [0, 5]), [0, null]);
  assert.deepEqual(taskStages(dialogue, [0, null], false), { done: 1, total: 2 });
  assert.equal(gradeTask(dialogue, [0, null]), null);
  assert.equal(gradeTask(dialogue, [0, 1]), true);
  assert.equal(readTaskDraft({ kind: "calculator" }, "  "), undefined);
  assert.equal(readTaskDraft({ kind: "calculator" }, "7,8"), "7,8");
});
