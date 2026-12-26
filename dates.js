// Keep calendar values and attendance keys in ISO. Only the displayed text is day-first.
function portalISO(value) {
  const raw=String(value??'').trim();
  if(!raw)return '';
  const m=raw.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})(.*)$/);
  if(!m)return raw;
  return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')+m[4];
}
function portalDay(value) {
  return portalISO(value).replace(/^(\d{4})-(\d\d)-(\d\d)(?:T| )?/,'$3-$2-$1 ').trim();
}
(()=>{
  const selector='input[type="date"],input[type="datetime-local"]';
  const native=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  function enhance(input){
    if(input.closest('.dayFirst'))return;
    const wrap=document.createElement('span'), stamp=document.createElement('span');
    wrap.className='dayFirst '+input.className.split(/\s+/).filter(c=>['flex-1','w-full','min-w-0'].includes(c)).join(' ');
    stamp.className='dayValue';stamp.setAttribute('aria-hidden','true');
    input.before(wrap);wrap.append(input,stamp);
    function sync(){
      const value=portalDay(input.value);
      stamp.textContent=value || (input.type==='date'?'DD-MM-YYYY':'DD-MM-YYYY hh:mm');
    }
    Object.defineProperty(input,'value',{configurable:true,get:native.get,set(value){native.set.call(this,value);sync()}});
    input.addEventListener('input',sync);
    input.addEventListener('change',sync);
    input.addEventListener('click',()=>{
      if(input.showPicker && !input.disabled && !input.readOnly){
        try{input.showPicker()}catch{/* Native controls still open from their calendar icon. */}
      }
    });
    sync();
  }
  function scan(node){
    if(node.nodeType!==1)return;
    if(node.matches(selector))enhance(node);
    node.querySelectorAll(selector).forEach(enhance);
  }
  scan(document.body);
  new MutationObserver(records=>{
    for(const r of records)for(const node of r.addedNodes)scan(node);
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('reset',e=>setTimeout(()=>{
    e.target.querySelectorAll(selector).forEach(x=>x.value=x.value);
  },0));
})();
