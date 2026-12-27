// Shared image-based handout and slide designer. Local files never leave the browser.
function createDesigner({$,v,on,msg,root,local,field,btn,select,paint,imageFrom,preview,current,refresh,wide}){
 const title=wide?'PPT Studio':'PDF Generator',unit=wide?'સ્લાઇડ':'પાનું';
 const h=wide?675:1697,top=wide?104:196,bottom=wide?605:1572;
 const palette=['#112949','#115653','#483473','#7b2945','#854018','#174e84'];
 const defaults={
  heading:'',foot:wide?'Manish Sir  •  9099883075     |     Created with Kavyam Educational World':'By Manish Sir (9099883075) | Kavyam Classes | Created with Kavyam Educational World',
  headColor:palette[0],footColor:palette[0],border:'#d89b30',headText:'#fff1be',footText:'#ffffff',
  headSize:wide?34:46,footSize:wide?23:25
 };
 const labels={heading:'હેડરનું લખાણ',foot:'ફૂટરનું લખાણ',headColor:'હેડરનો રંગ',footColor:'ફૂટરનો રંગ',border:'પાનાની બોર્ડર',headText:'હેડર અક્ષર',footText:'ફૂટર અક્ષર',headSize:'હેડર સાઇઝ',footSize:'ફૂટર સાઇઝ'};
 const editor=$('blocks').closest('article'),view=$('preview').closest('article');
 editor.querySelector('h2').textContent=title+(wide?' · 16:9':' · A4');
 editor.querySelector('small').textContent='લાંબું લખાણ આપમેળે આગળ જશે. નવું '+unit+' શરૂ કરવા નીચેનું + બટન વાપરો.';
 root.querySelector('style').textContent+=`
 [hidden]{display:none!important}.preview{max-height:95vh;overflow:auto}
 .preview canvas{border:1px solid #c6d2e2;max-width:100%;border-radius:2px;cursor:default}
 input[type=color]{padding:3px;height:40px}
 .theme{padding:12px;border:1px solid #ceddee;border-radius:12px;margin:12px 0}
 .theme summary{color:#174e84}.pageStart{border-top:4px solid #5f78ac;padding-top:8px}
 @media(max-width:830px){.preview{max-height:none}}`;
 for(const id of ['kind','format','mode','no','marks','title'])$(id).closest('label').hidden=true;
 $('folder').closest('details').hidden=true;
 $('addQ').textContent='+ લખાણ';$('addA').textContent='+ શીર્ષક';
 $('addA').insertAdjacentHTML('afterend',btn('addPage','+ નવું '+unit,'green'));
 const controls=Object.keys(defaults).map(k=>field(k,labels[k],defaults[k],k.endsWith('Size')?'number':['heading','foot'].includes(k)?'text':'color'));
 $('ch').closest('.grid').insertAdjacentHTML('afterend',`<details open class="theme"><summary>ડિઝાઇન · બધાં પાનાં માટે</summary>
 ${select('shade','રંગની પસંદગી',['ધોરણ અને પ્રકરણ પ્રમાણે','નેવી','લીલો','જાંબલી','મરૂન','કથ્થાઈ','વાદળી','પોતાનો રંગ'])}
 ${controls.slice(0,2).join('')}<details><summary>રંગ, બોર્ડર અને અક્ષરની સાઇઝ</summary><div class="grid">${controls.slice(2).join('')}</div></details></details>`);
 view.querySelector('h2').textContent=wide?'સ્લાઇડ · 1920 × 1080':'A4 · 2480 × 3508';
 $('download').closest('.row').insertAdjacentHTML('beforeend',btn('exportBook',wide?'Download PPTX':'Download PDF','green'));
 $('preview').insertAdjacentHTML('afterend',`<details class="theme"><summary>ચિત્ર ઉમેરો અને ખસેડો</summary>
 <small>ચિત્રને Preview પર ખેંચો. તે લખાણ ઉપર રહેશે. લખાણ ચિત્રની ફરતે રાખવા લખાણના બૉક્સમાં ચિત્રની ગોઠવણ પસંદ કરો.</small>
 <input type="file" id="floatFile" accept="image/png,image/jpeg,image/webp" multiple>
 <div id="floatTools" hidden><div class="row"><select aria-label="ચિત્ર" id="picture"></select>${btn('removePicture','ચિત્ર કાઢો')}</div>
 <label>કદ<input type="range" id="zoom" min="5" max="100"></label>
 <div class="grid"><label>ડાબે / જમણે<input id="xPos" type="range" max="100"></label><label>ઉપર / નીચે<input id="yPos" type="range" max="100"></label></div></div></details>`);
 let classLogo=null,logoRevision=0,logoReady;
 const standardLogo=new Image();
 $('heading').closest('label').hidden=true;
 standardLogo.src='./classes-logo.png';
 async function logos(){
  await portalLogo.decode();
  await logoReady;
  if(!classLogo)throw Error('હેડરનો લોગો લોડ થયો નથી. ફરી પ્રયાસ કરો.')
 }
 if(wide){
  logoReady=standardLogo.decode().then(()=>{classLogo=standardLogo;preview()}).catch(()=>msg('લોગો લોડ થયો નથી.',true))
 }else{
  editor.querySelector('small').textContent='પ્રશ્ન–જવાબ પસંદ કરો. આગળનો પ્રશ્ન એ જ પાનાની બાકીની જગ્યામાં શરૂ થશે. Draft સાચવીને ફરી ફેરફાર કરી શકશો.';
  $('foot').closest('label').insertAdjacentHTML('beforebegin','<label>હેડરનો લોગો<input type="file" id="classLogo" accept="image/png,image/jpeg,image/webp"></label><small id="logoInfo">પસંદ કરેલો લોગો આ બ્રાઉઝરમાં સચવાશે.</small>'+btn('clearLogo','મૂળ લોગો પાછો મૂકો'));
  const key=['branding','class-logo'];
  function applyLogo(img){
   classLogo=img||standardLogo;$('clearLogo').hidden=!img;
   $('logoInfo').textContent=img?'હેડરમાં પસંદ કરેલો લોગો છે. વૉટરમાર્કમાં ગોળ K રહેશે.':'હેડરમાં Kavyam Classes અને વૉટરમાર્કમાં ગોળ K રહેશે.';
   preview()
  }
  $('clearLogo').hidden=true;
  logoReady=(async()=>{
   const file=await local('get',key).catch(()=>null);
   const custom=file?await imageFrom(file).catch(()=>null):null;
   if(!custom)await standardLogo.decode();
   if(!logoRevision)applyLogo(custom)
  })().catch(()=>msg('મૂળ લોગો લોડ થયો નથી.',true));
  $('classLogo').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;
   e.target.value='';const rev=++logoRevision;
   try{
    const img=await imageFrom(file);if(rev!==logoRevision)return;
    applyLogo(img);
    await local('put',file,key)
   }catch(err){msg(err.message,true)}
  };
  $('clearLogo').onclick=async()=>{
   const rev=++logoRevision;
   try{
    await standardLogo.decode();
    if(rev!==logoRevision)return;
    applyLogo(null);await local('delete',key)
   }catch(err){msg(err.message,true)}
  }
 }
 const canvas=$('preview');
 let pictures=[],active,drag,layout;
 const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
 function shade(){
  const hash=Array.from(v('sub')+'|'+v('ch')).reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,0);
  const i=Number(v('shade'));
  if(i!==7)$('headColor').value=$('footColor').value=palette[i?i-1:hash%palette.length]
 }
 for(const key of ['headSize','footSize']){
  $(key).min=14;$(key).max=key==='headSize'?(wide?44:74):(wide?31:48)
 }
 for(const key of Object.keys(defaults))$(key).oninput=()=>{
  if(['headColor','footColor'].includes(key))$('shade').value='7';
  preview()
 };
 $('shade').onchange=()=>{shade();preview()};
 for(const key of ['sub','ch'])$(key).addEventListener('input',()=>{shade();preview()});
 function reset(){
  $('kind').value='4';$('format').value=wide?'2':'1';$('shade').value='0';
  for(const k of Object.keys(defaults))$(k).value=defaults[k];
  pictures=[];active=null;shade()
 }
 reset();
 const dimensions=p=>{
  const ratio=p.img.naturalWidth/p.img.naturalHeight;
  const w=Math.min(1090,(bottom-top)*ratio)*p.zoom/100,ph=w/ratio;
  return {w,ph,x:55+p.x*(1090-w),y:top+p.y*(bottom-top-ph)}
 };
 function tools(){
  const list=pictures.filter(p=>p.page===current());
  if(!list.includes(active))active=list.at(-1);
  $('floatTools').hidden=!active;
  canvas.style.touchAction=list.length?'none':'auto';canvas.style.cursor=list.length?'grab':'default';
  if(!active)return;
  $('picture').replaceChildren(...list.map((p,i)=>new Option((i+1)+' · '+p.file.name,pictures.indexOf(p))));
  $('picture').value=pictures.indexOf(active);
  $('zoom').value=active.zoom;$('xPos').value=active.x*100;$('yPos').value=active.y*100
 }
 $('picture').onchange=()=>{active=pictures[Number(v('picture'))];tools()};
 $('floatFile').onchange=async e=>{
  const page=current(),files=Array.from(e.target.files);e.target.value='';
  try{
   const imgs=await Promise.all(files.map(imageFrom));
   imgs.forEach((img,i)=>{active={file:files[i],img,page,x:.95,y:.9-i%4*.2,zoom:35};pictures.push(active)});
   preview()
  }catch(err){msg(err.message,true)}
 };
 $('removePicture').onclick=()=>{pictures=pictures.filter(p=>p!==active);active=null;preview()};
 for(const [key,prop] of [['zoom','zoom'],['xPos','x'],['yPos','y']]){
  $(key).oninput=()=>{if(active){active[prop]=Number(v(key))/(key==='zoom'?1:100);refresh()}}
 }
 function coords(e){
  const r=canvas.getBoundingClientRect();
  return [(e.clientX-r.left)*1200/r.width,(e.clientY-r.top)*h/r.height]
 }
 canvas.onpointerdown=e=>{
  if(canvas.closest('fieldset').disabled)return;
  const [x,y]=coords(e);
  for(const p of pictures.slice().reverse()){
   if(p.page!==current())continue;
   const box=dimensions(p);
   if(x<box.x||x>box.x+box.w||y<box.y||y>box.y+box.ph)continue;
   active=p;drag={id:e.pointerId,dx:x-box.x,dy:y-box.y};canvas.setPointerCapture(e.pointerId);tools();break
  }
 };
 canvas.onpointermove=e=>{
  if(canvas.closest('fieldset').disabled||!drag||e.pointerId!==drag.id||!active)return;
  const [x,y]=coords(e),{w,ph}=dimensions(active);
  active.x=clamp((x-drag.dx-55)/Math.max(1,1090-w),0,1);
  active.y=clamp((y-drag.dy-top)/Math.max(1,bottom-top-ph),0,1);
  refresh()
 };
 canvas.onlostpointercapture=()=>{drag=null;tools()};
 function decorate(c,page,count){
  const g=c.getContext('2d'),head=wide?88:172,foot=wide?55:100;
  const fontSize=k=>clamp(Number(v(k))||defaults[k],+$(k).min,+$(k).max);
  g.save();g.setTransform(c.width/1200,0,0,c.height/h,0,0);
  function box(y,height,color){g.fillStyle=color;g.fillRect(0,y,1200,height)}
  function label(s,x,y,n,color,width){
   g.font='bold '+n+'px "Noto Sans Gujarati",Shruti,Arial,sans-serif';g.fillStyle=color;
   g.fillText(s,x,y,width)
  }
  box(0,head,v('headColor'));box(head,top-head,'white');box(head,top-head,v('headColor')+'12');
  box(head,wide?4:7,v('border'));box(h-foot,foot,v('footColor'));box(h-foot,wide?4:6,v('border'));
  const hs=fontSize('headSize'),fs=fontSize('footSize');
  if(wide){
   g.fillStyle='white';g.beginPath();g.roundRect(25,12,154,66,9);g.fill();
   if(classLogo){
    const scale=Math.min(144/classLogo.naturalWidth,60/classLogo.naturalHeight);
    const w=classLogo.naturalWidth*scale,h=classLogo.naturalHeight*scale;
    g.drawImage(classLogo,102-w/2,45-h/2,w,h)
   }
   const parts=[v('sub'),v('ch')].filter(Boolean);
   const title=parts.join('   •   ')||'ધોરણ • વિષય • પ્રકરણ';
   g.textAlign='center';
   g.font='bold '+hs+'px "Noto Sans Gujarati",Shruti,Arial,sans-serif';
   const fit=Math.floor(hs*964/Math.max(1,g.measureText(title).width));
   if(fit<Math.min(25,hs)&&parts.length===2){
    const n=Math.min(27,hs);
    parts.forEach((line,i)=>label(line,688,27+i*35+n*.33,n,v('headText'),964))
   }else{
    const n=Math.max(14,Math.min(hs,fit));
    label(title,688,45+n*.33,n,v('headText'),964)
   }
  }else{
   g.fillStyle='white';g.beginPath();g.roundRect(32,21,284,130,15);g.fill();
   g.textAlign='center';
   if(classLogo){
    const scale=Math.min(266/classLogo.naturalWidth,116/classLogo.naturalHeight);
    const w=classLogo.naturalWidth*scale,h=classLogo.naturalHeight*scale;
    g.drawImage(classLogo,174-w/2,86-h/2,w,h)
   }else{
    label('Kavyam',174,83,52,'#19263f',252);
    label('C L A S S E S',174,122,26,'#b82343',246)
   }
   const titles=[v('sub'),v('ch')].filter(Boolean);
   if(!titles.length)titles.push('ધોરણ • વિષય');
   const first=Math.min(hs,titles.length===2?52:68);
   titles.forEach((line,i)=>{
    let n=i?Math.min(first,43):first;
    g.font='bold '+n+'px "Noto Sans Gujarati",Shruti,Arial,sans-serif';
    n=Math.max(20,Math.min(n,Math.floor(n*826/Math.max(1,g.measureText(line).width))));
    label(line,746,(titles.length===1?86:i?121:53)+n*.34,n,v('headText'),826)
   })
  }
  g.textAlign='center';label(v('foot'),600,h-foot/2+fs*.38,fs,v('footText'),1100);
  for(const p of pictures)if(p.page===page){
   const {x,y,w,ph}=dimensions(p);g.drawImage(p.img,x,y,w,ph)
  }
  const wm=wide?260:460;
  if(portalLogo.naturalWidth){
   g.save();
   if(!wide){g.beginPath();g.arc(600,(top+bottom)/2,wm/2,0,Math.PI*2);g.clip()}
   g.globalAlpha=.055;g.drawImage(portalLogo,600-wm/2,(top+bottom-wm)/2,wm,wm);
   g.restore()
  }
  g.lineWidth=5;g.strokeStyle=v('border');g.strokeRect(5,5,1190,h-10);
  g.restore();return c
 }
 function compose(model){
  const groups=[[]],shared=document.createElement('canvas');
  for(const b of model.blocks){
   if(b.newPage&&groups.at(-1).length)groups.push([]);
   groups.at(-1).push(b)
  }
  const pages=[];
  for(const blocks of groups){
   const sheet=paint({...model,blocks,shared,contentTop:top});
   for(let i=0;i<sheet.count;i++)pages.push(exporting=>sheet.draw(i,0,0,exporting))
  }
  const count=Math.max(pages.length,...pictures.map(p=>p.page+1));
  if(count>pages.length){
   const blank=paint({...model,blocks:[],shared,contentTop:top});
   while(pages.length<count)pages.push(exporting=>blank.draw(0,0,0,exporting))
  }
  function draw(i,exporting=false){return decorate(pages[i](exporting),i,count)}
  layout={count,draw,async png(i){
   await logos();
   return new Promise((ok,no)=>draw(i,true).toBlob(b=>b?ok(b):no(Error('PNG બની નથી.'))))
  }};
  return layout
 }
 const save=()=>({settings:Object.fromEntries([...Object.keys(defaults),'shade'].map(k=>[k,v(k)])),pictures:pictures.map(({img,...p})=>p)});
 async function restore(state){
  const next=await Promise.all(state.pictures.map(async p=>({...p,img:await imageFrom(p.file)})));
  for(const k of [...Object.keys(defaults),'shade'])$(k).value=state.settings[k];
  if(!wide&&state.settings.foot==='Manish Sir  •  9099883075     |     Created with Kavyam Educational World')$('foot').value=defaults.foot;
  active=null;pictures=next
 }
 function update(){
  tools();$('position').textContent=unit+' '+(current()+1)+' / '+layout.count;
  $('sizeHint').textContent='લાંબું લખાણ આપમેળે વહેંચાશે. ખસેડેલાં ચિત્રો પાનાના નંબર સાથે રહેશે.'
 }
 async function library(){
  if(wide?window.PptxGenJS:window.PDFLib)return;
  await new Promise((ok,no)=>{
   const script=document.createElement('script');
   script.src='./vendor/'+(wide?'pptxgen.bundle.js':'pdf-lib.min.js');
   script.onload=ok;script.onerror=()=>no(Error('ફાઇલ બનાવવાની લાઇબ્રેરી લોડ થઈ નથી.'));
   document.head.append(script)
  })
 }
 async function exportBook(name){
  await Promise.all([library(),logos(),document.fonts.ready]);
  const doc=wide?new window.PptxGenJS():await window.PDFLib.PDFDocument.create();
  if(wide)doc.layout='LAYOUT_WIDE';
  for(let i=0;i<layout.count;i++){
   msg(unit+' '+(i+1)+' / '+layout.count);
   const c=layout.draw(i,true);
   if(wide){
    doc.addSlide().background={data:c.toDataURL('image/png')}
   }else{
    const jpg=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.96));
    if(!jpg)throw Error('પાનાની ઇમેજ બની નથી.');
    const img=await doc.embedJpg(await jpg.arrayBuffer());
    const page=doc.addPage(window.PDFLib.PageSizes.A4);
    page.drawImage(img,{x:0,y:0,...page.getSize()})
   }
   await new Promise(ok=>setTimeout(ok,0))
  }
  const blob=wide?await doc.write({outputType:'blob'}):new Blob([await doc.save()],{type:'application/pdf'});
  const a=document.createElement('a');a.download=name+(wide?'.pptx':'.pdf');
  a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  msg('ફાઇલ તૈયાર છે. ફરી ફેરફાર કરવા Draft સાચવો.')
 }
 return {compose,save,restore,reset,update,exportBook,hasImages:()=>pictures.length>0}
}
