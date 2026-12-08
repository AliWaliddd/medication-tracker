const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = fs.readFileSync(path.join(__dirname,'../app.js'),'utf8').split('\nlet state, storageError')[0];
function setup() {
  const data = new Map();
  const ctx = vm.createContext({ localStorage: {getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)} });
  vm.runInContext(core,ctx);
  return { data, run: code=>vm.runInContext(code,ctx) };
}
test('18 unique entries, 10 medications, 7/6/5 meal split',()=>{
  const {run}=setup();
  assert.equal(run('TOTAL'),18);
  assert.equal(run('new Set(MEDICATIONS.map(m=>m.id)).size'),18);
  assert.equal(run('new Set(MEDICATIONS.map(m=>m.name)).size'),10);
  assert.equal(run('JSON.stringify(SCHEDULE.map(m=>m.before.length+m.after.length))'),'[7,6,5]');
});
test('Liliox only after breakfast and dinner; explicit amounts and Tritone timing',()=>{
  const {run}=setup();
  assert.equal(run('JSON.stringify(MEDICATIONS.filter(m=>m.name==="Liliox").map(m=>[m.meal,m.timing]))'),'[["Breakfast","after"],["Dinner","after"]]');
  assert.equal(run('MEDICATIONS.filter(m=>m.name==="Tritone"&&m.timing==="before").length'),3);
  assert.equal(run('MEDICATIONS.filter(m=>m.dose==="½ tablet").length'),3);
  assert.equal(run('MEDICATIONS.filter(m=>m.dose==="1 spoon"&&m.timing==="after").length'),6);
});
test('legacy data stays separate and new marks start empty',()=>{
  const {data,run}=setup();
  const legacy=JSON.stringify({'2026-12-07':{'chlorophyll-bf':'2026-12-07T10:00:00Z'}});
  data.set('meditrack-records',legacy);
  assert.equal(run('countMarks(readState().active.marks)'),0);
  assert.equal(run('legacyHistory()[0].done'),1);
  assert.equal(run('legacyHistory()[0].total'),24);
  assert.equal(data.get('meditrack-records'),legacy);
});
test('saved active day and timestamps survive calendar changes',()=>{
  const {run}=setup();
  run(`const saved=readState(new Date(2026,11,8,23,50));saved.active.marks['cipra-d']='2026-12-08T21:51:00Z';localStorage.setItem(STORAGE_KEY,JSON.stringify(saved));`);
  assert.equal(run('readState(new Date(2026,11,9,1,0)).active.date'),'2026-12-08');
  assert.equal(run('countMarks(readState(new Date(2026,11,9,1,0)).active.marks)'),1);
});
test('manual finish archives incomplete day and starts clean without mutating prior state',()=>{
  const {run}=setup();
  run(`const prior=readState(new Date(2026,11,8,23,50));prior.active.marks['cipra-d']='2026-12-08T21:51:00Z';const next=transitionDay(prior,new Date(2026,11,9,1,0));`);
  assert.equal(run('next.history[0].done'),1);
  assert.equal(run('next.history[0].total'),18);
  assert.equal(run('next.history[0].doses.filter(d=>d.takenAt===null).length'),17);
  assert.equal(run('next.active.date'),'2026-12-09');
  assert.equal(run('countMarks(next.active.marks)'),0);
  assert.equal(run('countMarks(prior.active.marks)'),1);
});
test('same-date medication days do not overwrite each other',()=>{
  const {run}=setup();
  run(`const first=readState(new Date(2026,11,8,9));const second=transitionDay(first,new Date(2026,11,8,14));const third=transitionDay(second,new Date(2026,11,8,22));`);
  assert.equal(run('third.history.length'),2);
  assert.equal(run('new Set([third.active.id,...third.history.map(h=>h.id)]).size'),3);
});

test('old Liliox lunch marks are not transferred or counted, but preserved when archived',()=>{
  const {run}=setup();
  run(`const old=readState(new Date(2026,11,8,12));old.active.marks['liliox-l']='2026-12-08T12:00:00Z';old.active.marks['cipra-bf']='2026-12-08T08:00:00Z';localStorage.setItem(STORAGE_KEY,JSON.stringify(old));const loaded=readState();const archived=transitionDay(loaded);`);
  assert.equal(run('Boolean(loaded.active.marks["liliox-bf"])'),false);
  assert.equal(run('countMarks(loaded.active.marks)'),1);
  assert.equal(run('archived.history[0].previousTimingMarks[0].takenAt'),'2026-12-08T12:00:00Z');
  assert.equal(run('archived.history[0].done'),1);
  assert.equal(run('archived.history[0].doses.find(m=>m.id==="liliox-bf").takenAt'),null);
});
