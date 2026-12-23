import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { createMvpServer } from "../server/mvp.mjs";
import { createChat } from "../server/mentor.mjs";
import { budgetStep, hasSecret } from "../server/dialogue-shared.mjs";
import { financialContext } from "../server/wind-context.mjs";
import { parseDialogue } from "../server/dialogue.mjs";
import { connect } from "../server/db.mjs";
import { metrics } from "../server/mvp-admin.mjs";
import { speechSession } from "../src/wind/behavior/speech.ts";

const row = {kind:"expense",cents:10000,date:"2026-03-03",id:"a",description:"скрытая запись",category:"cafe"};
const state = {
  "denc.ledger.entry.a": JSON.stringify(row),
  "denc.ledger.batch.b": JSON.stringify([{...row,id:"b",kind:"income",category:"salary",cents:350050},
    {...row,id:"c",date:"2026-02-02",cents:4000},{...row,id:"x",date:"2026-02-31"}]),
  "denc.finance.plan":JSON.stringify({goals:[{id:"f".repeat(32),name:"тайная цель",target:50000,saved:20000}]}),
  "denc.mvp.course":JSON.stringify({done:["budget-1","unknown"],skills:{"budget-2":{history:[{correct:false},{correct:false}]}}}),
};
const dialogue = {terms:"wind-dialogue-v1",dialogueConsent:true,text:"Памаги мне с планом",style:"calm"};
const answer = {reply:"С какой цели начнём?",emotion:"encouraging",gesture:"nod",intensity:.7};

test("fixed-point distribution, month comparison and anonymized goal progress",()=>{
  const start = budgetStep("У меня осталось 15 000 рублей");
  const period = budgetStep("На две недели",start.plan);
  assert.equal(period.plan.days,14);
  assert.match(period.result,/1\s071,42/);
  assert.match(budgetStep("На аренду 3000",period.plan).result,/857,14/);
  assert.match(budgetStep("На аренду 16000",period.plan).result,/превышают/);
  assert.equal(budgetStep("осталось 150 долларов"),undefined);
  assert.equal(budgetStep("сегодня у меня осталось 1 000,55 рублей на 10 дней").plan.total,100055);
  const scope = name=>financialContext(state,name,"2026-03");
  assert.match(scope("totals"),/3\s400,5 ₽/);
  assert.match(scope("categories"),/Кафе — 100 ₽/);
  assert.match(scope("trend"),/Разница — 60 ₽/);
  assert.match(scope("goals"),/40%/);
  for (const name of ["totals","categories","trend","goals"]) assert.doesNotMatch(scope(name),/скрытая|тайная/);
  assert.throws(()=>scope("other"));
});

test("strict emotion schema, secret filter and interruptible playback port",async()=>{
  for (const text of ["пароль: guess","CVV 111","API_KEY=example","sk-testonly1234","4444 3333 2222 0000","пин-код 2233"])
    assert.equal(hasSecret(text),true,text);
  for (const patch of [{emotion:"angry"},{gesture:"run"},{intensity:3},{action:"edit"}]) {
    const data=parseDialogue(JSON.stringify({...answer,...patch}),()=>{});
    assert.equal(data.emotion,"neutral");
    assert.equal(data.gesture,"none");
  }
  assert.throws(()=>parseDialogue('{"reply":"Сумма 999"}',()=>{}));
  const svg={dataset:{},style:new Map()};
  svg.style.removeProperty=svg.style.delete;
  svg.style.setProperty=svg.style.set;
  const session=speechSession(svg,{play:(_,signal,onJaw)=>new Promise(resolve=>{
    onJaw(.8);
    signal.onabort=()=>{onJaw(1);resolve();};
  }),stop(){}});
  session.transition("listening");
  session.transition("thinking");
  const playing=session.speak([]);
  assert.equal(svg.dataset.speech,"speaking");
  session.interrupt();
  await playing;
  assert.equal(svg.dataset.speech,"interrupted");
  assert.equal(svg.style.size,0);
});

