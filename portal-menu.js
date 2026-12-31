// Subpages keep their original routes, permissions and class data.
window.PortalMenu=(()=>{
  const $=id=>document.getElementById(id);
  const news={latest:'Latest Updates',circular:'પરિપત્રો',gseb:'GSEB Updates'};
  function tabs(items,current,action='switchMainTab'){
    return '<nav class="pmTabs no-print">'+Object.entries(items).map(([id,label])=>
      `<button type="button" data-route="${id}" aria-pressed="${id===current}" onclick="${action}('${id}')">${label}</button>`
    ).join('')+'</nav>';
  }
  function examTabs(selected){
    const last=String(appData.teacher.std)==='9'?{Annual:'વાર્ષિક પરીક્ષા'}:{Board:'બોર્ડ (અંતિમ)'};
    return tabs({marks:'Marksheet',First:'પ્રથમ પરીક્ષા',Second:'બીજી પરીક્ષા',Internal:'આંતરિક (20)',...last},selected,'PortalMenu.exam');
  }
  function exam(key){
    if(key==='marks')return switchMainTab('vargMarksheet');
    revised9=false;
    resExam=key;
    resSelectedStudentId='';
    switchMainTab('result');
  }
  function updates(mode){
    $('groupTabs').innerHTML=tabs(news,mode,'PortalMenu.updates');
    const list=$('updateList');
    list.innerHTML=mode==='gseb'?`<div class="pmLinks">
      <a href="https://www.gseb.org/" target="_blank" rel="noreferrer">GSEB વેબસાઇટ ↗</a>
      <a href="https://www.gsebeservice.com/Web/circular" target="_blank" rel="noreferrer">બોર્ડના બધા પરિપત્રો ↗</a>
      </div>`:'';
    const frame=document.createElement('iframe');
    frame.title=news[mode];
    frame.referrerPolicy='no-referrer';
    frame.sandbox='allow-scripts allow-popups allow-popups-to-escape-sandbox';
    frame.src='./education-updates.html?v=11&mode='+mode;
    list.append(frame);
  }
  function show(tab){
    const bar=$('groupTabs');
    bar.replaceChildren();
    $('updateList').replaceChildren();
    let parent=tab;
    if(tab==='vargMarksheet'){
      bar.innerHTML=examTabs('marks');
      parent='result';
    }else if(tab==='textbook'||tab==='boardpaper'){
      bar.innerHTML=tabs({textbook:'Textbook',boardpaper:'Board Question Paper'},tab);
      parent='textbook';
    }else if(tab==='incomeTax'||tab==='salary'){
      bar.innerHTML=tabs({salary:'Salary',incomeTax:'Income Tax Calculator'},tab);
      parent='incomeTax';
    }else if(tab==='circulars')updates('latest');
    bar.hidden=!bar.childElementCount;
    return parent;
  }
  function fillIdentity(){
    const {name,school}=appData.teacher;
    const {pan,code}=window.PrivateProfile?.identity()||{};
    $('salaryIdentity').textContent=[name,school,code,pan].filter(Boolean).join(' • ');
    const fields=$('view-incomeTax').querySelector('form')?.elements;
    if(!fields)return;
    for(const [key,value] of Object.entries({employee:name,office:school,code,pan})){
      const input=fields[key];
      if(input.readOnly||input.value===(input.dataset.auto||'')){
        input.value=input.dataset.auto=value||'';
      }
    }
  }
  function clear(){
    for(const id of ['groupTabs','updateList','salaryIdentity'])$(id).replaceChildren();
    $('groupTabs').hidden=true;
  }
  return {show,examTabs,exam,updates,fillIdentity,clear};
})();
