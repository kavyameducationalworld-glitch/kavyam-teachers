// Runs in a signed-in teacher's top-level page only. Never forward Drive credentials.
window.AccountSettings=(()=>{
  'use strict';
  const settings=document.getElementById('accountSettings');
  const stateName='kavyam-account-state-v1.json',privateName='teacher-private-v1.json';
  const base='/drive/v3/files',path=id=>base+'/'+encodeURIComponent(id);
  const out=()=>Error('સેશન બદલાયું છે. ફરી લૉગિન કરો.');
  let session;
  function guard(s){
    if(!s||session!==s||s.user!==googleUser||s.token!==accessToken||!s.token||
       !s.user?.sub||!s.user.email_verified||isAdminUser()||window!==top||adminExpires<=Date.now())throw out();
  }
  function clear(){
    const old=session;session=null;
    old?.controller.abort();
    old?.dialog?.remove();
    settings.hidden=true;settings.open=false;settings.inert=false;
  }
  async function drive(s,url,options={}){
    guard(s);
    const r=await fetch('https://www.googleapis.com'+url,{...options,signal:s.controller.signal,
      redirect:'error',cache:'no-store',headers:{...options.headers,Authorization:'Bearer '+s.token}});
    guard(s);
    if(!r.ok)throw Error('Driveની કાર્યવાહી અધૂરી છે. ફરી પ્રયત્ન કરો.');
    return r;
  }
  async function files(s,q){
    const items=[],seen=new Set();
    let page='';
    do{
      if(seen.has(page))throw Error('Drive યાદી અધૂરી છે.');
      seen.add(page);
      const params=new URLSearchParams({spaces:'appDataFolder',q:q+' and trashed=false',
        fields:'nextPageToken,files(id,name,appProperties,mimeType,size,version)',pageSize:100});
      if(page)params.set('pageToken',page);
      const result=await (await drive(s,base+'?'+params)).json();
      guard(s);
      if(!Array.isArray(result.files)||result.files.some(f=>!f.id))throw Error('Drive યાદી મળી નથી.');
      items.push(...result.files);
      page=result.nextPageToken;
    }while(page);
    return items;
  }
  async function jsonFile(s,f){
    const res=await drive(s,path(f.id)+'?alt=media');
    const data=await res.json();guard(s);
    return {data,tag:res.headers.get('etag')};
  }
  async function marker(s){
    const list=await files(s,"name='"+stateName+"'");
    if(!list.length)return null;
    if(list.length!==1)throw Error('ખાતાની સ્થિતિ તપાસો.');
    const f=list[0],{data,tag}=await jsonFile(s,f);
    if(data.owner!==s.user.sub||!['inactive','delete'].includes(data.state))throw out();
    return {id:f.id,state:data.state,tag};
  }
  const conditional=f=>f.tag?{'If-Match':f.tag}:{};
  async function mark(s,state){
    if(s.marker)return;
    const boundary='account_'+crypto.randomUUID();
    const part='--'+boundary+'\r\nContent-Type: application/json\r\n\r\n';
    const body=part+JSON.stringify({name:stateName,parents:['appDataFolder']})+'\r\n'+part+
      JSON.stringify({owner:s.user.sub,state})+'\r\n--'+boundary+'--';
    await drive(s,'/upload'+base+'?uploadType=multipart&fields=id',{method:'POST',
      headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
    s.marker=await marker(s);
    if(s.marker?.state!==state)throw out();
  }
  async function inventory(s){
    const list=await files(s,"(name='"+FILE_NAME+"' or name='"+privateName+"' or name contains 'certificate-')");
    const owned=[];
    for(const f of list){
      if([FILE_NAME,privateName].includes(f.name)){
        const {data,tag}=await jsonFile(s,f);
        if(f.name===FILE_NAME?data?.teacher?.email?.trim().toLowerCase()!==s.user.email.toLowerCase():
          data?.owner!==s.user.sub||data.schema!==1)throw Error('રેકોર્ડની ઓળખ મળી નથી. કાર્યવાહી રોકી છે.');
        owned.push({...f,data,tag});
      }else if(f.appProperties?.certificate&&f.name==='certificate-'+f.appProperties.certificate&&
        /^certificate-[0-9a-f-]{36}$/i.test(f.name)){
        owned.push(f);
      }
    }
    return owned;
  }
  async function backup(s){
    const zip=new JSZip();
    const list=await inventory(s);
    for(const f of list){
      if(f.data)zip.file(f.id+'-'+f.name,JSON.stringify(f.data,null,2));
      else{
        const ext={'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[f.mimeType]||'bin';
        const blob=await (await drive(s,path(f.id)+'?alt=media')).blob();
        if(!blob.size||Number(f.size)!==blob.size)throw Error('પ્રમાણપત્ર અધૂરું છે.');
        zip.file('certificates/'+f.id+'.'+ext,blob);
      }
    }
    zip.file('current.json',JSON.stringify(appData,null,2));
    const blob=await zip.generateAsync({type:'blob'});
    guard(s);
    const a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='Kavyam-Backup-'+todayISO()+'.zip';
    a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  async function checkWrite(user){
    const s=session;
    guard(s);
    if(user!==s.user||s.changing)throw out();
    const blocked=await marker(s);
    guard(s);
    if(blocked){logoutUser();throw out()}
    guard(s);
  }
  async function enter(user){
    clear();
    const s=session={user,token:accessToken,controller:new AbortController()};
    try{
      s.marker=await marker(s);guard(s);
      if(!s.marker)return true;
      panel(s,s.marker.state==='inactive'?'active':'delete');
    }catch{
      if(session===s){logoutUser();alert('Driveમાં ખાતાની સ્થિતિ ચકાસી શકાઈ નથી. ફરી લૉગિન કરો.');}
    }
    return false;
  }
  function mount(){
    settings.hidden=!session||session.user!==googleUser||!profileReady||isAdminUser()||window!==top;
  }
  function panel(s,mode){
    guard(s);
    const deleting=mode==='delete',reactivating=mode==='active',locked=!!s.marker;
    const d=s.dialog=document.createElement('dialog');
    d.className='rounded-2xl shadow-xl p-5 w-full max-w-md m-auto text-slate-900';
    d.style.width='min(92vw,440px)';
    d.innerHTML='<h2 class="font-bold text-lg"></h2><p class="my-2 break-all"></p><div class="text-sm mb-3"></div>'+
      '<form><label>તમારો PIN<input class="block p-2 border rounded-lg w-full mb-3" type="password" inputmode="numeric" autocomplete="off" maxlength="4" pattern="[0-9]{4}" required></label>'+
      (deleting?'<label>ખાતરી માટે DELETE લખો<input class="block p-2 border rounded-lg w-full mb-3" autocomplete="off" pattern="DELETE" required></label>':'')+
      '<button class="bg-indigo-700 text-white rounded-xl p-3">ઓળખ ચકાસો</button></form>'+
      '<section class="mt-3"></section><p role="alert" class="my-3 text-sm text-rose-800"></p>'+
      '<button class="rounded-xl bg-slate-100 p-3"></button>';
    d.querySelector('h2').textContent=deleting?(locked?'Delete અધૂરું છે':'Delete My Account & Data'):
      reactivating?'ખાતું નિષ્ક્રિય છે · Reactivate Account':'Deactivate Account';
    d.querySelector('p').textContent=s.user.email;
    d.querySelector('div').textContent=deleting?
      'તમામ વર્ષો અને વર્ગો, ગુણ, હાજરી, ફરજ, રજા, પગાર, ખાનગી પ્રોફાઇલ, પ્રમાણપત્રો અને Master નોંધ કાયમ માટે કાઢી નાખશે. Gmail અને અન્ય Drive ફાઇલો યથાવત્ રહેશે. અન્ય ઉપકરણની સ્થાનિક નકલો જાતે દૂર કરવી પડશે.' :
      reactivating?'આ જ Google ખાતાથી ફરી સક્રિય કરો.':'લૉગઆઉટ થશે. તમારી માહિતી Driveમાં રહેશે.';
    const cancel=d.lastElementChild,form=d.querySelector('form'),box=d.querySelector('section'),note=d.querySelector('[role=alert]');
    cancel.textContent=locked?'લૉગઆઉટ':'રદ કરો';
    cancel.onclick=()=>{if(locked)logoutUser();else d.remove()};
    d.oncancel=e=>{e.preventDefault();if(!d.inert)cancel.click()};
    function error(err){
      if(!d.isConnected||s!==session)return;
      d.inert=false;box.replaceChildren();
      note.textContent=err instanceof TypeError?'જોડાણ તપાસો. કાર્યવાહી પૂરી થઈ નથી.':err.message;
      form.hidden=s.changing;
      if(s.changing){cancel.textContent='લૉગઆઉટ કરીને ફરી પ્રયત્ન કરો';cancel.onclick=()=>logoutUser();}
    }
    form.onsubmit=async e=>{
      e.preventDefault();
      if(d.inert)return;
      d.inert=true;note.textContent='';
      const pin=form.elements[0].value;form.reset();
      try{
        await TeacherPin.verifyAccount(pin,s.user);guard(s);
        if(!d.isConnected)return;
        await ready(s);
        if(!d.isConnected)return;
        const nonce=mode+'.'+crypto.randomUUID();
        form.hidden=true;d.inert=false;
        note.textContent='આ જ Google ખાતાથી ઓળખની પુષ્ટિ કરો.';
        google.accounts.id.initialize({client_id:CLIENT_ID,nonce,auto_select:false,callback:async result=>{
          if(!d.isConnected||d.inert||session!==s)return;
          try{
            guard(s);
            if(!confirm(deleting?'છેલ્લી ચેતવણી! આ ડેટા પાછો નહીં મળે. કાયમ માટે કાઢવો છે?':
              reactivating?'ફરી સક્રિય કરવું છે?':'ખાતું નિષ્ક્રિય કરવું છે?'))return cancel.click();
            d.inert=true;note.textContent='પ્રક્રિયા ચાલુ છે…';
            await change(s,mode,nonce,result.credential);
          }catch(err){error(err)}
        }});
        google.accounts.id.renderButton(box,{theme:'outline',size:'large'});
      }catch(err){error(err)}
    };
    document.body.append(d);d.showModal();
  }
  settings.onclick=async e=>{
    const mode=e.target.dataset.account,s=session;
    if(!mode||!s||s.busy)return;
    try{
      guard(s);
      if(!profileReady||savingProfile||document.querySelector('#privateProfile[inert]'))throw Error('સેવ પૂર્ણ થાય પછી ફરી પ્રયત્ન કરો.');
      if(mode!=='backup')return panel(s,mode);
      settings.inert=s.busy=true;await backup(s);
    }catch(err){if(s===session)alert(err.message)}
    finally{if(s===session)settings.inert=s.busy=false}
  };
  const protocol='teacher-account-v1';
  async function ready(s){
    guard(s);
    const r=await fetch(MASTER_API_URL+'?action=accountCapabilities',{cache:'no-store',signal:s.controller.signal});
    const j=await r.json().catch(()=>null);guard(s);
    if(!r.ok||j?.protocol!==protocol)throw Error('Master Sheetની ખાતા સેવા હજી તૈયાર નથી. કોઈ ફેરફાર કર્યો નથી.');
  }
  async function change(s,mode,nonce,credential){
    guard(s);
    if(!credential||s.changing)throw out();
    const list=mode==='delete'?await inventory(s):[];
    const before=await marker(s);
    if(before?.id!==s.marker?.id||before?.state!==s.marker?.state)throw out();
    guard(s);
    const r=await fetch(MASTER_API_URL,{method:'POST',cache:'no-store',signal:s.controller.signal,
      headers:{'Content-Type':'text/plain;charset=utf-8'},
      body:JSON.stringify({action:protocol,mode,nonce,credential,sub:s.user.sub,email:s.user.email})});
    const reply=await r.json().catch(()=>null);
    guard(s);
    if(!r.ok||reply?.ok!==true||reply.nonce!==nonce||reply.mode!==mode)throw Error('Master Sheetની પુષ્ટિ મળી નથી. આ જ ખાતાથી ફરી પ્રયત્ન કરો.');
    s.changing=true;
    profileReady=false;
    window.PrivateProfile?.clear();
    if(mode!=='active')await mark(s,mode);
    if(mode==='delete'){
      const latest=await inventory(s);
      if(latest.length!==list.length||latest.some(f=>!list.some(x=>x.id===f.id&&x.version===f.version)))
        throw Error('માહિતી બદલાઈ છે. ફરી પ્રયત્ન કરો.');
      for(const f of latest)await drive(s,path(f.id),{method:'DELETE',headers:conditional(f)});
      if((await inventory(s)).length)throw Error('ફાઇલો બાકી છે. ફરી પ્રયત્ન કરો.');
      guard(s);
      localStorage.removeItem(getLocalBackupKey());
      localStorage.removeItem(noticeKey());
    }
    if(mode!=='inactive'){
      const current=await marker(s);
      if(!current||current.id!==s.marker.id||current.state!==s.marker.state)throw out();
      await drive(s,path(current.id),{method:'DELETE',headers:conditional(current)});
    }
    guard(s);
    if(mode==='delete')await TeacherPin.forgetAccount(s.user);
    guard(s);
    logoutUser();
    alert(mode==='inactive'?'ખાતું નિષ્ક્રિય થયું.':mode==='active'?'ખાતું સક્રિય થયું. ફરી લૉગિન કરો.':'પોર્ટલની નોંધો કાઢી છે.');
    if(mode==='delete')location.reload();
  }
  return {enter,clear,mount,checkWrite};
})();
