// Annual corrections share the result engine and never edit classMarks.
function openCorrection9(studentId) {
  if(String(appData.teacher.std)!=='9'||document.getElementById('correction9'))return;
  const students=getActiveStudents(), subs=getClassSubjects();
  if(!students.length)return;
  const results=ensureResultStore(), saved=results.overrides;
  const history=results.main9??={};
  const direct=key=>/^(Annual|Internal) \/ /.test(key);
  let baseline;
  const annual=(s,values)=>computeStudentResult(s,subs,'Annual',values);
  const box=document.createElement('dialog');
  box.id='correction9';
  box.innerHTML=`
    <header><strong>ધોરણ 9 · Correction Window</strong><button data-close>બંધ કરો ×</button></header>
    <section>
      <div class="c9row"><button data-prev>‹ Previous</button><select aria-label="વિદ્યાર્થી"></select><button data-next>Next ›</button>
      <label><input type="checkbox"> માત્ર નાપાસ</label></div>
      <div data-work>
        <p>વાર્ષિક અને આંતરિક સુધારા સીધા Main Entryમાં સેવ થશે. પ્રથમ અને બીજી કસોટીના સુધારા Revised અને વાર્ષિક પરિણામમાં દેખાશે. દરેક ખાનામાં ઉપર મૂળ ગુણ છે. નીચે સુધારો લખો. ખાલી રાખશો તો મૂળ ગુણ ગણાશે. ગેરહાજરી માટે AB દબાવો.</p>
        <div data-preview aria-live="polite"></div>
        <div class="c9scroll"><table><thead><tr><th>વિષય</th><th>પ્રથમ<br>/50</th><th>બીજી<br>/50</th><th>વાર્ષિક<br>/80</th><th>આંતરિક<br>/20</th><th>મૂળ<br>/100</th><th>નવા<br>/100</th><th>ખૂટતા</th><th>સિદ્ધિ</th><th>કૃપા</th></tr></thead><tbody></tbody></table></div>
        <p>છેલ્લી ત્રણ કૉલમ સુધારેલા પરિણામ માટે છે. કુલમાં વૈકલ્પિક વિષય ગણાતો નથી. ${appData.teacher.stream==="Vocational"?"ટ્રેડ માટે થિયરી અને પ્રેક્ટિકલનો સરવાળો લખો.":""}</p>
      </div>
    </section>
    <footer><span role="status"></span><button data-reset>મૂળ ગુણ પાછા લાવો</button><button data-save>સુધારો સેવ કરો</button></footer>`;
  const q=sel=>box.querySelector(sel), select=q('select'), fail=q('input'), info=q('[role=status]');
  const save=q('[data-save]'), reset=q('[data-reset]'), prev=q('[data-prev]'), next=q('[data-next]');
  let list,student,original,fields,draft,dirty=false,busy=false,invalid=false;
  const discard=()=>!busy&&(!dirty||confirm('સેવ કર્યા વગર ફેરફાર છોડવો છે?'));
  function loadList(id){
    list=students.filter(s=>!fail.checked||annual(s).status==='FAIL');
    select.replaceChildren(...list.map(s=>new Option(s.roll+' · '+s.name,s.id)));
    select.disabled=q('[data-work]').hidden=save.hidden=reset.hidden=!list.length;
    choose(list.find(s=>s.id===id)||list[0]);
  }
  function choose(s){
    student=s;dirty=false;
    const index=list.indexOf(s);
    prev.disabled=index<=0;next.disabled=index>=list.length-1;
    if(!s){info.textContent='કોઈ નાપાસ વિદ્યાર્થી નથી.';return}
    select.value=s.id;
    baseline={};
    for(const key of Object.keys(history[s.id]||{})){
      const item=mainCorrection9(s.id,key);
      if(item)baseline[key]=item.before;
    }
    original=annual(s,baseline);
    fields=[];
    const body=q('tbody');
    body.replaceChildren();
    for(const sub of original.subjects){
      const row=body.insertRow();
      row.insertCell().textContent=sub.name;
      for(const [exam,max] of [['First',50],['Second',50],['Annual',80],['Internal',20]]){
        const td=row.insertCell();
        if(!sub.tests.includes(exam)){td.textContent='–';continue}
        const key=exam+' / '+sub.id;
        const base=baseline[key]??getStudentMarkVal(s.id,key);
        td.textContent=base===''?'–':base;
        const input=document.createElement('input');
        input.inputMode='numeric';input.autocomplete='off';input.placeholder='–';
        input.setAttribute('aria-label',sub.name+' '+exam+' / '+max);
        const initial=mainCorrection9(s.id,key)?.after??saved[s.id]?.[key]??'';
        input.value=initial;
        input.oninput=update;
        const ab=document.createElement('button');
        ab.textContent='AB';ab.title='ગેરહાજર';ab.setAttribute('aria-label',sub.name+' '+exam+' AB');
        ab.onclick=()=>{input.value=input.value==='AB'?'':'AB';update()};
        td.append(document.createElement('br'),input,ab);
        fields.push({key,input,max,initial});
      }
      row.insertCell().textContent=sub.mark??'–';
      for(let j=0;j<4;j++)row.insertCell();
    }
    update();
  }
  function summary(r){
    if(!r)return 'ગુણ તપાસો';
    if(r.total==null)return r.status==='Absent'?'ગેરહાજર':'ગુણ બાકી';
    return [r.status,r.total+'/'+r.max,r.grade,'પ્રમોશન '+r.promotion].join(' · ')+'\n'+
      'સરેરાશ '+r.total+' ÷ '+(r.max/100)+' = '+r.average.toFixed(2)+' · ખૂટતા ગુણ '+r.missing+'\n'+
      'મળવાપાત્ર ગુણ '+r.allowed+' સિદ્ધિ + '+r.allowedGrace+' કૃપા = '+r.entitlement;
  }
  function award(el,value,type){
    el.classList.toggle('c9-'+type,value>0);
    el.textContent=value>0?'+'+value:(value??'–');
    return el;
  }
  function update(){
    draft={...saved[student.id]};invalid=dirty=false;
    for(const {key,input,max,initial} of fields){
      const v=input.value.trim().toUpperCase().replace(/[૦-૯]/g,c=>'૦૧૨૩૪૫૬૭૮૯'.indexOf(c));
      const bad=v!==''&&v!=='AB'&&(!/^\d{1,2}$/.test(v)||+v>max);
      input.setAttribute('aria-invalid',String(bad));
      invalid||=bad;
      dirty||=v!==String(initial);
      if(v==='')delete draft[key];else draft[key]=v;
    }
    const revised=invalid?null:annual(student,{...baseline,...draft});
    const preview=q('[data-preview]');
    preview.replaceChildren();
    for(const [title,r] of [['મૂળ પરિણામ',original],['સુધારેલું પરિણામ',revised]]){
      const card=document.createElement('div');
      card.textContent=title+'\n'+summary(r);
      if(r?.total!=null){
        card.append('\nવપરાયેલા ગુણ · સિદ્ધિ ',award(document.createElement('span'),r.achievement,'ach'),
          ' કૃપા ',award(document.createElement('span'),r.grace,'grace'),' = '+(r.achievement+r.grace));
      }
      preview.append(card);
    }
    [...q('tbody').rows].forEach((row,i)=>{
      const sub=revised?.subjects[i];
      row.cells[6].textContent=sub?.mark??'–';
      row.cells[7].textContent=sub?.need??'–';
      award(row.cells[8],sub?.ach,'ach');
      award(row.cells[9],sub?.grace,'grace');
    });
    save.disabled=invalid;
    info.textContent=invalid?'લાલ ખાનામાં 0 થી દર્શાવેલી મર્યાદા સુધી પૂર્ણાંક અથવા AB લખો.':dirty?'ફેરફાર સેવ કરવાના બાકી છે.':'';
  }
  async function persist(clear){
    if(busy||!student||(!clear&&invalid))return;
    if(clear&&!confirm('રોલ '+student.roll+'ના સુધારા કાઢવા છે? વાર્ષિક અને આંતરિક Main Entryમાં પણ મૂળ ગુણ પાછા આવશે.'))return;
    const studentLabel=student.roll, id=student.id, old=saved[id];
    busy=box.inert=true;
    info.textContent='સેવ થાય છે…';
    // Commit only this student's visible totals. Keep a reset point across repeat saves.
    const marks=ensureMarksStore().classMarks, previousMarks=marks[id], previousHistory=history[id];
    marks[id]={...previousMarks};
    history[id]={...previousHistory};
    const pending=clear?{}:{...draft};
    const keys=clear ? Object.keys(baseline) : fields.map(f=>f.key);
    for(const key of keys.filter(direct)){
      const before=baseline[key]??getStudentMarkVal(id,key);
      const after=pending[key]??before;
      delete pending[key];
      if(after===getStudentMarkVal(id,key))continue;
      setStudentMarkVal(id,key,after);
      if(after!==before)history[id][key]={before,after};
    }
    if(!Object.keys(history[id]).length)delete history[id];
    if(Object.keys(pending).length)saved[id]=pending;else delete saved[id];
    let ok=false;
    try{ok=await syncWithDrive(true,true)}
    catch(e){console.error(e)}
    finally{box.inert=busy=false}
    if(!ok){
      if(previousMarks===undefined)delete marks[id];else marks[id]=previousMarks;
      if(previousHistory===undefined)delete history[id];else history[id]=previousHistory;
      if(old===undefined)delete saved[id];else saved[id]=old;
      info.textContent='સેવ થયું નથી. ફરી પ્રયત્ન કરો.';return;
    }
    if(!box.open)return;
    renderResultModuleUI();
    loadList(id);
    info.textContent='રોલ '+studentLabel+' સેવ થયું.'+(!list.length?' કોઈ નાપાસ વિદ્યાર્થી નથી.':'');
  }
  select.onchange=()=>{if(discard())choose(list[select.selectedIndex]);else select.value=student.id};
  prev.onclick=()=>{if(discard())choose(list[select.selectedIndex-1])};
  next.onclick=()=>{if(discard())choose(list[select.selectedIndex+1])};
  fail.onchange=()=>{if(discard())loadList(student?.id);else fail.checked=!fail.checked};
  save.onclick=()=>persist(false);
  reset.onclick=()=>persist(true);
  q('[data-close]').onclick=()=>{if(discard())box.close()};
  box.oncancel=e=>{if(!discard())e.preventDefault()};
  box.onclose=()=>box.remove();
  document.body.append(box);
  loadList(studentId);
  box.showModal();
}
