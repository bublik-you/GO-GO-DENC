import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { calculate, checkActivity, parseNumber, scenarioTotals } from "../src/wind-knowledge/finance.mjs";
import { companies, marketSnapshot, nextRound, portfolioStats, quotesAt, readPortfolio, rounds, startingPortfolio, trade }
  from "../src/wind-knowledge/market.mjs";

const folder = new URL("../src/wind-knowledge/data/", import.meta.url);
const json = (file) => JSON.parse(readFileSync(new URL(file, folder), "utf8"));
const exercises = readdirSync(new URL("exercises/", folder)).filter((file) => file.endsWith(".json"))
  .flatMap((file) => json(`exercises/${file}`));
const sources = json("sources.json");
const concepts = json("concepts.json");
const scenarios = json("scenarios.json");
const fincult = json("fincult.json");
const articleExercises = json("article-exercises.json");
const byId = (items) => new Map(items.map((item) => [item.id, item]));
const sourceById = byId(sources);
const conceptById = byId(concepts);
const scenarioById = byId(scenarios);
const text = (value) => typeof value === "string" && value.trim().length > 0;
const stem = (value) => value.toLowerCase().replaceAll("ё", "е").replace(/[\d\s,.₽%]+/g, " ").trim();
const difficulties = [1, 2, 3, 4, 5];

function verifyFields(row, fields) {
  for (const key of fields) assert.ok(text(row[key]), `${row.id} must have ${key}`);
}

function unique(values, name) {
  assert.equal(new Set(values).size, values.length, `${name} must be unique`);
}

function verifyLinks(row, key, index) {
  assert.ok(Array.isArray(row[key]) && row[key].length > 0, `${row.id} must have ${key}`);
  unique(row[key], `${row.id} ${key}`);
  for (const id of row[key]) assert.ok(index.has(id), `${row.id} links to missing ${id}`);
}

test("the imported Fincult index has all workbook entries and the article tasks have valid references and answers", () => {
  const topicIds = new Set(exercises.map(({ topic }) => topic));
  assert.equal(fincult.articles.length, 363);
  assert.equal(fincult.sections.length, 58);
  for (const list of [fincult.articles, fincult.sections]) {
    unique(list.map(([slug]) => slug), "Fincult links");
    for (const [slug, title, topics] of list) {
      assert.match(slug, /^[a-z0-9][a-z0-9_-]+$/);
      assert.ok(text(title));
      assert.ok(topics.length && topics.every((topic) => topicIds.has(topic)), title);
    }
  }
  assert.equal(articleExercises.length, 4);
  unique([...exercises, ...articleExercises].map(({ id }) => id), "Curriculum and article task IDs");
  for (const row of articleExercises) {
    verifyLinks(row, "concepts", conceptById);
    verifyLinks(row, "sources", sourceById);
    assert.ok(topicIds.has(row.topic));
    assert.equal(checkActivity(row.activity, row.activity.correct), true);
    assert.equal(checkActivity(row.activity, (row.activity.correct + 1) % row.activity.options.length), false);
  }
});

test("the curriculum has 250 distinct situations with the specified topic totals and all formats", () => {
  const counts = { budget: 35, habits: 40, savings: 30, banking: 25, credit: 30, investing: 40, taxes: 20, security: 30 };
  assert.equal(exercises.length, 250);
  unique(exercises.map(({ id }) => id), "IDs");
  for (const key of ["title", "skill", "situation", "prompt"]) unique(exercises.map((exercise) => stem(exercise[key])), key);
  assert.deepEqual([...new Set(exercises.map(({ activity }) => activity.kind))].sort(),
    ["allocation", "calculator", "cards", "choice", "compare", "dialogue", "error", "exchange", "market", "plan", "purchase", "story"]);
  assert.deepEqual([...new Set(exercises.map(({ difficulty }) => difficulty))].sort(), difficulties);

  for (const [topic, expected] of Object.entries(counts)) {
    const items = exercises.filter((exercise) => exercise.topic === topic);
    assert.equal(items.length, expected, topic);
    assert.deepEqual([...new Set(items.map(({ difficulty }) => difficulty))].sort(), difficulties, topic);
  }
  for (const row of exercises) {
    verifyFields(row, ["id", "title", "skill", "situation", "prompt", "explanation", "hint", "mistake"]);
    assert.match(row.id, /^[a-z][a-z0-9-]+$/);
    assert.ok(row.id.startsWith(`${row.topic}-`));
    assert.ok(Number.isSafeInteger(row.reward) && row.reward > 0, row.id);
    assert.equal(row.repeat, "spaced", row.id);
    assert.notEqual(row.skill, row.prompt, row.id);
  }
});

