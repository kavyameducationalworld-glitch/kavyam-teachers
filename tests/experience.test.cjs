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
