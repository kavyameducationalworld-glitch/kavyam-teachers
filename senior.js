// Std 11–12 register. Store only editable choices, deriving languages and fixed subjects from the class.
const SeniorSubjects=(()=>{
  const active=()=>['11','12'].includes(String(appData.teacher.std));
  const science=()=>appData.teacher.stream==='Science';
  const english=()=>appData.teacher.medium==='English';
  const optional=['Computer','Gujarati','Hindi','Sanskrit'];
  const pair=['Sanskrit','Prakrut','Hindi','Psychology','Business Administration','Sahakar Panchayat','Elements of Accounts'];
  const triple=['Music','History','Geography','Political Science','Economics','Sociology','Statistics','Drawing','Philosophy','P.T.','Computer','Secretarial Practice'];
  const codes={'English SL':'013','English FL':'006','Gujarati FL':'001','Gujarati SL':'008',
    Computer:'331',Hindi:'009',Sanskrit:'129',Physics:'054',Chemistry:'052',Biology:'056',Maths:'050',
    Prakrut:'132',Psychology:'141','Business Administration':'046','Sahakar Panchayat':'111','Elements of Accounts':'154',
    Music:'146',History:'029',Geography:'148','Political Science':'023',Economics:'022',Sociology:'139',
    Statistics:'135',Drawing:'137',Philosophy:'136','Secretarial Practice':'337'};
  function label(name){
    const code=name==='Gujarati'&&english()?'008':codes[name];
    return code?name+' ('+code+')':name;
  }
  function fields(){
    const field=(key,header,opts,req=true)=>({key,header,opts,req});
    return science()?[field('scienceGroup','Science Group',['A','B','AB']),
      field('choice2','Subject 2',optional),field('abFirst','AB Subject 5',['Maths','Biology'],false)]:
      [3,4,5,6,7].map(n=>field('choice'+n,'Subject '+n,n<5?pair:triple));
  }
  function normalize(s){
    const out={};
    for(const f of fields()){
      const val=String(s[f.key]??'').trim().toLowerCase();
      out[f.key]=f.opts.find(x=>x.toLowerCase()===val)||'';
    }
    if(science())out.abFirst=out.scienceGroup==='AB'?(out.abFirst||'Maths'):'';
    return out;
  }
  function names(s){
    const v=normalize(s), group=v.scienceGroup;
    const first=english()?'English FL':'English SL';
    if(!science())return [first,english()?'Gujarati SL':'Gujarati FL',v.choice3,v.choice4,v.choice5,v.choice6,v.choice7];
    const last=group==='AB'?[v.abFirst,v.abFirst==='Maths'?'Biology':'Maths']:[group==='A'?'Maths':group==='B'?'Biology':''];
    return [first,v.choice2,'Physics','Chemistry',...last];
  }
  function validate(s){
    const v=normalize(s);
    for(const f of fields()){
      if(f.req&&!v[f.key])return f.header+' પસંદ કરો';
      if(f.key==='abFirst'&&s.abFirst&&v.scienceGroup==='AB'&&!f.opts.includes(s.abFirst))return 'AB માટે Maths અથવા Biology પસંદ કરો';
    }
    const list=names(v);
    return new Set(list).size!==list.length?'એક જ વિષય બે વખત પસંદ કરી શકાશે નહીં':'';
  }
  function form(s){
    const v=normalize(s||{});
    return `<div id="seniorSelection" class="space-y-2" onchange="SeniorSubjects.refresh()">
      <div class="text-xs font-bold text-indigo-800">${english()?'English':'Gujarati'} Medium · ${science()?'Science':'Arts & Commerce'}</div>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">${fields().map(f=>`<label class="text-xs font-bold">${f.header}${f.req?' *':''}
        <select class="block w-full rounded-xl border bg-white p-2 mt-1" id="sr-${f.key}" ${f.req?'required':''}>
          ${f.req?'<option value="">પસંદ કરો</option>':''}
          ${f.opts.map(x=>`<option value="${x}" ${v[f.key]===x?'selected':''}>${label(x)}</option>`).join('')}
        </select></label>`).join('')}</div>
      <ol class="grid grid-cols-2 gap-1.5" id="seniorPreview"></ol></div>`;
  }
  const input=k=>document.getElementById('sr-'+k);
  const read=()=>normalize(Object.fromEntries(fields().map(f=>[f.key,input(f.key).value])));
  function refresh(){
    const v=read();
    if(science())input('abFirst').parentElement.hidden=v.scienceGroup!=='AB';
    else for(const {key} of fields())for(const opt of input(key).options)
      opt.disabled=!!opt.value&&opt.value!==v[key]&&Object.values(v).includes(opt.value);
    document.getElementById('seniorPreview').replaceChildren(...names(v).map((x,i)=>{
      const li=document.createElement('li');
      li.className='p-2 rounded-lg font-semibold text-xs '+(x?'bg-white text-slate-800':'bg-amber-50 text-amber-800');
      li.textContent=(i+1)+' · '+(x?label(x):'પસંદગી બાકી');
      return li;
    }));
  }
  function catalogue(){
    return [english()?'English FL':'English SL',...(science()?[...optional,'Physics','Chemistry','Maths','Biology']:[english()?'Gujarati SL':'Gujarati FL',...pair,...triple])];
  }
  function subjects(students,teachers){
    return catalogue().map(id=>{
      const match=s=>names(s).includes(id);
      return {id,name:label(id),teacher:teachers[label(id)]||'',match,students:students.filter(match)};
    });
  }
  function sample(i,sci=science()){
    return sci?{scienceGroup:['A','B','AB'][i%3],choice2:optional[i%4],abFirst:i%2?'Biology':'Maths'}:
      {choice3:pair[i%7],choice4:pair[(i+1)%7],choice5:triple[i%12],choice6:triple[(i+1)%12],choice7:triple[(i+2)%12]};
  }
  return {active,science,fields,normalize,validate,form,read,refresh,subjects,sample,
    labels:s=>names(s).map(x=>x?label(x):'પસંદગી બાકી'),catalogue:()=>catalogue().map(label)};
})();
