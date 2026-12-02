import assert from 'node:assert/strict';
import test from 'node:test';
import { briefing, dayWindows, focusKeys } from './interview-content.mjs';

test('three phases cover days 1 to 90 without gaps or overlaps', () => {
  assert.deepEqual(dayWindows,[[1,30],[31,60],[61,90]]);
  const days=dayWindows.flatMap(([from,to])=>Array.from({length:to-from+1},(_,i)=>from+i));
  assert.deepEqual(days,Array.from({length:90},(_,i)=>i+1));
});

test('both locales cover the same unique focus anchors, phases and evidence boundaries', () => {
  assert.equal(focusKeys.length,new Set(focusKeys).size);
  for (const [lang, copy] of Object.entries(briefing)) {
    assert.deepEqual(copy.tracks.map(track=>track.key),[...focusKeys],lang);
    assert.match(copy.boundary,lang==='id'?/bukan hasil yang sudah dicapai/:/not an account of results/);
    for(const track of copy.tracks) {
      assert.equal(track.phases.length,dayWindows.length,track.key);
      assert.equal(track.measures.length,2,track.key);
      assert.equal(track.questions.length,2,track.key);
      assert.ok(['proof','case','lab'].includes(track.demo));
      for(const phase of track.phases) assert.ok(phase.length===4&&phase.every(item=>typeof item==='string'&&item.trim().length>0));
    }
  }
});