test("concepts and lessons use verified sources with real sections and no orphan references", () => {
  unique(sources.map(({ id }) => id), "source IDs");
  unique(sources.map(({ url }) => url), "source URLs");
  unique(concepts.map(({ id }) => id), "concept IDs");
  const referenced = new Set();
  for (const row of sources) {
    verifyFields(row, ["author", "title", "section", "url", "checkedOn"]);
    assert.equal(row.status, "verified", row.id);
    assert.equal(new URL(row.url).protocol, "https:", row.id);
    assert.match(row.checkedOn, /^\d{4}-\d\d-\d\d$/);
    assert.equal(new Date(row.checkedOn).toISOString().slice(0, 10), row.checkedOn);
    assert.ok(["official", "research", "textbook", "author"].includes(row.kind), row.id);
  }
  for (const row of concepts) {
    verifyFields(row, ["title", "summary", "detail", "use", "mistake", "example"]);
    assert.equal(row.status, "verified", row.id);
    assert.ok(difficulties.includes(row.difficulty), row.id);
    assert.ok(["concept", "behavior", "conditions", "author"].includes(row.basis), row.id);
    assert.ok(row.aliases.length > 0 && row.aliases.every(text), row.id);
    verifyLinks(row, "related", conceptById);
    assert.ok(!row.related.includes(row.id), row.id);
    verifyLinks(row, "sources", sourceById);
    row.sources.forEach((id) => referenced.add(id));
  }
  for (const row of exercises) {
    verifyLinks(row, "concepts", conceptById);
    verifyLinks(row, "sources", sourceById);
    assert.ok(row.concepts.every((id) => conceptById.get(id).sources.some((source) => row.sources.includes(source))), row.id);
  }
  assert.deepEqual(referenced, new Set(sourceById.keys()));
  assert.deepEqual(new Set(exercises.flatMap((row) => row.concepts)), new Set(conceptById.keys()));
  const inflation = conceptById.get("inflation");
  for (const id of ["purchasing", "saving", "rate", "deposit", "unitprice", "real", "shocks"]) assert.ok(inflation.related.includes(id), id);
});

function verifyOptions(row, id) {
  assert.ok(row.options.length >= 2 && row.options.every(text), id);
  unique(row.options, `${id} options`);
  assert.ok(Number.isInteger(row.correct) && row.correct >= 0 && row.correct < row.options.length, id);
}

