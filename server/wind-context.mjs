import { randomUUID } from "node:crypto";
import { aims, habits, styles } from "./dialogue-shared.mjs";
import { skillTitle, lessonIds } from "../src/wind/course/route.mjs";
import { HttpError } from "./mvp-billing.mjs";

function read(state, key) {
  try { return JSON.parse(state[key]); } catch { return null; }
}
const validLessons = new Set(lessonIds);
function learning(state) {
  const course = read(state, "denc.mvp.course");
  const done = Array.isArray(course?.done) ? course.done.filter(id => validLessons.has(id)) : [];
  const repeat = Object.entries(course?.skills ?? {}).flatMap(([id, record]) =>
    validLessons.has(id) && Array.isArray(record?.history) &&
      record.history.slice(-8).filter(h => h?.correct === false).length >= 2 ? [skillTitle(id)] : []);
  return { completed: done.slice(-3).map(skillTitle), repeat: repeat.slice(0,3) };
}

const empty = () => ({version:"", enabled:false, turns:[], habit:0, aim:0});
export async function memoryFor(db, account) {
  const [row] = await db.run(q => q("SELECT version,content FROM wind_memory WHERE account=?",account.id));
  if (!row) return empty();
  const data = JSON.parse(row.content);
  return {...data, version:row.version, ...(data.enabled && {study:learning(JSON.parse(account.state))})};
}

// Never hold a database lock while waiting for the model. A stale completion
// cannot restore forgotten turns, even if the user re-enables memory.
export async function saveMemory(db, account, {version, study, ...data}) {
  const next = randomUUID();
  const json = JSON.stringify(data);
  const [saved] = await db.run(q => version
    ? q("UPDATE wind_memory SET version=?,content=? WHERE account=? AND version=? RETURNING version",next,json,account.id,version)
    : q("INSERT INTO wind_memory(account,version,content) VALUES (?,?,?) ON CONFLICT(account) DO NOTHING RETURNING version",account.id,next,json));
  if (!saved) throw new HttpError(409,"memory_changed");
  return {...data, version:next, ...(data.enabled && {study:study ?? learning(JSON.parse(account.state))})};
}

export async function editMemory(db, account, body) {
  const saved = await memoryFor(db,account);
  if (body.version !== saved.version) throw new HttpError(409,"memory_changed");
  switch(body.action) {
    case "forget": {
      const [removed] = await db.run(q => q("DELETE FROM wind_memory WHERE account=? AND version=? RETURNING version",account.id,saved.version));
      if (saved.version && !removed) throw new HttpError(409,"memory_changed");
      return empty();
    }
    case "new":
      return saveMemory(db, account, {...saved, turns:[], plan:undefined});
    case "disable":
      return saveMemory(db, account, {...saved, enabled:false});
    case "save":
      if (typeof body.style !== "string" || !Object.hasOwn(styles,body.style)
        || !Number.isInteger(body.habit) || !habits[body.habit] || !Number.isInteger(body.aim) || !aims[body.aim])
        break;
      return saveMemory(db,account,{...saved,enabled:true,style:body.style,habit:body.habit,aim:body.aim});
  }
  throw new HttpError(400,"invalid_request");
}

const categories = {groceries:"Продукты", cafe:"Кафе", shopping:"Покупки", transport:"Транспорт",
  subscriptions:"Подписки", housing:"Жильё", health:"Здоровье", education:"Учёба", leisure:"Досуг", other:"Прочее"};
const incomes = new Set(["salary","freelance","allowance","gift","refund","income"]);
const money = cents => (cents/100).toLocaleString("ru-RU") + " ₽";
const valid = n => Number.isSafeInteger(n) && n >= 0 && n <= 99_999_999_999;

export function financialContext(state, scope, month) {
  if (scope === "goals") {
    const goals = read(state,"denc.finance.plan")?.goals;
    const items = Array.isArray(goals) ? goals.filter(g => valid(g?.target) && g.target && valid(g.saved)
      && typeof g.name === "string" && g.name.trim() && g.name.length <= 40 && /^[a-f0-9]{32}$/.test(g.id)) : [];
    return items.slice(0,5).map(({target,saved},i) =>
      "Цель " + (i+1) + " — " + money(saved) + " из " + money(target) + " (" +
      Math.floor(100 * saved / target) + "%), осталось " + money(Math.max(target-saved,0))).join("\n") || "Целей пока нет.";
  }
  if (!["totals","categories","trend"].includes(scope) || typeof month !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month))
    throw new HttpError(400,"invalid_request");
  const prior = new Date(Date.parse(month+"-01T00:00:00Z")-1).toISOString().slice(0,7);
  let income = 0, expense = 0, past = 0;
  const byCategory = new Map();
  for (const key of Object.keys(state)) {
    const batch = key.startsWith("denc.ledger.batch.");
    if (!batch && !key.startsWith("denc.ledger.entry.")) continue;
    const value = read(state,key);
    const rows = batch ? value : [value];
    if (!Array.isArray(rows)) continue;
    for (const row of rows) {
      if (!valid(row?.cents) || !row.cents || typeof row.id !== "string" || !row.id || typeof row.description !== "string"
        || (!batch && key !== "denc.ledger.entry."+row.id) || typeof row.date !== "string" || !/^\d{4}-\d\d-\d\d$/.test(row.date)
        || !Number.isFinite(Date.parse(row.date)) || new Date(row.date).toISOString().slice(0,10)!==row.date) continue;
      const current = row.date.startsWith(month);
      if (row.kind === "income" && current && incomes.has(row.category)) income += row.cents;
      if (row.kind !== "expense" || typeof row.category !== "string" || !Object.hasOwn(categories,row.category)) continue;
      if (current) {
        expense += row.cents;
        const label = categories[row.category];
        byCategory.set(label,(byCategory.get(label) ?? 0)+row.cents);
      } else if (row.date.startsWith(prior)) past += row.cents;
    }
  }
  const heading = "Все кошельки · " + month + "\n";
  if (scope === "categories") return heading + ([...byCategory].sort((a,b)=>b[1]-a[1])
    .map(([label,n])=>label+" — "+money(n)).join("\n") || "Нет записей о расходах.");
  if (scope === "trend") return heading + "Расходы по записям — " + money(expense) + ", за " + prior +
    " — " + money(past) + ". Разница — " + money(expense-past) + ". Периоды могут быть неполными.";
  return heading + "Доходы — " + money(income) + ", расходы — " + money(expense) + ", остаток за месяц — " + money(income-expense) + ".";
}
