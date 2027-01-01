// Private records are intentionally outside teacher, appData, class backups and Master sync.
window.PrivateProfile=(()=>{
  const host=document.getElementById('privateProfile');
  const tabs={education:'લાયકાત',jobs:'અનુભવ',awards:'સિદ્ધિઓ'};
  const fixed=['SSC','HSC','Graduate','B.Ed.'];
  const subjects=['Gujarati','English','Hindi','Sanskrit','Maths','Science','Social Science','Physics','Chemistry','Biology','Computer','P.T.','Drawing','Vocational','Custom'];
  const fresh=()=>({education:fixed.map(kind=>({kind})),jobs:[],awards:[]});
  let session;
  const eligible=()=>window===top && googleUser?.sub && googleUser.email_verified===true &&
    accessToken && !isAdminUser() && profileReady && ['Class Teacher','Subject Teacher'].includes(appData.teacher.role);
  const live=s=>session===s&&s.user===googleUser&&s.token===accessToken&&eligible();
  function clear(){
    const s=session;
    session=null;
    payHost.replaceChildren();
    payHost.hidden=true;
    salaryHost.inert=false;
    salaryHost.textContent='પગારની નોંધ માટે શિક્ષક ખાતાથી લૉગિન કરો.';
    payHost.inert=false;
    if(s){
      s.controller.abort();
      s.preview?.remove();
      s.urls.forEach(url=>URL.revokeObjectURL(url));
    }
    host.inert=false;host.hidden=true;
    host.replaceChildren();
  }
  function mount(){
    if(session&&!live(session))clear();
    if(!eligible()||session)return;
    const controller=new AbortController();
    const s=session={user:googleUser,token:accessToken,controller,urls:new Set(),files:new Map(),
      drive:privateDrive(googleUser,accessToken,controller.signal),tab:'education',dirty:new Set()};
    host.hidden=false;
    salaryHost.textContent='પગારની નોંધ વાંચી રહ્યા છીએ…';
    load(s);
  }
  function node(parent,tag,text,cls){
    const el=document.createElement(tag);
    if(text!=null)el.textContent=text;
    if(cls)el.className=cls;
    parent.append(el);
    return el;
  }
  function button(parent,label,fn,cls){
    const el=node(parent,'button',label,cls);
    el.type='button';
    el.onclick=fn;
    return el;
  }
  function validRecords(data){
    return data&&Object.keys(tabs).every(k=>Array.isArray(data[k])&&data[k].every(row=>
      row&&typeof row==='object'&&!Array.isArray(row)&&(!row.subjects||Array.isArray(row.subjects))))&&
      fixed.every((kind,i)=>data.education[i]?.kind===kind);
  }
  async function load(s){
    if(!live(s)||s.busy)return;
    s.busy=true;
    host.replaceChildren();
    node(host,'p','ખાનગી વિગતો વાંચી રહ્યા છીએ…');
    try{
      const data=await s.drive.load();
      if(!live(s))return;
      if(data!==null&&!validRecords(data))throw Error();
      s.saved=data??fresh();
      s.edit={};
      s.data=structuredClone(s.saved);
      s.files.clear();
      s.dirty.clear();
      renderPay(s);
      renderSalary(s);
      window.PortalMenu?.fillIdentity();
      render(s);
    }catch{
      if(!live(s))return;
      host.replaceChildren();
      salaryHost.textContent='નોંધ વાંચી શકાઈ નથી. Profileમાંથી ફરી પ્રયાસ કરો.';
      node(host,'p','ખાનગી વિગતો વાંચી શકાઈ નથી. સેવ બંધ છે.');
      button(host,'ફરી પ્રયાસ કરો',()=>load(s));
    }finally{s.busy=false}
  }
  function changed(s){
    s.dirty.add(s.tab);
    s.status.textContent='સેવ કરવાનું બાકી છે.';
  }
  function field(grid,row,key,label,options={}){
    const wrap=node(grid,'label',label);
    const el=node(wrap,options.choices?'select':options.area?'textarea':'input');
    el.name=key;
    if(options.choices){
      for(const choice of options.choices)el.add(new Option(choice||'પસંદ કરો',choice));
    }else if(!options.area)el.type=options.type||'text';
    if(options.mode)el.inputMode=options.mode;
    if(el.type==='date')el.max=todayISO();
    el.required=!!options.required;
    if(el.type==="text")el.maxLength=180;
    if(options.area)el.maxLength=2000;
    if(el.type==='checkbox'){
      wrap.className='pp-check';
      el.checked=!!row[key];
    }else el.value=row[key]??'';
    el.oninput=()=>{
      el.setCustomValidity('');
      row[key]=el.type==='checkbox'?el.checked:el.value;
      options.update?.(el);
    };
    return el;
  }
  function education(s,grid,row,index){
    if(index>=4){
      const kind=field(grid,row,'kind','લાયકાત',{choices:['Post Graduate','Custom'],update:()=>{
        changed(s);
        render(s);
      }});
      kind.onchange=kind.oninput;
      if(row.kind==='Custom')field(grid,row,'custom','લાયકાતનું નામ *',{required:true});
    }
    field(grid,row,'board','બોર્ડ / યુનિવર્સિટી');
    field(grid,row,'year','પાસ કર્યાનું વર્ષ',{mode:'numeric'});
    field(grid,row,'percent','ટકા',{mode:'decimal'});
    field(grid,row,'subject','મુખ્ય વિષય');
  }
  function experience(s,grid,row){
    field(grid,row,'school','શાળા / સંસ્થા *',{required:true});
    field(grid,row,'position','હોદ્દો');
    field(grid,row,'section','વિભાગ',{choices:['','Secondary','Higher Secondary','Both']});
    field(grid,row,'medium','માધ્યમ',{choices:['','Gujarati','English','Hindi','Both']});
    const group=node(grid,'fieldset',null,'pp-wide');
    node(group,'legend','વિષયો • એકથી વધુ પસંદ કરી શકો છો');
    const choices=node(group,'div',null,'pp-subjects');
    const custom=field(grid,row,'custom','અન્ય વિષય *');
    function updateCustom(){
      custom.parentElement.hidden=custom.disabled=!row.subjects.includes('Custom');
      custom.required=!custom.disabled;
    }
    for(const name of subjects){
      const label=node(choices,'label',name,'pp-check');
      const cb=node(label,'input');
      cb.type='checkbox';
      cb.value=name;
      cb.checked=row.subjects.includes(name);
      cb.oninput=()=>{
        row.subjects=[...choices.querySelectorAll(':checked')].map(x=>x.value);
        updateCustom();
      };
    }
    updateCustom();
    const join=field(grid,row,'join','જોડાયાની તારીખ *',{type:'date',required:true});
    const leave=field(grid,row,'leave','છૂટ્યાની તારીખ *',{type:'date'});
    const current=field(grid,row,'current','હાલમાં કાર્યરત',{type:'checkbox'});
    const days=node(grid,'output');
    function calculate(){
      leave.disabled=current.checked;
      leave.required=!current.checked;
      leave.min=join.value;
      if(current.checked)leave.value=row.leave='';
      try{days.textContent=experienceDays([row],todayISO())+' દિવસ'}
      catch{days.textContent='તારીખો તપાસો'}
      total(s);
    }
    for(const el of [join,leave,current])el.addEventListener('input',calculate);
    calculate();
  }
  function total(s){
    try{s.total.textContent='કુલ અનુભવ • '+experienceDays(s.data.jobs,todayISO())+' દિવસ'}
    catch{s.total.textContent='કુલ અનુભવ માટે બધી તારીખો તપાસો.'}
  }
  function release(s,url){
    URL.revokeObjectURL(url);
    s.urls.delete(url);
  }
  async function openFile(s,ref,download,legacy=false){
    if(!live(s)||s.busy)return;
    s.busy=payHost.inert=host.inert=true;
    try{
      let blob;
      if(legacy){
        if(!/^data:(image\/(jpeg|png)|application\/pdf);base64,/i.test(ref.dataUrl))throw Error();
        blob=await (await fetch(ref.dataUrl)).blob();
      }else blob=await s.drive.certificate(ref);
      if(!live(s))return;
      const url=URL.createObjectURL(blob);
      s.urls.add(url);
      if(download){
        const link=document.createElement('a');
        link.download=ref.name;link.href=url;link.click();
        setTimeout(()=>release(s,url),10000);
      }else{
        const dialog=s.preview=node(document.body,'dialog',null,'pp-preview');
        button(dialog,'બંધ કરો ×',()=>dialog.close());
        const view=node(dialog,ref.type==='application/pdf'?'iframe':'img');
        view.title=ref.name;view.src=url;
        dialog.onclose=()=>{release(s,url);dialog.remove();s.preview=null};
        dialog.showModal();
      }
    }catch{if(live(s))s.status.textContent='પ્રમાણપત્ર ખોલી શકાયું નથી.'}
    finally{if(session===s)payHost.inert=host.inert=false;s.busy=false}
  }
  function achievement(s,grid,row){
    field(grid,row,'description','સિદ્ધિનું વર્ણન *',{area:true,required:true}).parentElement.className='pp-wide';
    field(grid,row,'date','તારીખ',{type:'date'});
    field(grid,row,'issuer','આપનાર સંસ્થા');
    const panel=node(grid,'div',null,'pp-wide pp-file');
    node(panel,'small','વૈકલ્પિક પ્રમાણપત્ર • PDF, JPG, JPEG, PNG • 5 MB સુધી');
    const ref=row.certificate;
    if(ref){
      node(panel,'p',ref.name);
      button(panel,'જુઓ',()=>openFile(s,ref,false));
      button(panel,'ડાઉનલોડ',()=>openFile(s,ref,true));
      button(panel,'પ્રમાણપત્ર કાઢો',()=>{
        if(!confirm('માત્ર પ્રમાણપત્ર કાઢવું છે? વર્ણન રહેશે.'))return;
        delete row.certificate;s.files.delete(row);changed(s);render(s);
      },'pp-delete');
    }
    const label=node(panel,'label',ref?'બદલો':'ફાઇલ પસંદ કરો','pp-pick');
    const pick=node(label,'input');
    pick.type='file';pick.accept='.pdf,.jpg,.jpeg,.png';
    pick.onchange=async()=>{
      const file=pick.files[0];
      if(!file)return;
      s.busy=payHost.inert=host.inert=true;
      try{
        await validateCertificate(file,file.name);
        if(live(s)){s.files.set(row,file);changed(s);render(s)}
      }catch(err){if(live(s)){pick.value='';s.status.textContent=err.message}}
      finally{s.busy=false;if(session===s)payHost.inert=host.inert=false}
    };
    if(s.files.has(row)){
      node(panel,'p','સેવ માટે પસંદ કર્યું • '+s.files.get(row).name);
      button(panel,'પસંદગી રદ કરો',()=>{s.files.delete(row);render(s)});
    }
  }
  function duration(rows,today){
    try{
      const units=['Year','Month','Day'];
      return experienceDays.parts(rows,today).map((n,i)=>n+'\u00a0'+units[i]+(n===1?'':'s')).join(' ');
    }catch{return 'તારીખ તપાસો'}
  }
  function recordTable(s,items,today,legacy=false){
    const key=s.tab;
    const headings={
      education:['ક્રમ','લાયકાત','બોર્ડ / યુનિવર્સિટી','વિષય','વર્ષ','ટકા'],
      jobs:['ક્રમ','School','Joining Date','Leaving Date','Experience'],
      awards:['ક્રમ','સિદ્ધિ','તારીખ','સંસ્થા','પ્રમાણપત્ર']
    }[key];
    const scroll=node(host,'div',null,'pp-scroll');
    scroll.tabIndex=0;
    const table=node(scroll,'table',null,'pp-'+key+'-table');
    table.setAttribute('aria-label',legacy?'જૂની સિદ્ધિઓ':tabs[key]);
    const head=table.createTHead().insertRow();
    for(const label of headings)node(head,'th',label).scope='col';
    const body=table.createTBody();
    if(!items.length)node(body.insertRow(),'td','હજુ કોઈ નોંધ નથી.','pp-empty').colSpan=headings.length;
    items.forEach((r,i)=>{
      const tr=body.insertRow();
      node(tr,'td',i+1);
      const title=node(tr,'td');
      const label=key==='jobs'?r.school:key==='education'?(r.kind==='Custom'?r.custom:r.kind):r.description;
      if(legacy)title.textContent=label;
      else{
        const edit=button(title,label||'સુધારો',()=>{s.edit[key]=i;render(s)},'pp-edit');
        edit.title='સુધારો';
      }
      const cell=value=>node(tr,'td',value===0?'0':value||'–');
      if(key==='education'){
        [r.board,r.subject,r.year,r.percent].forEach(cell);
      }else if(key==='jobs'){
        cell(portalDay(r.join));
        cell(r.current?'હાલમાં કાર્યરત':portalDay(r.leave));
        cell(duration([r],today));
      }else{
        cell(portalDay(r.date));cell(r.issuer);
        const actions=node(tr,'td');
        if(legacy&&r.scan){
          button(actions,'જુઓ',()=>openFile(s,r.scan,false,true));
          button(actions,'ડાઉનલોડ',()=>openFile(s,r.scan,true,true));
        }else if(r.certificate){
          button(actions,'જુઓ',()=>openFile(s,r.certificate,false));
          button(actions,'ડાઉનલોડ',()=>openFile(s,r.certificate,true));
        }else actions.textContent='–';
      }
    });
    if(key==='jobs'&&items.length){
      const footer=table.createTFoot().insertRow();
      node(footer,'th','કુલ અનુભવ').colSpan=4;
      node(footer,'td',duration(items,today),'pp-total-days');
    }
  }
  function listing(s){
    const today=todayISO();
    const key=s.tab,rows=s.data[key];
    if(key==='jobs'){
      const banner=node(host,'div',null,'pp-experience');
      node(banner,'span','My Experience');
      node(banner,'strong',duration(rows,today));
    }
    recordTable(s,rows,today);
    if(key==='awards'){
      const old=(appData.govtDuties||[]).filter(r=>r.category==='achievement').map(r=>({
        description:[r.title,r.level,r.rank,r.venue].filter(Boolean).join(' · ')||'સિદ્ધિ',
        date:r.fromDate,issuer:r.organiser,scan:r.certScan?.dataUrl?r.certScan:null
      }));
      if(old.length){
        node(host,'small','જૂની સિદ્ધિઓ / એવોર્ડ • ફક્ત વાંચવા માટે');
        recordTable(s,old,today,true);
      }
    }
    const bar=node(host,'div',null,'pp-actions');
    node(bar,'small',rows.length?'સુધારવા માટે નોંધના નામ પર ક્લિક કરો.':'');
    button(bar,'+ '+tabs[key]+' ઉમેરો',()=>{
      s.edit[key]=rows.length;
      rows.push(key==='education'?{kind:'Post Graduate'}:key==='jobs'?{subjects:[]}:{});changed(s);render(s);
      host.querySelector('article input,article select,article textarea')?.focus();
    },'pp-add');
    s.status=node(host,'p','','pp-status');
    s.status.setAttribute('role','status');
  }
  function cancelEdit(s,nextTab=s.tab){
    const key=s.tab;
    s.data[key]=structuredClone(s.saved[key]);
    if(key==='awards')s.files.clear();
    delete s.edit[key];
    s.dirty.delete(key);
    s.tab=nextTab;
    render(s);
  }
  function render(s){
    if(!live(s))return;
    host.replaceChildren();
    const header=node(host,'div',null,'pp-actions');
    node(header,'strong','મારી ખાનગી વિગતો');
    button(header,'ફરી લોડ કરો',()=>{
      if(!s.dirty.size||confirm('સેવ ન કરેલા બધા ફેરફારો છોડવા છે?'))load(s);
    });
    node(host,'small','ફક્ત તમારા Google Driveમાં • બધા વર્ગ અને વર્ષ માટે એક જ પ્રોફાઇલ');
    const nav=node(host,'nav');
    nav.setAttribute('aria-label','ખાનગી વિગતો');
    for(const [key,title] of Object.entries(tabs)){
      const b=button(nav,title+(s.dirty.has(key)?' •':''),()=>{
        if(s.edit[s.tab]!==undefined){
          if(s.dirty.has(s.tab)&&!confirm('સેવ કર્યા વગર ફોર્મ બંધ કરવું છે?'))return;
          return cancelEdit(s,key);
        }
        s.tab=key;render(s);
      });
      b.dataset.tab=key;b.setAttribute('aria-pressed',String(s.tab===key));
    }
    if(s.edit[s.tab]===undefined)return listing(s);
    const form=node(host,'form');
    form.autocomplete='off';
    form.oninput=e=>{if(e.target.type!=='file')changed(s)};
    const key=s.tab, rows=s.data[key];
    if(key==='jobs'){
      s.total=node(form,'strong',null,'pp-total');
      node(form,'small','જોડાયા અને છૂટ્યા બંને દિવસ સામેલ છે. એક જ દિવસ એકવાર ગણાય છે.');
      total(s);
    }
    if(!rows.length)node(form,'p','નવી નોંધ ઉમેરવા નીચેનું બટન વાપરો.');
    rows.forEach((row,i)=>{
      if(i!==s.edit[key])return;
      const card=node(form,'article');
      const head=node(card,'div',null,'pp-actions');
      node(head,'strong',key==='education'?row.kind:tabs[key]+' '+(i+1));
      if(i<s.saved[key].length&&(key!=='education'||i>=4))button(head,key==='awards'?'આખી સિદ્ધિ કાઢો':'નોંધ કાઢો',()=>{
        if(!confirm('આ નોંધ કાયમ માટે કાઢવી છે?'))return;
        persist(s,form,i);
      },'pp-delete');
      const grid=node(card,'div',null,'pp-grid');
      if(key==='education')education(s,grid,row,i);
      if(key==='jobs')experience(s,grid,row);
      if(key==='awards')achievement(s,grid,row);
    });
    const actions=node(form,'div',null,'pp-actions');
    button(actions,'રદ કરો',()=>cancelEdit(s),'pp-cancel');
    const save=node(actions,'button',tabs[key]+' સેવ કરો','pp-save');
    save.type='submit';
    s.status=node(form,'p',s.dirty.has(key)?'સેવ કરવાનું બાકી છે.':'','pp-status');
    s.status.setAttribute('role','status');
    form.onsubmit=e=>{e.preventDefault();persist(s,form)};
  }
  function validate(form,s){
    for(const el of form.querySelectorAll('[name]:enabled')){
      const value=el.value.trim();
      let message='';
      if(el.required&&!value)message='આ વિગત જરૂરી છે.';
      if(value&&el.name==='year'&&(!/^\d{4}$/.test(value)||+value<1900||+value>+todayISO().slice(0,4)))
        message='1900થી ચાલુ વર્ષ સુધીનું વર્ષ લખો.';
      if(value&&el.name==='percent'&&(!/^\d{1,3}(\.\d{1,2})?$/.test(value)||+value>100))
        message='0 થી 100 સુધીના ટકા લખો.';
      el.setCustomValidity(message);
      if(message){el.reportValidity();return false}
    }
    if(s.tab==='jobs'){
      try{experienceDays(s.data.jobs,todayISO())}
      catch(e){s.status.textContent=e.message;return false}
    }
    return true;
  }
  const certificates=rows=>rows.map(r=>r.certificate).filter(Boolean);
  async function persist(s,form,removeIndex=null){
    if(!live(s)||s.busy||(removeIndex===null&&!validate(form,s)))return;
    const key=s.tab;
    const uploaded=[];
    s.busy=payHost.inert=host.inert=true;
    s.status.textContent='Driveમાં સેવ થાય છે…';
    try{
      // Save only this tab. Do not commit incomplete drafts from other tabs.
      const next=structuredClone(s.saved);
      if(removeIndex!==null)next[key].splice(removeIndex,1);
      else next[key]=structuredClone(s.data[key]);
      if(key==='awards'&&removeIndex===null){
        for(const [i,row] of s.data.awards.entries()){
          const file=s.files.get(row);
          if(file){
            const ref=await s.drive.upload(file);
            uploaded.push(ref);
            next.awards[i].certificate=ref;
          }
        }
      }
      await s.drive.save(next);
      if(!live(s))return;
      const keep=new Set(certificates(next.awards).map(r=>r.id));
      const obsolete=certificates(s.saved.awards).filter(r=>!keep.has(r.id));
      s.saved=next;
      s.data[key]=structuredClone(next[key]);
      if(key==='awards')s.files.clear();
      delete s.edit[key];
      s.dirty.delete(key);
      render(s);
      s.status.textContent='Driveમાં સેવ થયું.';
      // Only remove superseded blobs after the replacement pointer is durable.
      for(const ref of obsolete){
        try{await s.drive.certificate(ref,true)}
        catch{if(live(s))s.status.textContent='સેવ થયું. જૂની ફાઇલ Driveમાંથી કાઢવાની ખાતરી થઈ નથી.'}
      }
    }catch{
      if(!live(s))return;
      // A lost PATCH response may mean the new pointer was committed.
      // Check the stored revision before removing an unused upload.
      if(uploaded.length)await s.drive.discardUnused(uploaded);
      if(live(s))s.status.textContent='સેવની ખાતરી થઈ નથી. નેટવર્ક તપાસો અથવા ફરી લોડ કરો.';
    }finally{s.busy=false;if(session===s)payHost.inert=host.inert=false}
  }
  const payHost=document.getElementById('payIdentity');
  function identity(){
    if(!session||!live(session)||!session.saved)return {};
    const {pan,code}=session.saved.pay||{};
    return {pan:pan?'••••••'+pan.slice(-4):'',code:code||''};
  }
  function renderPay(s,edit=false){
    const {pan,code}=identity();
    payHost.hidden=false;
    payHost.replaceChildren();
    node(payHost,'h3','Salary & Tax • ખાનગી વિગતો');
    node(payHost,'small','વૈકલ્પિક • ફક્ત તમારી ખાનગી Driveમાં સાચવાશે.');
    if(!edit){
      const row=node(payHost,'div',null,'paySummary');
      node(row,'span','PAN • '+(pan||'—'));
      node(row,'span','Employee Code • '+(code||'—'));
      button(row,'ફેરફાર કરો',()=>renderPay(s,true));
      return;
    }
    const form=node(payHost,'form');
    form.innerHTML=`<label>PAN <input type="password" name="pan" autocomplete="new-password" maxlength="10" autocapitalize="characters"></label>
      <label>Employee Code <input name="code" maxlength="40" autocomplete="off"></label>
      <label><input type="checkbox" name="erase"> PAN કાઢો</label>
      <button type="submit">ખાનગી વિગતો સાચવો</button>`;
    const f=form.elements;
    f.pan.placeholder=pan||'ABCDE1234F';
    f.code.value=code;
    f.erase.parentElement.hidden=!pan;
    f.erase.onchange=()=>{f.pan.value='';f.pan.disabled=f.erase.checked};
    button(form,'રદ કરો',()=>renderPay(s));
    const msg=node(payHost,'p',pan?'PAN બદલવા માટે જ નવો નંબર લખો.':'');
    msg.role='alert';
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!live(s)||s.busy)return;
      const value=f.pan.value.trim().toUpperCase();
      if(value&&!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(value)){
        msg.textContent='PANમાં પાંચ અક્ષર, ચાર અંક અને છેલ્લે એક અક્ષર લખો.';
        return;
      }
      const next=structuredClone(s.saved);
      next.pay={pan:f.erase.checked?'':value||s.saved.pay?.pan||'',code:f.code.value.trim()};
      s.busy=host.inert=payHost.inert=true;
      msg.textContent='સાચવી રહ્યા છીએ…';
      try{
        await s.drive.save(next);
        if(!live(s))return;
        s.saved=next;
        renderPay(s);
        window.PortalMenu?.fillIdentity();
      }catch{
        if(live(s))msg.textContent='સેવની ખાતરી થઈ નથી. ફરી લોડ કરીને તપાસો.';
      }finally{
        s.busy=false;
        if(session===s)host.inert=payHost.inert=false;
      }
    };
  }
  const salaryHost=document.getElementById('salaryLedger');
  const months=['એપ્રિલ','મે','જૂન','જુલાઈ','ઑગસ્ટ','સપ્ટેમ્બર','ઑક્ટોબર','નવેમ્બર','ડિસેમ્બર','જાન્યુઆરી','ફેબ્રુઆરી','માર્ચ'];
  const money=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2});
  function renderSalary(s,year,editing){
    if(!live(s)||!s.saved)return;
    const now=new Date();
    const current=now.getFullYear()-Number(now.getMonth()<3);
    const profile=Number(String(appData.teacher.year).replace(/[૦-૯]/g,d=>'૦૧૨૩૪૫૬૭૮૯'.indexOf(d)).match(/\d{4}/)?.[0])||current;
    year=year??profile;
    const ledger=s.saved.salaryYears||{};
    const rows=ledger[year]||{};
    salaryHost.replaceChildren();
    const title=node(salaryHost,'label','નાણાકીય વર્ષ ');
    const picker=node(title,'select');
    const years=new Set([current,profile,...Object.keys(ledger).filter(k=>/^\d{4}$/.test(k)).map(Number)]);
    for(const y of [...years].sort((a,b)=>b-a))picker.add(new Option(y+'–'+(y+1),y,false,y===year));
    picker.onchange=()=>renderSalary(s,Number(picker.value));
    node(salaryHost,'p','એપ્રિલથી માર્ચ • તમારી ખાનગી Google Driveમાં સાચવાશે.');
    const table=node(salaryHost,'table');
    const head=node(node(table,'thead'),'tr');
    for(const label of ['મહિનો','મળેલો પગાર','નોંધ',''])node(head,'th',label);
    const body=node(table,'tbody');
    let paise=0;
    months.forEach((name,i)=>{
      const key=year+'-'+String(i+1).padStart(2,'0');
      const item=rows[key];
      const tr=node(body,'tr');
      node(tr,'td',name+' '+(year+Number(i>=9)));
      node(tr,'td',item?money.format(item.paise/100):'—');
      node(tr,'td',item?.note||'');
      paise+=item?.paise||0;
      button(node(tr,'td'),item?'સુધારો':'ઉમેરો',()=>renderSalary(s,year,i)).disabled=editing!=null;
    });
    const total=node(node(node(table,'tfoot'),'tr'),'td','કુલ મળેલો પગાર  '+money.format(paise/100));
    total.colSpan=4;
    if(editing==null)return;
    picker.disabled=true;
    const key=year+'-'+String(editing+1).padStart(2,'0');
    const old=rows[key];
    const form=node(salaryHost,'form');
    salaryHost.insertBefore(form,table);
    node(form,'strong',months[editing]+' '+(year+Number(editing>=9)));
    const amount=node(node(form,'label','મળેલો પગાર (₹)'),'input');
    amount.name='received';
    amount.inputMode='decimal';
    amount.required=true;
    amount.value=old?String(old.paise/100):'';
    const note=node(node(form,'label','નોંધ'),'input');
    note.maxLength=500;
    note.name='note';
    note.value=old?.note||'';
    node(form,'button','સાચવો').type='submit';
    button(form,'રદ કરો',()=>renderSalary(s,year));
    if(old)button(form,'કાઢો',()=>{if(confirm('આ મહિનાની નોંધ કાઢવી છે?'))save(true)});
    const status=node(form,'p','');
    status.setAttribute('role','status');
    form.onsubmit=e=>{e.preventDefault();save(false)};
    form.scrollIntoView({block:'nearest'});
    amount.focus();
    async function save(remove){
      if(!live(s)||s.busy||!form.isConnected)return;
      const value=amount.value.trim().replace(/^(\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3}(?:,\d{3})+)(?=\.|$)/,v=>v.replaceAll(',',''));
      if(!remove&&!/^\d{1,11}(?:\.\d{1,2})?$/.test(value)){
        status.textContent='માન્ય રકમ લખો. ઉદાહરણ 45000.50';
        return;
      }
      const next=structuredClone(s.saved);
      next.salaryYears??={};
      const records=next.salaryYears[year]??={};
      if(remove)delete records[key];
      else records[key]={...old,paise:Math.round(Number(value)*100),note:note.value.trim()};
      s.busy=host.inert=payHost.inert=salaryHost.inert=true;
      status.textContent='સાચવી રહ્યા છીએ…';
      try{
        await s.drive.save(next);
        if(!live(s))return;
        s.saved=next;
        renderSalary(s,year);
      }catch{
        if(live(s))status.textContent='સેવની ખાતરી થઈ નથી. ફરી પ્રયાસ કરો.';
      }finally{
        s.busy=false;
        if(session===s)host.inert=payHost.inert=salaryHost.inert=false;
      }
    }
  }
  return {clear,mount,identity};
})();