test("every non-branching exercise has an executable passing answer and rejects an incorrect one", () => {
  for (const { activity: row, id } of exercises) {
    assert.equal(checkActivity(row, undefined), null, id);
    if (row.kind === "calculator") {
      assert.ok(row.inputs.length >= 2 && row.inputs.every(({ label, value }) => text(label) && Number.isFinite(value)), id);
      assert.ok(text(row.unit), id);
      assert.equal(calculate(row.operation, row.inputs.map(({ value }) => value)), row.expected, id);
      assert.equal(checkActivity(row, String(row.expected).replace(".", ",")), true, id);
      assert.equal(checkActivity(row, row.expected + 1), false, id);
    } else if (row.kind === "allocation" || row.kind === "plan") {
      assert.ok(Number.isSafeInteger(row.budget) && row.budget > 0, id);
      assert.ok(row.buckets.length >= 2 && row.buckets.every(({ label, min, max }) => text(label)
        && Number.isSafeInteger(min) && Number.isSafeInteger(max) && 0 <= min && min <= max), id);
      const values = row.buckets.map(({ min }) => min);
      let remainder = row.budget - values.reduce((sum, value) => sum + value, 0);
      assert.ok(remainder >= 0, id);
      for (const [index, { max }] of row.buckets.entries()) {
        const added = Math.min(remainder, max - values[index]);
        values[index] += added;
        remainder -= added;
      }
      assert.equal(remainder, 0, id);
      assert.equal(checkActivity(row, values.map(String)), true, id);
      assert.equal(checkActivity(row, [-1, ...values.slice(1)]), false, id);
    } else if (row.kind === "cards") {
      assert.ok(row.pairs.length >= 2 && row.pairs.every(({ term, meaning }) => text(term) && text(meaning)), id);
      const meanings = row.pairs.map(({ meaning }) => meaning);
      unique(meanings, `${id} meanings`);
      unique(row.pairs.map(({ term }) => term), `${id} terms`);
      assert.equal(checkActivity(row, meanings), true, id);
      assert.equal(checkActivity(row, meanings.toReversed()), false, id);
    } else if (row.kind === "dialogue") {
      verifyOptions(row, id);
      assert.ok(text(row.followUp.question), id);
      verifyOptions(row.followUp, `${id} follow-up`);
      assert.equal(checkActivity(row, [row.correct, null]), null, id);
      assert.equal(checkActivity(row, [row.correct, row.followUp.correct]), true, id);
      assert.equal(checkActivity(row, [row.correct, (row.followUp.correct + 1) % row.followUp.options.length]), false, id);
    } else if (row.kind !== "story") {
      verifyOptions(row, id);
      assert.equal(checkActivity(row, row.correct), true, id);
      assert.equal(checkActivity(row, (row.correct + 1) % row.options.length), false, id);
    }
  }
});

test("scenario branches produce different balances and the first month has all eight decisions", () => {
  const storyExercises = exercises.filter(({ activity }) => activity.kind === "story");
  assert.equal(scenarios.length, 13);
  unique(scenarios.map(({ id }) => id), "scenario IDs");
  assert.deepEqual(new Set(storyExercises.map(({ activity }) => activity.scenario)), new Set(scenarioById.keys()));
  for (const scenario of scenarios) {
    const { id, steps, start } = scenario;
    verifyFields(scenario, ["title", "description"]);
    assert.ok(Number.isSafeInteger(start) && steps.length >= 3, id);
    unique(steps.map(({ title }) => title), `${id} steps`);
    let choices = [[]];
    for (const step of steps) {
      verifyFields({ ...step, id }, ["title", "question"]);
      assert.ok(step.choices.length >= 2, id);
      unique(step.choices.map(({ label }) => label), `${id} options`);
      for (const option of step.choices) {
        verifyFields({ ...option, id }, ["label", "effect"]);
        assert.ok(Number.isSafeInteger(option.cash) && Number.isSafeInteger(option.reserve), id);
      }
      choices = choices.flatMap((path) => step.choices.map((_, index) => [...path, index]));
    }
    const outcomes = choices.map((path) => scenarioTotals(scenario, path));
    assert.ok(new Set(outcomes.map(({ cash }) => cash)).size > 1, id);
    assert.ok(outcomes.every(({ cash, reserve }) => Number.isSafeInteger(cash) && Number.isSafeInteger(reserve) && reserve >= 0), id);
  }
  const month = scenarioById.get("month");
  assert.equal(month.steps.length, 8);
  assert.deepEqual(scenarioTotals(month, Array(8).fill(0)), { cash: 3200, reserve: 3200 });
  assert.deepEqual(scenarioTotals(month, Array(8).fill(1)), { cash: 6820, reserve: 1250 });
});