test("authenticated dialogue uses explicit consent, minimal context, isolated memory and shared quota",async t=>{
  const env = {WIND_AI_KEY:"fake-key",WIND_AI_FOLDER:"fixture",WIND_DB:":memory:",DATABASE_URL:process.env.WIND_TEST_DIALOGUE_DB};
  const calls = [];
  const chat = createChat({env,fetchApi:async (_,options)=>{
    const payload = JSON.parse(options.body);
    calls.push(payload);
    if(calls.length===5) return new Response("",{status:503});
    return new Response([{type:"response.output_text.delta",delta:JSON.stringify(answer)},
      {type:"response.completed",response:{usage:{total_tokens:17}}}].map(e=>"data: "+JSON.stringify(e)+"\n\n").join(""));
  }});
  const server=await createMvpServer({env,chat});
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  async function send(actor,route,body,status=200) {
    const r=await fetch("http://127.0.0.1:"+server.address().port+"/api/"+route,{
      method:body?"POST":"GET",headers:{"Content-Type":"application/json",...(actor && {Cookie:actor.cookie,"X-User-Id":actor.user.id})},
      body:JSON.stringify(body)});
    const result=await r.json();
    assert.equal(r.status,status,route+" "+result.error);
    return ["login","register"].includes(route)?{...result,cookie:r.headers.get("set-cookie").split(";")[0]}:result;
  }
  const register=()=>send(null,"register",{email:randomUUID()+"@example.test",password:randomUUID(),consent:true,state});
  const credentials={email:randomUUID()+"@example.test",password:randomUUID()};
  let a=await send(null,"register",{...credentials,consent:true,state});
  const b=await register();
  const ask=(patch,status)=>send(a,"wind/dialogue",{...dialogue,...patch},status);
  await send(null,"wind/dialogue",dialogue,401);
  await ask({},403);
  const grant={terms:dialogue.terms,enabled:true};
  await send(a,"wind/permission",{...grant,terms:"expired"},409);
  await send(a,"wind/permission",grant);
  await send(a,"logout",{});
  a=await send(null,"login",credentials);
  assert.equal((await send(a,"wind/permission")).enabled,true);
  await send(b,"wind/dialogue",dialogue,403);
  await send(b,"wind/permission",grant);
  await ask({terms:"expired"},403);
  await ask({dialogueConsent:false},400);
  await ask({text:"пароль: example"},400);
  await ask({finance:{scope:"goals"}},400);
  await ask({userId:b.user.id},400);
  assert.equal(calls.length,0);
  const prefs=await send(a,"wind/memory",{action:"save",version:"",habit:1,aim:2,style:"calm"});
  assert.deepEqual(prefs.study.repeat,["Доходы и расходы"]);
  const first=await ask({memoryVersion:prefs.version,text:"У меня осталось 15 000 рублей"});
  assert.equal(first.emotion,"encouraging");
  assert.equal(first.local,true);
  assert.equal((await send(b,"wind/memory")).turns.length,0);
  await send(b,"wind/dialogue",{...dialogue,memoryVersion:first.memory.version},409);
  const second=await ask({memoryVersion:first.memory.version,text:"На две недели"});
  assert.match(second.reply,/1\s071,42/);
  assert.equal(calls.length,0);
  await ask({memoryVersion:second.memory.version,text:"Что можно улучшить?"});
  assert.match(calls[0].input,/15 000 рублей/);
  assert.doesNotMatch(calls[0].input,/тайная|скрытая|350050|example.test|Цель 1/);
  await ask({});
  await ask({memoryVersion:(await send(a,"wind/memory")).version,finance:{consent:true,scope:"goals"}});
  assert.match(calls[2].input,/40%/);
  assert.doesNotMatch(calls[2].input,/тайная|скрытая/);
  const memory=await send(a,"wind/memory");
  assert.equal(memory.turns.length,3);
  const paused=await send(a,"wind/memory",{action:"disable",version:memory.version});
  await ask({memoryVersion:paused.version},409);
  await ask({});
  assert.doesNotMatch(calls[3].input,/40%|15 000|покупаю|Управление бюджетом/);
  await send(a,"wind/memory",{action:"forget",version:paused.version});
  assert.equal((await send(a,"wind/memory")).version,"");
  await ask({},502);
  await send(a,"chat",{consent:true,task:"overview",mode:"supportive",concepts:["budget"]},429);
  await send(a,"wind/permission",{...grant,enabled:false});
  await ask({},403);
  assert.equal(calls.length,5);
  assert.deepEqual((await send(a,"session")).state,state);
  if(env.DATABASE_URL) {
    const db=await connect(env);
    const stats=await metrics(db);
    assert.ok(stats.aiErrors>=1 && stats.aiTokens>=68 && stats.aiMissingUsage>=1);
    await db.close();
  }
});

test("late replies cannot write back deleted memory",async()=>{
  const {editMemory,saveMemory,memoryFor}=await import("../server/wind-context.mjs");
  const db=await connect({WIND_DB:":memory:"});
  const account={id:randomUUID(),state:"{}"};
  try {
    await db.run(q=>q("INSERT INTO accounts (id,email,hash,consent_at,consent_version,state) VALUES (?,?,?,0,?,?)",
      account.id,"demo@example.test","test","test",account.state));
    const prefs={action:"save",version:"",habit:0,aim:1,style:"friendly"};
    const before=await editMemory(db,account,prefs);
    await editMemory(db,account,{action:"forget",version:before.version});
    const after=await editMemory(db,account,prefs);
    await assert.rejects(saveMemory(db,account,{...before,turns:[{question:"Тест",answer:"Ответ"}]}),{status:409});
    assert.deepEqual(await memoryFor(db,account),after);
  } finally {await db.close();}
});
