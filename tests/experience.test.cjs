const test=require('node:test'), assert=require('node:assert/strict');
const days=require('../experience.js');
const period=(join,leave)=>({join,leave,current:!leave});
const total=(...rows)=>days(rows,'2024-03-05');
const feb=period('2024-02-01','2024-02-29');
test('empty, one day, leap year and year boundary',()=>{
  assert.equal(total(),0);
  assert.equal(total(period('2024-02-29','2024-02-29')),1);
  assert.equal(total(feb),29);
  assert.equal(total(period('2023-12-31','2024-01-01')),2);
});
test('unsorted, duplicate, nested, partial, adjacent and separate periods',()=>{
  const inner=period('2024-02-03','2024-02-04');
  const overlap=period('2024-02-27','2024-03-02');
  assert.equal(total(inner,overlap,feb,feb),31);
  assert.equal(total(inner,overlap),7);
  assert.equal(total(feb,period('2024-03-01','2024-03-02')),31);
  assert.equal(total(feb,period('2024-02-29','2024-03-02')),31);
});
test('current employment, nested jobs and deletion',()=>{
  const current=period('2024-02-20');
  assert.equal(total(current,period('2024-03-01'),feb),34);
  assert.equal(total(current),15);
  assert.equal(total(period('2024-03-05')),1);
});
test('invalid, reversed and future dates',()=>{
  for(const p of [period('2024-02-30'),period(''),period('2024-03-01','2024-02-29'),period('2024-03-06'),period('2024-03-01','2024-03-07')])
    assert.throws(()=>total(p),RangeError);
});
test('calendar summary with inclusive days, gaps, overlap and month ends',()=>{
  const parts=(...rows)=>days.parts(rows,'2025-06-20');
  assert.deepEqual(parts(),[0,0,0]);
  assert.deepEqual(parts(feb,feb),[0,1,0]);
  assert.deepEqual(parts(period('2024-01-31','2024-02-28')),[0,1,0]);
  assert.deepEqual(parts(period('2024-02-29','2025-02-27')),[1,0,0]);
  assert.deepEqual(parts(period('2001-07-01')),[23,11,20]);
  assert.deepEqual(parts(feb,period('2024-01-01','2024-01-03')),[0,1,1]);
});
