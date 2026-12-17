import { test } from "node:test";
import assert from "node:assert/strict";
import { alternative, available, money, outcome, report, scenario } from "../src/wind/simulators/engine.ts";
import { salary } from "../src/wind/simulators/salary.ts";
import premium from "../server/simulators.json" with { type: "json" };

const [wants, goal] = premium;

test("The free simulator accounts for prerequisites and can end in a real deficit", () => {
  const run = scenario(salary, 0);
  assert.equal(available(run, [0, 0, 2, 0], 0), false);
  assert.equal(available(run, [0, 0, 1, 0], 0), true);
  assert.equal(available(run, [0, 0, 1, 0], 1), false);
  assert.equal(available(run, [1, 0, 1, 0], 1), true);
  assert.equal(available(run, [1, 0, 1, 0], 2), false);
  const deficit = [2, 2, 0, 0, 4, 0];
  const result = report(run, deficit);
  assert.equal(outcome(run, deficit).cash, -3500);
  assert.ok(result.balance.includes(money(3500)));
  assert.equal(result.balanced, false);
  const sustainable = [0, 0, 0, 1, 0, 1];
  assert.equal(outcome(run, sustainable).cash, 7100);
  assert.equal(report(run, sustainable).balanced, true);
});

test("Choosing a need instead of postponing it can actually cost less", () => {
  const run = scenario(wants, 0);
  assert.equal(available(run, [2, 1], 0), false);
  assert.equal(available(run, [2, 1], 1), true);
  const prepared = outcome(run, [0, 1, 0, 2, 1]);
  const delayed = outcome(run, [2, 1, 1, 2, 1]);
  assert.equal(prepared.cash - delayed.cash, 850);
  assert.equal(prepared.balanced, true);
  assert.equal(delayed.balanced, false);
});

test("A two-account transfer conserves funds and the same plan meets only the smaller target", () => {
  const run = scenario(goal, 0, 0);
  const path = [1, 0, 1, 2, 1];
  const result = outcome(run, path);
  assert.equal(result.cash, 4500);
  assert.equal(result.reserve, 13500);
  assert.equal(result.cash + result.reserve, 7000 - 2000 + 8000 - 1000 + 6000);
  assert.equal(result.balanced, true);
  assert.equal(outcome(scenario(goal, 0, 1), path).gap, 1500);
  assert.equal(available(run, [1, 0, 2], 0), false);
});

for (const story of [salary, wants, goal]) test(`${story.title}: every branch can be completed and its counterfactual is playable`, t => {
  assert.notDeepEqual(scenario(story, 0), scenario(story, 1));
  for (const edition of [0, 1]) for (const target of story.goals?.keys() ?? [0]) {
    const run = scenario(story, edition, target);
    let completed = 0, balanced = 0;
    function play(path, cash, reserve) {
      const current = outcome(run, path);
      assert.equal(current.cash, cash);
      assert.equal(current.reserve, reserve);
      assert.ok(reserve >= 0);
      if (run.goal) assert.ok(cash >= 0);
      const step = run.steps[path.length];
      if (!step) {
        completed++;
        const review = report(run, path);
        if (review.balanced) balanced++;
        assert.ok(review.summary.includes(run.title));
        assert.doesNotMatch(review.summary, /NaN|undefined|Infinity/);
        const variant = alternative(run, path);
        assert.ok(variant);
        assert.ok(review.other.includes(variant.choice.label));
        const other = [...path];
        other[variant.step] = run.steps[variant.step].choices.indexOf(variant.choice);
        assert.ok(other.every((n, i) => available(run, other.slice(0, i), n)));
        assert.equal(outcome(run, other).cash - cash, variant.diff);
        assert.equal(outcome(run, other).reserve - reserve, variant.saved);
        return;
      }
      const choices = step.choices.map((_, n) => n).filter(n => available(run, path, n));
      assert.ok(choices.length >= 2, `${step.title} has too few reachable choices after ${path}`);
      for (const n of choices) {
        const c = step.choices[n];
        assert.ok(c.label && c.effect && Number.isSafeInteger(c.cash) && Number.isSafeInteger(c.reserve));
        play([...path, n], cash + c.cash, reserve + c.reserve);
      }
    }
    play([], run.start, 0);
    t.diagnostic(`edition=${edition}, target=${target}, paths=${completed}, balanced=${balanced}`);
    assert.ok(balanced > 0 && balanced < completed);
  }
});