test("numeric input supports local decimal and grouping characters and rejects invalid values", () => {
  assert.equal(parseNumber("1 234,50"), 1234.5);
  assert.equal(parseNumber("−2,78"), -2.78);
  for (const value of ["", " ", "12 ₽", "1e308", "1.2.3", "21 00", "Infinity", true, NaN, Infinity]) assert.equal(parseNumber(value), null);
  assert.equal(calculate("real-return", [5, 8]), -2.78);
  assert.equal(calculate("compound", [2000, 5, 3]), 2315.25);
});

test("the virtual market separates demand, sales, revenue and profit", () => {
  assert.deepEqual(marketSnapshot(40, 0, 25), { demand: 74, supply: 54, sold: 54, revenue: 2160, profit: 720 });
  const higherDemand = marketSnapshot(40, 35, 25);
  assert.ok(higherDemand.demand > 74);
  assert.equal(higherDemand.sold, 54);
  const higherCost = marketSnapshot(40, 0, 42);
  assert.ok(higherCost.profit < 0);
  assert.ok(higherCost.supply < 54);
});

test("exchange events change quotes and company performance according to the displayed rules", () => {
  assert.equal(companies.length, 5);
  assert.equal(new Set(companies.map(({ sector }) => sector)).size, 5);
  for (const [step] of rounds.entries()) {
    assert.equal(quotesAt(step).length, 6);
    assert.ok(quotesAt(step).every(({ price, payout }) => price > 0 && payout >= 0));
  }
  const quote = (step, id) => quotesAt(step).find((row) => row.id === id);
  assert.ok(quote(1, "trail").costs > quote(0, "trail").costs);
  assert.ok(quote(1, "trail").profit < quote(0, "trail").profit);
  assert.ok(quote(2, "shelf").revenue > quote(0, "shelf").revenue);
  assert.ok(quote(3, "bond").price < quote(2, "bond").price);
  assert.equal(quote(3, "bond").payout, 2);
  assert.ok(quote(5, "line").profit > quote(4, "line").profit);
});

test("virtual trades, payouts and persisted portfolios keep cash and positions consistent", () => {
  const initial = startingPortfolio;
  for (const [id, units, direction] of [["unknown", 1, "buy"], ["cedar", 100, "buy"], ["cedar", 1, "sell"], ["bond", -1, "buy"]]) {
    assert.equal(trade(initial, id, units, direction), initial);
  }
  const shares = trade(initial, "cedar", 2, "buy");
  assert.equal(shares.cash, 9578);
  assert.equal(shares.positions.cedar, 2);
  assert.equal(portfolioStats(shares).concentration, 100);
  const portfolio = trade(trade(shares, "trail", 1, "buy"), "bond", 1, "buy");
  assert.equal(portfolioStats(portfolio).sectors, 2);
  assert.ok(portfolioStats(portfolio).concentration < 100);
  const quarter = nextRound(portfolio);
  assert.equal(quarter.cash - portfolio.cash, quarter.payouts);
  assert.ok(quarter.payouts > 2);
  const stats = portfolioStats(quarter);
  assert.ok(stats.real < stats.nominal);
  assert.equal(stats.index, 102);
  assert.equal(trade(quarter, "cedar", 3, "sell"), quarter);
  const sold = trade(quarter, "cedar", 2, "sell");
  assert.equal(sold.positions.cedar, 0);
  assert.equal(sold.fees, 8);
  assert.deepEqual(readPortfolio(JSON.parse(JSON.stringify(quarter))), quarter);
  assert.equal(readPortfolio({ ...quarter, step: 99 }), initial);
  let final = quarter;
  for (let step = 1; step < rounds.length; step++) final = nextRound(final);
  assert.equal(final.step, rounds.length - 1);
  assert.equal(nextRound(final), final);
});
