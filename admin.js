// Teacher records remain in the existing master service. School results stay in teacher Drive.
const ADMIN_EMAIL='kavyameducationalworld@gmail.com';
function isAdminUser(){return googleUser?.email?.trim().toLowerCase()===ADMIN_EMAIL && googleUser.email_verified===true}
function initAdminPortal(){if(isAdminUser()) Master.start()}
const Master=(()=>{
 const root=document.getElementById('master');
 const $=id=>document.getElementById(id);
 const html=v=>escapeNoticeHtml(String(v??'')).replace(/'/g,'&#39;');
 const nav={home:'ડૅશબોર્ડ',schools:'શાળાઓ',teachers:'શિક્ષકો',today:'આજના લૉગિન',notices:'નોટિસ',daily:'Daily Updates',quiz:'ઓનલાઇન ક્વિઝ',manage:'વેબસાઇટ અને સામગ્રી',pdf:'PDF Manager',studio:'Image Studio',live:'Live Class',ppt:'PPT Studio',demo:'Testing & Demo'};
 const paths=['M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z','M2 9l10-6 10 6H2z M5 12v6m5-6v6m5-6v6m4-6v6M2 21h20','M4 21v-2a5 5 0 015-5h2a5 5 0 015 5v2M6 7a4 4 0 108 0 4 4 0 10-8 0M17 5q5 4 0 7m1 3q4 1 3 6','M12 3a9 9 0 100 18 9 9 0 100-18M12 7v5l4 2','M3 9h5l12-5v16L8 15H3z M7 15l2 6h3l-2-5','M5 3h14v18H5zM8 8l1 1 2-3m2 2h3m-8 7 1 1 2-3m2 2h3','M3 5h18v15H3zM3 10h18M9 10v10'];
 paths.push('M5 3h10l4 4v14H5z M12 17V8m-4 4 4-4 4 4','M3 3h18v18H3z M3 17l6-6 5 5 3-3 4 4 M15 8h1','M3 6h12v12H3z M15 10l6-4v12l-6-4');
 paths.push('M3 4h18v12H3z M12 16v5m-5 0 5-5 5 5M8 12l3-4 3 3 2-2');
 paths.push("M8 3h8 M10 3v6L4 19q-1 2 2 2h12q3 0 2-2L14 9V3 M7 14h10");
 paths.splice(5,0,'M4 4h16v16H4z M8 2v4m8-4v4M4 9h16M8 13h8m-8 3h5');
 const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[Object.keys(nav).indexOf(k)]}"/></svg>`;
 const books=['1DlOAwHwvAINunjyh3Fa3WHDeu8d4L3w7JFoKY5U9EQE','1nJWU1LbWoh7D6Pa8gDtan9jkgyTKa59-Es7X6sJ-8Ho','1nJWU1LbWoh7D6Pa8gDtan9jkgyTKa59-Es7X6sJ-8Ho','1t8aMsMD2mhmZgZFHlGpLzQ-K7mZ0zuo7X1pBv5b4y3M'];
 const sheet=(b,g,label,range='')=>`<a class="link" target="_blank" rel="noopener noreferrer" href="https://docs.google.com/spreadsheets/d/${books[b]}/edit#gid=${g}${range?'&amp;range='+range:''}">${html(label)} <span>↗</span></a>`;
 const subjects={'9 Maths':0,'9 Sci':718216169,'10 Maths':252244078,'10 Sci':1541768771,'11 Chemistry':529651484,'12 Chemistry':998809827,GUJCET:397202796};
 const liveBase='https://script.google.com/macros/s/AKfycbzN76ZImB2Qa62VAeqoqHAS7mpehjP0-BWGAPvUJRo6F214fvVWcjD3rxil8Xl1QkfH/exec';
 let data,tab,school,rows,epoch=0,loading=false,writing=false,timer,draft='',pending='',lastRead='';
 const options=a=>a.map(v=>`<option>${html(v)}</option>`).join('');
 const empty=t=>`<p class="empty">${html(t)}</p>`;
 const go=(k,title=nav[k])=>`<button data-go="${k}">${icon(k)}${title}</button>`;
 function clear(){
   if(typeof PortalDemo!=="undefined")PortalDemo.close();
   Publishing.clear();epoch++;clearTimeout(timer);root.replaceChildren();root.hidden=true;root.inert=false;
   data=null;rows=[];loading=writing=false;school=draft=pending=lastRead='';
 }
 function start(){
   if(!isAdminUser()) return;
   clear();tab='home';root.hidden=false;
   root.innerHTML=`<aside><div class="brand"><b>K</b><div>Kavyam<small>EDUCATIONAL WORLD</small></div></div>
   <nav>${Object.keys(nav).map(k=>go(k)).join('')}</nav><div class="account">Admin<br>${ADMIN_EMAIL}</div></aside>
   <main><header><div><small>MASTER ADMIN</small><h1 id="mTitle"></h1></div><button data-act="refresh">↻ તાજું કરો</button><button data-act="out">લૉગઆઉટ</button></header>
   <div id="mInfo" role="status"></div><section id="mBody"></section></main>`;
   timer=setTimeout(()=>{if(isAdminUser())logoutUser()},Math.max(0,adminExpires-Date.now()-30000));
   refresh();
 }
 async function verify(){
   const token=accessToken;
   if(!isAdminUser()||!token||Date.now()>=adminExpires) throw Error();
   const res=await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
   if(token!==accessToken)throw Error();
   if(res.status===401){logoutUser();throw Error()}
   if(!res.ok)throw Error();
   const u=await res.json();
   if(token!==accessToken)throw Error();
   if(u.email_verified!==true||u.email?.toLowerCase()!==ADMIN_EMAIL){logoutUser();throw Error()}
 }
 async function refresh(){
   if(loading||writing||!isAdminUser())return;
   const id=epoch;loading=true;render();
   try{
     await verify();if(id!==epoch)return;
     const res=await fetch(MASTER_API_URL+'?action=adminSummary&email='+encodeURIComponent(ADMIN_EMAIL),{cache:'no-store'});
     const j=await res.json();if(id!==epoch)return;
     if(!res.ok||!j.ok||!Array.isArray(j.teachers)||!Array.isArray(j.schools)||!j.today)throw Error();
     data={...j,teachers:j.teachers.filter(t=>String(t.email).toLowerCase()!==ADMIN_EMAIL),notices:j.notices||[]};
     lastRead=new Date().toLocaleTimeString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
   }catch{if(id===epoch)data=null}
   finally{if(id===epoch){loading=false;render()}}
 }
 function render(){
   if(!isAdminUser()||root.hidden)return;
   $('mTitle').textContent=nav[tab];
   root.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',String(b.dataset.go===tab)));
   $('mInfo').textContent=loading?'માહિતી મેળવી રહ્યા છીએ…':data?portalDay(data.today)+'   ·   છેલ્લું અપડેટ '+lastRead+' IST':'શિક્ષકોની માહિતી મળી નથી. ફરી તાજું કરો અથવા લૉગિન તપાસો.';
   const body=$('mBody');
   if(tab==="demo")return PortalDemo.dashboard(body,verify);
   if(['pdf','studio','live','ppt','daily'].includes(tab))return Publishing.show(tab,body);
   if(tab==='quiz')return quiz(body);
   if(tab==='manage')return manage(body);
   if(!data){body.innerHTML=go('quiz')+go('daily')+go('manage');return}
   const {schools,teachers,notices}=data;
   if(tab==='home'){
     const active=teachers.filter(x=>x.status==='Active').length;
     const recent=teachers.filter(today);
     const cls=teachers.filter(t=>/class|વર્ગ/i.test(t.role)).length;
     const sub=teachers.filter(t=>/subject|વિષય/i.test(t.role)).length;
     body.innerHTML=`<div class="metrics">${[['schools',schools.length],['teachers',teachers.length],['today',recent.length],['notices',notices.length]].map(([k,n])=>`<button data-go="${k}">${icon(k)}<strong>${n}</strong>${nav[k]}</button>`).join('')}</div>
       <div class="pair"><article><h2>શિક્ષકોની વિગતો</h2>${[['સક્રિય',active],['વર્ગશિક્ષક',cls],['વિષય શિક્ષક',sub]].map(([k,n])=>`<div class="line">${k}<b>${n} / ${teachers.length}</b></div><progress max="${teachers.length||1}" value="${n}"></progress>`).join('')}</article>
       <article class="feature"><small>ONLINE QUIZ</small><h2>નવી ક્વિઝ તૈયાર કરો</h2><p>પ્રશ્નો ઉમેરો, સમય નક્કી કરો અને શેર કરવા માટે લિંક બનાવો.</p>${go('quiz','ક્વિઝ ખોલો')}</article></div>
       <article><div class="line"><h2>આજે લૉગિન કરેલા શિક્ષકો</h2>${go('today','બધા જુઓ')}</div>${recent.slice(0,5).map(t=>`<div class="line row"><b>${html(t.name)}</b><span>${html(t.school)}</span><span>${html(portalDay(t.lastLogin))}</span></div>`).join('')||empty('આજે હજી કોઈ લૉગિન નોંધાયું નથી.')}</article>
       <div class="bar">${go('notices','નોટિસ લખો')}${go('daily')}${go('manage')}</div>`;
   }else if(tab==='notices'){
     body.innerHTML=`<div class="pair"><article><h2>નવી નોટિસ</h2><form id="noticeForm"><label>પ્રાપ્તકર્તા<select id="mDest"><option value="ALL">બધી શાળાઓ</option>${schools.filter(s=>s.udise&&s.udise!=='-').map(s=>`<option value="${html(s.udise)}">${html(s.name)} · ${html(s.udise)}</option>`).join('')}</select></label>
     <label>સૂચના<textarea rows="6" id="mNotice" required>${html(draft)}</textarea></label><button class="primary">પ્રકાશિત કરો</button></form></article>
     <div><h2>અગાઉની નોટિસ · ${notices.length}</h2>${notices.map((n,i)=>`<article><small>${html(portalDay(n.time))} · ${n.dest==='ALL'?'બધી શાળાઓ':html(n.dest)}</small><p class="msg">${html(n.body)}</p><button class="danger" data-del="${i}">દૂર કરો</button></article>`).join('')||empty('કોઈ નોટિસ નથી.')}</div></div>`;
     if(pending)$('mDest').value=pending;
   }else{
     body.innerHTML=`<article><div class="bar"><input id="mSearch" type="search" placeholder="નામ, શાળા, મોબાઇલ, ઈમેલ કે UDISE" aria-label="શોધો">
     ${tab==='schools'?'':`<select id="mRole" aria-label="ભૂમિકા">${options(['બંને ભૂમિકા','વર્ગશિક્ષક','વિષય શિક્ષક'])}</select><select id="mStatus" aria-label="સ્થિતિ">${options(['બધી સ્થિતિ','Active','Inactive','Suspended'])}</select>${teachers.some(t=>t.stream)?'<select id="mStream" aria-label="વિભાગ">'+options(['બધા વિભાગ','General','Vocational'])+'</select>':''}`}
     <button data-act="csv">CSV ↓</button></div>${school?`<button data-go="teachers">${html(school)} ×</button>`:''}<div id="mRows"></div></article>`;list();
   }
 }
 function today(t){return String(t.lastLogin||'').startsWith(data.today)}
 function key(s){return String(s.udise&&s.udise!=='-'?s.udise:s.school||s.name)}
 function list(){
   const schools=tab==='schools',q=$('mSearch').value.toLowerCase().trim();
   rows=(schools?data.schools:data.teachers).filter(t=>{
     if(q&&!Object.values(t).join(' ').toLowerCase().includes(q))return false;
     if(schools)return true;
     if(school&&key(t)!==school||tab==='today'&&!today(t))return false;
     const role=$('mRole').selectedIndex;
     if(role===1&&!/class|વર્ગ/i.test(t.role)||role===2&&!/subject|વિષય/i.test(t.role))return false;
     return ['mStatus','mStream'].every((x,i)=>!$(x)?.selectedIndex||$(x).value===t[i?'stream':'status']);
   });
   $('mRows').innerHTML='<p>કુલ નોંધો · '+rows.length+'</p>'+rows.map((t,i)=>`<div class="line row"><div><b>${html(t.name||'—')}</b><p>${html(schools?'UDISE '+t.udise:(t.school||'')+' · '+(t.udise||''))}</p>
   ${schools?'':html([t.email,t.mobile].filter(Boolean).join(' · '))}</div><div>${schools?'શિક્ષકો '+html(t.total)+' · સક્રિય '+html(t.active)+' · આજે '+html(t.today):html([t.role,t.std,t.div,t.stream,t.status].filter(Boolean).join(' · '))}<p>છેલ્લું લૉગિન · ${html(portalDay(t.lastLogin)||'—')}</p></div>
   ${schools?`<button data-school="${i}">શિક્ષકો જુઓ →</button>`:t.status==='Inactive'?'Inactive':`<button data-status="${i}" class="${t.status==='Active'?'danger':''}">${t.status==='Active'?'સ્થગિત કરો':'સક્રિય કરો'}</button>`}</div>`).join('');
 }
 function csv(){
   if(!rows.length)return;
   const fields=tab==='schools'?['name','udise','total','active','today','lastLogin']:['name','school','udise','role','std','div','stream','email','mobile','status','lastLogin'];
   const cell=x=>'"'+String(x??'').replace(/^([\s]*[=+@-])/,"'$1").replace(/"/g,'""')+'"';
   const out=[fields,...rows.map(t=>fields.map(k=>k==='lastLogin'?portalDay(t[k]):t[k]))].map(r=>r.map(cell).join(',')).join('\r\n');
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',out],{type:'text/csv;charset=utf-8'}));a.download='Kavyam-'+tab+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
 }
 function manage(body){
   const groups=[
    ['Home અને મેનુ',1,[[20063433,'Home Menu'],[1262730,'Daily Updates'],[202612100,'Pages'],[202612101,'Page Buttons'],[71209124,'Banners'],[6329820,'Home Quotes']]],
    ['અભ્યાસ સામગ્રી',2,[[221921741,'Textbooks'],[721963462,'Board Papers'],]],
    ['Paper Generator',3,[[0,'Chapters'],[32894842,'Drive Links'],[1,'Config'],[4,'9 Maths'],[5,'9 Science'],[2,'10 Maths'],[3,'10 Science'],[6,'11 Chemistry'],[7,'12 Chemistry'],[8,'GUJCET Chemistry']]],
    ['Online Quiz',0,[[624900,'Quiz Settings'],[624901,'Quiz Library'],[624902,'Question Bank'],[624903,'Live Results']]]
   ];
   body.innerHTML='<p>સંપાદન માટે સંબંધિત Google Sheet નવી ટૅબમાં ખૂલશે. પ્રવેશ માટે શીટની પરવાનગી જરૂરી છે.</p><div class="pair">'+groups.map(([title,b,links])=>`<article><h2>${title}</h2>${links.map(([id,l])=>sheet(b,id,l)).join('')}</article>`).join('')+'</div>';
 }
 function quiz(body){
   if($('quizForm'))return;
   body.innerHTML=`<article class="feature"><small>ONLINE QUIZ · ADMIN</small>
   <h2>ક્વિઝ મેનેજ કરો</h2><p>નવી ક્વિઝ બનાવો, સમય ગોઠવો અને લિંક મેળવો. અહીંથી Live બંધ કરી શકશો, પરિણામ જોઈ શકશો અને વિજેતાની જાહેરાત તૈયાર કરી શકશો.</p>
   <a class="link" style="background:#ffda89;color:#182145;width:fit-content" target="_blank" rel="noopener noreferrer" href="https://script.google.com/macros/s/AKfycbx89e2NNjrIXtOfYOUIm7tmhDaC8-4j5YkWT8vqoww/dev?admin=1">ક્વિઝ મેનેજ કરો ↗</a>
   <p>એડમિનના Google એકાઉન્ટથી ખોલો. વિદ્યાર્થીઓને ‘લિંક મેળવો’માંથી મળતી લિંક જ મોકલો.</p></article>
   <details id="manualQuiz"><summary>Google Sheet દ્વારા ક્વિઝ બનાવો અથવા WhatsApp મેસેજ તૈયાર કરો</summary>
   <div class="bar">${sheet(0,624900,'Quiz Settings')}${sheet(0,624901,'Quiz Library')}${sheet(0,624902,'Question Bank')}${sheet(0,624903,'Live Results')}</div>
   <div class="pair"><article><h2>ક્વિઝ તૈયાર કરો</h2><form id="quizForm">
   <label>વિષય<select id="qs">${options(Object.keys(subjects))}</select></label>
   <label>ક્વિઝનું નામ<input id="qt" required placeholder="પ્રકરણ અને શીર્ષક"></label>
   <div class="bar"><label>પ્રકાર<select id="qm">${options(['Live','Practice'])}</select></label><label>મિનિટ<input type="number" min="1" max="1440" value="30" id="qmin" required></label></div>
   <label>શરૂઆત (IST)<input type="datetime-local" id="qstart" required></label>
   <label>અંત (IST)<input type="datetime-local" id="qend" required></label>
   <h2>બહુવિકલ્પી પ્રશ્નો</h2><div id="qCards"></div><button type="button" data-act="add">＋ પ્રશ્ન ઉમેરો</button>
   <button class="primary">શીટ માટે તૈયાર કરો</button></form><div id="qOutput"></div></article>
   <div><article><h2>ક્વિઝ Live કરવાની રીત</h2><ol>
   <li>પ્રશ્નો અને સમય ભરીને શીટ માટે તૈયાર કરો. ડ્રાફ્ટ આ ટૅબમાં જ રહેશે.</li>
   <li>વિષયની શીટમાં જૂના પ્રશ્નોની નકલ સાચવો. નવી યાદી A2 થી મૂકો અને વધેલી જૂની પંક્તિઓ તપાસો.</li>
   <li>Quiz Settingsમાં આપેલી પંક્તિ મૂકો અને એ જ પંક્તિ પસંદ રાખો.</li>
   <li><b>Kavyam Quiz → Publish selected settings row</b> પસંદ કરો. બંધ કરવા <b>Close selected live quiz</b> વાપરો.</li></ol></article>
   <article><h2>WhatsApp પર શેર કરો</h2><p>Quiz Libraryમાંથી એક પંક્તિના A થી C કૉલમ કૉપી કરીને અહીં મૂકો. લિંક મોકલતાં પહેલાં ખોલીને તપાસો.</p>
   <form id="shareForm"><label>Quiz ID · Subject · Title<textarea id="shareRow" required placeholder="Quiz Library → A:C"></textarea></label><button class="primary">મેસેજ બનાવો</button></form><div id="shareOut"></div></article></div></div></details>`;
   add();
 }
 function add(){
   const el=document.createElement('details');el.open=true;
   el.innerHTML=`<summary></summary><label>પ્રશ્ન<textarea required></textarea></label>${Array.from('ABCD',c=>`<label>${c}<input required></label>`).join('')}<label>સાચો વિકલ્પ<select>${options(['A','B','C','D'])}</select></label><label>સમજૂતી<textarea></textarea></label><label>ગુણ<input type="number" value="1" min="1" required></label><button type="button" data-act="remove" class="danger">પ્રશ્ન કાઢો</button>`;
   $('qCards').append(el);renumber();
 }
 function renumber(){
   $('qCards').querySelectorAll('button').forEach(b=>b.hidden=$('qCards').children.length===1);
   $('qCards').querySelectorAll('summary').forEach((s,i)=>s.textContent='પ્રશ્ન '+(i+1));
   $('qOutput').replaceChildren();
 }
 function output(id,txt,label){
   const field=document.createElement('textarea');field.readOnly=true;field.value=txt;field.setAttribute('aria-label',label);
   const b=document.createElement('button');b.type='button';b.textContent=label;
   b.onclick=async()=>{try{await navigator.clipboard.writeText(txt);b.textContent='કૉપી થયું ✓'}catch{field.select();b.textContent='Ctrl+C થી કૉપી કરો'}};
   $(id).append(field,b);
 }
 function build(){
   const safe=x=>x.trim().replace(/[\r\n\t]+/g,' ').replace(/^[=+@-]/,"'$&");
   const date=s=>{const [y,m,d,h,t]=s.split(/[-T:]/);return d+' '+('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[+m-1])+' '+y+' '+h+':'+t};
   const live=$('qm').value==='Live',a=$('qstart').value,b=$('qend').value;
   if(live&&a>=b)return alert('અંતનો સમય શરૂઆત પછી રાખો.');
   if(!$('qt').value.trim())return alert('ક્વિઝનું નામ લખો.');
   const questions=[],seen=new Set();
   for(const card of $('qCards').children){
     const [q,A,B,C,D,answer,info,marks]=[...card.querySelectorAll('input,select,textarea')].map(e=>safe(e.value));
     const choices=[A,B,C,D];
     if(!q||choices.includes('')||seen.has(q)||new Set(choices).size!==4){card.open=true;return alert('પ્રશ્ન અને ચાર અલગ વિકલ્પો લખો. પ્રશ્નોનું પુનરાવર્તન તપાસો.')}
     seen.add(q);questions.push(['Q'+(questions.length+1),'TEXT',q,...choices,'('+answer+') '+choices['ABCD'.indexOf(answer)],info,marks].join('\t'));
   }
   const sub=$('qs').value,row=$('qs').selectedIndex+2;
   $('qOutput').innerHTML='<h2>ડ્રાફ્ટ · '+questions.length+' પ્રશ્નો</h2><p>હજી શીટમાં ફેરફાર થયો નથી.</p>'+sheet(0,subjects[sub],sub+' · A2','A2');
   output('qOutput',questions.join('\n'),'પ્રશ્નો કૉપી કરો');
   $('qOutput').insertAdjacentHTML('beforeend',sheet(0,624900,'Quiz Settings · A'+row,'A'+row));
   output('qOutput',[sub,safe($('qt').value),live?date(a):'',live?date(b):'',$('qmin').value,$('qm').value].join('\t'),'સેટિંગ્સ કૉપી કરો');
 }
 function share(){
   const line=$('shareRow').value.trim(),[id,s,title]=line.split('\t');
   if(line.includes('\n')||!title||!Object.hasOwn(subjects,s)||!/^[-A-Za-z0-9_]+$/.test(id))return alert('Quiz Libraryમાંથી એક જ પંક્તિના A, B અને C કોષ પસંદ કરો.');
   if(s==='GUJCET')return alert('GUJCET માટે મોબાઇલ લિંકની ચકાસણી બાકી છે.');
   const std=s.split(' ')[0],url=liveBase+'?mobile=1&page='+std+'&qid='+encodeURIComponent(id);
   const msg='Kavyam Educational World • '+s+'\n'+title+'\nક્વિઝ રમો 👇\n'+url;
   $('shareOut').innerHTML=`<a class="link" target="_blank" rel="noopener noreferrer" href="${html(url)}">લિંક તપાસો ↗</a><a class="link" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent(msg)}">WhatsApp ખોલો ↗</a>`;
   output('shareOut',msg,'મેસેજ કૉપી કરો');
 }
 async function write(payload,question){
   if(!isAdminUser()||writing||loading||!confirm(question))return;
   const id=epoch;writing=true;root.inert=true;
   try{
     await verify();if(id!==epoch)return;
     await fetch(MASTER_API_URL,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...payload,adminEmail:ADMIN_EMAIL})});
     if(id!==epoch)return;
     writing=false;await refresh();if(id!==epoch)return;
     const ok=data&&(payload.action==='postNotice'?data.notices.some(n=>n.body===payload.body&&String(n.dest)===payload.dest):
       payload.action==='deleteNotice'?!data.notices.some(n=>n.id===payload.noticeId):data.teachers.some(t=>t.email===payload.targetEmail&&t.status===payload.status));
     if(ok&&payload.action==='postNotice'){draft=pending='';render()}
     $('mInfo').textContent=ok?'ફેરફાર ચકાસ્યો ✓':'ફેરફારની પુષ્ટિ મળી નથી. ફરી પ્રયાસ પહેલાં તાજું કરો.';
   }catch{if(id===epoch)$('mInfo').textContent='ફેરફાર ચકાસી શકાયો નથી. લૉગિન અને કનેક્શન તપાસો.'}
   finally{if(id===epoch){writing=false;root.inert=false}}
 }
 root.addEventListener('input',e=>{
   const id=e.target.id;
   if(['mSearch','mRole','mStatus','mStream'].includes(id))list();
   if(id==='mNotice')draft=e.target.value;
   if(id==='mDest')pending=e.target.value;
   if(id==='shareRow')$('shareOut').replaceChildren();
   if(id==='qm')for(const k of ['qstart','qend']){$(k).required=e.target.value==='Live';$(k).disabled=!$(k).required}
   if(e.target.closest('#quizForm'))$('qOutput').replaceChildren();
 });
 root.addEventListener('invalid',e=>{const c=e.target.closest('details');if(c)c.open=true},true);
 root.addEventListener('submit',e=>{
   e.preventDefault();if(!isAdminUser())return;
   if(e.target.id==='quizForm')return build();
   if(e.target.id==='shareForm')return share();
   const dest=$('mDest').value,body=$('mNotice').value.trim();
   if(body&&dest)write({action:'postNotice',dest,body},$('mDest').selectedOptions[0].text+' માટે નોટિસ પ્રકાશિત કરવી?');
 });
 root.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||!isAdminUser())return;
   const d=b.dataset;
   if(d.act==='out')return logoutUser();
   if(Publishing.busy)return;
   if(d.act==='refresh')return refresh();
   if(d.act==='csv')return csv();
   if(d.act==='add')return add();
   if(d.act==='remove'&&$('qCards').children.length>1&&confirm('પ્રશ્ન કાઢવો છે?')){b.closest('details').remove();renumber()}
   if(d.status!==undefined){
     const t=rows[d.status],status=t.status==='Active'?'Suspended':'Active';
     return write({action:'toggleStatus',targetEmail:t.email,status},t.email+' → '+status+' કરવું છે?');
   }
   if(d.del!==undefined)return write({action:'deleteNotice',noticeId:data.notices[d.del].id},'આ નોટિસ દૂર કરવી છે?');
   if(d.go||d.school!==undefined){
     if(tab==='quiz'&&d.go==='quiz')return;
     if(tab==='quiz'&&[...$('quizForm').querySelectorAll('textarea,input:not([type=number])')].some(e=>e.value)&&!confirm('આ પેજ છોડવાથી ક્વિઝનો ડ્રાફ્ટ દૂર થશે. આગળ વધવું છે?'))return;
     school=d.school!==undefined?key(rows[d.school]):'';tab=d.go||'teachers';render();window.scrollTo(0,0);
   }
 });
 return {start,clear};
})();
// =========================================================
// TEACHER PORTAL NOTICE BANNER (VISIBLE ON ALL TEACHER TABS)
// =========================================================
const noticeKey = () => "kavyam_read_notices_v1_" + (googleUser?.email || "guest");
let teacherNoticesCache = null;
let teacherNoticesFetching = false;

