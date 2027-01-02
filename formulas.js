// Render locally to path-based SVG so canvas, PNG, PDF and slides share identical glyphs.
const StudioMath=(()=>{
 let loading;
 function library(){
  if(!loading)loading=new Promise((resolve,reject)=>{
   window.MathJax={
    startup:{typeset:false},options:{enableMenu:false},
    tex:{packages:['base','ams','newcommand','boldsymbol','mhchem','color','textmacros','cancel'],maxBuffer:8192,maxMacros:1000},
    svg:{fontCache:'none'}
   };
   const js=document.createElement('script');
   js.src='./vendor/tex-svg-full.js';
   js.onload=()=>window.MathJax.startup.promise.then(resolve,reject);
   js.onerror=()=>reject(Error('ફૉર્મ્યુલા લોડ થઈ નથી. પેજ ફરી ખોલો.'));
   document.head.append(js)
  });
  return loading
 }
 const error='સૂત્ર તપાસો. ઉદાહરણ: \\frac{1}{2}';
 async function render(tex,color,display){
  if(!tex||tex.length>4000||/\\(?:href|url|require|includegraphics|html\w*|class|style|def|gdef|newcommand|renewcommand|let|input|unicode)\b/.test(tex))throw Error(error);
  await library();
  const math=MathJax.tex2svg(tex,{display,em:16,ex:8,containerWidth:1600});
  const svg=math.querySelector('svg');
  if(!svg||svg.querySelector('[data-mml-node="merror"],[data-mjx-error],merror,script,image,a,foreignObject,[fill="red"] text'))throw Error(error);
  const [,y,w,h]=svg.getAttribute('viewBox').split(/\s+/).map(Number);
  if(!(w>0&&h>0&&w<150000&&h<45000))throw Error(error);
  svg.removeAttribute('style');
  svg.style.color=color;
  svg.setAttribute('width',Math.ceil(w/1000*160));
  svg.setAttribute('height',Math.ceil(h/1000*160));
  const img=new Image();
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await img.decode();
  return {img,w:w/1000,h:h/1000,up:-y/1000}
 }
 // Preserve UTF-16 offsets so selection formatting and undo use the original source.
 function spans(source,equation=false){
  const result=[];
  const re=/\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\\\(([\s\S]+?)\\\)|(?<![\\$])\$(?!\$)([^$\n]+?)\$(?!\$)|\\(?:ce|pu)\{(?:[^{}]|\{[^{}]*\})*\}/g;
  for(const m of source.matchAll(re)){
   result.push({index:m.index,raw:m[0],tex:(m[1]??m[2]??m[3]??m[4]??m[0]).trim(),display:!!(m[1]||m[2]||equation)})
  }
  if(!result.length&&(equation||source.includes('\\'))){
   for(const m of source.matchAll(/[^\n]+/g)){
    const t=m[0].trim();
    if(t&&!/[\u0A80-\u0AFF$]/.test(t)&&!/^\\[[(]/.test(t)&&(equation||/^\\(?:frac|sqrt|dfrac|int|sum|lim|begin)\b/.test(t)))
     result.push({index:m.index,raw:m[0],tex:t,display:true})
   }
  }
  return result
 }
 function* tokens(source,equation){
  let pos=0;
  function* words(end){
   for(const m of source.slice(pos,end).matchAll(/\S+|\n/g)){m.index+=pos;yield m}
  }
  for(const f of spans(source,equation)){
   yield* words(f.index);yield {0:f.raw,index:f.index,formula:f};pos=f.index+f.raw.length
  }
  yield* words(source.length)
 }
 function key(f,color){return JSON.stringify([f.tex,color,f.display])}
 function session(status,preview){
  let cache=new Map(),revision=0,waiting=Promise.resolve(),problem='';
  function scan(blocks){
   const next=new Map();
   for(const b of blocks){
    const sections=b.layout===8?b.body.split(/[|\n]/):[b.body];
    let start=0;
    for(const section of sections){
     for(const f of spans(section,b.layout===9)){
      const color=b.styles?.[start+f.index]?.color||b.color,k=key(f,color);
      if(next.has(k))continue;
      const entry=cache.get(k)||{};
      if(!entry.promise)entry.promise=render(f.tex,color,f.display).then(x=>entry.shape=x).catch(()=>entry.error=f.tex.slice(0,65));
      next.set(k,entry)
     }
     start+=section.length+1
    }
   }
   if(next.size===cache.size&&[...next.keys()].every(k=>cache.has(k)))return;
   cache=next;problem='';
   const stamp=++revision;
   status.textContent=next.size?'સૂત્રો તૈયાર થઈ રહ્યાં છે…':'';
   waiting=Promise.all([...next.values()].map(x=>x.promise)).then(()=>{
    if(stamp!==revision)return;
    const bad=[...next.values()].find(x=>x.error!==undefined);
    problem=bad?'સૂત્ર તપાસો — '+bad.error:'';
    status.textContent=problem;
    if(next.size)preview()
   })
  }
  return {scan,get:(f,color)=>cache.get(key(f,color))?.shape,async ready(){
   let pending;
   do{pending=waiting;await pending}while(pending!==waiting);
   if(problem)throw Error(problem)
  }}
 }
 // HTML copied from a typeset page may contain both visual and accessibility text.
 // Extract only TeX and ordinary text from an inert template.
 function clipboard(html){
  if(!html||!/(annotation|data-math|data-latex|data-tex|math\/tex)/i.test(html))return '';
  const template=document.createElement('template');template.innerHTML=html;
  const root=template.content;
  const count=replaceMath(root);
  if(!count)return '';
  for(const n of root.querySelectorAll('script,style,svg,button,noscript'))n.remove();
  for(const n of root.querySelectorAll('br,p,div,li,h1,h2,h3,tr'))n.after('\n');
  return root.textContent.replace(/\n{3,}/g,'\n\n').trim()
 }
 function replaceMath(root){
  let count=0;
  for(const node of root.querySelectorAll('annotation[encoding="application/x-tex"],[data-math],[data-latex],[data-tex],script[type^="math/tex"]')){
   if(!root.contains(node))continue;
   const tex=(node.dataset?.math||node.dataset?.latex||node.dataset?.tex||node.textContent).trim();
   if(!tex)continue;
   const wrap=node.closest('.katex-display')||node.closest('.katex')||node.closest('math-renderer')||node.closest('math')||node;
   const display=wrap.matches('.katex-display,math[display="block"]');
   wrap.replaceWith(document.createTextNode(/^(\$|\\[[(])/.test(tex)?tex:display?'\\['+tex+'\\]':'\\('+tex+'\\)'));count++
  }
  return count
 }
 // Read an inert clipboard tree. Only text, list markers and typed style values
 // reach the studio model. Never mount source nodes or apply source CSS directly.
 function formatted(html,baseSize){
  if(!html||html.length>2000000)return null;
  const template=document.createElement('template');
  template.innerHTML=html;
  const root=template.content;
  replaceMath(root);
  root.querySelectorAll('script,style,svg,iframe,object,embed,button,noscript,template,[hidden],[aria-hidden="true"]').forEach(el=>el.remove());
  const palette=document.createElement('canvas').getContext('2d');
  function color(value){
   if(!value||!/^(?:#[0-9a-f]{3,8}|[a-z]+|(?:rgba?|hsla?|oklch|oklab|color)\([a-z0-9.,% /+-]+\))$/i.test(value)||
      /^(inherit|initial|unset|currentcolor|transparent)$/i.test(value))return;
   palette.fillStyle='#010203';palette.fillStyle=value;
   const parsed=palette.fillStyle;
   palette.fillStyle='#040506';palette.fillStyle=value;
   if(parsed===palette.fillStyle&&!/, 0\)$/.test(parsed))return parsed
  }
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  function length(v,parent){
   const m=/^([.\d]+)(px|pt|rem|em|%)$/.exec(v);
   if(!m)return;
   return Number(m[1])*({px:1,pt:4/3,rem:16,em:parent,'%':parent/100})[m[2]]
  }
  let text='',pending=0,markerEnd=-1;
  const styles={};
  function push(value,st){
   if(!value)return;
   if(pending&&text)text+='\n'.repeat(pending);
   pending=0;
   if(text.length+value.length>80000)throw Error('લખાણને નાના ભાગમાં પેસ્ટ કરો.');
   if(Object.keys(st).length)for(let i=text.length;i<text.length+value.length;i++)styles[i]=st;
   text+=value
  }
  function walk(node,style,px,pre,depth,list){
   if(depth>100)throw Error('લખાણ સાદા સ્વરૂપે પેસ્ટ કરો.');
   if(node.nodeType===3){
    let v=node.data.replace(/\r\n?/g,'\n').replace(/\u00a0/g,' ');
    if(!pre){
     v=v.replace(/[ \t\r\n]+/g,' ');
     if(pending||!text||/[ \n]$/.test(text))v=v.trimStart()
    }
    push(v,style);return
   }
   if(node.nodeType!==1)return;
   const tag=node.localName,css=node.style;
   if(!css||css.display==='none'||css.visibility==='hidden')return;
   if(tag==='br'){push('\n',style);return}
   const heading=/^h[1-6]$/.test(tag);
   const block=heading||/^(p|div|section|article|blockquote|pre|tr|ul|ol|li|header|footer|hr)$/.test(tag);
   const st={...style};
   const ratio=heading?[2,1.6,1.35,1.2,1.1,1][+tag[1]-1]:tag==='small'?0.83:tag==='big'?1.2:1;
   const size=length(css.fontSize,px)||px*ratio;
   if(css.fontSize||ratio!==1)st.size=clamp(Math.round(baseSize*size/16),20,120);
   if(heading||tag==='b'||tag==='strong'||tag==='th')st.bold=true;
   if(css.fontWeight)st.bold=/bold/.test(css.fontWeight)||Number(css.fontWeight)>=600;
   if(tag==='em'||tag==='i'||/italic|oblique/.test(css.fontStyle))st.italic=true;
   if(tag==='u'||css.textDecorationLine.includes('underline'))st.underline=true;
   const fg=color(css.color||node.getAttribute('color')),bg=color(css.backgroundColor);
   if(fg)st.color=fg;
   if(bg||tag==='mark')st.highlight=bg||'#fff198';
   if(css.lineHeight&&css.lineHeight!=='normal'){
    const line=Number(css.lineHeight)||length(css.lineHeight,size)/size;
    if(line)st.line=clamp(line,1.25,2.5)
   }
   if(block&&text&&text.length!==markerEnd&&!text.endsWith('\n'))pending=Math.max((length(css.marginTop,size)||0)>=size*.75?2:1,pending);
   if(tag==='ol'||tag==='ul'){
    list={level:(list?.level||0)+1,ordered:tag==='ol',next:node.start??1}
   }
   if(tag==='li'){
    if(list?.ordered&&node.hasAttribute('value'))list.next=node.value;
    const prefix=list?.ordered?(list.next++)+'. ':list?.level>1?'◦ ':'• ';
    push('  '.repeat(Math.min(6,(list?.level||1)-1))+prefix,st);markerEnd=text.length
   }
   if((tag==='td'||tag==='th')&&node.previousElementSibling)push('\t',st);
   for(const child of node.childNodes)walk(child,st,size,pre||tag==='pre'||css.whiteSpace.startsWith('pre'),depth+1,list);
   if(block&&text&&!text.endsWith('\n')){
    pending=Math.max(pending,(length(css.marginBottom,size)||0)>=size*.75?2:1)
   }
  }
  const initial=root.querySelector('h1,h2,h3,h4,h5,h6,strong,b')?{bold:false}:{};
  for(const child of root.childNodes)walk(child,initial,16,false,0,null);
  return text.trim()?{text,styles}:null
 }
 // Some chat copy buttons supply Markdown without a rich clipboard flavor.
 function chatText(value,baseSize){
  if(!value||value.length>80000||value.includes('```')||
     !/^(?:#{1,6} |[-*] \S)|\*\*[^*\n]+\*\*/m.test(value))return null;
  const escaped=value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  const html=escaped.replace(/\r\n?/g,'\n').split('\n').map(line=>{
   const title=/^(#{1,6}) +/.exec(line);
   const tag=title?'h'+title[1].length:'div';
   const body=(title?line.slice(title[0].length):line.replace(/^([-*]) +/,'• '))
     .replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>');
   return '<'+tag+' style="white-space:pre-wrap">'+(body||'<br>')+'</'+tag+'>'
  }).join('');
  return formatted(html,baseSize)
 }
 function attach(area,insert){
  const box=document.createElement('details');
  box.className='mathBox';
  box.innerHTML='<summary>∑ Insert Formula · સૂત્ર ઉમેરો</summary><small>લખાણમાં $...$ અથવા \\(...\\) વાપરો. અલગ સૂત્ર માટે $$...$$ વાપરો.</small><div class="row"></div><input aria-label="LaTeX" placeholder="LaTeX અથવા \\ce{...}"><div class="mathView" aria-live="polite"></div><button type="button" class="primary">સૂત્ર મૂકો</button>';
  area.after(box);
  const input=box.querySelector('input'),view=box.querySelector('.mathView'),submit=box.querySelector('.primary');
  let stamp=0,start,end;
  function show(){
   const turn=++stamp;
   submit.disabled=true;view.replaceChildren();
   const text=input.value.trim();
   if(!text)return;
   const parsed=spans(text);
   const tex=parsed.length===1&&parsed[0].raw===text?parsed[0].tex:text;
   render(tex,'#142c4c',true).then(({img,h})=>{
    if(stamp!==turn)return;
    img.style.cssText='max-width:100%;height:auto;width:auto;max-height:'+Math.min(130,h*30)+'px';
    view.replaceChildren(img);submit.disabled=false;
    submit.onclick=()=>{insert(start,end,'\\('+tex+'\\)');box.open=false}
   }).catch(()=>{if(stamp===turn)view.textContent=error})
  }
  box.ontoggle=()=>{
   if(!box.open)return;
   start=area.selectionStart;end=area.selectionEnd;
   input.value=area.value.slice(start,end);show();input.focus()
  };
  input.oninput=show;
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();submit.click()}};
  const examples={'ભિન્ન':'\\frac{a}{b}','મૂળ':'\\sqrt{x}','ઘાત':'x^{2}','સંકલન':'\\int_0^1 x^2\\,dx','રસાયણ':'\\ce{2H2 + O2 -> 2H2O}','સમતુલા':'\\ce{N2 + 3H2 <=> 2NH3}'};
  for(const [name,tex] of Object.entries(examples)){
   const btn=document.createElement('button');btn.type='button';btn.textContent=name;
   btn.onclick=()=>{input.value=tex;show();input.focus()};box.querySelector('.row').append(btn)
  }
  area.addEventListener('paste',e=>{
   const text=clipboard(e.clipboardData?.getData('text/html'));
   if(text){e.preventDefault();insert(area.selectionStart,area.selectionEnd,text)}
  })
 }
 return {tokens,session,attach,spans,formatted,chatText}
})();
