import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gradeTask,readTaskDraft } from "../src/wind-knowledge/taskState.mjs";
import { calculate } from "../src/wind-knowledge/finance.mjs";
import { unlockReason,groupOf,lessonIds,practiceIds } from "../src/wind/course/route.mjs";
import { recordSkill,readSkills,mastery } from "../src/wind/course/skillProgress.mjs";

const json = path=>JSON.parse(readFileSync(new URL("../"+path,import.meta.url),"utf8"));
const current=json("src/wind/course/library/approved.json");
const sources=new Map([...json("src/wind-knowledge/data/sources.json"),...current.sources].map(source=>[source.id,source]));
const byId=new Map(current.lessons.map(lesson=>[lesson.id,lesson]));
const normalize=s=>s.toLocaleLowerCase("ru").replace(/[^а-яa-z0-9]/gu,"");

test("the approved curriculum preserves the imported identifiers, prerequisites and source links",()=>{
  const expectedLessonIds=Array.from({length:120},(_,index)=>"wind_"+String(index+1).padStart(3,"0"));
  const exerciseIds=id=>[id+"_e1",id+"_e2",id+"_e3"];
  assert.deepEqual(current.lessons.map(({id})=>id),expectedLessonIds);
  assert.deepEqual(current.exercises.map(({id})=>id),expectedLessonIds.flatMap(exerciseIds));
  assert.equal(current.groups.length,12);
  assert.deepEqual(current.groups.flatMap(group=>group.ids),expectedLessonIds);
  for(const group of current.groups){
    assert.equal(group.ids.length,10);
    for(const [index,id] of group.ids.entries()){
      const lesson=byId.get(id);
      assert.equal(lesson.group,group.id,id);
      assert.deepEqual(lesson.tasks,exerciseIds(id),id);
      assert.ok(lesson.sources.length&&lesson.sources.every(id=>sources.has(id)),id);
      assert.deepEqual(lesson.prerequisites,index===0?[]:[group.ids[index-1]],id);
    }
  }
  for(const source of current.sources){
    assert.match(source.url,/^https:\/\//);
    assert.notEqual(new URL(source.url).pathname,"/");
    assert.equal(source.status,"reviewed_reference");
  }
  assert.equal(lessonIds.length,145);
  assert.equal(practiceIds.length,25);
});

test("every task is unique, has a deterministic correct answer and rejects an incorrect answer",()=>{
  const expectedCalculations={
    wind_005_e2:2,wind_021_e2:3000,wind_022_e2:2000,wind_023_e2:3000,
    wind_025_e2:500,wind_040_e2:12100,wind_062_e2:2200,wind_070_e2:25,
    wind_089_e2:300,wind_097_e2:400,wind_109_e2:15000,wind_111_e2:10000,
    wind_114_e2:6000,wind_115_e2:6000,wind_116_e2:20,wind_119_e2:170,
  };
  assert.deepEqual(Object.fromEntries(current.exercises.filter(task=>task.activity.kind==="calculator")
    .map(task=>[task.id,task.activity.expected])),expectedCalculations);
  const statements=new Set();
  for(const exercise of current.exercises){
    const signature=normalize(exercise.prompt+exercise.situation);
    assert.ok(!statements.has(signature),exercise.id);
    statements.add(signature);
    const lesson=byId.get(exercise.skill);
    assert.ok(lesson?.tasks.includes(exercise.id),exercise.id);
    assert.deepEqual(exercise.sources,lesson.sources);
    const activity=exercise.activity;
    if(activity.kind==="calculator"){
      assert.equal(calculate(activity.operation,activity.inputs.map(({value})=>value)),activity.expected,exercise.id);
      assert.equal(gradeTask(activity,readTaskDraft(activity,String(activity.expected))),true,exercise.id);
      assert.equal(gradeTask(activity,String(activity.expected+.01)),false,exercise.id);
    }else{
      assert.ok(activity.options[activity.correct],exercise.id);
      assert.equal(new Set(activity.options.map(normalize)).size,activity.options.length);
      assert.equal(gradeTask(activity,readTaskDraft(activity,activity.correct)),true,exercise.id);
      assert.equal(gradeTask(activity,1-activity.correct),false,exercise.id);
    }
    assert.equal(gradeTask(activity,undefined),null,exercise.id);
  }
  for(const lesson of current.lessons){
    const total=current.exercises.filter(task=>lesson.tasks.includes(task.id)).reduce((sum,task)=>sum+task.reward,0);
    assert.equal(total,30,lesson.id);
  }
});

test("all twelve imported tracks are reachable as guests and existing Premium rules and skills still work",()=>{
  const done=[];
  for(const lesson of current.lessons){
    assert.equal(unlockReason(done,lesson.id,false),"",lesson.id);
    assert.equal(groupOf(lesson.id),lesson.group,lesson.id);
    done.push(lesson.id);
  }
  assert.match(unlockReason([],"wind_120",false),/Провер|Кассовый|Юнит/);
  assert.match(unlockReason(["budget-1"],"budget-2",false),/Premium/);
  assert.equal(unlockReason(["budget-1"],"budget-2",true),"");
  let skills={};
  for(const id of ["budget-1","wind_001"]) skills=recordSkill(skills,id,{task:id+"-example",correct:true,
    at:1000,format:"choice",difficulty:1,review:false,hint:false});
  assert.equal(Object.keys(readSkills(skills)).length,2);
  assert.ok(mastery(skills.wind_001)>0);
});