function getReadNoticeIds() {
  try { return new Set(JSON.parse(localStorage.getItem(noticeKey()) || "[]")); }
  catch (e) { return new Set(); }
}

function markNoticeAsRead(noticeId) {
  const set = getReadNoticeIds();
  set.add(noticeId);
  localStorage.setItem(noticeKey(), JSON.stringify(Array.from(set)));
  renderTeacherNoticeBanner();
}

function escapeNoticeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadTeacherNotices(force = false) {
  if (typeof isAdminUser === "function" && isAdminUser()) {
    document.getElementById("teacherNoticeBanner")?.remove();
    return;
  }
  if (teacherNoticesCache && !force) {
    renderTeacherNoticeBanner();
    return;
  }
  if (teacherNoticesFetching) return;
  teacherNoticesFetching = true;
  try {
    const res = await fetch(`${MASTER_API_URL}?action=notices`);
    const json = await res.json();
    if (json && json.ok && Array.isArray(json.notices)) {
      teacherNoticesCache = json.notices;
      renderTeacherNoticeBanner();
    }
  } catch (e) {}
  finally { teacherNoticesFetching = false; }
}

function renderTeacherNoticeBanner() {
  const mainEl = document.querySelector("#appShell main");
  if (!mainEl) return;

  if (typeof isAdminUser === "function" && isAdminUser()) {
    document.getElementById("teacherNoticeBanner")?.remove();
    return;
  }

  const myUdise = String(appData?.teacher?.udise || "").trim();
  const readSet = getReadNoticeIds();
  const visible = (teacherNoticesCache || []).filter(n =>
    !readSet.has(n.id) && (n.dest === "ALL" || (myUdise && n.dest === myUdise))
  );

  let box = document.getElementById("teacherNoticeBanner");
  if (!visible.length) {
    if (box) box.remove();
    return;
  }

  if (!box) {
    box = document.createElement("div");
    box.id = "teacherNoticeBanner";
    box.className = "no-print space-y-2";
    mainEl.prepend(box);
  }

  box.innerHTML = visible.map(n => `
    <div class="bg-amber-50 border-2 border-amber-300 rounded-2xl p-3.5 shadow-xs flex items-start justify-between gap-3">
      <div class="min-w-0 flex-1 space-y-1">
        <div class="flex flex-wrap items-center gap-1.5">
          <span class="text-xs font-extrabold text-amber-950">📢 Admin સૂચના</span>
          <span class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900">
            ${n.dest === "ALL" ? "બધી શાળાઓ માટે" : "તમારી શાળા માટે"}
          </span>
          <span class="text-[10px] font-semibold text-amber-700">${escapeNoticeHtml(portalDay(n.time))}</span>
        </div>
        <p class="text-xs md:text-sm font-semibold text-slate-800 whitespace-pre-wrap leading-relaxed">${escapeNoticeHtml(n.body)}</p>
      </div>
      <button type="button" onclick="markNoticeAsRead(this.dataset.notice)" data-notice="${escapeNoticeHtml(n.id)}"
        class="shrink-0 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold active:scale-95 transition">
        ✓ વાંચ્યું
      </button>
    </div>
  `).join("");
}

// Auto-load teacher notices whenever teacher views render
// Auto-load teacher notices on login, tab switch, and view render
(function hookTeacherNotices() {
  const origRenderAll = window.renderAllViews;
  window.renderAllViews = function () {
    if (typeof origRenderAll === "function") origRenderAll();
    loadTeacherNotices(false);
  };

  const origSwitch = window.switchMainTab;
  window.switchMainTab = function (tab) {
    if (typeof origSwitch === "function") origSwitch(tab);
    if (typeof isAdminUser === "function" && !isAdminUser()) {
      loadTeacherNotices(false);
    }
  };

  const origInitAdmin = window.initAdminPortal;
  window.initAdminPortal = function () {
    if (typeof origInitAdmin === "function") origInitAdmin();
    if (typeof isAdminUser === "function" && !isAdminUser()) {
      loadTeacherNotices(true);
    }
  };
})();
