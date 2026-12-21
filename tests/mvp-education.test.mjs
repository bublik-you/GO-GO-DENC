import test from "node:test";
import assert from "node:assert/strict";
import { allocation, equilibrium, growth, loan, purchasingPower } from "../src/wind/course/modelMath.mjs";
import { mastery, masteryLabel, readSkills, recordSkill } from "../src/wind/course/skillProgress.mjs";
import { canOpenSimulator, lessonIds, practiceIds, root, unlockReason } from "../src/wind/course/route.mjs";

const day = 86_400_000;
const t = Date.UTC(2026,11,18);
const attempt = (task, extra={})=>({task, correct:true, at:t, format:"number", difficulty:1, hint:false, review:false, ...extra});

test("model calculations handle zero rates, compounding, budget shortfall and linear equilibrium",()=>{
  assert.deepEqual(allocation(3000,600,400,0,500), {remaining:2000,reaches:false,share:400/3000*100});
  assert.equal(allocation(500,400,100,150,100).remaining,-150);
  assert.deepEqual(purchasingPower(100,10,2),{futureCost:121,real:82.64});
  assert.deepEqual(purchasingPower(3000,0,5),{futureCost:3000,real:3000});
  assert.equal(growth(1000,100,0,2).balance,3400);
  assert.equal(growth(1000,0,12,1).balance,1126.83);
  assert.equal(growth(1000,100,12,1).principal,2200);
  assert.deepEqual(loan(12000,0,12,100),{first:1000,last:1000,total:12100,excess:100});
  assert.deepEqual(loan(12000,12,12,100,"declining"),{first:1120,last:1010,total:12880,excess:880});
  assert.equal(loan(100000,12,12).total,106618.55);
  assert.deepEqual(equilibrium(160,40),{price:30,quantity:100});
});

test("the course opens paths with prerequisites, branches and existing entitlements",()=>{
  assert.equal(practiceIds.length,25);
  assert.equal(lessonIds.length,145);
  assert.equal(unlockReason([],root,false),"");
  assert.match(unlockReason([],"habits-1",false),/вводный/);
  assert.equal(unlockReason([root],"habits-1",false),"");
  assert.match(unlockReason([root],"economy-2",false),/Premium/);
  assert.match(unlockReason([root],"economy-3",true),/навыков/);
  assert.equal(unlockReason([root,"budget-2"],"economy-3",true),"");
  assert.equal(unlockReason([root,"economy-2"],"economy-3",true),"");
  assert.equal(canOpenSimulator(0,false),true);
  assert.equal(canOpenSimulator(1,false),false);
  assert.equal(canOpenSimulator(2,true),true);
  assert.equal(canOpenSimulator(-1,true),false);
});

test("WIND RECALL waits for the scheduled interval and lasts up to ninety days",()=>{
  let skills=recordSkill({},root,attempt("study"));
  assert.equal(skills[root].due,t+day);
  skills=recordSkill(skills,root,attempt("early",{at:t+100,review:true}));
  assert.equal(skills[root].due,t+day);
  for(const [index,interval] of [1,3,7,14,30,60,90,90].entries()){
    const at=skills[root].due;
    skills=recordSkill(skills,root,attempt("review-"+index,{at,review:true}));
    assert.equal(skills[root].due,at+day*interval);
    assert.equal(skills[root].lastReview,at);
  }
  const score=mastery(skills[root]);
  assert.ok(score>=90);
  assert.equal(masteryLabel(score),"Устойчивый навык");
  assert.equal(mastery(skills[root]),score);
  const at=skills[root].due+5*day;
  skills=recordSkill(skills,root,attempt("retry",{at,review:true,correct:false}));
  assert.equal(skills[root].due,at);
  assert.equal(skills[root].repair,true);
  skills=recordSkill(skills,root,attempt("retry",{at:at+1,review:true}));
  assert.ok(skills[root].due<=at+1);
  skills=recordSkill(skills,root,attempt("new-example",{at:at+2,review:true}));
  assert.ok(skills[root].due>at+2);
});

test("WIND ADAPT is specific to the skill, and repeated or hinted answers provide limited evidence",()=>{
  let skills={};
  for(let i=0;i<5;i++)skills=recordSkill(skills,root,attempt("same"));
  assert.ok(mastery(skills[root])<=24);
  assert.equal(skills[root].difficulty,1);
  skills=recordSkill(skills,root,attempt("second"));
  skills=recordSkill(skills,root,attempt("third"));
  assert.equal(skills[root].difficulty,2);
  assert.equal(skills[root].completed.length,3);
  assert.equal(skills["savings-1"],undefined);
  skills=recordSkill(skills,root,attempt("fourth",{hint:true,difficulty:2,review:true}));
  assert.equal(skills[root].due,t);
  assert.equal(skills[root].hints,1);
  skills=recordSkill(skills,root,attempt("fourth",{correct:false,difficulty:2}));
  skills=recordSkill(skills,root,attempt("fifth",{correct:false,difficulty:2}));
  assert.equal(skills[root].difficulty,1);
  assert.deepEqual(readSkills(null),{});
  assert.equal(readSkills(skills)[root].attempts,10);
  assert.deepEqual(readSkills({ "unknown":skills[root] }),{});
});

test("classification and ordering validate duplicate categories and distinct steps",async()=>{
  const { applyExerciseTemplate, interactionFor } = await import("../src/wind/course/practiceTemplates.mjs");
  const { gradeTask,readTaskDraft } = await import("../src/wind-knowledge/taskState.mjs");
  const { readFileSync }=await import("node:fs");
  const security=JSON.parse(readFileSync(new URL("../src/wind-knowledge/data/exercises/security.json",import.meta.url),"utf8"));
  for (const [id,interaction] of [["security-signs-cards","sort"],["security-contact-order","sequence"]]){
    const exercise=applyExerciseTemplate(security.find(item=>item.id===id)??{id});
    assert.equal(interactionFor(id),interaction);
    const answers=exercise.activity.pairs.map(row=>row.meaning);
    assert.equal(gradeTask(exercise.activity,readTaskDraft(exercise.activity,answers)),true);
    assert.equal(gradeTask(exercise.activity,[...answers].reverse()),false);
    assert.equal(gradeTask(exercise.activity,answers.slice(0,1)),null);
  }
});
