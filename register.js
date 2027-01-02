// Register views use the active class only. No student data is sent to another service.
const RegisterDesk = (() => {
  const $ = id => document.getElementById(id);
  const tabs = ['Main','Subject wise','G.R. No wise','Board Form','માહિતી સુધારો','Cast wise','Address','વિદ્યાર્થી યાદી'];
  const esc = v => escapeNoticeHtml(String(v ?? ''));
  const digits = v => String(v ?? '').trim().replace(/[૦-૯]/g,c=>'૦૧૨૩૪૫૬૭૮૯'.indexOf(c));
  const numberKey = v => digits(v).replace(/^0+(?=\d+$)/,'').toLowerCase();
  const date = v => String(v||'').replace(/^(\d{4})-(\d\d)-(\d\d).*$/, '$3-$2-$1');
  const collator = new Intl.Collator('en-IN',{numeric:true,sensitivity:'base'});
  let tab=0, filter='', group='category', query='', chosen='', printable=false;
  const reportTypes=[1,2,5];
  function open(studentList=false){
    tab=studentList?7:0;
    filter=query=chosen='';
    render();
  }
  function reset(){
    $('subView-students').hidden=true;
    $('studentSearchInput').value='';
    $('studentFullProfileView').replaceChildren();
    $('studentMasterList').replaceChildren();
    $('studentExcelFile').value='';
    $('boardMaker')?.remove();
    $('registerOutput').hidden=false;
    BulkStudents.reset();
    tab=0; filter=query=chosen=''; group='category'; printable=false;
    ['registerOutput','registerFilters','registerTabs','regTableCount'].forEach(id=>$(id).replaceChildren());
    $('registerPaper')?.remove();
  }
  function subjects(s){
    const {std,stream}=appData.teacher, voc=stream==='Vocational', nine=String(std)==='9';
    const lang=({'હિન્દી':'Hindi','સંસ્કૃત':'Sanskrit'})[s.thirdLang]||s.thirdLang;
    return [lang,nine?'Maths':s.mathsType,nine&&voc?s.vocationalTrade:s.optionalSub,!nine&&voc?s.vocationalTrade:''];
  }
  function rowsFor(s){
    const [lang,maths,opt,trade]=subjects(s);
    const gender=studentGender(s.gender);
    return [
      ['Name',s.firstName || (!s.surname && !s.fatherName ? s.name : '')],["Father's Name",s.fatherName],
      ['Surname',s.surname],['G.R. No',s.grNo],['GENDER',gender==='કુમાર'?'Male':gender?'Female':''],
      ['CATEGORY',s.category],['DATE OF BIRTH:',date(s.birthDate)],['School Joining Date:',date(s.joiningDate)],
      ['Medium',appData.teacher.medium],['School Type',s.primarySchoolType],['Father Profession',s.fatherProfession],
      ['Annual Income:',s.annualIncome],['Adhar',s.aadhaar],['UID NO.',s.uid],['BPL',s.bpl],['BPL NO',s.bplNo],
      ['MINORITY',s.minority],['Minority Type',s.minorityType],['Child of Widow',s.childOfWidow],
      ['Permanent Address',s.address],['District',s.district],['Tal/Mun/Corp:*',s.taluka],['City/Village:*',s.village],
      ['Pincode:*',s.pincode],['Is Disabled:',s.disability],['PERCENTAGE',s.disabilityPct],
      ...(String(appData.teacher.std)==='9'?ninthNames(s).map((name,i)=>['Subject '+(i+1),name]):
        SeniorSubjects.active()?SeniorSubjects.labels(s).map((name,i)=>['Subject '+(i+1),name]):
        String(appData.teacher.std)==='10'?tenthNames(s).map((name,i)=>['Subject '+(i+1),name]):
        [['Second Language',lang],['Maths',maths],['Optional-I',opt],['Optional-II',trade]])
    ].map(([label,val],i)=>[label,i<3?String(val||'').toUpperCase():String(val??'')]);
  }
  function board(list){
    const out=$('registerOutput'), key=numberKey(query);
    const matches=key?list.filter(s=>numberKey(s.roll)===key||numberKey(s.grNo)===key):[];
    const student=matches.length===1?matches[0]:matches.find(s=>s.id===chosen);
    printable=!!student;
    $('registerPrint').disabled=!student;
    const rows=student?rowsFor(student):[];
    if (!out.querySelector("#rgQuery")) out.innerHTML=`<div class="rgBoard"><table><colgroup><col style="width:32%"><col style="width:45%"><col style="width:23%"></colgroup>
      <thead><tr><th><input id="rgQuery" autocomplete="off" aria-label="Roll No અથવા GR No" placeholder="Roll / GR" value="${esc(query)}"></th>
      <th><button id="rgSearch">Search</button></th><th></th></tr></thead>
      <tbody></tbody></table>
      <div id="rgMatches" aria-live="polite"></div></div>`;
    const input=$('rgQuery'), msg=$('rgMatches');
    msg.replaceChildren();
    out.querySelector('tbody').innerHTML=rows.map(([k,v])=>`<tr><td>${esc(k)}</td><td>${esc(v)}</td><td><button type="button" aria-label="Copy ${esc(k)}" ${v?'':'disabled'}>Copy</button></td></tr>`).join('');
    function search(){

      query=input.value; chosen=''; board(getActiveStudents());

    }
    input.oninput=search;
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();search()}};
    $('rgSearch').onclick=search;
    if(!key) msg.textContent='ઉપરના ખાનામાં રોલ નંબર અથવા GR નંબર લખો.';
    else if(!matches.length) msg.textContent='વિદ્યાર્થી મળ્યો નથી.';
    else if(!student){
      msg.textContent='યોગ્ય વિદ્યાર્થી પસંદ કરો';
      for(const s of matches){
        const b=document.createElement('button');
        b.textContent=`Roll ${s.roll} · GR ${s.grNo} · ${s.name}`;
        b.onclick=()=>{chosen=s.id; board(getActiveStudents())};
        msg.append(b);
      }
    }
    out.querySelectorAll('tbody button').forEach((b,i)=>b.onclick=async()=>{
      const value=rows[i][1];
      try{await navigator.clipboard.writeText(value)}
      catch{
        const sel=window.getSelection();
        sel.selectAllChildren(b.parentElement.previousElementSibling);
        if(!document.execCommand('copy')){msg.textContent='પસંદ કરેલી માહિતી કૉપી કરો.';return}
        sel.removeAllRanges();
      }
      b.textContent='✓';setTimeout(()=>b.textContent='Copy',1200);
    });
  }
  function select(label,items,current,change){
    const field=document.createElement('select');
    field.setAttribute('aria-label',label);
    for(const [value,text] of items)field.add(new Option(text,value));
    field.value=current;
    field.onchange=()=>{change(field.value);render()};
    $('registerFilters').append(field);
  }
  function table(title,headers,list,values){
    const section=document.createElement('section');
    section.className='rgList';
    section.innerHTML=`<h3>${esc(title)} · ${list.length}</h3><div class="rgScroll"><table><thead><tr>${headers.map(h=>'<th>'+esc(h)+'</th>').join('')}</tr></thead>
      <tbody ${tab===0?'id="classRegisterTableBody"':''}>${list.map((s,i)=>'<tr>'+values(s,i).map(v=>'<td>'+esc(v??'–')+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
    section.querySelectorAll('tbody tr').forEach((row,i)=>row.onclick=()=>showStudentFullProfileById(list[i].id));
    $('registerOutput').append(section);
  }
  function render(){
    if(appData.teacher.role==='Subject Teacher')return reset();
    const list=getActiveStudents();
    $('regTableCount').textContent=list.length;
    $('registerTabs').replaceChildren();
    const reports=reportTypes.includes(tab);
    [0,4,7,1,6,3].forEach(i=>{
      const label=i===1?'રિપોર્ટ':tabs[i];
      const b=document.createElement('button');b.textContent=label;b.type='button';
      b.dataset.view=i;
      b.setAttribute('aria-pressed',String(i===1?reports:i===tab));
      b.onclick=()=>{if(b.getAttribute('aria-pressed')!=='true'){tab=i;filter=query=chosen='';render()}};
      $('registerTabs').append(b);
    });
    $('registerFilters').replaceChildren();
    const out=$('registerOutput');out.replaceChildren();
    out.hidden=false;
    $('boardMaker')?.remove();
    printable=false; $('registerPrint').disabled=true;
    $('registerPrint').textContent=tab===6?'A4 Portrait • પ્રિન્ટ / Save PDF':'પ્રિન્ટ / Save PDF';
    $('registerPrint').hidden=false;
    $('subView-students').hidden=tab!==7;
    $('registerPrint').parentElement.hidden=tab===7;
    if(tab===0&&list.length)$('registerFilters').textContent='વિગત જોવા વિદ્યાર્થીના નામ પર ક્લિક કરો.';
    if(tab===7){
      out.hidden=true;
      renderStudentMasterList();
      return;
    }
    if(reports)select('રિપોર્ટનો પ્રકાર',reportTypes.map(i=>[i,tabs[i]]),tab,value=>{
      tab=Number(value);
      filter='';
    });
    if(tab===4)return BulkStudents.render();
    if(tab===3){
      board(list);
      const tools=$('registerFilters');
      const buttons=['Board Form Details','Photo & Signature Maker'].slice(0,String(appData.teacher.std)==='11'?1:2).map((label,i)=>{
        const b=document.createElement('button');
        b.type='button';b.textContent=label;
        b.onclick=()=>{
          let frame=$('boardMaker');
          if(i&&!frame){
            frame=document.createElement('iframe');
            frame.id='boardMaker';frame.title=label;
            frame.style.cssText='width:100%;height:82vh;border:0;display:block';
            frame.src='./board-maker.html?std='+(String(appData.teacher.std)==='12'?'12':'10');
            out.after(frame)
          }
          if(frame)frame.hidden=!i;
          out.hidden=!!i;
          $('registerPrint').hidden=!!i;
          buttons.forEach((el,j)=>{
            el.setAttribute('aria-pressed',String(i===j));
            el.style.background=i===j?'#3730a3':'#edf2ff';
            el.style.color=i===j?'white':'#243863'
          })
        };
        tools.append(b);return b
      });
      buttons[0].click();return
    }
    if(!list.length){out.textContent='વિદ્યાર્થી યાદીમાં વિદ્યાર્થી ઉમેરો.';return}
    printable=true;$('registerPrint').disabled=false;
    if(tab===0){
      const seat=String(appData.teacher.std)==='10'&&list.some(s=>appData.classSettings.seatNos?.[s.id]);
      table('Main',['Roll No','GR No','Name (Full)','Birthdate','Cast','Category','Gender','WhatsApp No.','Mobile No.',...(seat?['Board Seat No.']:[])],list,
      s=>[s.roll,s.grNo,s.name,date(s.birthDate),s.subCaste||s.caste,s.category,s.gender,s.whatsapp,s.fatherMobile||s.mobile||s.motherMobile,...(seat?[boardNumber(s)]:[])]);
    }
    if(tab===1){
      const choices=getClassSubjects().filter(sub=>sub.students.length).flatMap(sub=>{
        if(sub.id!=='MATHS'||String(appData.teacher.std)!=='10')return [sub];
        return [...new Set(list.map(s=>s.mathsType))].map(type=>({
          name:'Maths '+(type||'–'), students:list.filter(s=>s.mathsType===type)
        }));
      });
      const current=choices.find(x=>x.name===filter)||choices[0];
      if(!current)return;
      select('વિષય',choices.map(x=>[x.name,x.name]),current.name,x=>filter=x);
      table(current.name,['Sr. No.','Roll No.','G.R. No.','Name','Subject',''],current.students,
        (s,i)=>[i+1,s.roll,s.grNo,s.name,current.name,'']);
      out.firstChild.classList.add('rgSubject');
    }
    if(tab===6){
      const cards=list.map(s=>{
        const phones=[...new Set([s.whatsapp,s.fatherMobile||s.mobile,s.motherMobile].filter(Boolean))];
        const address=[...new Set([s.address,s.village,s.taluka,s.district,s.pincode].filter(Boolean))];
        const fields=[['Address',address.join(', ')],['Mobile',phones.join(' • ')],
          ['Adhar',digits(s.aadhaar).replace(/\s/g,'').replace(/(\d{4})(?=\d)/g,'$1 ')],['UID',s.uid]];
        return '<article><header><strong>'+esc(s.roll)+'</strong><span><b>Name</b> '+esc(s.name)+'</span></header>'+
          fields.map(([label,value])=>'<div><b>'+label+'</b><span>'+esc(value||'–')+'</span></div>').join('')+'</article>';
      });
      out.innerHTML='<section><div class="rgAddresses">'+cards.join('')+'</div></section>';
    }
    if(tab===2){
      list.sort((a,b)=> Number(!digits(a.grNo))-Number(!digits(b.grNo)) || collator.compare(digits(a.grNo),digits(b.grNo)) || a.roll-b.roll);
      table(tabs[2],['GR No','Roll No','Name',"Mother’s Name",'Birthdate','Primary School Type','Sub Cast'],list,
        s=>[s.grNo,s.roll,s.name,s.motherName,date(s.birthDate),s.primarySchoolType,s.subCaste]);
    }
    if(tab===5){
      select('યાદીનો પ્રકાર',[['category','Category'],['subCaste','Sub Cast']],group,x=>{group=x;filter=''});
      const key=s=>String(s[group]||'').trim()||'નોંધ બાકી';
      const groups=[...new Set(list.map(key))].sort(collator.compare);
      if(!groups.includes(filter))filter='';
      select('જાતિ',[['','બધી યાદીઓ'],...groups.map(x=>[x,x])],filter,x=>filter=x);
      for(const g of groups.filter(x=>!filter||x===filter))
        table(tabs[5]+' · '+g,['Roll No','GR No','Name','Birthdate','Gender','Category','Sub Cast'],list.filter(s=>key(s)===g),
          s=>[s.roll,s.grNo,s.name,date(s.birthDate),s.gender,s.category,s.subCaste]);
    }
  }
  function print(){
    if(!printable||appData.teacher.role!=='Class Teacher')return;
    $('registerPaper')?.remove();
    const paper=document.createElement('div');paper.id='registerPaper';
    const copy=$('registerOutput').cloneNode(true);
    copy.querySelector('#rgQuery')?.replaceWith(query);
    copy.querySelector('#rgMatches')?.remove();
    copy.querySelector('#rgSearch')?.replaceWith('Search');
    copy.querySelectorAll('tbody button').forEach(b=>b.replaceWith('Copy'));
    copy.querySelectorAll('[id]').forEach(e=>e.removeAttribute('id'));
    // Paginate only the print copy. Repeat the class heading on each sheet.
    const addresses=copy.querySelector('.rgAddresses');
    if(addresses){
      const cards=[...addresses.children];
      copy.replaceChildren();
      for(let start=0;start<cards.length;start+=14){
        const sheet=document.createElement('section');
        sheet.className='rgAddressSheet';
        const grid=addresses.cloneNode(false);
        grid.append(...cards.slice(start,start+14));
        sheet.append(grid);
        copy.append(sheet);
      }
    }
    for(const part of [...copy.children]){
      const heading=document.createElement('h2');
      heading.textContent=[appData.teacher.school,getCurrentClassLabel(),appData.teacher.year].filter(Boolean).join('  •  ');
      part.prepend(heading);paper.append(part);
    }
    document.body.append(paper);
    window.addEventListener('afterprint',()=>paper.remove(),{once:true});
    window.print();
  }
  return {open,render,reset,print};
})();
