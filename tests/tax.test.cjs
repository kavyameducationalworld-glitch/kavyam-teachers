const assert=require('node:assert/strict');
const {calculate:calc}=require('../tax-engine.js');
function check(x,expected){
  const result=calc(x);
  for(const [key,value] of Object.entries(expected))assert.equal(result[key],value,key+JSON.stringify(x));
  assert.equal(result.refund*result.payable,0);
}
check({basic:1275000},{standard:75000,taxable:1200000,slab:60000,rebate:60000,annual:0});
check({basic:1300000},{taxable:1225000,slab:63750,relief:38750,after:25000,cess:1000,annual:26000});
check({basic:1500000},{taxable:1425000,slab:93750,cess:3750,annual:97500});
check({basic:1800000},{taxable:1725000,slab:145000,cess:5800,annual:150800});
check({basic:2000000},{taxable:1925000,slab:185000,cess:7400,annual:192400});
check({basic:2500000},{taxable:2425000,slab:307500,cess:12300,annual:319800});
check({basic:1500000,paid:100000},{annual:97500,payable:0,refund:2500});
check({basic:1000000,da:200000,eligibleDa:200000,nps:168000},{gross:1368000,deduction:168000,taxable:1125000,annual:0});
check({},{annual:0,standard:0});
check({basic:12000},{standard:12000,annual:0});
check({basic:1000000,da:200000,eligibleDa:100000,hra:40000,nps:180000},{deduction:154000});
check({basic:1500000,paid:7500,months:6},{monthly:15000,refund:0});
check({bank:1200004},{taxable:1200000});
check({house:1200005},{taxable:1200010,annual:10});
for(const [i,slab] of [0,0,20000,60000,120000,200000,300000].entries())check({other:i*400000},{slab});
for(const [other,pct] of [[5000000,0],[10000000,10],[20000000,15]]){
 const a=calc({other}),b=calc({other:other+10});
 assert.equal(a.surcharge,a.slab*pct/100);
 assert.ok(b.surchargeRelief>0);
 assert.equal(Math.round(b.after+b.surcharge-b.surchargeRelief),a.after+a.surcharge+10);
}
check({other:25000000},{surcharge:1770000});
check({other:25000000,dividend:6000000},{surcharge:1062000});
check({other:900000,short:100000,gain:100000},{rebate:30000,specialTax:20000,annual:20800});
check({other:1100000,short:110000,gain:110000},{relief:50000,annual:22880});
check({other:300000,long:225000,gain:225000},{specialTax:0});
check({other:300000,short:150000,gain:150000},{specialTax:10000});
check({other:400000,long:225000,gain:225000},{specialTax:12500});
check({gain:500000,ordinary:500000},{slab:5000,annual:0});
for(const x of [{basic:-5},{bank:NaN},{months:0},{months:13},{basic:'a'},{eligibleDa:1},{gain:5},{unsupported:true},{nps:750001},{nps:700000,otherFunds:60000},{gain:1,short:2}])assert.throws(()=>calc(x));
console.log('PASS 8 examples, slabs, relief, NPS, gains, dividend, surcharge, TDS, rounding, validation');
