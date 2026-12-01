import assert from 'node:assert/strict';
import test from 'node:test';
import { compare, compareWithBasis, dataBases, hundredths, metrics, formatMetric, weeks } from '../assets/feedlot-metrics.mjs';

test('displayed benchmark and KPI units are derived from the same underlying synthetic rows', () => {
  assert.deepEqual(metrics(0), [120,840,700]);
  assert.deepEqual(metrics(5), [136,870,640]);
  assert.deepEqual(compare(0,5), {previous:[120,840,700], values:[136,870,640], deltas:[16,30,-60], reading:'lower'});
  assert.deepEqual(compare(5,0).deltas, [-16,-30,60]);
  assert.equal(compare(5,0).reading, 'higher');
});

test('every week pair: deltas are reversible; equal selection yields no change', () => {
  for (let a = 0; a < weeks.length; a++) {
    for (let b = 0; b < weeks.length; b++) {
      const ab = compare(a,b), ba = compare(b,a);
      assert.deepEqual(ab.values, ba.previous);
      assert.deepEqual(ab.deltas.map(v => v === 0 ? 0 : -v), ba.deltas);
      if (a === b) { assert.equal(ab.reading,'equal'); assert.deepEqual(ab.deltas,[0,0,0]); }
    }
  }
});

test('delta is based on exact ratios before formatting; rounding is symmetric', () => {
  assert.deepEqual(compare(1,2).deltas, [-6,-31,9]);
  assert.equal(metrics(2)[2] - metrics(1)[2], 8);
  assert.equal(hundredths(1,200), 1);
  assert.equal(hundredths(-1,200), -1);
  assert.equal(hundredths(-1,201), 0);
  assert.equal(hundredths(Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER),100);
  assert.throws(() => hundredths(Number.MAX_SAFE_INTEGER,1),RangeError);
});

test('reject non-numeric and out-of-range input and show localized signed values', () => {
  for (const index of [NaN, Infinity, -1, 6, 1.2, undefined, '1']) assert.throws(() => metrics(index),RangeError);
  for (const divisor of [0, -1, '3', Infinity, NaN, 0.5]) assert.throws(() => hundredths(30,divisor),RangeError);
  assert.equal(formatMetric(16,'id',true),'+0,16');
  assert.equal(formatMetric(16,'en',true),'+0.16');
  assert.equal(formatMetric(0,'en',true),'0.00');
});

test('comparison basis masks only the affected values; missing is not zero', () => {
  const initial = compare(0,5);
  assert.deepEqual(compareWithBasis(0,5),{...initial,basis:'aligned'});
  assert.deepEqual(compareWithBasis(0,5,'weighing'),{...initial,deltas:[null,30,null],basis:'weighing',reading:'basisWeighing'});
  assert.deepEqual(compareWithBasis(0,5,'dry-matter'),{...initial,values:[136,null,null],deltas:[16,null,null],basis:'dry-matter',reading:'basisMissing'});
  for (const basis of dataBases) for (let i=0; i<weeks.length; i++) {
    assert.deepEqual(compareWithBasis(i,i,basis),{...compare(i,i),basis:'same'});
  }
  assert.deepEqual(compareWithBasis(5,0,'weighing').deltas,[null,-30,null]);
  assert.throws(() => compareWithBasis(0,5,'unknown'),RangeError);
  assert.throws(() => compareWithBasis(0,6,'dry-matter'),RangeError);
});
