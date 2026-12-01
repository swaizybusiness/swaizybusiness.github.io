import assert from 'node:assert/strict';
import test from 'node:test';
import { BASE_PLAN, PRESETS, LIMITS, CHECKS, validateDraft, readPlan, changesBetween, newSession, commitRevision, toggleCheck, inspectSession, roomView } from '../assets/feed-arrival.mjs';
import { proofroom } from './proofroom-copy.mjs';

test('H−1 is a calendar day, including New Year, leap day, month-end and range edges', () => {
  const pairs = [['2027-01-01','2026-12-31'],['2027-01-02','2027-01-01'],['2024-03-01','2024-02-29'],['2025-03-01','2025-02-28'],['2027-05-01','2027-04-30'],['2000-01-01','1999-12-31'],['2099-12-31','2099-12-30']];
  for (const [arrival, expected] of pairs) assert.equal(readPlan({...BASE_PLAN,arrival}).production,expected,arrival);
  assert.equal(changesBetween(BASE_PLAN,PRESETS.delay).days,1);
  assert.equal(changesBetween(BASE_PLAN,PRESETS.advance).days,-1);
});

test('integer bags and weights preserve product-level changes even when the total does not move', () => {
  assert.deepEqual(changesBetween(BASE_PLAN,PRESETS.mix),{days:0,grower:-30,finisher:30,bags:0,kg:0,composition:true});
  const load = readPlan(PRESETS.mix);
  assert.equal(load.bags,450); assert.equal(load.kg,18000);
  assert.equal(load.growerKg,10800); assert.equal(load.finisherKg,7200);
  assert.equal(load.loadType,'mixed');
  assert.equal(load.capacityDelta,2000);
  assert.equal(readPlan({...BASE_PLAN,grower:0}).loadType,'single');
});

test('empty, exactly on limit, one bag above, and maximum inputs are distinct', () => {
  const load = (g,f) => readPlan({...BASE_PLAN,grower:g,finisher:f});
  assert.equal(load(0,0).loadGate,'empty');
  assert.equal(load(499,1).loadGate,'atLimit');
  assert.equal(load(499,1).kg,LIMITS.demoLimitKg);
  assert.equal(load(500,1).loadGate,'over');
  assert.equal(load(500,1).capacityDelta,-40);
  assert.equal(load(999,999).kg,79_920);
  assert.throws(() => load(1000,1),RangeError);
});

test('invalid inputs are rejected instead of normalizing dates or turning blanks into zero', () => {
  const raw = {arrival:'2027-01-02',grower:'0',finisher:'150'};
  assert.deepEqual(validateDraft(raw).plan,{arrival:raw.arrival,grower:0,finisher:150});
  for (const arrival of ['2027-02-29','2027-02-30','2027-13-01','1999-12-31','2100-01-01','2027-1-1','2027-01-02T00:00:00+07:00',null]) {
    assert.equal(validateDraft({...raw,arrival}).errors.arrival,'dateInvalid',String(arrival));
  }
  for (const grower of ['1.5','2e2','001','-1','-0','1000',' 200','Infinity',0]) {
    assert.equal(validateDraft({...raw,grower}).errors.grower,'bagInvalid',String(grower));
  }
  assert.deepEqual(validateDraft({arrival:'',grower:'',finisher:'999'}),{plan:null,errors:{arrival:'dateMissing',grower:'bagMissing'}});
});

test('confirmations belong to an immutable revision, and hold conditions cannot be overridden', () => {
  const start = newSession();
  assert.equal(inspectSession(start).status,'pending');
  let checked = CHECKS.reduce((state,key) => toggleCheck(state,key,true),start);
  assert.equal(inspectSession(checked).status,'ready');
  assert.equal(commitRevision(checked,PRESETS.delay),checked);
  assert.equal(inspectSession(toggleCheck(checked,'load',false)).status,'pending');
  assert.throws(() => toggleCheck(checked,'unknown',true),RangeError);
  const edited = commitRevision(checked,PRESETS.mix,'mix');
  assert.equal(edited.current.revision,3);
  assert.deepEqual(inspectSession(edited).checks,[]);
  assert.equal(inspectSession(commitRevision(edited,PRESETS.delay)).status,'pending');
  const over = commitRevision(checked,PRESETS.overload,'overload');
  const empty = commitRevision(checked,{...BASE_PLAN,grower:0,finisher:0});
  assert.equal(inspectSession(over).status,'holdOver');
  assert.equal(inspectSession(empty).status,'holdEmpty');
  for (const blocked of [over,empty]) assert.equal(CHECKS.reduce((state,key) => toggleCheck(state,key,true),blocked),blocked);
});

test('revision list is bounded and the localized memo shows current status and edits', () => {
  let state = newSession();
  for (let i = 0; i < 16; i++) state = commitRevision(state,i%2 ? PRESETS.mix : PRESETS.overload);
  assert.equal(state.current.revision,18);
  assert.equal(state.history.length,7);
  assert.equal(state.history[0].revision,11);
  const {view} = roomView(state,'id',proofroom.id);
  assert.equal(view.deltaGrowerKg,'-1.200 kg');
  assert.equal(view.deltaFinisherKg,'+1.200 kg');
  assert.equal(view.deltaTotal,'0');
  assert.match(view.memo,/SIMULASI · BUKAN ORDER NYATA/);
  assert.match(view.memo,/R18 \| Menunggu konfirmasi/);
  assert.match(view.memo,/450 karung \/ 18\.000 kg/);
  const cert = roomView(commitRevision(state,PRESETS.overload),'en',proofroom.en);
  assert.match(cert.view.memo,/Hold · over example limit/);
  assert.match(cert.view.memo,/Over the example limit by 800 kg/);
});
