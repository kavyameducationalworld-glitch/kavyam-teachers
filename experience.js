// Civil dates, inclusive at both ends. Never sum overlapping periods twice.
function experienceDays(rows, today) {
  function day(value) {
    if (!/^\d{4}-\d\d-\d\d$/.test(value)) throw RangeError('તારીખ પસંદ કરો.');
    const date = new Date(value+'T00:00:00Z');
    if (!Number.isFinite(+date) || date.toISOString().slice(0,10)!==value)
      throw RangeError('તારીખ તપાસો.');
    return +date/86400000;
  }
  const now=day(today);
  const periods=rows.map(row=>{
    const start=day(row.join), end=row.current?now:day(row.leave);
    if(end<start) throw RangeError('છૂટ્યાની તારીખ જોડાયા પહેલાં ન હોઈ શકે.');
    if(end>now) throw RangeError('ભવિષ્યની તારીખ માન્ય નથી.');
    return [start,end];
  }).sort((a,b)=>a[0]-b[0]);
  let last=-Infinity,total=0;
  for(const [start,end] of periods){
    total+=Math.max(0,end-Math.max(start,last+1)+1);
    last=Math.max(last,end);
  }
  return total;
}
if(typeof module!=='undefined') module.exports=experienceDays;

// Count distinct service days on a continuous calendar starting at first joining.
// Clamp monthly anniversaries to month end, including leap-year anniversaries.
experienceDays.parts=function(rows,today){
  const count=experienceDays(rows,today);
  if(!count)return [0,0,0];
  const start=new Date(rows.map(r=>r.join).sort()[0]+'T00:00:00Z');
  const end=new Date(+start+count*86400000);
  const anniversary=n=>{
    const d=new Date(start);
    d.setUTCMonth(start.getUTCMonth()+n+1,0);
    d.setUTCDate(Math.min(start.getUTCDate(),d.getUTCDate()));
    return d;
  };
  let months=(end.getUTCFullYear()-start.getUTCFullYear())*12+end.getUTCMonth()-start.getUTCMonth();
  if(anniversary(months)>end)months--;
  return [Math.floor(months/12),months%12,(end-anniversary(months))/86400000];
};
