// Only this parent context has access to the administrator's OAuth token.
const PortalDemo = (() => {
  const groups = ['9 General','9 Vocational','10 General','10 Vocational','11 Science','11 General','12 Science','12 General'];
  const api = 'https://www.googleapis.com';
  let current;
  const active = s => s === current && isAdminUser() && s.token && accessToken === s.token && adminExpires > Date.now();
  function close(){
    if(!current)return;
    clearTimeout(current.timer);
    document.getElementById('master').inert=false;
    current.panel.remove();
    current=null;
    document.body.style.removeProperty('overflow');
  }
  async function request(s,path,options={}){
    if(!active(s)) throw Error('Admin સેશન ફરી શરૂ કરો.');
    const r=await fetch(api+path,{...options,cache:'no-store',headers:{...options.headers,Authorization:'Bearer '+s.token}});
    if(!active(s)||!r.ok) throw Error(r.status===412?'બીજી ટૅબમાં ફેરફાર થયો છે. ફરી ખોલો.':'Demo Drive ઉપલબ્ધ નથી. Google પરવાનગી અને નેટવર્ક તપાસો.');
    return r;
  }
  async function read(s){
    const query=encodeURIComponent("name='"+s.file+"' and trashed=false");
    const list=await (await request(s,'/drive/v3/files?spaces=appDataFolder&fields=nextPageToken,files(id)&q='+query)).json();
    if(!Array.isArray(list.files)||list.nextPageToken||list.files.length>1) throw Error('Demo ફાઇલની ઓળખ ચકાસો.');
    if(!list.files.length)return null;
    s.id=list.files[0].id;
    const r=await request(s,'/drive/v3/files/'+encodeURIComponent(s.id)+'?alt=media');
    const saved=await r.json();
    if(saved.format!=='kavyam-demo-v1'||saved.section!==s.group||!valid(s,saved.data))throw Error('Demo ફાઇલનું બંધારણ તપાસો.');
    s.etag=r.headers.get('etag');
    return saved.data;
  }
  function valid(s,data){
    return data?.teacher?.std+' '+data?.teacher?.stream===s.group && Array.isArray(data.students) && data.teacher.email==='demo@example.invalid';
  }
  async function write(s,data){
    if(!valid(s,data))throw Error('અયોગ્ય વિભાગ');
    const payload=JSON.stringify({format:'kavyam-demo-v1',section:s.group,data});
    if(s.id){
      const r=await request(s,'/upload/drive/v3/files/'+encodeURIComponent(s.id)+'?uploadType=media',{
        method:'PATCH',headers:{'Content-Type':'application/json',...(s.etag?{'If-Match':s.etag}:{})},body:payload});
      s.etag=r.headers.get('etag');
    }else{
      const boundary='kavyam_'+crypto.randomUUID();
      const meta=JSON.stringify({name:s.file,parents:['appDataFolder'],mimeType:'application/json'});
      const body=[meta,payload].map(x=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+x+'\r\n').join('')+'--'+boundary+'--';
      const r=await request(s,'/upload/drive/v3/files?uploadType=multipart&fields=id',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
      s.id=(await r.json()).id;
      if(!s.id)throw Error('સેવ ચકાસી શક્યા નથી.');
      s.etag=r.headers.get('etag');
    }
  }
  // Build the demo from the same static page and teacher modules, never the signed-in DOM.
  async function framePage(){
    const r=await fetch('./index.html',{cache:'no-store'});
    if(!r.ok)throw Error('પોર્ટલ લોડ થયું નથી.');
    const doc=new DOMParser().parseFromString(await r.text(),'text/html');
    for(const node of doc.querySelectorAll('script[src]')){
      if(/accounts\.google\.com|\/(account-settings|teacher-pin|publishing|creator|formulas|admin|portal-demo)\.js/.test(node.src))node.remove();
    }
    const base=doc.createElement('base');base.href=new URL('./',location.href).href;
    const policy=doc.createElement('meta');policy.httpEquiv='Content-Security-Policy';
    policy.content="connect-src https://docs.google.com https://fonts.googleapis.com; form-action 'none'; object-src 'none'";
    doc.head.prepend(policy,base);
    const child=doc.createElement('script');child.src='./demo-frame.js?v=register35';doc.body.append(child);
    return '<!doctype html>'+doc.documentElement.outerHTML;
  }
  function leave(){
    if(current?.saving)return;
    if(current?.dirty&&!confirm('સેવ કર્યા વગર બહાર નીકળવું છે?'))return;
    close();
  }
  window.addEventListener('beforeunload',e=>{
    if(current?.dirty||current?.saving){e.preventDefault();e.returnValue=''}
  });
  window.addEventListener('message',async e=>{
    const s=current;
    if(!s||e.source!==s.frame.contentWindow||e.origin!=='null'||!active(s))return;
    const {type,data}=e.data||{};
    if(type==='ready'&&!s.started){
      s.started=true;
      s.send({type:'start',group:s.group,data:s.data,groups,comparison:s.pkg});
    }
    if(type==='exit')leave();
    if(type==='restart'&&!s.dirty&&s.group){close();start(s.group,s.verify);return}
    if(type==='error'||type==='loaded')clearTimeout(s.timer);
    if(type==='loaded'&&s.group){
      s.buttons[0].hidden=false;
      s.buttons[1].hidden=s.privateMode;
    }
    if(type==='error')s.note.textContent='તપાસ અટકી • '+String(data).slice(0,160);
    if(type==='loaded')s.note.textContent=s.group?(s.data?'Driveમાંથી ખોલ્યું':'નવો નમૂનો • સેવ કરો'):'તપાસ પૂર્ણ';
    if(type==='loaded'&&s.pkg){
      s.dirty=true;
      s.note.textContent='ખાનગી ગુણ લોડ થયા • Save Demo દબાવો';
    }
    if(type==='loaded'&&data?.added){
      s.dirty=true;
      s.note.textContent='નવા વિષયના નમૂના ગુણ ઉમેર્યા • Save Demo દબાવો';
    }
    if(type==='dirty'&&s.group){s.dirty=true;s.note.textContent='સેવ બાકી'}
    if(type!=='save'||!s.group||s.saving)return;
    s.saving=s.dirty=true;
    s.note.textContent='સેવ થાય છે…';
    s.buttons.forEach(b=>b.disabled=true);
    let ok=false;
    try{
      await write(s,data);
      ok=true;s.dirty=false;s.note.textContent='✓ Demo Driveમાં સેવ થયું';
    }catch(err){s.note.textContent=err.message}
    finally{
      s.saving=false;s.buttons.forEach(b=>b.disabled=false);
      if(active(s))s.send({type:'saved',ok});
    }
  });
  async function start(group,verify,file=null){
    const privateMode=['9 General','10 General'].includes(group);
    if(current||!isAdminUser()||!accessToken||group&&!groups.includes(group))return;
    const panel=document.createElement('div');
    panel.id='demoPanel';
    panel.innerHTML='<div class="demoBar"><strong></strong><span role="status">તૈયાર થાય છે…</span><button>Save Demo</button><button>Reset Demo Data</button><button>Exit Testing Mode</button></div><iframe title="Teacher Portal Demo" sandbox="allow-scripts allow-modals allow-popups allow-downloads"></iframe>';
    const frame=panel.querySelector('iframe'),buttons=panel.querySelectorAll('button');
    const s=current={group,verify,token:accessToken,panel,frame,buttons,note:panel.querySelector('span'),file:'kavyam_demo_v1_'+group.replace(' ','_')+'.json',send:m=>frame.contentWindow.postMessage(m,'*')};
    s.privateMode=privateMode;
    if(privateMode)s.file='kavyam_private_comparison_'+parseInt(group)+'_general_v1.json';
    panel.querySelector('strong').textContent=privateMode?group+' • ખાનગી':'TESTING MODE • '+(group||'Run All Tests');
    buttons[0].hidden=buttons[1].hidden=true;
    buttons[0].onclick=()=>s.send({type:'saveNow'});
    buttons[1].onclick=()=>{
      if(confirm(group+'ના ડેમોમાં કરેલા ફેરફારો કાઢીને નમૂનો ફરી સેવ કરવો છે?'))s.send({type:'reset'});
    };
    buttons[2].onclick=leave;
    document.getElementById('master').inert=true;
    document.body.append(panel);document.body.style.overflow='hidden';
    try{
      await verify();
      if(!active(s))return;
      const [page,data]=await Promise.all([framePage(),group?read(s):null]);
      if(!active(s))return;
      if(privateMode){
        if(file){
          if(data&&!confirm('Save Demo કરવાથી અગાઉની ડેમો નોંધ બદલાશે. ફાઇલ ખોલવી છે?'))return close();
          if(file.size>1000000)throw Error('ફાઇલ ખૂબ મોટી છે.');
          try{s.pkg=JSON.parse(await file.text())}catch{throw Error('JSON ફાઇલ તપાસો.')}
          if(!active(s))return;
          if(!s.pkg)throw Error('ખાલી ફાઇલ.');
        }else if(!data){
          s.note.textContent='પહેલી વાર '+parseInt(group)+'-General-Register.json પસંદ કરો અને Save Demo દબાવો.';
          const input=document.createElement('input');
          input.type='file';input.accept='.json';input.id='privateMarks'+parseInt(group);
          input.onchange=()=>{
            const chosen=input.files[0];
            if(!chosen||!active(s))return;
            close();start(group,verify,chosen);
          };
          frame.replaceWith(input);
          input.style.cssText='margin:24px;max-width:90%;color:#142b50';
          return;
        }
      }
      s.data=file?null:data;
      s.timer=setTimeout(()=>{s.note.textContent='લોડ થવામાં વિલંબ. નેટવર્ક તપાસીને ફરી ખોલો.'},25000);
      frame.srcdoc=page;
    }catch(err){
      if(active(s))s.note.textContent=err.message||'Admin ચકાસણી નિષ્ફળ. ફરી લૉગિન કરો.';
    }
  }
  function dashboard(body,verify){
    if(!isAdminUser())return;
    body.innerHTML='<div class="demoHome"><h2>વર્ગ પસંદ કરો</h2><p>9 General અને 10 General માટે પહેલી વાર વર્ગની Register ફાઇલ પસંદ કરો. Save Demo પછી એ જ વર્ગ Adminની ખાનગી Driveમાંથી ખૂલશે. બીજા વિભાગોમાં નમૂનાના વિદ્યાર્થીઓ છે.</p><button id="demoRun">Run All Tests</button><p>આ તપાસ નવા નમૂના પર ચાલે છે. સાચવેલો ડેટા બદલાતો નથી. પ્રિન્ટ અને મોબાઇલ દેખાવ જાતે ચકાસો.</p><div id="demoGrid"></div></div>';
    body.querySelector('#demoRun').onclick=()=>start('',verify);
    for(const group of groups){
      const b=document.createElement('button');
      b.innerHTML='<b>ધોરણ '+group+'</b><small>'+(Number(group.split(' ')[0])<=10?'રજિસ્ટર, હાજરી, ગુણ અને પરિણામ':'રજિસ્ટર, વિષય પસંદગી અને હાજરી')+'</small>';
      b.onclick=()=>start(group,verify);
      body.querySelector('#demoGrid').append(b);
    }
    const area=document.createElement('details');
    area.className='comparison';
    area.innerHTML='<summary>9 અથવા 10 Generalની ફાઇલ બદલવી</summary>';
    for(const std of [9,10]){
      const label=document.createElement('label');
      label.textContent=std+' General ';
      const input=document.createElement('input');
      input.type='file';input.accept='.json';input.id='replaceMarks'+std;
      input.onchange=()=>{
        const file=input.files[0];
        input.value='';
        if(file)start(std+' General',verify,file);
      };
      label.append(input);area.append(label);
    }
    body.querySelector('.demoHome').append(area);
  }
  return {dashboard,close};
})();
