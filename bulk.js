// Edits remain local to this view until the teacher explicitly saves.
function boardNumber(student) {
  const cs=appData.classSettings, seat=cs?.seatNos?.[student.id];
  return String(appData.teacher.std)==='10' && seat ? (cs.seatPrefix||'')+seat : '';
}
const BulkStudents = (() => {
  const $=id=>document.getElementById(id);
  const isTen=()=>String(appData.teacher.std)==='10';
  const seats=()=>appData.classSettings.seatNos||{};
  const prefix=()=>String(appData.classSettings.seatPrefix||'');
  const seatKey='boardSeat';
  const label=(value)=>String(value??'');
  const read=(s,k)=>label(k===seatKey?seats()[s.id]:s[k]);
  const digits=s=>s.replace(/[૦-૯]/g,c=>'૦૧૨૩૪૫૬૭૮૯'.indexOf(c));
  const dateKeys=['birthDate','joiningDate','leavingDate'];
  const nameKeys=['firstName','fatherName','surname'];
  const drafts=new Map();
  let cols=['','',''], context='', pendingPrefix=null, saving=false, includeLeft=false;
  const dirty=()=>drafts.size||pendingPrefix!==null;
  const identity=()=>JSON.stringify([googleUser?.email,classKey(appData.teacher)]);
  const index=(s,key)=>JSON.stringify([s.id,key]);
  const roster=()=>includeLeft?[...appData.students].sort((a,b)=>a.roll-b.roll):getActiveStudents();
  function reset(){
    cols=['','',''];drafts.clear();pendingPrefix=null;context='';includeLeft=false;
  }
  window.addEventListener('beforeunload',e=>{
    if(dirty()||saving){e.preventDefault();e.returnValue=''}
  });
  function fields(){
    const voc=appData.teacher.stream==='Vocational';
    const defs=(SeniorSubjects.active()?studentColumns():EXCEL_COLS).filter(c=>c.key!=='roll' && c.key!=='tradeSlot9' && c.key!=='musicSlot9' &&
      (String(appData.teacher.std)!=='9'||!['vocationalTrade','optionalSub'].includes(c.key)) &&
      (String(appData.teacher.std)!=='9'||c.key!=='thirdLang') &&
      c.key!=='firstLang' && (isTen()||c.key!=='mathsType') &&
      (voc||c.key!=='vocationalTrade') &&
      (isTen()||!voc||c.key!=='optionalSub')).map(c=>({...c}));
    const titles={subCaste:'Cast / Sub Cast',firstName:'First Name',primarySchoolType:'Primary School Type'};
    for(const c of defs){
      c.header=titles[c.key]||c.header;
      if(c.key==='vocationalTrade')c.opts=[...new Set([...VOCATIONAL_TRADES,...LEGACY_TRADES])];
    }
    defs.push({key:'prevSchoolType',header:'Previous School Management',opts:['Government','Grant-in-Aid','Private','Other']},
      {key:'status',header:'Student Status',opts:STATUSES},{key:'leavingDate',header:'Leaving Date'},
      {key:'leavingReason',header:'Leaving Reason'},{key:'lcNo',header:'LC No.'},{key:'disabilityType',header:'Disability Type'});
    if(isTen())defs.unshift({key:seatKey,header:'Board Seat No.'},{key:'aadhaar',header:'Aadhaar'});
    return defs;
  }
  function refresh(){
    const status=$('bulkStatus');
    if(!status)return;
    status.textContent=saving?'સાચવી રહ્યા છીએ…':dirty()?('ફેરફાર · '+(drafts.size+Number(pendingPrefix!==null))):'કોઈ ફેરફાર બાકી નથી';
    $('bulkSave').disabled=$('bulkUndo').disabled=saving||!dirty();
    $('bulkAll').disabled=!!dirty()||saving;
    document.querySelectorAll('#bulkGrid .seatInitial').forEach(x=>x.textContent=pendingPrefix?.value??prefix());
  }
  function edit(s,k,value,control){
    const id=index(s,k), old=drafts.get(id)?.old??read(s,k);
    if(value===old) drafts.delete(id);
    else drafts.set(id,{id:s.id,k,old,value,roll:s.roll});
    control.classList.toggle('modified',drafts.has(id));
  }
  function cell(s,field){
    const td=document.createElement('td');
    if(!field){td.textContent='—';return td}
    const k=field.key, saved=drafts.get(index(s,k)), value=saved?.value??read(s,k);
    const control=document.createElement(field.opts?'select':'input');
    control.setAttribute('aria-label',s.roll+' · '+field.header);
    control.dataset.field=k;
    if(field.opts){
      const opts=new Set(['',...field.opts,value]);
      for(const v of opts)control.add(new Option(v||'પસંદ કરો',v));
    }else{
      control.autocomplete='off';
      if(dateKeys.includes(k))control.placeholder='DD-MM-YYYY';
      if(['uid','pen','apaar','aadhaar','whatsapp','fatherMobile','pincode',seatKey].includes(k))control.inputMode='numeric';
    }
    if(k===seatKey){
      const span=document.createElement('span');span.className='seatInitial';td.append(span);
    }
    control.value=dateKeys.includes(k)?portalDay(value):value;
    control.classList.toggle('modified',!!saved);
    control.oninput=()=>{
      const val=dateKeys.includes(k)?portalISO(digits(control.value)):control.value;
      edit(s,k,val,control);refresh();
    };
    control.onblur=()=>{if(dateKeys.includes(k))control.value=portalDay(digits(control.value))};
    control.onkeydown=e=>{
      if(e.key!=='Enter')return;
      e.preventDefault();
      const row=e.shiftKey?td.parentElement.previousElementSibling:td.parentElement.nextElementSibling;
      row?.cells[td.cellIndex].querySelector('input,select')?.focus();
    };
    control.onpaste=e=>{
      const raw=e.clipboardData.getData('text/plain').replace(/\r/g,'').replace(/\n$/,'');
      if(!raw.includes('\n')&&!raw.includes('\t')&&!field.opts)return;
      e.preventDefault();
      const grid=td.closest('tbody'), batch=[];
      try{
        raw.split('\n').forEach((line,i)=>line.split('\t').forEach((v,j)=>{
          const target=grid.rows[td.parentNode.sectionRowIndex+i]?.cells[td.cellIndex+j]?.querySelector('[data-field]');
          if(!target)throw Error('પેસ્ટ કરવા માટે પૂરતી પંક્તિ કે પસંદ કરેલી કૉલમ નથી.');
          let x=v.trim();
          if(target.tagName==='SELECT'){
            if(target.dataset.field==='gender')x=studentGender(x)||x;
            const option=Array.from(target.options).find(o=>o.value.toLowerCase()===x.toLowerCase());
            if(!option)throw Error('વિકલ્પ તપાસો · '+target.getAttribute('aria-label'));
            x=option.value;
          }
          batch.push([target,x]);
        }));
      }catch(err){showToast(err.message,'⚠️');return}
      if(batch.length>1&&!confirm(batch.length+' ખાના પેસ્ટ કરવા છે? સાચવતાં પહેલાં ચકાસી શકશો.'))return;
      for(const [target,x] of batch){
        target.value=dateKeys.includes(target.dataset.field)?portalDay(x):x;
        target.oninput();
      }
    };
    td.append(control);return td;
  }
  function render(){
    if(context!==identity()){reset();context=identity()}
    const list=roster(), defs=fields();
    const out=$('registerOutput');
    $('registerPrint').hidden=true;
    $('registerFilters').textContent='વધુમાં વધુ ત્રણ વિગતો પસંદ કરો. Enter દબાવતાં નીચેની નોંધ પર જશો.';
    out.innerHTML=`<fieldset id="bulkGrid">
      <div class="bulkHead">
      ${isTen()?'<label>બોર્ડ સીટ પ્રિફિક્સ <input id="bulkPrefix" maxlength="2" placeholder="B" autocomplete="off"></label><span>ઉદાહરણ B + 00123 = B00123 · ફક્ત અંક ભરો</span>':''}
      <label><input type="checkbox" id="bulkAll"> વર્ગ છોડી ગયેલા પણ બતાવો</label></div>
      <div class="bulkScroll"><table><thead><tr><th>Roll No</th><th>GR No</th><th>Name</th></tr></thead><tbody></tbody></table></div>
      <div class="bulkFoot"><span id="bulkStatus" role="status"></span><button type="button" id="bulkUndo">ફેરફાર રદ કરો</button><button type="button" id="bulkSave">બધા ફેરફાર સાચવો</button></div>
    </fieldset>`;
    const grid=$('bulkGrid'), header=grid.querySelector('tr'),body=grid.querySelector('tbody');
    grid.disabled=saving;
    $('bulkAll').checked=includeLeft;
    $('bulkAll').onchange=e=>{includeLeft=e.target.checked;render()};
    if(isTen()){
      const p=$('bulkPrefix');p.value=pendingPrefix?.value??prefix();
      p.oninput=()=>{
        p.value=p.value.toUpperCase().trim();
        pendingPrefix=p.value===prefix()?null:{old:pendingPrefix?.old??prefix(),value:p.value};
        refresh();
      };
    }
    cols.forEach((key,i)=>{
      const pick=document.createElement('select');
      pick.setAttribute('aria-label','વિગત '+(i+1));pick.add(new Option('વિગત '+(i+1)+' પસંદ કરો',''));
      for(const f of defs){
        const option=new Option(f.header,f.key);
        option.disabled=cols.includes(f.key)&&key!==f.key;pick.add(option);
      }
      pick.value=key;
      pick.onchange=()=>{
        if([...drafts.values()].some(d=>d.k===key)){
          pick.value=key;showToast('આ કૉલમ બદલતાં પહેલાં ફેરફાર સાચવો અથવા રદ કરો.','⚠️');return;
        }
        cols[i]=pick.value;render();
      };
      const th=document.createElement('th');th.append(pick);header.append(th);
    });
    const selected=cols.map(k=>defs.find(f=>f.key===k));
    for(const s of list){
      const row=body.insertRow();
      for(const v of [s.roll,s.grNo,s.name])row.insertCell().textContent=v||'–';
      for(const f of selected)row.append(cell(s,f));
    }
    $('bulkUndo').onclick=()=>{if(confirm('સાચવ્યા વગરના બધા ફેરફાર રદ કરવા છે?')){drafts.clear();pendingPrefix=null;render()}};
    $('bulkSave').onclick=save;
    refresh();
  }
  function validate(d){
    const k=d.k;
    let v=d.value.trim();
    if(/[<>]/.test(v))throw Error('અમાન્ય લખાણ');
    const limits={aadhaar:12,uid:18,pen:11,apaar:12,whatsapp:10,fatherMobile:10,pincode:6};
    if(k===seatKey||limits[k]||dateKeys.includes(k))v=digits(v);
    if(!v && ['gender','category','status','thirdLang','optionalSub','vocationalTrade','firstName','firstLang','mathsType','religion','bpl','disability','childOfWidow'].includes(k))throw Error('વિગત ખાલી રાખી શકાતી નથી');
    if(v&&limits[k]&&(!/^\d+$/.test(v)||v.length!==limits[k]))throw Error(limits[k]+' અંક જરૂરી છે');
    if(v&&k===seatKey&&!/^\d+$/.test(v))throw Error('સીટ નંબરમાં ફક્ત અંક લખો');
    if(v&&dateKeys.includes(k)){
      const dt=new Date(v+'T00:00:00Z');
      if(!Number.isFinite(+dt)||dt.toISOString().slice(0,10)!==v)throw Error('તારીખ DD-MM-YYYY પ્રમાણે લખો');
    }
    if(v&&k==='disabilityPct'&&!(+v>=0&&+v<=100))throw Error('ટકાવારી 0 થી 100 વચ્ચે રાખો');
    if(v&&k==='annualIncome'&&!(Number.isFinite(+v)&&+v>=0))throw Error('વાર્ષિક આવક તપાસો');
    return nameKeys.includes(k)||k==='motherName'?toTitleCaseName(v):v;
  }
  async function save(){
    if(saving||!dirty()||context!==identity()||appData.teacher.role!=='Class Teacher')return;
    const cs=appData.classSettings, nextSeats={...seats()}, changes=new Map();
    const nextPrefix=pendingPrefix?.value??prefix();
    let row='';
    try{
      if(pendingPrefix&&pendingPrefix.old!==prefix())throw Error('પ્રિફિક્સ બદલાયો છે. ફરી તપાસો.');
      if(pendingPrefix&&!/^[A-Z]{0,2}$/.test(nextPrefix))throw Error('પ્રિફિક્સમાં વધુમાં વધુ બે અંગ્રેજી અક્ષર લખો.');
      for(const d of drafts.values()){
        row='રોલ '+d.roll+' · ';
        const s=appData.students.find(x=>x.id===d.id);
        if(!s||s.roll!==d.roll||read(s,d.k)!==d.old)throw Error('આ નોંધ બદલાઈ છે. ફરી તપાસો.');
        const v=validate(d);
        if(d.k===seatKey){if(v)nextSeats[d.id]=v;else delete nextSeats[d.id]}
        else{
          if(!changes.has(s))changes.set(s,{});
          changes.get(s)[d.k]=v;
        }
      }
      if(SeniorSubjects.active())for(const [s,patch] of changes){
        if(!SeniorSubjects.fields().some(f=>f.key in patch))continue;
        row='રોલ '+s.roll+' · ';
        const record={...s,...patch},message=SeniorSubjects.validate(record);
        if(message)throw Error(message);
        Object.assign(patch,SeniorSubjects.normalize(record));
      }
      row='';
      for(const k of [seatKey,'grNo']){
        if(![...drafts.values()].some(d=>d.k===k))continue;
        const seen=new Map();
        for(const s of appData.students){
          const v=k===seatKey?nextSeats[s.id]:changes.get(s)?.grNo??s.grNo;
          if(!v)continue;
          const key=String(v).trim().toUpperCase(),other=seen.get(key);
          if(other&&(drafts.has(index(s,k))||drafts.has(index(other,k))))throw Error((k===seatKey?'Seat':'GR')+' નંબર એક જ છે · રોલ '+other.roll+' અને '+s.roll);
          seen.set(key,s);
        }
      }
    }catch(e){$('bulkStatus').textContent=row+e.message;showToast(row+e.message,'⚠️');return}
    const detail=pendingPrefix?'\nઆખા વર્ગનો પ્રિફિક્સ '+(prefix()||'—')+' → '+(nextPrefix||'—'):'';
    if(!confirm(getCurrentClassLabel()+' · '+new Set([...drafts.values()].map(d=>d.id)).size+' વિદ્યાર્થીઓની '+drafts.size+' વિગતો સાચવવી છે?'+detail))return;
    for(const [s,patch] of changes){
      Object.assign(s,patch);
      if(nameKeys.some(k=>k in patch))s.name=nameKeys.map(k=>s[k]).filter(Boolean).join(' ');
    }
    cs.seatNos=nextSeats;cs.seatPrefix=nextPrefix;
    saving=true;drafts.clear();pendingPrefix=null;
    const savedContext=context;
    try{
      renderAllViews();
      const ok=await syncWithDrive(true);
      if(savedContext===context&&$('bulkStatus'))$('bulkStatus').textContent=ok?'Driveમાં સાચવ્યું ✓':'Drive સેવ બાકી · ફરી સિંક કરો';
    }finally{
      saving=false;
      if($('bulkGrid')){
        $('bulkGrid').disabled=false;
        $('bulkAll').disabled=false;
      }
    }
  }
  return {render,reset};
})();
