// All uploads remain in this document. Geometry uses fractions of the scanned page.
const $=id=>document.getElementById(id);
const status=text=>$('status').textContent=text;
const isPhoto=()=>$('kind').value==='photo';
const capacity=()=>isPhoto()?24:27;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const value=id=>{
 const el=$(id);
 if(!el.value||!el.checkValidity()){el.reportValidity();throw Error('માપ અને રોલ નંબર તપાસો.')}
 return Number(el.value)
};
$('std').value=new URLSearchParams(location.search).get('std')==='12'?'12':'10';
const download=(blob,name)=>{
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
};
function action(id,fn){
 $(id).onclick=async()=>{
  status('');
  try{await fn()}catch(e){status(e.message||'ફાઇલ તપાસો.')}
  finally{$('main').disabled=false}
 }
}
function box(i,old=false){
 const photo=isPhoto(), cols=photo?4:3, c=i%cols,r=Math.floor(i/cols);
 if(!old){
  const w=photo?.17:.272,h=photo?w*210/297:.075;
  return [(.5+(c-(cols-1)/2)*(photo?.231:.303))-w/2,.10+r*(photo?.148:.098),w,h]
 }
 if(photo){
  const x=[.19,.432,.68,.906][c]+.001*r;
  const y=[.135,.286,.44,.593,.74,.888][r]-.0015*c;
  return [x-.079,y-.055,.158,.11]
 }
 return [.117+c*.295+r*.002,.134+r*.0985-c*.0025,.266,.07]
}
action('template',async()=>{
 const first=value('first'),count=value('count'),n=capacity(),photo=isPhoto();
 const {PDFDocument,StandardFonts,rgb}=PDFLib,doc=await PDFDocument.create();
 const font=await doc.embedFont(StandardFonts.HelveticaBold),ink=rgb(.07,.17,.3),teal=rgb(.02,.36,.37);
 const W=595.28,H=841.89;
 for(let k=0;k<count;k+=n){
  const page=doc.addPage([W,H]);
  const write=(s,x,y,size,color=ink)=>page.drawText(s,{x,y:H-y,size,font,color});
  const line=(x,z,y)=>page.drawLine({start:{x,y:H-y},end:{x:z,y:H-y},color:teal,thickness:.8});
  write('BOARD FORM   /   '+(photo?'PHOTOGRAPHS':'SIGNATURES'),28,26,14);
  write('ROLL  '+(first+k)+' - '+(first+Math.min(count,k+n)-1),455,26,11,teal);
  write('School: ______________________________________     Std: ______     Div: ______     Date: ______________',28,47,10);
  line(28,W-28,56);
  for(let i=0;i<n;i++){
   if(k+i>=count)break;
   const [x,y,w,h]=box(i),left=x*W,top=y*H;
   write('Roll '+(first+k+i),left,top-5,10);
   page.drawRectangle({x:left,y:H-top-h*H,width:w*W,height:h*H,borderColor:ink,borderWidth:.7})
  }
  line(28,W-28,810);
  write('Kavyam Educational World',28,825,9,teal);
  write(photo?'Paste one photo inside each box.':'Sign inside each box in dark ink.',214,825,9);
  write('Page '+(1+k/n)+' / '+Math.ceil(count/n),502,825,9);
 }
 download(new Blob([await doc.save()],{type:'application/pdf'}),'Kavyam-'+$('kind').value+'-'+first+'-'+(first+count-1)+'.pdf');
 $('pattern').value='new';reset()
});
let pages=[],selected,revision=0;
function reset(){
 for(const p of pages)for(const item of p.items)if(item.url)URL.revokeObjectURL(item.url);
 pages=[];$('review').hidden=true;$('cards').replaceChildren();$('sheet').width=1;status('')
}
$('clear').onclick=()=>{reset();$('files').value=''};
for(const id of ['files','pattern','first','count','width','height','std'])$(id).onchange=reset;
$('kind').onchange=()=>{
 $('clear').click();$('width').value=isPhoto()?300:400;$('height').value=isPhoto()?300:160
};
function canvas(w,h){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,w,h);
 return c
}
async function* read(file){
 if(/\.pdf$/i.test(file.name)){
  const pdf=await import('./vendor/pdf.min.mjs');
  pdf.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.min.mjs',import.meta.url).href;
  const doc=await pdf.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true,disableFontFace:true}).promise;
  try{
   for(let i=1;i<=doc.numPages;i++){
    const p=await doc.getPage(i),v=p.getViewport({scale:1}),viewport=p.getViewport({scale:2400/Math.max(v.width,v.height)});
    const c=canvas(Math.round(viewport.width),Math.round(viewport.height));
    await p.render({canvasContext:c.getContext('2d'),viewport}).promise;
    p.cleanup();yield c
   }
  }finally{await doc.destroy()}
 }else{
  const img=await createImageBitmap(file),scale=Math.min(1,2400/Math.max(img.width,img.height));
  const c=canvas(Math.round(img.width*scale),Math.round(img.height*scale));
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);img.close();yield c
 }
}
function bounds(item){
 const [x,y,w,h]=item.box,k=100/item.zoom;
 return [x+w*((1-k)/2+item.x/100),y+h*((1-k)/2+item.y/100),w*k,h*k]
}
async function jpeg(c){
 const encode=q=>new Promise(resolve=>c.toBlob(resolve,'image/jpeg',q));
 let blob=await encode(.98);
 if(blob.size>49900){
  let lo=.01,hi=.98;blob=null;
  for(let i=0;i<9;i++){
   const q=(lo+hi)/2,b=await encode(q);
   if(b.size<=49900){blob=b;lo=q}else hi=q
  }
 }
 if(!blob)throw Error('50 KB માટે પિક્સેલનું માપ ઘટાડો.');
 // A standards-compliant JPEG comment keeps sparse signatures above both KB thresholds.
 if(blob.size<5200){
  const length=5200-blob.size+2;
  blob=new Blob([blob.slice(0,2),new Uint8Array([255,254,length>>8,length&255]),new Uint8Array(length-2).fill(32),blob.slice(2)],{type:'image/jpeg'})
 }
 return blob
}
async function crop(page,item){
 const c=canvas(value('width'),value('height')),g=c.getContext('2d');
 const [x,y,w,h]=bounds(item),src=page.src,sw=w*src.width,sh=h*src.height;
 const scale=(isPhoto()?Math.max:Math.min)(c.width/sw,c.height/sh);
 const dw=sw*scale,dh=sh*scale;
 g.imageSmoothingQuality='high';
 g.drawImage(src,x*src.width,y*src.height,sw,sh,(c.width-dw)/2,(c.height-dh)/2,dw,dh);
 const data=g.getImageData(0,0,c.width,c.height).data;
 let dark=0;
 for(let j=0;j<data.length;j+=4)if(data[j]+data[j+1]+data[j+2]<510)dark++;
 const blank=dark<c.width*c.height*(isPhoto()?.035:.001);
 const blob=await jpeg(c);
 return {blank,blob,url:URL.createObjectURL(blob)}
}
const active=()=>pages[Number($('page').value)];
action('process',async()=>{
 const files=Array.from($('files').files).sort((a,b)=>a.name.localeCompare(b.name,'en',{numeric:true}));
 if(!files.length)throw Error('પહેલાં સ્કેન પસંદ કરો.');
 const count=value('count'),first=value('first'),n=capacity();
 value('width');value('height');reset();$('main').disabled=true;
 let done=0;
 try{
  outer:for(const file of files)for await(const src of read(file)){
   if(src.width>src.height)throw Error('સ્કેન ઊભું કરીને ફરી પસંદ કરો.');
   const page={src,items:[]};pages.push(page);
   for(let i=0;i<n&&done<count;i++){
    status('પાનું '+pages.length+' • રોલ '+(first+done)+' તૈયાર થાય છે…');
    const b=box(i,$('pattern').value==='sample');
    if($('pattern').value==='new'){
     b[0]+=b[2]*.02;b[1]+=b[3]*.03;b[2]*=.96;b[3]*=.94
    }
    const item={box:b,roll:first+done,x:0,y:0,zoom:100};
    Object.assign(item,await crop(page,item));item.skip=item.blank;
    page.items.push(item);done++
   }
   if(done===count)break outer
  }
  if(!done)throw Error('સ્કેન મળ્યું નથી.');
  $('page').replaceChildren(...pages.map((p,i)=>new Option('પાનું '+(i+1),i)));
  $('review').hidden=false;show();
  status(done+' ખાનાં તૈયાર. '+(done<count?'બાકીનાં '+(count-done)+' માટે સ્કેન મળ્યું નથી. ':'')+'રોલ અને કાપ તપાસો.')
 }catch(e){reset();throw e}
});
const all=()=>pages.flatMap(p=>p.items).filter(i=>!i.skip);
const kb=i=>(i.blob.size/1024).toFixed(1)+' KB';
function show(){
 const p=active(),c=$('sheet');c.width=p.src.width;c.height=p.src.height;
 const g=c.getContext('2d');g.drawImage(p.src,0,0);g.lineWidth=4;
 $('start').value=p.items[0].roll;
 $('cards').replaceChildren(...p.items.map(item=>{
  const [x,y,w,h]=bounds(item);
  g.strokeStyle=item.skip?'#dc2626':'#0bc786';g.strokeRect(x*c.width,y*c.height,w*c.width,h*c.height);
  const b=document.createElement('button'),img=new Image();
  img.src=item.url;img.alt='Roll '+item.roll;
  b.append('Roll '+item.roll,img,item.skip?'છોડ્યું':kb(item));
  if(item.blank)b.append(' • તપાસો');
  b.className=item.skip?'skip':item.blank?'warn':'';
  b.onclick=()=>edit(item);return b
 }));
 $('info').textContent='ZIP માટે '+all().length+' પસંદ • '+(pages.flatMap(p=>p.items).length-all().length)+' છોડ્યાં';
}
$('page').onchange=show;
action('renumber',()=>{
 const start=value('start');active().items.forEach((item,i)=>item.roll=start+i);show()
});
function edit(item){
 selected=item;
 $('title').textContent='Roll '+item.roll+' • '+(isPhoto()?'ફોટો':'સહી');
 $('roll').value=item.roll;$('omit').checked=item.skip;
 for(const id of ['x','y','zoom'])$(id).value=item[id];
 $('crop').src=item.url;$('size').textContent=kb(item);$('edit').showModal()
}
const adjustments=()=>({x:+$('x').value,y:+$('y').value,zoom:+$('zoom').value});
let temp;
function release(){if(temp)URL.revokeObjectURL(temp);temp=null}
async function preview(){
 const id=++revision;
 try{
  const result=await crop(active(),{...selected,...adjustments()});
  if(id!==revision){URL.revokeObjectURL(result.url);return}
  release();temp=result.url;$('crop').src=temp;$('size').textContent=kb(result)
 }catch(e){$('size').textContent=e.message}
}
for(const id of ['x','y','zoom'])$(id).oninput=preview;
$('undo').onclick=()=>{$('x').value=$('y').value=0;$('zoom').value=100;preview()};
$('cancel').onclick=()=>$('edit').close();
$('edit').onclose=()=>{revision++;release();$('crop').removeAttribute('src');selected=null};
$('save').onclick=async()=>{
 if(!$('roll').reportValidity())return;
 const change={...adjustments(),roll:value('roll'),skip:$('omit').checked},item=selected;
 $('save').disabled=true;
 try{
  const result=await crop(active(),{...item,...change});
  if(item!==selected){URL.revokeObjectURL(result.url);return}
  URL.revokeObjectURL(item.url);Object.assign(item,change,result);$('edit').close();show()
 }catch(e){$('size').textContent=e.message}
 finally{$('save').disabled=false}
};
action('zip',async()=>{
 const items=all(),zip=new JSZip(),used=new Set();
 if(!items.length)throw Error('એક પણ ખાનું પસંદ નથી.');
 for(const item of items){
  if(used.has(item.roll))throw Error('રોલ '+item.roll+' બે વખત છે. નંબર સુધારો.');
  used.add(item.roll);
  if(item.blob.size<5120||item.blob.size>50000)throw Error('રોલ '+item.roll+' ની સાઇઝ તપાસો.');
  zip.file($('kind').value+'_'+item.roll+'.jpg',item.blob)
 }
 $('main').disabled=true;
 download(await zip.generateAsync({type:'blob'}),'Std'+$('std').value+'-'+$('kind').value+'.zip');
 status(items.length+' JPG તૈયાર છે.')
});
