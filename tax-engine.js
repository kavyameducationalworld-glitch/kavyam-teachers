// Resident salaried individuals, India. Annual inputs in whole rupees.
// Budget 2026-27 memorandum, pp.5–12; Income-tax Act 2025 §§124,156,196–198,202.
// https://www.indiabudget.gov.in/doc/memo.pdf
// https://www.incometaxindia.gov.in/income-tax-act-2025
const IncomeTax = (() => {
  const rules = {
    year:'2026-27', standard:75000, nps:14, combinedLimit:750000,
    rebateLimit:1200000, rebateCap:60000, cess:4,
    bands:[[400000,0],[800000,5],[1200000,10],[1600000,15],[2000000,20],[2400000,25],[Infinity,30]],
    surcharge:[[5000000,10],[10000000,15],[20000000,25]], cap:15,
    short:20, long:12.5, longThreshold:125000,
    maxInput:99999999999
  };
  const keys='basic da hra ta bonus bank house gain other nps paid eligibleDa otherFunds dividend short long ordinary'.split(' ');
  // Keep income in paise, tax in 1/1000 rupee, surcharge in 1/100000
  // and cess in 1/10000000. Only convert to Number for display.
  const rate=(amount,pct)=>BigInt(amount)*BigInt(pct*10);
  const min=(a,b)=>a<b?a:b;
  const positive=x=>x>0n?x:0n;
  function slabs(income){
    let start=0;
    return rules.bands.map(([end,pct])=>{
      const amount=Math.max(0,Math.min(end,income)-start);
      const row={start,end,pct,amount,tax:rate(amount,pct)};
      start=end;
      return row;
    });
  }
  const taxFor=income=>slabs(income).reduce((sum,b)=>sum+b.tax,0n);
  function calculate(data={}){
    const x={};
    for(const k of keys){
      const value=data[k]??0;
      if(!Number.isSafeInteger(value)||value<0||value>rules.maxInput)throw Error('Use non-negative whole rupees up to 11 digits.');
      x[k]=value;
    }
    const months=data.months??12;
    if(!Number.isInteger(months)||months<1||months>12)throw Error('Choose 1 to 12 months.');
    if(data.unsupported)throw Error('Unsupported gain • આ લાભ માટે અલગ કર ગણતરી જરૂરી છે.');
    if(x.short+x.long+x.ordinary!==x.gain)throw Error('Capital Gain અને નીચેના ત્રણ ભાગનો સરવાળો સરખો હોવો જોઈએ.');
    if(x.eligibleDa>x.da)throw Error('Eligible DA cannot exceed total DA.');
    if(x.dividend>x.other)throw Error('Dividend must be part of Other Taxable Income.');
    if(x.nps+x.otherFunds>rules.combinedLimit)throw Error('Combined employer contributions exceed ₹7,50,000. Perquisite and annual accretion details require separate assessment.');
    const gross=x.basic+x.da+x.hra+x.ta+x.bonus+x.nps;
    const standard=Math.min(gross,rules.standard),net=gross-standard;
    const otherTotal=x.bank+x.house+x.gain+x.other;
    const gti=net+otherTotal;
    const special=x.short+x.long;
    const deductionPaise=Math.min(x.nps*100,(x.basic+x.eligibleDa)*rules.nps,(gti-special)*100);
    const taxable=Math.floor((gti*100-deductionPaise+500)/1000)*10;
    const normal=Math.max(0,taxable-special);
    const gap=Math.max(0,rules.bands[0][0]-normal);
    if(gap && x.short && x.long && gap<special)
      throw Error('Mixed equity gains with unused basic exemption require an individual allocation. Please obtain a separate computation.');
    const shortBase=Math.max(0,x.short-gap);
    const longBase=Math.max(0,x.long-gap-rules.longThreshold);
    const specialTax=rate(shortBase,rules.short)+rate(longBase,rules.long);
    const slab=taxFor(normal),before=slab+specialTax;
    const excess=taxable-rules.rebateLimit;
    const rebate=excess<=0?min(slab,rate(rules.rebateCap,100)):0n;
    const relief=excess>0?min(slab,positive(before-rate(excess,100))):0n;
    const after=before-rebate-relief;
    function charged(total){
      const ordinary=Math.max(0,total-special);
      const ordinaryTax=taxFor(ordinary);
      const plainTax=taxFor(Math.max(0,ordinary-x.dividend));
      const band=rules.surcharge.filter(([limit,pct])=>total>limit && (pct<=rules.cap||ordinary-x.dividend>limit)).at(-1);
      const pct=band?.[1]||0;
      const extra=plainTax*BigInt(pct)+(ordinaryTax-plainTax+specialTax)*BigInt(Math.min(pct,rules.cap));
      return {extra,threshold:band?.[0],total:(ordinaryTax+specialTax)*100n+extra};
    }
    const {extra,threshold,total}=charged(taxable);
    let surchargeRelief=0n;
    if(threshold){
      const over=taxable-threshold;
      if(special>threshold && over<Number(extra)/1e5)
        throw Error('Special gains cross a surcharge threshold. A separate marginal relief assessment is required.');
      surchargeRelief=positive(total-charged(threshold).total-BigInt(over)*100000n);
    }
    const base=after*100n+extra-surchargeRelief;
    const cess=base*BigInt(rules.cess);
    const annual=Number((base*100n+cess+50000000n)/100000000n)*10;
    const payable=Math.max(0,annual-x.paid),refund=Math.max(0,x.paid-annual);
    const money=v=>Number(v)/1000;
    return {gross,standard,net,otherTotal,gti,deduction:deductionPaise/100,taxable,normal,
      slab:money(slab),specialTax:money(specialTax),before:money(before),rebate:money(rebate),
      relief:money(relief),after:money(after),surcharge:Number(extra)/1e5,surchargeRelief:Number(surchargeRelief)/1e5,
      cess:Number(cess)/1e7,annual,paid:x.paid,payable,refund,average:annual/12,monthly:payable/months,
      income:gross+otherTotal,shortBase,longBase,bands:slabs(normal).map(b=>({...b,tax:money(b.tax)}))};
  }
  return {calculate,rules};
})();
if(typeof module!=='undefined')module.exports=IncomeTax;
