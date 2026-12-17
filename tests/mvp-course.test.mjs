import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
const json = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));

test("the course has five free and twenty Premium lessons with unique, sourced exercises", () => {
  const free = json("src/wind/course/intro.json");
  const premium = json("server/mvp-course.json");
  const all = [...free, ...premium];
  const directions = ["budget", "economy", "savings", "habits", "security"];
  const exercises = readdirSync(new URL("../src/wind-knowledge/data/exercises", import.meta.url))
    .filter(name => name.endsWith(".json"))
    .flatMap(name => json("src/wind-knowledge/data/exercises/" + name));
  const concepts = new Map(json("src/wind-knowledge/data/concepts.json").map(item => [item.id,item]));
  const sources = new Map(json("src/wind-knowledge/data/sources.json").map(item => [item.id,item]));
  const byId = new Map(exercises.map(item => [item.id,item]));
  assert.equal(free.length,5);
  assert.equal(premium.length,20);
  assert.deepEqual(all.map(item => item.id).sort(),directions.flatMap(topic => [1,2,3,4,5].map(level => topic + "-" + level)).sort());
  assert.equal(new Set(all.flatMap(({tasks})=>tasks)).size,75);
  const formats = new Set();
  for (const lesson of all) {
    assert.equal(lesson.tasks.length,3,lesson.id);
    assert.ok(lesson.title && lesson.article && lesson.example,lesson.id);
    for (const id of lesson.concepts) {
      const concept = concepts.get(id);
      assert.ok(concept?.sources.length,id);
      for (const sourceId of concept.sources) {
        const source = sources.get(sourceId);
        assert.equal(source?.status,"verified",sourceId);
        assert.match(source.checkedOn,/^\d{4}-\d{2}-\d{2}$/);
        assert.match(source.url,/^https:\/\//);
      }
    }
    for (const id of lesson.tasks) {
      assert.ok(byId.get(id)?.activity,id);
      formats.add(byId.get(id).activity.kind);
    }
  }
  assert.ok(formats.size >= 8, "At least eight formats are represented");
});
