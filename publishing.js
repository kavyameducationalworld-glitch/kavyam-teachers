// Admin-only workflows. Never persist or reuse the teacher's login token here.
const Publishing=(()=>{
 const PDF='1F9t-Ja8mf2co6Vcvdzms8Izqi5HQpr2cBbY0C5zdRVM', DAY='1y-mXzHlHyi6QMagJ7WLsauPiUNTtpUvxYUYzDQEsmH4';
 const api='https://www.googleapis.com/',sheets='https://sheets.googleapis.com/v4/spreadsheets/';
 const views=new Map(), enc=encodeURIComponent;
 let session=0,auth=null,busy=false;
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
 const options=xs=>xs.map((x,i)=>`<option value="${i}">${safe(x)}</option>`).join('');
 const select=(id,label,xs)=>`<label>${label}<select id="${id}">${options(xs)}</select></label>`;
 const field=(id,label,value='',type='text')=>`<label>${label}<input type="${type}" id="${id}" value="${safe(value)}"></label>`;
 const btn=(id,label,kind='')=>`<button type="button" id="${id}" class="${kind}">${label}</button>`;
 const link=(url,name)=>/^https:\/\/(drive\.google\.com|docs\.google\.com|meet\.google\.com|wa\.me|calendar\.google\.com)\//.test(url)?`<a target="_blank" rel="noopener noreferrer" href="${safe(url)}">${safe(name)} ↗</a>`:'';
 const drive=id=>'https://drive.google.com/file/d/'+id+'/view';
 const fail=m=>{throw Error(m)};
 function check(id){if(id!==session||!isAdminUser()||Date.now()>=adminExpires)fail('Admin login ફરી કરો.')}
 async function connect(mode){
   const id=session;check(id);
   if(auth?.until>Date.now()+60000&&auth.mode===mode)return;
   const perms={updates:'spreadsheets',upload:'drive.file',publish:'drive.file spreadsheets',meet:'calendar.events.owned spreadsheets'};
   const scope='openid email '+perms[mode].split(' ').map(s=>api+'auth/'+s).join(' ');
   const t=await new Promise((ok,no)=>{
    const stop=()=>no(Error('Google પરવાનગી મળી નથી. Popup અને Google Cloudમાં API તપાસો.'));
    google.accounts.oauth2.initTokenClient({client_id:CLIENT_ID,scope,hint:ADMIN_EMAIL,include_granted_scopes:false,
      callback:r=>r.access_token?ok(r):stop(),error_callback:stop}).requestAccessToken();
   });
   const r=await fetch(api+'oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+t.access_token},cache:'no-store'});
   const u=await r.json();check(id);
   if(!u.email_verified||u.email?.toLowerCase()!==ADMIN_EMAIL)fail('Kavyam admin account પસંદ કરો.');
   auth={mode,token:t.access_token,until:Date.now()+Number(t.expires_in)*1000};
 }
 async function req(url,method='GET',data){
   const id=session;check(id);
   if(!auth||auth.until<=Date.now())fail('Google ફરી જોડો.');
   const headers={Authorization:'Bearer '+auth.token};
   let body=data;
   if(data&&!(data instanceof Blob)){headers['Content-Type']='application/json';body=JSON.stringify(data)}
   const r=await fetch(url,{method,headers,body,cache:'no-store'});
   const result=await r.json().catch(()=>({}));check(id);
   if(r.status===401)auth=null;
   if(!r.ok)fail(result.error?.message||'Google API '+r.status);
   return result;
 }
 const values=(book,tab,range)=>sheets+book+'/values/'+enc("'"+tab+"'!"+range);
 const read=async(book,tab,range)=>(await req(values(book,tab,range)+'?valueRenderOption=FORMULA')).values||[];
 const put=(book,tab,range,row)=>req(values(book,tab,range)+'?valueInputOption=RAW','PUT',{values:[row]});
 const append=(book,tab,range,row)=>req(values(book,tab,range)+':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS','POST',{values:[row]});
 const files=api+'drive/v3/files',folderType='application/vnd.google-apps.folder';
 const clean=s=>s.replace(/[\\/:*?"<>|']/g,'-').trim().slice(0,140);
 async function ensureStudioFolder(path){
   let parent='root';
   for(const p of ['Kavyam Studio',...path]){
     const folder=clean(p)||'General';
     const q=`'${parent}' in parents and trashed=false and mimeType='${folderType}' and name='${folder}'`;
     const existing=(await req(files+'?q='+enc(q)+'&fields=files(id,appProperties)')).files.find(f=>f.appProperties?.kavyam==='studio');
     parent=(existing||await req(files,'POST',{name:folder,mimeType:folderType,parents:[parent],appProperties:{kavyam:'studio'}})).id;
   }
   return parent;
 }
 async function upload(blob,name,path){
   const parent=await ensureStudioFolder(path);
   const b='kavyam_'+crypto.randomUUID();
   const meta={name,parents:[parent],appProperties:{kavyam:'studio'}};
   const payload=new Blob([`--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${b}\r\nContent-Type: ${blob.type}\r\n\r\n`,blob,`\r\n--${b}--\r\n`],{type:'multipart/related; boundary='+b});
   const file=await req(api+'upload/drive/v3/files?uploadType=multipart','POST',payload);
   if(!file.id)fail('Upload ચકાસો.');
   return file.id;
 }
 async function publish(ids,write){
   const grants=[];
   try{
     for(const id of ids){
       const url=files+'/'+enc(id)+'/permissions';
       const grant=await req(url,'POST',{type:'anyone',role:'reader',allowFileDiscovery:false});
       grants.push(url+'/'+enc(grant.id));
     }
     await write();
   }catch(e){
     for(const url of grants)try{await req(url,'DELETE')}catch{e.message+=' • Drive sharing તપાસો.'}
     throw e;
   }
 }
 const css=`:host{display:block;color:#142e51;font:500 15px/1.6 system-ui,sans-serif}
 *{box-sizing:border-box;min-width:0}article{padding:20px;border:1px solid #dbe4ef;border-radius:18px;background:white;margin:0 0 16px}
 h2{font-size:19px;margin:0 0 10px}small,p{display:block;color:#455c78;margin:6px 0 14px}small{font-size:13px}
 label{display:block;font-weight:650;font-size:14px;margin-bottom:10px}input,select,textarea,button{font:inherit;border:1px solid #c4d1e3;border-radius:9px;padding:10px;background:white;color:#16345d;width:100%;display:block;margin-top:4px}
 .lineControls{padding:9px;background:#edf3ff;border-radius:10px}.lineControls button{min-width:42px;min-height:42px}.lineControls output{font-weight:750;font-variant-numeric:tabular-nums;min-width:48px;text-align:center}
 .answerText{height:clamp(280px,40vh,480px);line-height:1.75;font-size:17px}.points button{padding:5px 12px}.points button[data-point]:not([data-point=""]){font-size:20px;line-height:1.4}
 textarea{min-height:110px;resize:vertical}button,a{width:auto;cursor:pointer;font-weight:700;font-size:14px}button:hover{border-color:#115ac0}button:disabled{opacity:.5;cursor:wait}a{color:#224bb0;overflow-wrap:anywhere}
 .primary{color:white;background:#34459d;border-color:#34459d}.green{background:#006c59;color:white;border-color:#006c59}
 .row{display:flex;align-items:center;gap:9px;flex-wrap:wrap;margin:8px 0}.grid,.cols{display:grid;grid-template-columns:1fr 1fr;gap:12px}.cols{grid-template-columns:1.1fr 1fr;align-items:start}
 .mathBox{padding:7px 10px;margin:6px 0;background:#eef4ff;border-radius:10px;color:#274988}
 .mathBox summary{cursor:pointer;font-weight:700}.mathBox button{padding:6px 10px}.mathView{margin:8px 0;overflow:auto;background:white;text-align:center}
 #formulaStatus{color:#ac2440;overflow-wrap:anywhere}
 .preview [hidden]{display:none}
 .preview{position:sticky;top:12px}canvas{display:block;width:100%;max-width:480px;margin:auto;border-radius:9px}
 #note:not(:empty),.info{display:block;padding:12px 16px;border-radius:10px;background:#e1f4ee;color:#07574a;white-space:pre-wrap;overflow-wrap:anywhere;margin:10px 0}
 #note.error{background:#fff1e7;color:#9d3014}fieldset{border:0;margin:0;padding:0}
 .block{padding:10px;background:#f3f6fc;border-radius:10px;margin-bottom:12px}summary{cursor:pointer;font-weight:bold}
 @media(max-width:830px){.cols{display:block}.preview{position:static}article{padding:13px}.grid{gap:8px}}@media(max-width:460px){.grid{grid-template-columns:1fr}}`;
 function show(tab,body){
   if(!isAdminUser())return;
   if(!views.has(tab)){
    const host=document.createElement('div'),root=host.attachShadow({mode:'open'});
    views.set(tab,host);
    root.innerHTML=`<style>${css}</style><fieldset id="content"></fieldset><div role="status" id="note"></div><div id="links"></div>`;
    const $=id=>root.getElementById(id),v=id=>$(id).value.trim(),msg=(s,error=false)=>{ $('note').classList.toggle('error',error);$('note').textContent=s; };
    const sid=session;
    function on(id,fn){$(id).onclick=async()=>{
      if(busy)return;
      busy=true;$('content').disabled=true;msg('કામ ચાલુ છે…');
      try{check(sid);await fn();if($('note').textContent==='કામ ચાલુ છે…')msg('')}
      catch(e){msg(e.message,true)}
      finally{if(sid===session)busy=false;$('content').disabled=false;if($('note').textContent)$('note').scrollIntoView({block:'nearest'})}
    }}
    const log=(url,name)=>$('links').insertAdjacentHTML('afterbegin','<div>'+link(url,name)+'</div>');
    host.poster=({daily:dailyPanel,pdf:pdfPanel,studio:studioPanel,live:livePanel,generator:studioPanel,ppt:studioPanel})[tab]({$,v,msg,on,log,root,tab});
    if(tab==='pdf'||tab==='generator'){
     $('content').insertAdjacentHTML('afterbegin',`<div class="row">${btn('managerView','PDF Manager',tab==='pdf'?'primary':'')}${btn('generatorView','PDF Generator',tab==='generator'?'primary':'')}</div>`);
     $('managerView').onclick=()=>show('pdf',body);
     $('generatorView').onclick=()=>show('generator',body)
    }
   }
   body.replaceChildren(views.get(tab))
 }
 function clear(){session++;auth=null;busy=false;views.clear()}


 const topics=['9_Maths','9_Science','10_Maths','10_Science','11_Chemistry','12_Chemistry','GUJCET','Board_Papers','Extra Content'];
 function dailyPanel({$,v,msg,on}){
  const book='1nJWU1LbWoh7D6Pa8gDtan9jkgyTKa59-Es7X6sJ-8Ho', name='Education Updates';
  const categories=['Exam','Application','Admission','Result','Scholarship','Research','Internship','Competition','Circular','Other'];
  const headers=["Title","Category","Publish Date","Last Date","Status","Show on Home","Details · વિગત","Official URL","Apply URL"];
  const states=['Draft','Published','Archived'];
  const iso=ms=>new Date(ms).toISOString().slice(0,10);
  const today=()=>iso(Date.now()+19800000);
  const day=n=>typeof n==='number'?iso((n-25569)*86400000):'';
  const num=s=>s?Date.parse(s+'T00:00:00Z')/86400000+25569:'';
  const url=id=>{
   const s=v(id);if(!s)return '';
   try{const u=new URL(s);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
   fail('લિંક https:// થી શરૂ થવી જોઈએ.');
  };
  const form=['headline','kind','start','end','state','home','detail','source','apply'];
  let list=[],index=0,before='',dirty=false;
  $('content').innerHTML=`<article style="background:linear-gradient(115deg,#f3faff,#dcf1ff)">
   <h2>Education Updates</h2>
   <small>બોર્ડના સમાચાર માટે <a href="https://www.gsebeservice.com/Web/circular" target="_blank" rel="noreferrer">GSEB પરિપત્રો ↗</a> તપાસો. Official URLમાં બોર્ડની લિંક આપીને Published કરશો તો શિક્ષકોને GSEB Updatesમાં પણ દેખાશે.</small>
   <div class="row">${btn('load','Google Sheet જોડો','primary')}
    <a href="./education-updates.html" target="_blank" rel="noopener">વિદ્યાર્થીનું પેજ ↗</a>
    ${link('https://docs.google.com/spreadsheets/d/'+book+'/edit#gid=1262730','શીટ ખોલો')}</div>
   <small>અપડેટ ઉમેરવા કે સુધારવા માટે Adminના Google એકાઉન્ટથી શીટ જોડો.</small>
   <label>અપડેટ પસંદ કરો<select id="pick" disabled><option>નવી અપડેટ</option></select></label></article>
   <article id="edit" hidden>
    ${field('headline','શીર્ષક *')}
    <div class="grid">${select('kind','વિભાગ',categories)}${select('state','સ્થિતિ',states)}
     ${field('start','પ્રકાશન તારીખ *','','date')}${field('end','છેલ્લી તારીખ','','date')}</div>
    <label class="row"><input type="checkbox" style="width:20px;height:20px;margin:0" id="home">હોમપેજ પર બતાવો</label>
    <small>હોમપેજ પર પસંદ કરેલી અપડેટ્સમાંથી હાલની સૌથી નવી ૩ Published અપડેટ્સ દેખાશે.</small>
    <label>વિગત<textarea id="detail" rows="5"></textarea></label>
    <div class="grid">${field('source','સત્તાવાર લિંક','','url')}${field('apply','અરજીની લિંક','','url')}</div>
    <small>Draft અને Archived અપડેટ્સ વિદ્યાર્થીઓના પેજ પર દેખાતી નથી. શીટમાં ખાનગી માહિતી લખશો નહીં.</small>
    <div class="row">${btn('save','સાચવો','green')}${btn('newEntry','+ નવી અપડેટ')}</div></article>`;
  function free(r){return r.every((x,i)=>x===''||x==null||(i===5&&x===false))}
  const signature=r=>JSON.stringify(headers.map((_,i)=>r?.[i]??''));
  async function rows(){
   await connect('updates');
   const rs=await read(book,name,'A1:I');
   if(signature(rs[0])!==signature(headers))fail('શીટના કૉલમ બદલાયા છે. શીટ તપાસો.');
   return rs;
  }
  function reset(i){
   const r=list[i]||[];
   index=i;before=signature(r);dirty=false;
   $('pick').value=String(i);
   $('headline').value=i?r[0]:'';
   $('kind').value=String(i?categories.indexOf(r[1]):0);
   $('start').value=i?day(r[2]):today();$('end').value=i?day(r[3]):'';
   $('state').value=String(i?states.indexOf(r[4]):0);
   $('home').checked=!!i&&r[5]===true;
   for(let j=6;j<9;j++)$(form[j]).value=i?r[j]??'':'';
   $('save').disabled=!!i&&(r.some(x=>typeof x==='string'&&x.startsWith('='))||!day(r[2])||(!!r[3]&&!day(r[3])));
   msg($('save').disabled?'ફૉર્મ્યુલા અથવા તારીખ તપાસવા માટે શીટ ખોલો.':'',$('save').disabled);
  }
  function display(rs,i){
   list=rs;const pick=$('pick');pick.options.length=0;
   pick.add(new Option('+ નવી અપડેટ','0'));
   rs.map((r,k)=>({r,k})).filter(({r,k})=>k&&r[0])
    .sort((a,b)=>b.r[2]-a.r[2]||b.k-a.k)
    .forEach(({r,k})=>pick.add(new Option('['+r[4]+'] '+r[0],String(k))));
   pick.disabled=false;$('edit').hidden=false;$('load').textContent='શીટ ફરી વાંચો';reset(i);
  }
  const discard=()=>!dirty||confirm('સાચવ્યા વગરના ફેરફારો છોડવા છે?');
  $('edit').oninput=()=>{dirty=true;msg('')};
  $('pick').onchange=()=>{if(discard())reset(+$('pick').value);else $('pick').value=String(index)};
  $('newEntry').onclick=()=>{if(discard()){reset(0);$('headline').focus()}};
  on('load',async()=>{if(discard())display(await rows(),0)});
  on('save',async()=>{
   const title=v('headline'),a=v('start'),b=v('end'),state=states[$('state').selectedIndex],category=categories[$('kind').selectedIndex];
   if(!title||title.startsWith('=')||!category||!state||!a||!Number.isFinite(num(a)))fail('શીર્ષક, વિભાગ, સ્થિતિ અને પ્રકાશન તારીખ તપાસો.');
   if(b&&b<a)fail('છેલ્લી તારીખ પ્રકાશન પહેલાંની ન હોઈ શકે.');
   if(v('detail').startsWith('='))fail('વિગતની શરૂઆતમાં = ન મૂકો.');
   const row=[title,category,num(a),num(b),state,$('home').checked,v('detail'),url('source'),url('apply')];
   const rs=await rows();
   if(index&&before!==signature(rs[index]))fail('આ અપડેટમાં બીજો ફેરફાર થયો છે. શીટ ફરી વાંચો.');
   if(rs.some((r,i)=>i&&i!==index&&String(r[0]||'').trim()===title))fail('આ શીર્ષક પહેલેથી છે. અલગ શીર્ષક લખો.');
   let i=index||rs.findIndex((r,j)=>j>0&&free(r));if(i<0)i=rs.length;
   const n=i+1;
   await put(book,name,'A'+n+':I'+n,row);
   const saved=await read(book,name,'A1:I');
   if(signature(saved[i])!==signature(row))fail('સેવની ખાતરી થઈ નથી. ફરી સેવ કરતાં પહેલાં શીટ તપાસો.');
   display(saved,i);
   msg('સાચવ્યું ✓  '+state+(state==='Published'?(a>today()?' · પ્રકાશન તારીખે દેખાશે.':b&&b<today()?' · છેલ્લી તારીખ પસાર થઈ ગઈ છે.':' · પેજ પર દેખાવામાં થોડો સમય લાગી શકે છે.'):''));
  });
 }

 function pdfPanel({$,v,msg,on,log}){
  $('content').innerHTML=`<article><h2>Kavyam Classes · PDF Manager</h2>
   <p>વિષય પસંદ કરીને શીટ ખોલો. ખાલી અને ભરેલી જગ્યાઓ સાથે દેખાશે.</p>
   ${select('subject','ધોરણ અને વિષય',topics)}
   <div class="row">${btn('load','શીટ ખોલો','primary')}${link('https://docs.google.com/spreadsheets/d/'+PDF+'/edit','PDF Manager')}</div>
   <div id="report"></div><div id="queue"></div>
   <div class="row">${btn('addFile','+ બીજી PDF')}${btn('draft','Drive Draft')}${btn('post','Upload & Publish','green')}</div>
   <small>Drive Draft ફક્ત Studio ફોલ્ડરમાં સાચવશે. Publish વખતે દરેક PDF માટે યોગ્ય જગ્યા પસંદ કરો. Hide કરવાથી શીટની લિંક દૂર થશે, Drive ફાઇલ યથાવત્ રહેશે.</small>
   <div id="history"></div></article>`;
  let tab,slots=[],queue=[];
  const historyKey='KavyamPDF.history.1';
  const history=()=>JSON.parse(localStorage.getItem(historyKey)||'[]');
  function remember(s){
   if(!s.url)return;
   localStorage.setItem(historyKey,JSON.stringify([{tab,cell:s.cell,url:s.url,label:s.label,identity:s.identity},...history()].slice(0,150)));
  }
  function reset(){
   tab=topics[v('subject')];slots=[];queue=[];$('queue').replaceChildren();$('history').replaceChildren();$('report').replaceChildren();msg('');
   $('post').disabled=$('addFile').disabled=$('draft').disabled=true
  }
  $('subject').onchange=reset;reset();
  async function load(){
   await connect('publish');
   const rows=await read(PDF,tab,'A1:Z1000');
   const special=tab==='Board_Papers'?3:tab==='Extra Content'?2:0;
   if(!rows.length||(!special&&rows[0][0]!=='Chapter No')||(special&&!/URL|Link/i.test(rows[0][special])))fail('શીટનું માળખું તપાસો.');
   reset();
   rows.forEach((r,i)=>{
    if(!i||!r[0])return;
    rows[0].forEach((title,j)=>{
     const url=String(r[j]||'');
     if(!title||String(title).startsWith('=')||(special?j!==special:j<2)||url&&!/^https:\/\/drive\.google\.com\//.test(url))return;
     const cell=String.fromCharCode(65+j)+(i+1);
     slots.push({cell,url,label:[...r.slice(0,special||2),title].join(' • '),identity:JSON.stringify([r.slice(0,special||2),title]),row:i+1,col:j,chapter:String(r[0])});
    })
   });
   if(!slots.length)fail('ઉપલબ્ધ જગ્યાઓ મળી નથી.');
   const missing=slots.filter(s=>!s.url);
   $('report').innerHTML=`<details class="info"><summary>બાકી ${missing.length} / ${slots.length} · યાદી જુઓ</summary>${missing.map(s=>safe(s.label)).join('<br>')}</details>`;
   $('post').disabled=$('addFile').disabled=$('draft').disabled=false;add();
   const old=history().filter(h=>h.tab===tab&&slots.some(s=>s.cell===h.cell&&s.identity===h.identity&&!s.url));
   if(old.length){
    $('history').innerHTML=select('prior','આ બ્રાઉઝરમાંથી છુપાવેલી / જૂની PDF',old.map(x=>x.cell+' '+x.label+' '+x.url.slice(-12)))+btn('restore','ફરી બતાવો');
    on('restore',async()=>{const h=old[v('prior')],s=slots.find(x=>x.cell===h.cell);
     if(!confirm(h.label+' પર આ લિંક ફરી મૂકવી છે? '+h.url))return;
     await connect('publish');await change(s,h.url);await load();msg('લિંક ફરી મૂકી છે.')})
   }
  }
  async function verify(s){
   const r=(await read(PDF,tab,'A'+s.row+':Z'+s.row))[0]||[],head=(await read(PDF,tab,'A1:Z1'))[0]||[];
   if(JSON.stringify([r.slice(0,tab==='Board_Papers'?3:2),head[s.col]])!==s.identity||String(r[s.col]||'')!==s.url)fail('શીટ બદલાઈ છે. ફરી ખોલો.');
  }
  async function change(s,url){
   await verify(s);remember(s);await put(PDF,tab,s.cell,[url]);s.url=url;
  }
  function add(){
   const row=document.createElement('div');row.className='block';
   row.innerHTML=`<select aria-label="PDF માટે જગ્યા">${options(slots.map(s=>(s.url?'✓ ':'○ ')+s.cell+' · '+s.label))}</select><div class="row"></div><input aria-label="PDF" type="file" accept="application/pdf,.pdf"><div class="row"><button>Preview</button><button>Hide</button><button>દૂર કરો</button></div>`;
   const box=row.querySelector('select'),input=row.querySelector('input'),[preview,hide,remove]=row.querySelectorAll('button');
   const item={slot:()=>slots[box.value],input,box};queue.push(item);$('queue').append(row);
   const idx=slots.findIndex(s=>!s.url&&!queue.slice(0,-1).some(x=>x.slot()===s));box.selectedIndex=Math.max(0,idx);
   box.onchange=()=>{item.id=null;const s=item.slot();row.querySelector('.row').innerHTML=link(s.url,'હાલની PDF');hide.disabled=!s.url};box.onchange();
   input.onchange=()=>item.id=null;
   preview.onclick=()=>{if(!input.files.length)return msg('PDF પસંદ કરો.',true);const u=URL.createObjectURL(input.files[0]);window.open(u,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(u),120000)};
   remove.onclick=()=>{queue=queue.filter(x=>x!==item);row.remove();if(!queue.length)add()};
   hide.onclick=async()=>{
     const s=item.slot();if(busy||!confirm(s.label+' છુપાવવી છે? લિંક ફરી બતાવવા આ જ બ્રાઉઝર વાપરો.'))return;
     busy=true;$('content').disabled=true;
     try{await connect('publish');await change(s,'');await load();msg('લિંક છુપાવી છે.')}catch(e){msg(e.message,true)}finally{busy=false;$('content').disabled=false}
   }
  }
  async function run(live){
   const todo=queue.filter(t=>t.input.files.length);if(!todo.length)fail('PDF પસંદ કરો.');
   if(new Set(todo.map(t=>t.slot().cell)).size!==todo.length)fail('એક જગ્યા બે વાર પસંદ થઈ છે.');
   if(live&&!confirm('લિંક ધરાવતા દરેક વ્યક્તિ PDF વાંચી શકશે. પ્રકાશિત કરવી છે?\n'+todo.map(t=>(t.slot().url?'Replace · ':'')+t.slot().label+' ← '+t.input.files[0].name).join('\n')))return;
   await connect(live?'publish':'upload');
   for(const t of todo){
    const s=t.slot(),file=t.input.files[0];
    if(!(await file.slice(0,5).text()).startsWith('%PDF-'))fail('PDF તપાસો · '+file.name);
    if(live)await verify(s);
    if(!t.id){t.id=await upload(file.slice(0,file.size,'application/pdf'),clean(tab+'_'+s.cell+'_'+s.label)+'.pdf',['PDF',tab,s.chapter]);log(drive(t.id),s.label)}
    if(live){
      await publish([t.id],()=>change(s,drive(t.id)));
      t.input.value='';t.box.onchange();t.box.selectedOptions[0].textContent='✓ '+s.cell+' · '+s.label;
      log(s.url,'Published · '+s.cell);
    }
   }
   if(live)await load();
   msg(live?'શીટમાં લિંક સાચવી છે.':'Driveમાં સાચવ્યું. આ જ સેશનમાં Publish કરી શકો છો.')
  }
  on('load',load);on('addFile',add);on('post',()=>run(true));on('draft',()=>run(false))
 }


 const kinds=['100 Most Important Questions','Daily Questions','Study Challenges','Live Class','Custom Image'];
 const questionTabs=['10_Science_100Q','12_Organic_Conversions','12_Naming_Reactions'];
 const daily=['9_Maths','9_Sci','10_Maths','10_Sci','11_Elements','11_Chem','12_Chem'];
 const folderTabs=[questionTabs,daily,['Std9 Challenge','Std10 Challenge','Std11 Challenge','Std12 Challenge']];
 const layouts=['ફક્ત લખાણ','ચિત્ર ઉપર','ચિત્ર નીચે','ચિત્ર ડાબે','ચિત્ર જમણે','બે ચિત્ર','ડાબે ચિત્ર • લખાણ ફરતે','જમણે ચિત્ર • લખાણ ફરતે','કોષ્ટક (કૉલમ માટે | વાપરો)','સમીકરણ'];
 let database;const openDB=()=>database??=new Promise((resolve,reject)=>{
  const r=indexedDB.open('kavyamCreator',1);
  r.onupgradeneeded=()=>r.result.createObjectStore('projects');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)
 });
 async function local(method,...args){
  const tx=(await openDB()).transaction('projects','readwrite'),store=tx.objectStore('projects');
  return new Promise((ok,no)=>{const r=store[method](...args);tx.oncomplete=()=>ok(r.result);tx.onabort=()=>no(tx.error||Error('Draft સાચવી શકાયો નથી.'))})
 }
 // Feed clipboard and direct-link images through the normal file import and draft path.
 function imageSources(input,area=null){
  const box=document.createElement('div');
  box.innerHTML='<div class="row"><button type="button">Paste Image</button><input type="url" style="flex:1;min-width:145px" aria-label="Image URL" placeholder="Image URL · https://…"><button type="button">URL પરથી ઉમેરો</button></div><small role="status">Copy Image કર્યા પછી આ બૉક્સમાં Ctrl+V કરો અથવા ચિત્રની સીધી લિંક આપો.</small>';
  input.after(box);
  const [paste,add]=box.querySelectorAll('button'),url=box.querySelector('input'),note=box.querySelector('small');
  const types=['image/png','image/jpeg','image/webp'];
  const hint='ચિત્ર મળ્યું નથી. Copy Image કરી અહીં Ctrl+V કરો અથવા ફાઇલ પસંદ કરો.';
  function report(text){note.textContent=text;note.style.color='#a11942'}
  async function insert(file){
   if(!box.isConnected)return;
   if(!file||!types.includes(file.type))return report('PNG, JPG અથવા WebP ચિત્ર આપો.');
   if(file.size>15*1024*1024)return report('15 MB સુધીનું ચિત્ર આપો.');
   if(area&&input.closest('.pics').hidden){
    const layout=input.closest('.block').querySelector('[data-k=layout]');
    layout.value='2';layout.dispatchEvent(new Event('input'))
   }
   const transfer=new DataTransfer();
   transfer.items.add(new File([file],'Image-'+Date.now()+'.'+file.type.split('/')[1],{type:file.type}));
   input.files=transfer.files;
   note.textContent='';url.value='';
   await input.onchange({target:input})
  }
  function receive(e){
   const data=e.clipboardData;
   if(!data||e.target===area&&data.getData('text/plain').trim()&&!/^https?:\/\/\S+$/.test(data.getData('text/plain').trim()))return;
   const file=Array.from(data.files).find(f=>f.type.startsWith('image/'));
   if(!file)return;
   e.preventDefault();e.stopImmediatePropagation();insert(file)
  }
  url.addEventListener('paste',receive);
  area?.addEventListener('paste',receive,true);
  paste.onclick=async()=>{
   url.focus();
   try{
    for(const item of await navigator.clipboard.read()){
     const type=types.find(t=>item.types.includes(t));
     if(type)return await insert(await item.getType(type))
    }
    report(hint)
   }catch{report(hint)}
  };
  add.onclick=async()=>{
   let link;
   try{link=new URL(url.value)}catch{}
   if(!link||link.protocol!=='https:'||link.username||link.password)return report('ચિત્રની સીધી https:// લિંક આપો.');
   const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
   add.disabled=true;note.style.color='';note.textContent='ચિત્ર લોડ થાય છે…';
   try{
    const response=await fetch(link,{credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal});
    if(!response.ok||!types.includes(response.headers.get('content-type')?.split(';')[0]))throw Error();
    if(Number(response.headers.get('content-length'))>15*1024*1024)return report('15 MB સુધીનું ચિત્ર આપો.');
    await insert(await response.blob())
   }catch{report('લિંક પરથી ચિત્ર ખૂલ્યું નથી. '+hint)}
   finally{clearTimeout(timer);add.disabled=false}
  };
  url.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();add.click()}};
 }
 async function imageFrom(file){
   if(!['image/jpeg','image/png','image/webp'].includes(file.type))fail('PNG, JPG અથવા WebP પસંદ કરો.');
   const img=new Image();img.src=URL.createObjectURL(file);
   try{await img.decode();return img}finally{URL.revokeObjectURL(img.src)}
 }
 // Encode very tall answers in strips so no full-height browser canvas is needed.
 async function tallPNG(height,render){
   const width=1200, stride=1+width*4;
   const stream=new CompressionStream('deflate'),writer=stream.writable.getWriter();
   const compressed=new Response(stream.readable).arrayBuffer();
   for(let top=0;top<height;top+=1024){
     const n=Math.min(1024,height-top);
     const ctx=render(0,top,n).getContext('2d');
     const rgba=ctx.getImageData(0,0,width,n).data;
     const rows=new Uint8Array(stride*n);
     for(let i=0;i<n;i++)rows.set(rgba.subarray(i*width*4,(i+1)*width*4),i*stride+1);
     await writer.write(rows);
   }
   await writer.close();
   function chunk(type,bytes){
     const buf=new Uint8Array(12+bytes.length),view=new DataView(buf.buffer);
     view.setUint32(0,bytes.length);
     buf.set(new TextEncoder().encode(type),4);buf.set(bytes,8);
     let crc=0xffffffff;
     for(let i=4;i<buf.length-4;i++){
       crc^=buf[i];
       for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
     }
     view.setUint32(buf.length-4,~crc);return buf
   }
   const header=new Uint8Array(13),dims=new DataView(header.buffer);
   dims.setUint32(0,width);dims.setUint32(4,height);header.set([8,6],8);
   return new Blob([Uint8Array.of(137,80,78,71,13,10,26,10),chunk('IHDR',header),
     chunk('IDAT',new Uint8Array(await compressed)),chunk('IEND',new Uint8Array())],{type:'image/png'})
 }
 function paint(model,continuous=false){
  const {kind,sub,ch,no,marks,blocks,mode,lineSpacing=100}=model;
  const scale=lineSpacing/100;
  const canvas=model.shared||document.createElement('canvas'),g=canvas.getContext('2d');
  const ink='#102749',accent=['#006c63','#ad480d','#643ba4','#a11e45','#1654a2'][kind];
  const wide=model.format===2,fixed=wide?675:model.format===1?1697:0;
  const mixed=model.format===1&&model.columns===2;
  const two=mixed||(model.format===1&&model.columns===1),columnScale=525/1090;
  let inAnswer=false;
  const start=model.contentTop??(wide?125:284),limit=wide?605:fixed?1572:1910,room=limit-start;
  continuous=continuous&&!fixed;
  let pages=[[]],y=start,pending=null;
  function row(h,fn,continued=false){
   if(!two&&!continuous&&y+h+(pending?.h||0)>limit){pages.push([]);y=start}
   if(pending){pages.at(-1).push({...pending,y,heading:true,inAnswer});y+=pending.h;pending=null}
   pages.at(-1).push({y,h,fn,continued,inAnswer});y+=h
  }
  function rect(x,y,w,h,color){g.fillStyle=color;g.fillRect(x,y,w,h)}
  function font(n,b,italic=false){g.font=(italic?'italic ':'')+(b?'bold ':'')+n+'px "Noto Sans Gujarati",Shruti,Arial,sans-serif'}
  function text(t,x,y,n,b,color,w,italic){font(n,b,italic);g.fillStyle=color;g.fillText(t,x,y,w)}
  function lines(t,w,n,b){
    font(n,b);const out=[];
    for(const para of t.split('\n')){
      let line='';
      for(const word of para.trim().split(/\s+/)){
       const next=line?line+' '+word:word;
       if(g.measureText(next).width<=w){line=next;continue}
       if(line)out.push(line);line=word;
       if(g.measureText(word).width>w){
        line='';for(const x of Intl.Segmenter?new Intl.Segmenter('gu').segment(word):Array.from(word)){
         const c=x.segment||x;if(line&&g.measureText(line+c).width>w){out.push(line);line=''}line+=c
        }
       }
      }out.push(line)
    }return out
  }
  function fit(img,w,h,crop){
   const cx=img.naturalWidth*crop/200,cy=img.naturalHeight*crop/200;
   const sw=img.naturalWidth-2*cx,sh=img.naturalHeight-2*cy,scale=Math.min(w/sw,Math.min(h,room-24-(pending?.h||0))/sh);
   const dw=sw*scale,dh=sh*scale;
   return {h:dh,draw(x,y){
    x+=(w-dw)/2;
    g.drawImage(img,cx,cy,sw,sh,x,y,dw,dh);
    g.save();g.strokeStyle='#51718e';g.lineWidth=3;
    g.strokeRect(x-2,y-2,dw+4,dh+4);g.restore()
   }}
  }
  const segmenter=Intl.Segmenter&&new Intl.Segmenter('gu');
  const size=n=>wide?Math.round(n*.66):Number(n);
  let last='';
  for(const b of blocks){
   if((mode===1&&b.section)||(mode===2&&!b.section)||(!b.body&&!b.images.length))continue;
   inAnswer=!!b.section&&(!model.shared||!!b.qa);
   const title=b.qaStart?'પ્રશ્ન '+b.qa:b.section?'જવાબ':'પ્રશ્ન';
   const L=b.qaStart&&b.layout===1?2:b.layout,n=size(b.size);
   const heading=b.qaStart||b.qaAnswer||(last!==title&&kind<3);
   let inline=heading&&!b.section&&!!b.body.trim()&&L!==8;
   if(heading&&b.section&&last)y-=size(18);
   last=title;
   if(heading&&b.section){
    pending={h:size(56),fn:t=>{
     rect(55,t+size(4),7,size(38),accent);
     text(title,79,t+size(37),size(34),true,accent,900)
    }}
   }else if(heading&&!inline){
    pending={h:size(91),fn:t=>{rect(55,t+size(19),8,size(52),accent);text(title,85,t+size(61),size(44),true,accent,900)}}
   }

   // Styles use the same UTF-16 offsets as textarea selections.
   function wrap(source,column,offset=0,imageHeight=Infinity){
    const out=[];
    let runs=[],used=0,max=0,indent=0,point=0,nextPoint=0,height=0,width=column,first=true;
    function flush(newParagraph=false){
     // Keep clearance for tall equations even at the tightest setting.
     const line=runs.reduce((t,r)=>Math.max(t,r.line||0),0)||1.55;
     const extra=max*(line*scale-1.55)/2;
     let base=max*1.14+extra,depth=max*.41+extra;
     for(const r of runs)if(r.math){
      base=Math.max(base,r.up+r.px*.18);depth=Math.max(depth,r.height-r.up+r.px*.18)
     }
     const h=max?Math.ceil(base+depth):Math.ceil(size(32)*scale);
     out.push({runs,indent:out.length?indent+point:0,max,h,base});
     height+=h;
     runs=[];used=max=0;
     if(newParagraph){nextPoint=0;first=true}
     point=nextPoint;
     width=(height>=imageHeight?1090:column)-indent-point
    }
    function run(s,style={}){
     const px=size(style.size??b.size),bold=style.bold??b.bold;
     font(px,bold,style.italic);
     return {...style,s,px,bold,color:style.color||b.color,w:g.measureText(s).width}
    }
    function add(r){runs.push(r);used+=r.w;max=Math.max(max,r.px)}
    if(inline){
     const label=run(title,{size:b.qaStart?38:44,bold:true,color:accent});
     indent=label.w+52;
     add({...label,label:true,w:indent});inline=false
    }
    // Tokens retain source offsets. Measure the actual gap instead of inferring one space.
    let previousEnd=0;
    function spacing(value,style){
     return run(value.replace(/\t/g,'    ').replace(/\s/g,' '),style)
    }
    function placeGap(gap,itemWidth,display=false){
     if(used&&!runs.at(-1).label&&(display||used+gap.w+itemWidth>width)){
      flush();return
     }
     // Keep explicit indentation without pushing the first word outside the column.
     if(!used||runs.at(-1).label)gap.w=Math.min(gap.w,Math.max(0,width-used-itemWidth));
     if(gap.w)add(gap)
    }
    for(const m of StudioMath.tokens(source,L===9)){
     const leading=m.formula?m[0].match(/^[ \t]*/)[0]:'';
     const gap=spacing(source.slice(previousEnd,m.index)+leading,b.styles?.[offset+previousEnd]);
     previousEnd=m.index+m[0].length;
     if(m.formula){
      const style=b.styles?.[offset+m.index]||{},px=size(style.size??b.size);
      const shape=model.math.get(m.formula,style.color||b.color);
      if(shape){
       placeGap(gap,shape.w*px,m.formula.display);
       const scale=Math.min(px,Math.max(1,width-used)/shape.w,(room-120)/shape.h);
       add({math:shape.img,w:shape.w*scale,height:shape.h*scale,up:shape.up*scale,px:scale});
       first=false;
       if(m.formula.display&&source.slice(m.index+m[0].length).match(/^[ \t]*[^\s]/))flush();
       continue
      }
     }
     if(m[0]==='\n'){if(!runs[0]?.label||runs.length>1)flush(true);continue}
     const word=m[0],parts=[];
     let prev,chunk='',i=m.index+offset;
     for(const item of segmenter?segmenter.segment(word):word){
      const c=item.segment||item,style=b.styles?.[i];
      if(chunk&&(style?.color!==prev?.color||style?.size!==prev?.size||style?.bold!==prev?.bold||style?.italic!==prev?.italic||style?.underline!==prev?.underline||style?.highlight!==prev?.highlight||style?.line!==prev?.line)){
       parts.push(run(chunk,prev));chunk=''
      }
      chunk+=c;prev=style;i+=c.length
     }
     parts.push(run(chunk,prev));
     // Draw decorative bullets on canvas even when the device lacks symbol fonts.
     if(first&&L!==8&&/^(?:✽|✦|⏺[\uFE0E\uFE0F]?)$/u.test(word)){
      parts.length=1;
      parts[0].symbol=word[0];parts[0].w=parts[0].px*.86
     }
     const total=parts.reduce((sum,r)=>sum+r.w,0);
     const marker=first&&L!==8&&/^(?:\(?[0-9૦-૯]+[.)।]|[•●▪◦○✽✦-]|⏺[\uFE0E\uFE0F]?)$/u.test(word);
     first=false;
     placeGap(gap,total);
     for(const r of parts){
      if(used+r.w<=width){add(r);continue}
      let piece='';
      for(const item of segmenter?segmenter.segment(r.s):r.s){
       const c=item.segment||item;
       font(r.px,r.bold,r.italic);
       if(used+g.measureText(piece+c).width>width){
        if(piece)add({...r,s:piece,w:g.measureText(piece).width});
        flush();piece=''
       }
       piece+=c
      }
      if(piece)add({...r,s:piece,w:g.measureText(piece).width})
     }
     if(marker){
      const after=spacing(source.slice(previousEnd).match(/^[^\S\n]*/)[0]);
      const hanging=gap.w+total+after.w;
      if(hanging+indent<column-120)nextPoint=hanging
     }
    }
    if(runs.length||source.endsWith('\n'))flush();
    return out
   }
   function write(line,x,t){
    x+=line.indent;
    const base=t+line.base;
    for(const r of line.runs){
     if(r.math){g.drawImage(r.math,x,base-r.up,r.w,r.height);x+=r.w;continue}
     if(r.symbol){
      g.save();g.translate(x+r.w/2,base-r.px*.36);g.scale(r.px,r.px);g.fillStyle=r.color;
      if(r.symbol==='✽'){
       for(let i=0;i<8;i++){
        g.beginPath();g.ellipse(0,-.18,.066,.18,0,0,2*Math.PI);g.fill();g.rotate(Math.PI/4)
       }
      }else{
       g.beginPath();
       if(r.symbol==='⏺')g.arc(0,0,.29,0,2*Math.PI);
       else{
        g.moveTo(0,-.39);
        for(let i=0;i<4;i++){g.quadraticCurveTo(.07,-.07,.39,0);g.rotate(Math.PI/2)}
       }
       g.fill()
      }
      g.restore();x+=r.w;continue
     }
     if(r.label)rect(x,base-r.px,7,r.px+6,accent);
     if(r.highlight)rect(x,base-r.px,r.w,r.px*1.32,r.highlight);
     text(r.s,x+(r.label?24:0),base,r.px,r.bold,r.color,r.w,r.italic);
     if((b.under||r.underline)&&!r.label)rect(x,base+r.px*.18,r.w,3,r.color);
     x+=r.w
    }
   }
   const paragraph=ls=>ls.forEach(l=>row(l.h,t=>write(l,55,t),l.indent>0));
   const pic=b.images[0],width=1090*b.width/100;
   const full=()=>{if(pic){const p=fit(pic,width,1220,b.crop);row(p.h+24,t=>p.draw((1200-width)/2,t+8))}};
   if(L===8){
    const grid=b.body.split('\n').map(s=>s.split('|')),w=1090/Math.max(...grid.map(r=>r.length));
    let offset=0;
    grid.forEach((r,i)=>{
     const cells=r.map(x=>{const ls=wrap(x,Math.max(1,w-22),offset);offset+=x.length+1;return ls});
     const count=Math.max(1,...cells.map(x=>x.length));
     for(let k=0;k<count;k++){
      const h=Math.max(Math.ceil(n*1.55*scale),...cells.map(a=>a[k]?.h||0));
      row(h,t=>cells.forEach((a,j)=>{rect(55+j*w,t,w-3,h-2,i?'#eef4fb':'#dae7fa');if(a[k])write(a[k],65+j*w,t)}))
     }
    })
   }else if([3,4,6,7].includes(L)&&pic){
    const iw=Math.min(width,600),w=1050-iw,p=fit(pic,iw,1050,b.crop),left=L===3||L===6;
    let side=wrap(b.body,w,0,p.h);
    let num=0,height=0;
    while(num<side.length&&height+side[num].h<=Math.min(1230,room-16-(pending?.h||0))&&height<p.h)height+=side[num++].h;
    // A tall line that spills onto the next page gets the full width there.
    if(height<p.h&&num<side.length){
     inline=heading&&!b.section&&!!b.body.trim();
     side=wrap(b.body,w,0,height)
    }
    row(Math.max(p.h,height)+16,t=>{p.draw(left?55:1145-iw,t);for(const l of side.slice(0,num)){write(l,left?95+iw:55,t);t+=l.h}});
    paragraph(side.slice(num))
   }else{
    if(L===1)full();
    const drawPair=()=>{
     const pair=b.images.slice(0,2).map(x=>fit(x,530,1000,b.crop));
     row(Math.max(...pair.map(x=>x.h))+15,t=>pair.forEach((p,i)=>p.draw(55+i*560,t)))
    };
    if(L===5&&pic&&!b.qaStart)drawPair();
    if(L===9)for(const l of wrap(b.body,1060))row(l.h+20,t=>{rect(50,t,1100,l.h+12,'#edf7f6');write(l,70,t+5)});
    else paragraph(wrap(b.body,1090));
    if(L===2)full()
    if(L===5&&pic&&b.qaStart)drawPair();
   }
   if(b.caption)for(const line of lines(b.caption,1090,size(39),true))row(size(64),t=>text(line,55,t+size(47),size(39),true,accent,1090));
   if(pending)row(0,()=>{});
   y+=size(18)
  }
  // Lay out the existing measured rows in reading order, keeping headings attached.
  if(two){
   const source=pages[0],groups=[];
   for(let i=0;i<source.length;i++){
    const first=source[i],rows=[first];
    if(first.heading&&source[i+1])rows.push(source[++i]);
    const end=rows.at(-1);
    groups.push({rows,start:first.y,end:end.y+end.h})
   }
   pages=[[]];
   let cursor=start;
   function nextPage(){pages.push([]);cursor=start}
   function place(from,to,right){
    const origin=groups[from].start;
    for(let i=from;i<to;i++)for(const r of groups[i].rows){
     pages.at(-1).push({...r,y:cursor+(r.y-origin)*columnScale,right})
    }
    return (groups[to-1].end-origin)*columnScale
   }
   // Stop each answer at the next full-width row. Resume below the taller column.
   for(let from=0;from<groups.length;){
    const group=groups[from];
    if(mixed&&!group.rows[0].inAnswer){
     const height=group.end-group.start;
     if(cursor>start&&cursor+height>limit)nextPage();
     for(const r of group.rows)pages.at(-1).push({...r,y:cursor+(r.y-group.start),full:true});
     cursor+=height;
     if(from+1<groups.length)cursor+=groups[from+1].start-group.end;
     from++;continue
    }
    let stop=groups.length;
    if(mixed){
     stop=from+1;
     while(stop<groups.length&&groups[stop].rows[0].inAnswer)stop++
    }
    let capacity=(limit-cursor)/columnScale;
    if(group.end-group.start>capacity&&cursor>start){nextPage();capacity=room/columnScale}
    let mid=from+1;
    while(mid<stop&&groups[mid].end-groups[from].start<=capacity)mid++;
    let to=mid;
    while(to<stop&&groups[to].end-groups[mid].start<=capacity)to++;
    // Balance the last page without forcing an isolated heading or splitting a short list item.
    if(to===stop&&to-from>1){
     let best=Infinity;
     for(let j=from+1;j<to;j++){
      const left=groups[j-1].end-groups[from].start,right=groups[to-1].end-groups[j].start;
      if(Math.max(left,right)>capacity)continue;
      const score=Math.abs(left-right)+(groups[j].rows[0].continued?300:0);
      if(score<best){best=score;mid=j}
     }
    }
    const leftHeight=place(from,mid,false);
    const rightHeight=mid<to?place(mid,to,true):0;
    const height=Math.max(leftHeight,rightHeight);
    if(mixed&&rightHeight){
     pages.at(-1).push({y:cursor,h:height,full:true,fn:t=>rect(599,t,2,height,'#c9d8e8')})
    }
    cursor+=height;
    if(to<stop)nextPage();
    else if(to<groups.length)cursor+=18;
    from=to
   }
  }
  function draw(index,top=0,stripHeight=0,exporting=false){
    const rows=pages[index],end=rows.at(-1),h=fixed||Math.max(780,(end?end.y+end.h:420)+125);
    canvas.width=exporting&&fixed?(wide?1920:2480):1200;
    canvas.height=exporting&&fixed?(wide?1080:3508):stripHeight||Math.ceil(h);
    if(exporting&&fixed)g.scale(canvas.width/1200,canvas.height/h);
    g.translate(0,-top);rect(0,0,1200,Math.ceil(h),'white');
    if(model.shared){/* The designer paints its own header. */}
    else if(wide){
     rect(0,0,1200,66,ink);rect(0,66,1200,5,'#ffcb63');
     if(!model.shared&&portalLogo.naturalWidth){
      g.drawImage(portalLogo,35,6,54,54);g.globalAlpha=.05;g.drawImage(portalLogo,460,220,280,280);g.globalAlpha=1
     }
     text('Kavyam Classes',105,45,34,true,'#ffcb63',300);
     text(kind===4?sub:kinds[kind],430,44,26,true,'white',500);
     text([no?'#'+no:'',marks?marks+' ગુણ':''].filter(Boolean).join(' • '),960,44,26,true,'white',205);
     rect(0,71,1200,44,'#edf4fc');
     text([kind===4?'':sub,ch].filter(Boolean).join(' • '),55,103,26,true,accent,960);
     if(pages.length>1)text((index+1)+' / '+pages.length,1040,103,24,true,accent,135);
    }else{
    rect(0,0,1200,171,ink);rect(0,171,1200,8,'#ffcb63');
    if(!model.shared&&portalLogo.naturalWidth){
     g.save();g.beginPath();g.arc(101,84,58,0,7);g.clip();g.drawImage(portalLogo,43,26,116,116);g.restore();
     const side=Math.min(460,h-410);g.globalAlpha=.05;g.drawImage(portalLogo,600-side/2,(h+155-side)/2,side,side);g.globalAlpha=1
    }
    g.font='bold 56px Georgia,serif';g.fillStyle='#ffcb63';g.fillText('Kavyam Classes',190,76);
    text(kind===4?sub:kinds[kind],190,135,37,true,'white',765);text(no?'#'+no:'',963,marks?72:91,53,true,'white',194);if(marks)text(marks+' ગુણ',963,134,38,true,'#ffcb63',192);
    rect(0,179,1200,86,'#edf4fc');text([kind===4?'':sub,ch].filter(Boolean).join(' • '),55,237,40,true,accent,continuous?1090:930);
    if(!continuous&&pages.length>1)text((index+1)+' / '+pages.length,1002,237,36,true,accent,151);
    }
    if(two){
     if(!mixed&&rows.some(r=>r.right))rect(599,start,2,room,'#c9d8e8');
     for(const r of rows){
      if(r.full){r.fn(r.y);continue}
      g.save();g.translate((r.right?620:55)-55*columnScale,r.y);
      g.scale(columnScale,columnScale);r.fn(0);g.restore()
     }
    }else for(const r of rows)if(r.y+r.h+30>=top&&r.y<top+canvas.height+30)r.fn(r.y);
    if(wide){
     rect(0,h-55,1200,55,ink);rect(0,h-55,1200,4,'#ffcb63');
     text('Manish Sir  •  9099883075',44,h-16,24,true,'#ffcb63',460);
     text('Created with Kavyam Educational World',640,h-16,23,true,'white',526);
    }else{
    rect(0,h-100,1200,100,ink);rect(0,h-100,1200,6,'#ffcb63');
    text('Manish Sir  •  9099883075',44,h-37,34,true,'#ffcb63',460);
    text('Created with Kavyam Educational World',538,h-37,30,true,'white',620);
    }
    return canvas
  }
  return {draw,count:pages.length,async png(index=0){
    const last=pages[index].at(-1);
    const height=Math.ceil(last?last.y+last.h+125:780);
    if(continuous&&height>8000&&typeof CompressionStream==='function')return tallPNG(height,draw);
    const blob=await new Promise(ok=>draw(index,0,0,true).toBlob(ok,'image/png'));
    if(!blob)fail('આ બ્રાઉઝરમાં લાંબી PNG બની નથી. Chrome અપડેટ કરીને ફરી પ્રયાસ કરો.');
    return blob;
  }}
 }


 function studioPanel({$,v,on,msg,log,root,tab}){
  const design=tab==='generator'||tab==='ppt',wide=tab==='ppt';
  const draftKey=name=>design?[tab,name]:name;
  const block=(section=0)=>({section,body:'',size:section?60:64,width:40,layout:0,caption:'',bold:!section,under:false,color:'#142c4c',crop:0,files:[],images:[]});
  $('content').innerHTML=`<div class="cols"><article><h2>Image Studio</h2><small>PNG ડાઉનલોડ માટે Drive કે ફોલ્ડર જરૂરી નથી.</small>
   ${select('kind','Template',kinds)}<div id="target"></div>
   <div class="grid">${field('sub','ધોરણ / વિષય','ધોરણ 10 • વિજ્ઞાન')}${field('no','પ્રશ્ન નંબર / ID','01')}</div>
   <div class="grid">${field('ch','પ્રકરણ / વિષયવસ્તુ')}${field('marks','ગુણ • વૈકલ્પિક')}</div>${field('title','શીટ માટે શીર્ષક / Challenge વિષય')}
   <div class="row">${btn('undo','↶ Undo')}${btn('redo','↷ Redo')}</div>
   ${design?`<div class="row lineControls" role="group" aria-label="લાઇન વચ્ચેનું અંતર">
    <strong>લાઇન વચ્ચેનું અંતર</strong>
    <div class="row"><button type="button" id="lineLess" aria-label="અંતર ઘટાડો">−</button>
    <output id="linePercent" aria-live="polite">100%</output>
    <button type="button" id="lineMore" aria-label="અંતર વધારો">+</button>
    ${btn('lineReset','મૂળ અંતર')}</div>
   </div>`:''}
   <div id="blocks"></div><div class="row">${btn('addQ','+ પ્રશ્ન / લખાણ')}${btn('addA','+ જવાબ')}</div>
   <details><summary>Draft સાચવો અને ફરી ખોલો</summary><small>આ જ ઉપકરણ અને બ્રાઉઝરમાં સચવાશે.</small>${field('key','Draft નામ')}<div class="row">${btn('draft','Save Draft')}${btn('list','યાદી જુઓ')}</div><div id="drafts"></div></details>
   <div class="row">${btn('reset','Reset')}</div></article>
   <article class="preview"><h2>Preview</h2><div id="formulaStatus" role="status"></div>
   ${select('format','Image Size',['Auto','A4 · 2480 × 3508','16:9 · 1920 × 1080'])}
   <div id="columnOptions" hidden>${select('columns','A4 લખાણની ગોઠવણ',['એક કૉલમ','આખું પાનું બે કૉલમ','ફક્ત જવાબ બે કૉલમ'])}</div>
   <small id="sizeHint"></small>
   ${select('mode','ચિત્રમાં શું જોઈએ?',['પ્રશ્ન + જવાબ','માત્ર પ્રશ્ન','માત્ર જવાબ'])}
   <canvas id="preview"></canvas><div class="row">${btn('prev','‹')}<span id="position"></span>${btn('next','›')}</div>
   ${field('name','ફાઇલનું નામ • વૈકલ્પિક')}
   <div class="row">${btn('download','Download PNG','primary')}${btn('all','બધા ભાગ એક PNGમાં')}</div>
   <details><summary>Drive અને પ્રકાશન</summary>${field('folder','પેટા ફોલ્ડરનું નામ • વૈકલ્પિક')}
   <small id="drivePath" class="info"></small>
   ${btn('prepareFolder','Drive ફોલ્ડર બનાવો / ખોલો')}
   <small>પ્રથમ Save વખતે પણ આ ફોલ્ડર આપમેળે બનશે. ફોલ્ડર બનાવવાથી કોઈ ઇમેજ કે શીટ જાહેર થતી નથી.</small>
   <small>Save to Drive પસંદ કરેલું ચિત્ર સાચવશે. Publish માટે 100 Questions અને Challengeમાં પ્રશ્ન તથા જવાબની અલગ ઇમેજ જશે. Daily માટે Preview પ્રમાણે ઇમેજ જશે.</small>
   <div class="row">${btn('saveCloud','Save to Drive')}${btn('publish','Save & Publish','green')}</div></details>
   </article></div>`;
  let blocks=[block(),block(1)],index=0,history=[],future=[],drawing,version=0;
  function refresh(){
   const c=drawing.draw(index),p=$('preview');
   if(p.width!==c.width||p.height!==c.height){p.width=c.width;p.height=c.height}
   p.getContext('2d').drawImage(c,0,0)
  }
  const designer=design?createDesigner({$,v,on,msg,root,local,field,btn,select,paint,imageFrom,preview,current:()=>index,refresh,wide}):null;
  if(design)imageSources($('floatFile'));
  const textBlock=()=>({...block(1),size:wide?48:40});
  if(design){
   blocks=[textBlock()];
   $('addPage').onclick=()=>{
    mark();blocks.splice(groupEnd(),0,{...textBlock(),qa:selected,newPage:true});edit();
    index=drawing.count-1;preview();$('blocks').lastElementChild.querySelector('textarea').focus()
   };
   on('exportBook',async()=>{
    validateImage(0);
    await math.ready();
    await designer.exportBook(basename().replace(/\.(pdf|pptx)$/i,''))
   })
  }
  const pdf=tab==='generator';
  const questionPair=qa=>[{...block(),qa,qaStart:true,size:42,color:'#a11942'}, {...textBlock(),qa,qaAnswer:true}];
  let selected=pdf?1:0, loadingImages=0;
  const groupOf=b=>b.qa||0;
  const groups=()=>[...new Set(blocks.map(groupOf))];
  const groupEnd=()=>pdf?blocks.findLastIndex(b=>groupOf(b)===selected)+1:blocks.length;
  function showGroup(id){
   selected=id;
   edit();
   if(id===groups().at(-1)){index=drawing.count-1;preview()}
   $('blocks').querySelector('textarea')?.focus()
  }
  function appendQuestion(){
   if(loadingImages)return msg('ચિત્ર લોડ થાય ત્યાં સુધી રાહ જુઓ.',true);
   const ids=groups(),last=ids.at(-1)||0;
   if(selected && selected<last)return showGroup(selected+1);
   if(last&&!blocks.find(b=>b.qa===last&&b.qaStart).body.trim()){
    showGroup(last);return msg('પહેલાં પ્રશ્ન લખો.',true)
   }
   const missing=blocks.find(b=>b.layout>=1&&b.layout<=7&&b.images.length<(b.layout===5?2:1));
   if(missing){showGroup(groupOf(missing));return msg('ચિત્ર ઉમેરો અથવા ફક્ત લખાણ પસંદ કરો.',true)}
   mark();
   if(!last&&blocks.length===1&&!blocks[0].body.trim()&&!blocks[0].files.length&&!blocks[0].caption)blocks=[];
   const qa=last+1;
   blocks.push(...questionPair(qa));
   msg('');showGroup(qa)
  }
  if(pdf){
   blocks=questionPair(1);
   $('blocks').insertAdjacentHTML('beforebegin','<div class="row">'+btn('startQA','પ્રશ્ન–જવાબ')+btn('plainText','સાદું લખાણ')+'</div><small id="qaHelp">Next દબાવતાં આ પ્રશ્ન PDFમાં રહેશે અને પછીનો પ્રશ્ન તેની નીચે શરૂ થશે. લાંબું લખાણ આપમેળે આગળના પાને જશે.</small><select id="qaList" aria-label="પ્રશ્ન પસંદ કરો"></select>');
   $('blocks').insertAdjacentHTML('afterend','<div class="row">'+btn('nextQA','Next · આગળનો પ્રશ્ન →','primary')+btn('deleteQA','પ્રશ્ન કાઢો')+'</div>');
   $('startQA').onclick=()=>groups().some(Boolean)?showGroup(selected||groups().at(-1)):appendQuestion();
   $('plainText').onclick=()=>{
    if(loadingImages)return msg('ચિત્ર લોડ થાય ત્યાં સુધી રાહ જુઓ.',true);
    if(!groups().includes(0)){
     mark();
     if(blocks.length===2&&blocks.every(b=>!b.body&&!b.files.length&&!b.caption&&!b.layout))blocks=[];
     blocks.unshift(textBlock())
    }
    showGroup(0)
   };
   $('nextQA').onclick=appendQuestion;
   $('qaList').onchange=()=>showGroup(Number(v('qaList')));
   $('deleteQA').onclick=()=>{
    if(!selected||!confirm('પ્રશ્ન '+selected+' અને તેનો જવાબ કાઢવા છે?'))return;
    mark();blocks=blocks.filter(b=>b.qa!==selected);
    for(const b of blocks)if(b.qa>selected)b.qa--;
    if(!blocks.length)blocks=questionPair(1);
    showGroup(Math.min(selected,groups().at(-1)))
   }
  }
  const kind=()=>Number(v('kind')),target=()=>folderTabs[kind()]?.[v('tab')]||kinds[kind()];
  const math=StudioMath.session($('formulaStatus'),preview);
  let pasteMode='formatted';
  let lineSpacing=100;
  function setSpacing(value){
   if(!design)return;
   lineSpacing=Number.isInteger(value)&&value>=85&&value<=200?value:100;
   $('linePercent').value=lineSpacing+'%';
   $('lineLess').disabled=lineSpacing<=85;
   $('lineMore').disabled=lineSpacing>=200;
   $('lineReset').disabled=lineSpacing===100;
  }
  if(design){
   setSpacing(100);
   for(const [id,step] of [['lineLess',-5],['lineMore',5],['lineReset',0]]){
    $(id).onclick=()=>{mark();setSpacing(step?lineSpacing+step:100);preview()};
   }
  }
  const model=()=>({math,lineSpacing,kind:kind(),sub:v('sub'),no:v('no'),ch:v('ch'),marks:v('marks'),blocks,columns:Number(v("columns")),format:Number(v("format")),mode:Number(v('mode'))});
  const basename=()=>clean(v('name')||(design?[v('sub'),v('ch')].filter(Boolean).join('_'):'')||[target(),v('sub'),v('ch'),v('no')?'Q'+v('no'):'',['QA','Q','A'][Number(v('mode'))]].filter(Boolean).join('_')).replace(/\.png$/i,'')||'Kavyam';
  function imagePath(){
    const base=target()==='10_Science_100Q'?['Images','10-Science','Most Important 100 Questions']:['Images',target()];
    const extra=v('folder')||(target()==='10_Science_100Q'?'':v('ch')||'General');
    return extra?[...base,clean(extra)]:base
  }
  function displayPath(){
   $('drivePath').textContent=['Kavyam Studio',...imagePath()].join(' → ')
  }
  $('folder').oninput=displayPath;
  on('prepareFolder',async()=>{
    await connect('upload');
    const id=await ensureStudioFolder(imagePath());
    log('https://drive.google.com/drive/folders/'+id,'Drive ફોલ્ડર ખોલો · '+imagePath().at(-1));
    msg('ફોલ્ડર તૈયાર છે. ઇમેજ સાચવવા Save to Drive દબાવો.')
  });
  function preview(){
    displayPath();math.scan(blocks);
    const followEnd=pdf&&selected&&selected===groups().at(-1)&&drawing&&index===drawing.count-1;
    drawing=design?designer.compose(model()):paint(model());
    index=followEnd?drawing.count-1:Math.min(index,drawing.count-1);
    refresh();
    $('position').textContent='ભાગ '+(index+1)+' / '+drawing.count;
    $('prev').disabled=!index;$('next').disabled=index===drawing.count-1;$('all').hidden=drawing.count===1||!!model().format;
    $('columnOptions').hidden=model().format!==1;
    $('sizeHint').textContent=model().format?'દરેક ભાગ અલગ PNGમાં ડાઉનલોડ અથવા Driveમાં સાચવો. બધા ભાગ એક PNGમાં લેવા Auto પસંદ કરો.':'લખાણ પ્રમાણે ઊંચાઈ વધશે.';
    $('name').placeholder=basename()+'.png';$('publish').hidden=kind()>2;designer?.update()
  }
  function targets(){
    $('target').innerHTML=kind()<3?select('tab','પ્રકાશન વિભાગ',folderTabs[kind()]):'<select id="tab" hidden><option value="0"></option></select>';
    $('tab').onchange=()=>{const s=target();$('sub').value=s.replaceAll('_',' ').replace('100Q','').trim();preview()}
  }
  function snapshot(){return {blocks:blocks.map(b=>({...b})),lineSpacing}}
  function restoreSnapshot(state){blocks=state.blocks;setSpacing(state.lineSpacing);edit()}
  function mark(){history.push(snapshot());if(history.length>35)history.shift();future=[]}
  function edit(){
    version++;
    $('blocks').replaceChildren();
    if(pdf){
     const ids=groups();
     if(!ids.includes(selected))selected=ids.at(-1)||0;
     $('qaList').replaceChildren(...ids.map(n=>new Option(n?'પ્રશ્ન '+n:'લખાણ',n)));
     $('qaList').value=selected;
     for(const id of ['startQA','plainText']){
      const active=id==='startQA'?!!selected:!selected;
      $(id).classList.toggle('primary',active);
      $(id).setAttribute('aria-pressed',String(active))
     }
     $('qaList').hidden=$('nextQA').hidden=$('qaHelp').hidden=!selected;
     $('nextQA').textContent='Next · પ્રશ્ન '+(selected+1)+' →';
     $('deleteQA').hidden=!selected
    }
    blocks.forEach((b,i)=>{
      if(pdf&&groupOf(b)!==selected)return;
      const d=document.createElement('div');d.className='block';
      d.innerHTML=`<div class="row"><strong>${i+1} · ${kind()===4?'લખાણ':b.section?'જવાબ':'પ્રશ્ન'}</strong><button>↑</button><button>↓</button><button>કાઢો</button></div>
       <div class="row points"><strong>મુદ્દા</strong>
        <button data-point="○" aria-label="ખાલી વર્તુળ">○</button>
        <button data-point="•" aria-label="ભરેલું વર્તુળ">•</button>
        <button data-point="▪" aria-label="ચોરસ">▪</button>
        <button data-point="⏺︎" aria-label="મોટું ગોળ બુલેટ">⏺︎</button>
        <button data-point="✽" aria-label="ફૂલ">✽</button>
        <button data-point="✦" aria-label="ચાર ખૂણાનો તારો">✦</button>
        <button data-point="">બુલેટ દૂર કરો</button>
       </div>
       <div>Enter દબાવી નવો મુદ્દો ઉમેરો. ખાલી મુદ્દા પર Enter દબાવી યાદી પૂરી કરો.</div>
       ${design?`<div class="row"><select aria-label="Paste mode" class="pasteMode" style="width:auto;max-width:100%;color:#243a84;background:#eff4ff">
        <option value="formatted">Paste with Formatting</option><option value="plain">Paste as Plain Text</option>
       </select><span>અહીં લખાણ સુધારો. ફોર્મેટિંગ Preview માં જુઓ.</span></div><div class="pasteNote" role="status"></div>`:''}
       <textarea class="${b.section?'answerText':''}" aria-label="લખાણ ${i+1}" placeholder="ગુજરાતીમાં લખો કે પેસ્ટ કરો…" data-k="body"></textarea>
       <div class="row">
        <span>શબ્દો પસંદ કરો અથવા આખા લખાણ માટે પસંદગી ખાલી રાખો.</span>
        <input class="tint" type="color" value="#ae153b" aria-label="પસંદ કરેલો રંગ" style="width:42px;height:36px;padding:2px">
        <button class="applyTint">રંગ લગાવો</button>
        <button class="boldSelection" title="બોલ્ડ ચાલુ / બંધ">B</button>
        <button class="grow">A+</button><button class="shrink">A−</button>
        <button class="clearStyle">મૂળ શૈલી</button>
       </div>
       <select aria-label="ચિત્રની ગોઠવણ" data-k="layout">${options(layouts)}</select>
       <div class="pics"><input type="file" accept="image/png,image/jpeg,image/webp" multiple><small></small>
       <div class="grid"><label>પહોળાઈ %<input type="range" min="25" max="100" step="5" data-k="width"></label>
       <label>મધ્ય ભાગ Crop<input type="range" min="0" max="70" data-k="crop"></label></div>
       <input placeholder="ચિત્રનું શીર્ષક" data-k="caption"></div>
       <details><summary>ફૉન્ટ અને રંગ</summary><input type="range" min="28" max="120" data-k="size">
       <div class="row"><label>Bold<input type="checkbox" data-k="bold"></label><label>Underline<input type="checkbox" data-k="under"></label><input style="width:70px;padding:0" type="color" data-k="color"></div></details>`;
      if(design){
       d.querySelector('strong').textContent=(i+1)+' · '+(b.section?'લખાણ':'શીર્ષક');
       if(b.qaStart||b.qaAnswer){
        const name=b.qaStart?'પ્રશ્ન '+b.qa:'જવાબ';
        d.querySelector('strong').textContent=name;
        d.querySelector('textarea').placeholder=name+' લખો અથવા પેસ્ટ કરો…';
        d.querySelector('textarea').setAttribute('aria-label',name);
        if(b.qaStart)d.querySelector('[data-k=layout]').options[1].textContent='પ્રશ્ન નીચે • જવાબ ઉપર'
       }
       if(i&&!b.qaAnswer){
        const label=document.createElement('label'),box=document.createElement('input');
        box.type='checkbox';box.checked=!!b.newPage;box.style.cssText='display:inline;width:auto';
        label.append(box,wide?' નવી સ્લાઇડથી શરૂ કરો':' નવા પાનાથી શરૂ કરો');
        d.prepend(label);d.classList.toggle('pageStart',box.checked);
        box.onchange=()=>{mark();b.newPage=box.checked;d.classList.toggle('pageStart',box.checked);preview()}
       }
      }
      const [up,down,del]=d.querySelectorAll('button');
      up.disabled=!i;down.disabled=i===blocks.length-1;
      if(b.qaStart||b.qaAnswer)up.hidden=down.hidden=del.hidden=true;
      if(pdf){
       up.disabled ||= groupOf(blocks[i-1]||{})!==selected||!!blocks[i-1]?.qaStart||!!blocks[i-1]?.qaAnswer;
       down.disabled ||= groupOf(blocks[i+1]||{})!==selected||!!blocks[i+1]?.qaStart||!!blocks[i+1]?.qaAnswer;
      }
      const move=j=>{mark();blocks.splice(j,0,blocks.splice(i,1)[0]);edit()};
      up.onclick=()=>move(i-1);down.onclick=()=>move(i+1);
      del.onclick=()=>{mark();blocks.splice(i,1);edit()};
      const pics=d.querySelector('.pics'),toggle=()=>pics.hidden=b.layout<1||b.layout>7;toggle();
      d.querySelector('small').textContent=b.files.map(f=>f.name).join(', ')||'PNG / JPG / WebP';
      d.querySelector('input[type=file]').onchange=async e=>{
       const stamp=version,files=Array.from(e.target.files);if(!files.length)return;
       if(b.layout===5&&files.length===1&&b.files.length===1)files.unshift(b.files[0]);
       loadingImages++;try{
        const imgs=await Promise.all(files.map(imageFrom));if(stamp!==version)return;mark();
        const count=b.layout===5?2:1;
        b.files=files.slice(0,count);b.images=imgs.slice(0,count);
        blocks.splice(i+1,0,...imgs.slice(count).map((img,j)=>({...block(b.section),qa:b.qa,layout:1,width:90,files:[files[j+count]],images:[img]})));edit()
       }catch(e){msg(e.message,true)}finally{loadingImages--}
      };
      const area=d.querySelector('textarea');
      if(design)imageSources(pics.querySelector('input[type=file]'),area);
      if(design){
       const choice=d.querySelector('.pasteMode');
       choice.value=pasteMode;
       choice.onchange=()=>{
        pasteMode=choice.value;
        for(const select of $('blocks').querySelectorAll('.pasteMode'))select.value=pasteMode;
        area.focus({preventScroll:true})
       };
       area.addEventListener('paste',e=>{
        const data=e.clipboardData;
        if(!data||e.defaultPrevented)return;
        const plain=data.getData('text/plain'),html=data.getData('text/html');
        if(!plain&&!html)return;
        let rich;
        try{
         if(html&&(pasteMode==='formatted'||!plain))rich=StudioMath.formatted(html,b.size)
         else if(pasteMode==='formatted')rich=StudioMath.chatText(plain,b.size)
        }catch(err){msg(err.message,true)}
        const value=(pasteMode==='formatted'?rich?.text:null)||plain||rich?.text;
        if(!value)return;
        e.preventDefault();e.stopImmediatePropagation();
        const start=area.selectionStart,end=area.selectionEnd;
        const inserted=value.replace(/\r\n?/g,'\n');
        const styles={},delta=inserted.length-(end-start);
        for(const [key,style] of Object.entries(b.styles||{})){
         const i=Number(key);
         if(i<start)styles[i]=style;
         else if(i>=end)styles[i+delta]=style
        }
        if(pasteMode==='formatted'&&rich){
         for(const [key,v] of Object.entries(rich.styles))styles[start+Number(key)]=v
        }
        mark();
        area.setRangeText(inserted,start,end,'end');
        b.styles=styles;b.body=area.value;
        preview();
        d.querySelector('.pasteNote').textContent=pasteMode==='plain'?'સાદું લખાણ પેસ્ટ થયું.':
          rich&&Object.keys(rich.styles).length?'ફોર્મેટિંગ સાથે પેસ્ટ થયું. Preview જુઓ.':'લખાણ પેસ્ટ થયું. ક્લિપબોર્ડમાં ઓળખી શકાય તેવી શૈલી મળી નથી.'
       },true)
      }
      StudioMath.attach(area,(start,end,text)=>{
       mark();replaceText(start,end,text);area.focus();preview()
      });
      const bullet=/^[ \t]*(?:[○•▪●◦✽✦]|⏺[\uFE0E\uFE0F]?)(?:[ \t]+|$)/;
      function replaceText(from,to,value){
       area.setRangeText(value,from,to,'end');
       if(b.styles)shiftStyles(area.value);
       b.body=area.value
      }
      for(const button of d.querySelectorAll('[data-point]'))button.onclick=()=>{
       const symbol=button.dataset.point,s=area.selectionStart,e=area.selectionEnd;
       const first=b.body.slice(0,s).lastIndexOf('\n')+1;
       const edits=[];
       for(let pos=first;pos<e||pos===first;){
        const line=b.body.slice(pos).split('\n',1)[0],prefix=line.match(bullet)?.[0]||'';
        if((line.trim()||s===e||prefix)&&(!symbol?prefix:true)){
         edits.push([pos,pos+prefix.length,symbol?symbol+' ':''])
        }
        pos+=line.length+1
       }
       if(!edits.length)return;
       mark();
       let end=e;
       for(const [from,to,value] of edits.reverse()){
        replaceText(from,to,value);end+=value.length-(to-from)
       }
       area.focus({preventScroll:true});
       if(s===e){
        const cursor=Math.max(first+edits.at(-1)[2].length,end);
        area.setSelectionRange(cursor,cursor)
       }else area.setSelectionRange(first,Math.max(first,end));
       preview()
      };
      area.onbeforeinput=e=>{
       if(e.inputType!=='insertLineBreak'||e.isComposing||!e.cancelable)return;
       const s=area.selectionStart,end=area.selectionEnd;
       const start=b.body.slice(0,s).lastIndexOf('\n')+1;
       const prefix=b.body.slice(start,s).match(bullet)?.[0];
       if(!prefix)return;
       e.preventDefault();mark();
       if(!b.body.slice(start+prefix.length,s).trim())replaceText(start,end,'');
       else replaceText(s,end,'\n'+prefix);
       preview()
      };
      function styleSelection(action,absolute=false){
       let start=area.selectionStart,end=area.selectionEnd;
       const whole=start===end;
       const resize=n=>Math.max(28,Math.min(120,absolute?action:n+action));
       const key=action==='bold'?'bold':typeof action==='number'?'size':'color';
       const styles={...b.styles};
       mark();
       if(whole){
        if(action==='clear')b.styles={};
        else{
         b[key]=key==='bold'?!b.bold:key==='size'?resize(b.size):action;
         d.querySelector('[data-k='+key+']')[key==='bold'?'checked':'value']=b[key];
         for(const [i,old] of Object.entries(styles)){
          if(old[key]===undefined)continue;
          const st={...old};
          if(key==='size'&&!absolute)st.size=resize(old.size);
          else delete st[key];
          if(Object.keys(st).length)styles[i]=st;else delete styles[i]
         }
         b.styles=styles
        }
       }else{
        if(Intl.Segmenter){
         const segments=new Intl.Segmenter('gu').segment(b.body);
         start=segments.containing(start).index;
         const last=segments.containing(end-1);end=last.index+last.segment.length
        }
        for(const f of StudioMath.spans(b.body,b.layout===9)){
         if(f.index<end&&f.index+f.raw.length>start){
          start=Math.min(start,f.index);end=Math.max(end,f.index+f.raw.length)
         }
        }
        const bold=!(styles[start]?.bold??b.bold);
        for(let j=start;j<end;j++){
         if(action==='clear'){delete styles[j];continue}
         const st={...styles[j]};
         st[key]=key==='bold'?bold:key==='size'?resize(st.size??b.size):action;
         styles[j]=st
        }
        b.styles=styles;
        if(!absolute){area.focus({preventScroll:true});area.setSelectionRange(start,end)}
       }
       msg('');preview()
      }
      d.querySelector('.tint').onchange=e=>styleSelection(e.target.value);
      d.querySelector('.applyTint').onclick=()=>styleSelection(d.querySelector('.tint').value);
      d.querySelector('.boldSelection').onclick=()=>styleSelection('bold');
      d.querySelector('.grow').onclick=()=>styleSelection(6);
      d.querySelector('.shrink').onclick=()=>styleSelection(-6);
      d.querySelector('.clearStyle').onclick=()=>styleSelection('clear');
      function shiftStyles(next){
       const old=b.body,delta=next.length-old.length;
       let start=0,end=old.length;
       while(start<Math.min(old.length,next.length,area.selectionStart)&&old[start]===next[start])start++;
       while(end>start&&end+delta>start&&old[end-1]===next[end-1+delta])end--;
       const moved={};
       for(const [key,style] of Object.entries(b.styles)){
        const j=Number(key);
        if(j<start)moved[j]=style;
        else if(j>=end)moved[j+delta]=style
       }
       b.styles=moved
      }
      for(const a of d.querySelectorAll('[data-k]')){
       const k=a.dataset.k,prop=a.type==='checkbox'?'checked':'value';a[prop]=b[k];
       if(k==='size'||k==='color'){
        a.oninput=()=>styleSelection(k==='size'?Number(a.value):a.value,true);
        continue
       }
       a.oninput=()=>{mark();if(k==='body'&&b.styles)shiftStyles(a.value);b[k]=typeof b[k]==='number'?Number(a[prop]):a[prop];toggle();preview()}
      }
      $('blocks').append(d)
    });preview()
  }
  function init(){
   setSpacing(100);
   selected=pdf?1:0;blocks=pdf?questionPair(1):design?[textBlock()]:[block(),block(1)];history=[];future=[];index=0;
   for(const id of ['sub','no','ch','marks','title','folder','name','key'])$(id).value='';
   $('columns').value=$('format').value=$('mode').value='0';designer?.reset();targets();if(kind()<3)$('tab').onchange();edit()
  }
  $('kind').onchange=()=>{targets();if(kind()<3)$('tab').onchange();else $('sub').value='';edit()};
  for(const id of ['sub','ch','marks','no','name','mode','format','columns'])$(id).oninput=()=>{index=0;preview()};
  $('reset').onclick=()=>{if(confirm('હાલનું લખાણ અને ચિત્રો દૂર કરવાં છે?')){init();msg('');$('links').replaceChildren()}};
  $('undo').onclick=()=>{if(history.length){future.push(snapshot());restoreSnapshot(history.pop())}};
  $('redo').onclick=()=>{if(future.length){history.push(snapshot());restoreSnapshot(future.pop())}};
  function appendBlock(b){
   mark();
   if(pdf)blocks.splice(groupEnd(),0,{...b,qa:selected});else blocks.push(b);
   edit()
  }
  $('addQ').onclick=()=>appendBlock(design?textBlock():block());
  $('addA').onclick=()=>appendBlock(design?{...block(),size:wide?60:50}:block(1));
  $('prev').onclick=()=>{index--;preview()};$('next').onclick=()=>{index++;preview()};
  const keys=['kind','tab','sub','no','ch','marks','title','name','folder','mode','format','columns'];
  on('draft',async()=>{
    const name=v('key')||basename();if(await local('get',draftKey(name))&&!confirm('આ નામનો Draft બદલવો છે?'))return;
    if(pdf&&loadingImages)fail('ચિત્ર લોડ થાય ત્યાં સુધી રાહ જુઓ.');
    await local('put',{design:designer?.save(),lineSpacing,form:Object.fromEntries(keys.map(k=>[k,v(k)])),blocks:blocks.map(b=>({...b,images:[]}))},draftKey(name));msg('Draft સાચવ્યો · '+name)
  });
  on('list',async()=>{
   const ids=(await local('getAllKeys')).filter(k=>design?Array.isArray(k)&&k[0]===tab:typeof k==='string').map(k=>design?k[1]:k);if(!ids.length)fail('Draft નથી.');
   $('drafts').innerHTML=select('draftId','Draft',ids)+btn('open','ખોલો');
   on('open',async()=>{
    const name=ids[v('draftId')],d=await local('get',draftKey(name));
    if(design)await designer.restore(d.design);
    setSpacing(d.lineSpacing);
    for(const b of d.blocks)b.images=await Promise.all(b.files.map(imageFrom));
    $('kind').value=d.form.kind;targets();for(const k of keys)$(k).value=d.form[k]??'0';
    $('key').value=name;blocks=d.blocks;selected=blocks.at(-1)?.qa||0;history=[];future=[];index=0;edit();msg('Draft ખોલ્યો.')
   })
  });
  function validateImage(mode){
   if(pdf&&loadingImages)fail('ચિત્ર લોડ થાય ત્યાં સુધી રાહ જુઓ.');
   if(pdf&&blocks.some(b=>b.qaStart&&!b.body.trim()&&blocks.some(x=>x.qa===b.qa&&(x.body.trim()||x.images.length))))fail('ખાલી પ્રશ્નમાં લખાણ ઉમેરો.');
   const visible=blocks.filter(b=>mode===0||mode===b.section+1);
   if(!designer?.hasImages()&&!visible.some(b=>b.body.trim()||b.images.length&&b.layout>=1&&b.layout<=7))fail('લખાણ અથવા ચિત્ર ઉમેરો.');
   if(visible.some(b=>b.layout>=1&&b.layout<=7&&b.images.length<(b.layout===5?2:1)))fail('પસંદ કરેલી ગોઠવણ માટે ચિત્ર ઉમેરો.');
  }
  const output=async(mode,one=false)=>{
   await math.ready();
   validateImage(mode);
   if(design)return drawing.png(index);
   const result=paint({...model(),mode},!one);
   if(!one&&result.count>1)fail('પ્રકાશન માટે એકથી વધુ ભાગ હોય તો Auto પસંદ કરો.');
   return result.png(one?index:0)
  };
  async function download(one){
   try{
    const a=document.createElement('a');a.download=basename()+(one&&drawing.count>1?'-'+(index+1):'')+'.png';
    msg('PNG તૈયાર થઈ રહી છે…');
    const url=URL.createObjectURL(await output(model().mode,one));
    a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);msg('PNG તૈયાર છે.')
   }catch(e){msg(e.message,true)}
  }
  $('download').onclick=()=>download(true);$('all').onclick=()=>download(false);
  async function cloud(mode,suffix='',one=false){
   const blob=await output(mode,one);
   const id=await upload(blob,basename()+suffix+'.png',imagePath());
   log(drive(id),basename()+suffix);return id
  }
  on('saveCloud',async()=>{await connect('upload');await cloud(model().mode,model().format&&drawing.count>1?'-'+(index+1):'',!!model().format);msg('Driveમાં સાચવ્યું. શીટ બદલાઈ નથી.')});
  on('publish',async()=>{
    const tab=target(),k=kind(),question=blocks.filter(b=>!b.section).map(b=>b.body).join('\n').trim(),answer=blocks.filter(b=>b.section).map(b=>b.body).join('\n').trim();
    if(k>2||!v('no')&&k!==1)fail('વિભાગ અને પ્રશ્ન નંબર તપાસો.');
    if(k===2&&!v('title'))fail('Challengeનો વિષય લખો.');
    if(k===1)validateImage(model().mode);else{validateImage(1);validateImage(2)}
    await math.ready();
    if(model().format&&(k===1?[model().mode]:[1,2]).some(mode=>paint({...model(),mode}).count>1))
     fail('પ્રકાશન માટે એકથી વધુ ભાગ હોય તો Auto પસંદ કરો.');
    await connect('publish');
    const book=k?DAY:PDF,rows=await read(book,tab,'A1:G1000');
    if(rows[0]?.[k===0?4:k===1?1:6]!==['Answer URL','ContentURL','Answer Image URL'][k])fail('શીટની કૉલમ તપાસો.');
    const match=rows.map((r,i)=>i&&(k===1?r[0]===(v('title')||basename()):k===0?Number(r[0])===Number(v('no')):String(r[0])===v('no'))?i:0).filter(Boolean);
    if(match.length>1||!k&&!match.length)fail('શીટમાં પ્રશ્ન નંબર તપાસો.');
    const i=match[0],r=rows[i]||[],replace=i&&(k||r[1]||r[2]||r[4]);
    if(!confirm(tab+' · '+(replace?'હાલની નોંધ બદલાશે · '+String(r[1]||r[0]).slice(0,100):'નવી નોંધ')+'\nલિંક ધરાવનાર દરેકને જોઈ શકાશે. પ્રકાશિત કરવું છે?'))return;
    const ids=k===1?[await cloud(model().mode)]:[await cloud(1,'-Question'),await cloud(2,'-Answer')];
    const [q,a]=ids.map(drive);
    const row=!k?[question,q,'IMAGE',a]:k===1?[v('title')||basename(),q,'Active',v('ch')]:[v('no'),v('title'),question,answer,'Active',q,a];
    await publish(ids,async()=>{
      if(i){
        const n=i+1;if(JSON.stringify((await read(book,tab,'A'+n+':G'+n))[0])!==JSON.stringify(r))fail('શીટ બદલાઈ છે.');
        await put(book,tab,(!k?'B':'A')+n+':'+['E','D','G'][k]+n,row)
      }else await append(book,tab,k===1?'A:D':'A:G',row)
    });msg('શીટ અપડેટ થઈ · '+tab)
  });
  targets();edit();portalLogo.decode().then(preview).catch(()=>{});
  return (topic,info)=>{$('kind').value='3';init();$('sub').value=topic;blocks[0].body=info;edit()}
 }


 const channelURL='https://whatsapp.com/channel/0029VbEdv7w4Spk7e0Yscx0W';
 const calendar=api+'calendar/v3/calendars/primary/events';
 const india=t=>new Date(new Date(t).getTime()+19800000).toISOString().slice(0,16);
 const display=t=>india(t).slice(0,10).split('-').reverse().join('-')+' • '+india(t).slice(11)+' IST';
 function livePanel({$,v,on,msg,log}){
  const subjects=['Maths','Science','Chemistry','Physics','Biology','English','Gujarati'];
  $('content').innerHTML=`<article><h2>Live Class · Google Meet</h2>
  <small>Google Calendar • ભારતનો સમય (IST) • વર્ગ લેવા Google Meet ખૂલશે.</small>
  <div class="grid">${select('std','ધોરણ',['9','10','11','12'])}${select('subject','વિષય',subjects)}</div>
  ${field('topic','Topic')}${field('teacher','શિક્ષક','Manish Sir')}
  <div class="grid">${field('start','શરૂઆત',india(Date.now()+3600000),'datetime-local')}${field('end','સમાપ્તિ',india(Date.now()+7200000),'datetime-local')}</div>
  ${field('notes','Study Material • લિંક', '', 'url')}${field('record','Recording • લિંક', '', 'url')}
  ${select('access','લિંક કોને બતાવવી?',['ફક્ત Calendar • શીટમાં મૂકશો નહીં','જાહેર • Live Class શીટમાં મૂકો'])}
  <p>ખાનગી ક્લાસમાં પ્રવેશ માટે Meetમાં Host controls તપાસો. ફક્ત આ પેનલમાં બનાવેલા ક્લાસ અહીં દેખાશે.</p>
  <div class="row">${btn('schedule','Meet બનાવો','green')}${btn('new','નવો ક્લાસ')}${btn('load','મારા ક્લાસ','primary')}</div>
  <details><summary>Google API તપાસો</summary>
   <small>ફક્ત ઍક્સેસ તપાસાશે. કોઈ ફાઇલ, મીટિંગ કે શીટમાં ફેરફાર થશે નહીં.</small>
   <div class="row">${btn('checkFiles','Drive અને Sheets')}${btn('checkMeet','Calendar અને Sheets')}</div>
   <div id="checks" role="status"></div>
  </details></article><div id="events"></div>`;
  let current=null,events=[];
  const prop=e=>e.extendedProperties.private;
  function set(e){
    current=e;$('schedule').textContent=e?'ફેરફાર સાચવો':'Meet બનાવો';
    const p=e?prop(e):{};
    $('std').value=String(Number(p.std||9)-9);$('subject').value=String(Math.max(0,subjects.indexOf(p.subject)));
    for(const key of ['topic','teacher','notes','record'])$(key).value=p[key]||(key==='teacher'?'Manish Sir':'');
    $('access').value=p.public==='yes'?'1':'0';
    $('start').value=india(e?e.start.dateTime:Date.now()+3600000);$('end').value=india(e?e.end.dateTime:Date.now()+7200000);
  }
  async function diagnose(mode){
    const results=$('checks');
    results.replaceChildren();
    await connect(mode);
    const tasks=mode==='publish'?[
      ['Drive',files+'?pageSize=1&fields=files(id)',r=>Array.isArray(r.files)],
      ['PDF Manager',values(PDF,'9_Maths','A1:B1'),r=>r.values?.[0]?.[0]==='Chapter No']
    ]:[['Calendar',calendar+'?maxResults=1&fields=kind',r=>r.kind==='calendar#events']];
    tasks.push(['Live Class',values(DAY,'Live Class','A1:G1'),r=>r.values?.[0]?.[5]==='Meet Link']);
    for(const [label,url,valid] of tasks){
      const line=document.createElement('p');results.append(line);
      try{line.textContent=label+(valid(await req(url))?' ✓ વાંચી શકાય છે':' • માળખું તપાસો')}
      catch(e){line.textContent=label+' • '+e.message}
    }
  }
  on('checkFiles',()=>diagnose('publish'));
  on('checkMeet',()=>diagnose('meet'));
  function announcement(e){
    const p=prop(e),ended=Date.parse(e.end.dateTime)<=Date.now();
    return [
      ended?'🎓 Kavyam Classes • વર્ગ પૂર્ણ':'📚 Kavyam Classes • Live Class','',
      'ધોરણ '+p.std+'  |  '+p.subject,'વિષયવસ્તુ • '+p.topic,
      p.teacher?'👨‍🏫 '+p.teacher:'',
      '📅 '+display(e.start.dateTime).split(' • ')[0],
      '🕒 '+india(e.start.dateTime).slice(11)+' થી '+(india(e.start.dateTime).slice(0,10)!==india(e.end.dateTime).slice(0,10)?display(e.end.dateTime):india(e.end.dateTime).slice(11)+' IST'),
      !ended&&e.hangoutLink?'\n🎥 ક્લાસમાં જોડાવા માટે\n'+e.hangoutLink:'',
      p.notes?'\n📖 અભ્યાસ સામગ્રી\n'+p.notes:'',
      p.record?'\n▶️ રેકોર્ડિંગ\n'+p.record:'',
      '\nKavyam Educational World'
    ].filter(Boolean).join('\n')
  }
  function card(e,i){
    const p=prop(e),t=Date.parse(e.start.dateTime),end=Date.parse(e.end.dateTime);
    const status=Date.now()<t?'Upcoming':Date.now()<end?'Live now':'Completed';
    return `<article><small>${status} · ${p.public==='yes'?'Public':'Calendar only'}</small>
    <h2>${safe(e.summary)}</h2><p>${display(t)} – ${india(end).slice(11)}</p>
    <div class="row">${link(e.hangoutLink,'Start Class')}${link(e.htmlLink,'Calendar')}
    ${btn('channel'+i,'WhatsApp Channel','green')}${btn('copy'+i,'Copy Link')}${btn('edit'+i,'Edit')}${btn('poster'+i,'Poster')}${btn('sync'+i,'Sheet Sync')}${btn('cancel'+i,'Cancel Class')}</div>
    <div id="share${i}" class="block" hidden>
     <label>ચેનલ માટેનો મેસેજ • જરૂર હોય તો સુધારો<textarea id="message${i}" rows="10"></textarea></label>
     ${p.public!=='yes'?'<p>આ ક્લાસ ફક્ત Calendarમાં છે. ચેનલમાં પોસ્ટ કરશો તો બધી લિંક જાહેર થશે.</p>':''}
     <div class="row">${btn('send'+i,'મેસેજ કૉપી કરીને ચેનલ ખોલો','green')}${btn('text'+i,'ફક્ત કૉપી કરો')}</div>
     <small role="status" id="copied${i}">WhatsAppમાં Paste કરીને જાતે પોસ્ટ કરો. અહીં કરેલા ફેરફાર Calendarમાં સચવાશે નહીં.</small>
     <a href="${channelURL}" rel="noopener noreferrer" target="_blank">Kavyam Educational World ચેનલ ખોલો ↗</a>
    </div></article>`
  }
  function bindChannel(e,i){
    const box=$('share'+i),input=$('message'+i),tip=$('copied'+i);
    let edited=false;
    input.oninput=()=>{edited=true;tip.textContent='ફેરફાર પછી મેસેજ ફરી કૉપી કરો.'};
    $('channel'+i).onclick=()=>{
      box.hidden=!box.hidden;
      if(box.hidden)return;
      if(!edited)input.value=announcement(e);
      box.scrollIntoView({block:'nearest'})
    };
    async function copy(open){
      const text=input.value.trim();
      if(!text){tip.textContent='મેસેજ લખો.';return}
      if(open&&prop(e).public!=='yes'&&!confirm('આ ક્લાસ ફક્ત Calendarમાં છે. મેસેજ કૉપી કરીને ચેનલ ખોલવી છે?'))return;
      // Keep the channel navigation in the user gesture, even on popup-sensitive phones.
      input.focus();input.select();
      let copied=false;
      try{copied=document.execCommand('copy')}catch{}
      if(!copied){
       try{await navigator.clipboard.writeText(text);copied=true}catch{}
      }
      if(!copied){input.focus();input.select();tip.textContent='મેસેજ પસંદ છે. જાતે Copy કરી નીચેની ચેનલ લિંક ખોલો.';return}
      tip.textContent='કૉપી થયું ✓ ચેનલમાં Paste કરીને પોસ્ટ કરો. ચેનલ ન ખૂલે તો નીચેની લિંક વાપરો.';
      if(open)box.querySelector('a').click()
    }
    $('text'+i).onclick=()=>copy(false);
    $('send'+i).onclick=()=>copy(true)
  }
  async function sync(e,off=false){
    const p=prop(e),meet=e.hangoutLink;
    if(!meet)fail('Meet તૈયાર થાય પછી ફરી Sync કરો.');
    const tab='Live Class',rows=await read(DAY,tab,'A1:G1000');
    if(rows[0]?.[5]!=='Meet Link'||rows[0]?.[6]!=='Status')fail('Live Class શીટ તપાસો.');
    const i=rows.findIndex(r=>r[5]===meet);
    if(off||p.public!=='yes'){
     if(i>0)await put(DAY,tab,'F'+(i+1)+':G'+(i+1),['','Inactive']);
     return
    }
    const dt=india(e.start.dateTime),time=(Number(dt.slice(11,13))*60+Number(dt.slice(14)))/1440;
    const row=[Number(p.std),p.subject,p.topic,dt.slice(0,10).split('-').reverse().join('-'),time,meet,Date.parse(e.end.dateTime)>Date.now()?'Active':'Inactive'];
    if(i>0)await put(DAY,tab,'A'+(i+1)+':G'+(i+1),row);else await append(DAY,tab,'A:G',row)
  }
  function render(){
    $('events').innerHTML=events.map(card).join('')||'<article>ક્લાસ નથી.</article>';
    events.forEach((e,i)=>{
      bindChannel(e,i);
      on('copy'+i,async()=>{if(!e.hangoutLink)fail('ફરી લોડ કરો.');await navigator.clipboard.writeText(e.hangoutLink);msg('Meet લિંક કૉપી કરી.')});
      $('edit'+i).onclick=()=>{set(e);$('topic').focus()};
      $('poster'+i).onclick=()=>{
        const p=prop(e);
        if(views.has('studio')&&!confirm('Image Studioમાં હાલના લખાણની જગ્યાએ પોસ્ટર બનાવવું છે?'))return;
        document.querySelector('#master nav [data-go="studio"]').click();
        views.get('studio').poster(e.summary,[e.summary,display(e.start.dateTime)+' – '+india(e.end.dateTime).slice(11),p.teacher].join('\n'))
      };
      on('sync'+i,async()=>{await connect('meet');const latest=await req(calendar+'/'+enc(e.id));await sync(latest);msg('શીટ ચકાસી છે.')});
      on('cancel'+i,async()=>{
       if(!confirm(e.summary+' Calendarમાંથી રદ કરવો છે?'))return;
       await connect('meet');if(e.hangoutLink)await sync(e,true);await req(calendar+'/'+enc(e.id),'DELETE');
       if(current?.id===e.id)set(null);await list();msg('ક્લાસ રદ કર્યો.')
      })
    })
  }
  async function list(){
   await connect('meet');
   events=(await req(calendar+'?singleEvents=true&orderBy=startTime&maxResults=250&privateExtendedProperty=kavyam%3Dstudio&timeMin='+enc(new Date(Date.now()-30*86400000).toISOString()))).items||[];
   render()
  }
  on('load',list);$('new').onclick=()=>set(null);
  on('schedule',async()=>{
    const start=v('start'),end=v('end'),pub=Number(v('access')),std=String(Number(v('std'))+9),subject=subjects[v('subject')];
    if(!v('topic')||!start||!end||start>=end||(!current&&Date.parse(end+':00+05:30')<=Date.now()))fail('વિષય અને સમય તપાસો.');
    for(const key of ['record','notes'])if(v(key)&&!/^https:\/\/\S+$/.test(v(key)))fail('https:// લિંક આપો.');
    if(!confirm(pub?'Calendarમાં સેવ કરી Meet લિંક જાહેર શીટમાં મૂકવી છે?':'Calendarમાં સેવ કરવું છે? અગાઉ જાહેર કરેલી આ ક્લાસની લિંક શીટમાંથી દૂર થશે.'))return;
    await connect('meet');
    const p={kavyam:'studio',std,subject,topic:v('topic'),teacher:v('teacher'),notes:v('notes'),record:v('record'),public:pub?'yes':'no'};
    const time=t=>({dateTime:t+':00+05:30',timeZone:'Asia/Kolkata'});
    const body={summary:'Std '+std+' • '+subject+' • '+p.topic,start:time(start),end:time(end),description:[p.teacher,p.notes,p.record].filter(Boolean).join('\n'),extendedProperties:{private:p}};
    if(!current||!current.hangoutLink)body.conferenceData={createRequest:{requestId:crypto.randomUUID(),conferenceSolutionKey:{type:'hangoutsMeet'}}};
    const old=current;
    let e=await req(calendar+(old?'/'+enc(old.id):'')+'?conferenceDataVersion=1',old?'PATCH':'POST',body);
    current=e;$('schedule').textContent='ફેરફાર સાચવો';
    for(let i=0;i<5&&!e.hangoutLink;i++){await new Promise(ok=>setTimeout(ok,1200));e=await req(calendar+'/'+enc(e.id))}
    events=[e,...events.filter(x=>x.id!==e.id)];render();

    if(!e.hangoutLink)fail('Calendarમાં સાચવ્યું. Meet લિંક માટે Calendar તપાસો અને ફરી લોડ કરો.');
    if(pub||old&&prop(old).public==='yes')try{await sync(e)}catch(err){fail('Calendarમાં સાચવ્યું. Sheet Sync ફરી કરો. '+err.message)}
    set(null);msg(pub?'Calendar અને Live Class શીટમાં સાચવ્યું.':'Calendarમાં સાચવ્યું.')
  })
 }
 return {show,clear,get busy(){return busy}}
})();
