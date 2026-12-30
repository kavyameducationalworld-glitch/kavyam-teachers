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
      s.data=structuredClone(s.saved);
      s.files.clear();
      s.dirty.clear();
      render(s);
    }catch{
      if(!live(s))return;
      host.replaceChildren();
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
  async function openFile(s,ref,download){
    if(!live(s)||s.busy)return;
    s.busy=host.inert=true;
    try{
      const blob=await s.drive.certificate(ref);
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
    finally{if(session===s)host.inert=false;s.busy=false}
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
      s.busy=host.inert=true;
      try{
        await validateCertificate(file,file.name);
        if(live(s)){s.files.set(row,file);changed(s);render(s)}
      }catch(err){if(live(s)){pick.value='';s.status.textContent=err.message}}
      finally{s.busy=false;if(session===s)host.inert=false}
    };
    if(s.files.has(row)){
      node(panel,'p','સેવ માટે પસંદ કર્યું • '+s.files.get(row).name);
      button(panel,'પસંદગી રદ કરો',()=>{s.files.delete(row);render(s)});
    }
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
      const b=button(nav,title+(s.dirty.has(key)?' •':''),()=>{s.tab=key;render(s)});
      b.dataset.tab=key;b.setAttribute('aria-pressed',String(s.tab===key));
    }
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
      const card=node(form,'article');
      const head=node(card,'div',null,'pp-actions');
      node(head,'strong',key==='education'?row.kind:tabs[key]+' '+(i+1));
      if(key!=='education'||i>=4)button(head,key==='awards'?'આખી સિદ્ધિ કાઢો':'નોંધ કાઢો',()=>{
        if(!confirm('આ નોંધ કાઢવી છે? સેવ કર્યા પછી ફેરફાર લાગુ થશે.'))return;
        rows.splice(i,1);s.files.delete(row);changed(s);render(s);
      },'pp-delete');
      const grid=node(card,'div',null,'pp-grid');
      if(key==='education')education(s,grid,row,i);
      if(key==='jobs')experience(s,grid,row);
      if(key==='awards')achievement(s,grid,row);
    });
    const actions=node(form,'div',null,'pp-actions');
    button(actions,'+ '+tabs[key]+' ઉમેરો',()=>{
      rows.push(key==='education'?{kind:'Post Graduate'}:key==='jobs'?{subjects:[]}:{});changed(s);render(s);
      host.querySelector('article:last-of-type input,article:last-of-type select,article:last-of-type textarea')?.focus();
    },'pp-add');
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
  async function persist(s,form){
    if(!live(s)||s.busy||!validate(form,s))return;
    const key=s.tab;
    const uploaded=[];
    s.busy=host.inert=true;
    s.status.textContent='Driveમાં સેવ થાય છે…';
    try{
      // Save only this tab. Do not commit incomplete drafts from other tabs.
      const next=structuredClone(s.saved);
      next[key]=structuredClone(s.data[key]);
      if(key==='awards'){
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
    }finally{s.busy=false;if(session===s)host.inert=false}
  }
  return {clear,mount};
})();
