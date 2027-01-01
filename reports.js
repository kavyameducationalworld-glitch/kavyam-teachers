// Print-only views. Use the active class and the portal's existing result rules.
const ReportCentre = (() => {
  const esc = v => escapeNoticeHtml(String(v ?? ''));
  const passed = r => ['PASS','ACHIV','GRACE'].includes(r.status);
  const failed = r => r.status==='FAIL';
  const phone = s => [...new Set([s.whatsapp,s.fatherMobile||s.mobile,s.motherMobile].filter(Boolean))].join(' / ');
  const address = s => [...new Set([s.address,s.village,s.taluka,s.district,s.pincode].filter(Boolean))].join(', ');
  const percent = (n,total) => total ? (100*n/total).toFixed(2)+'%' : '–';
  const number = rows => rows.map((row,i)=>[i+1,...row]);
  function table(headers,rows){
    const cells=(row,tag)=>row.map(v=>`<${tag}>${esc(v)}</${tag}>`).join('');
    return '<table><thead><tr>'+cells(headers,'th')+'</tr></thead><tbody>'+
      (rows.length?rows.map(row=>'<tr>'+cells(row,'td')+'</tr>').join(''):
        '<tr><td colspan="'+headers.length+'">કોઈ નોંધ નથી</td></tr>')+'</tbody></table>';
  }
  function sheet(title,content){
    const t=appData.teacher;
    return '<section><header><b>'+esc(t.school)+'</b><h2>'+esc(title)+'</h2>'+
      esc([getCurrentClassLabel(),t.year,t.name].filter(Boolean).join(' • '))+'</header>'+content+'</section>';
  }
  function print(title,html){
    const w=window.open('','_blank');
    if(!w)return alert('પ્રિન્ટ માટે Pop-ups ચાલુ કરો.');
    w.document.write(`<!doctype html><html><head><meta charset="UTF-8"><title>${esc(title)}</title>
      <style>${schoolCreditCSS}
        @page{size:A4 portrait}
        body{margin:auto;color:#152744;font:10pt/1.25 Arial,system-ui,sans-serif}
        section+section{break-before:page}
        header,h3{text-align:center;break-after:avoid;margin:3mm 0}
        h2{font-size:14pt;margin:1mm} header b{font-size:12pt}
        table{width:100%;border-collapse:collapse;font-size:9pt}
        th,td{padding:1.4mm 1mm;text-align:center;border:1px solid #57667a;overflow-wrap:anywhere}
        th{background:#e8eff8;print-color-adjust:exact}
        tr{break-inside:avoid}thead{display:table-header-group}
        .dense table{font-size:8pt}.dense td,.dense th{padding:1mm .5mm}
        .dense :is(th,td):first-child{text-align:left}
        @media screen{section{max-width:196mm;margin:20px auto;padding:20px;box-shadow:0 2px 14px #15274422}}
      </style></head><body>${schoolCreditHTML}${html}
      <script>window.addEventListener("load",()=>window.print(),{once:true})<\/script></body></html>`);
    w.document.close();
  }

  function boardReport(rows,subs){
    const girls=r=>studentGender(r.student.gender)==='કન્યા';
    const boys=r=>studentGender(r.student.gender)==='કુમાર';
    const cats=['SC','ST','OBC','GEN'];
    const groups=cats.map(c=>[c,rows.filter(r=>r.student.category===c)]);
    const unknown=rows.filter(r=>!cats.includes(r.student.category));
    if(unknown.length)groups.push(['Unspecified',unknown]);
    const demographic=([label,set])=>[label,set.filter(girls).length,set.filter(boys).length,
      set.filter(r=>!girls(r)&&!boys(r)).length,set.length];

    function summary(label,set){
      const pass=set.filter(passed).length,fail=set.filter(failed).length;
      const ab=set.filter(r=>r.status==='Absent').length;
      return [label,pass,fail,ab,set.length-pass-fail-ab,set.length,percent(pass,pass+fail)];
    }
    const heads=['Group','Pass','Fail','AB','Pending','Total','Pass %'];
    // Split language and maths variants, and each separately graded optional component.
    const subjects=new Map();
    for(const sub of subs){
      for(const r of rows){
        const item=r.subjects.find(x=>x.id===sub.id);
        if(!item)continue;
        const optional=sub.kind!=='core';
        for(const part of optional?['th','pr']:['']){
          const label=studentSubjectLabel(r.student,sub)+(part==='th'?' Th':part?' Pr':'');
          if(!subjects.has(label))subjects.set(label,[]);
          const grade=part?item[part]:item.grade;
          const fail=part?['E1','E2'].includes(grade):item.fail;
          subjects.get(label).push({student:r.student,grade,mark:item.gradeOnly?null:item.mark,
            status:!grade?'PENDING':grade==='AB'?'Absent':fail?'FAIL':'PASS'});
        }
      }
    }
    const all=[...subjects];
    const breakdown=[...groups,['Total',rows],['Minority',rows.filter(r=>r.student.minority==='Yes')]];
    const byGender=[['Girls',rows.filter(girls)],['Boys',rows.filter(boys)]];
    const other=rows.filter(r=>!girls(r)&&!boys(r));
    if(other.length)byGender.push(['Unspecified',other]);
    byGender.push(['Total',rows]);
    const pages=[sheet('S.S.C. Board Exam Result','<div class="dense">'+
      table(heads,byGender.map(pair=>summary(...pair)))+
      '<h3>Class Details</h3>'+table(['Category','Girls','Boys','Unspecified','Total'],breakdown.map(demographic))+
      '<h3>Subject Choices &amp; Results</h3>'+table(['Subject','Girls','Boys',...heads.slice(1)],
        all.map(([label,set])=>[label,...demographic([label,set]).slice(1,3),...summary(label,set).slice(1)]))+
      '<p>Pass % = Pass / (Pass + Fail) × 100. AB અને બાકી પરિણામ અલગ દર્શાવ્યાં છે.</p></div>')];
    const highest=[];
    for(const [label,set] of all){
      const scores=set.filter(r=>Number.isFinite(r.mark)&&r.grade!=='AB');
      const best=Math.max(...scores.map(r=>r.mark));
      for(const r of scores.filter(r=>r.mark===best))highest.push([r.student.roll,best,label,r.student.name]);
    }
    pages.push(sheet('Subject Wise Highest Marks',table(['Sr. No.','Roll No.','Marks','Subject','Name'],number(highest))));
    function top(title,set){
      const sorted=set.filter(passed).sort((a,b)=>b.total-a.total||a.student.roll-b.student.roll);
      const winners=sorted.filter((r,i)=>i<5||r.total===sorted[4].total);
      pages.push(sheet('Top 5 Students • '+title,table(['Sr. No.','Roll No.','Marks','%','Grade','Name','Mobile','Address'],
        number(winners.map(({student:s,total,pct,grade})=>[s.roll,total,pct.toFixed(2),grade,s.name,phone(s),address(s)])))));
    }
    top('All',rows);top('Boys',rows.filter(boys));top('Girls',rows.filter(girls));
    for(const [label,set] of groups.slice(0,4)){
      top(label,set);top(label+' • Girls',set.filter(girls));top(label+' • Boys',set.filter(boys));
    }
    const grades=['A1','A2','B1','B2','C1','C2','D','E1','E2'];
    const overall=[['Overall',rows],...all];
    pages.push(sheet('Subject Wise Grade','<div class="dense">'+table(['Subject',...heads.slice(1),...grades],
      overall.map(([label,set])=>[...summary(label,set),...grades.map(g=>set.filter(x=>x.grade===g).length)]))+'</div>'));
    const categories=[...groups,['Total',rows]];
    const columns=categories.flatMap(([label,set])=>[[label+' Girls',set.filter(girls)],[label+' Boys',set.filter(boys)]]);
    if(other.length)columns.push(['Unknown gender',other]);
    const cross=(label,set)=>{
      const ids=new Set(set.map(r=>r.student.id));
      return [label,...columns.map(([,group])=>group.filter(r=>ids.has(r.student.id)).length),set.length];
    };
    const matrix=(title,data)=>table([title,...columns.map(([name])=>name),'Total'],data);
    pages.push(sheet('Category Wise Result','<div class="dense">'+matrix('Subject • Pass / Total',
      overall.map(([label,set])=>{
        const counts=cross(label,set.filter(passed)),totals=cross(label,set);
        return counts.map((v,i)=>i?v+' / '+totals[i]:v);
      }))+'</div>'));
    const pass=rows.filter(passed);
    const bands=[['Below 40%',v=>v<40],['40–60%',v=>v>=40&&v<=60],['>60–80%',v=>v>60&&v<=80],['Above 80%',v=>v>80]];
    pages.push(sheet('Passing Students • Percentage & Class','<div class="dense">'+
      matrix('Percentage',[...bands.map(([label,test])=>cross(label,pass.filter(r=>test(r.pct)))),cross('Total Pass',pass)])+
      '<h3>Class Result</h3>'+matrix('Status',['PASS','FAIL','Absent','PENDING'].map(st=>cross(st,rows.filter(r=>r.status===st))).concat([cross(getCurrentClassLabel(),rows)]))+'</div>'));
    pages.push(sheet('Fail Students List',table(['Sr. No.','Roll No.','G.R. No.','Name','Mobile No.','Address'],
      number(rows.filter(failed).map(({student:s})=>[s.roll,s.grNo,s.name,phone(s),address(s)])))));
    print('Full Board Result Reports',pages.join(''));
  }

  function marksheets(subs,exam,rev){
    const version=rev?' • Revised':'';
    const title=(exam==='Annual'?'Third • Annual':exam)+' Marksheet'+version;
    if(exam==='Internal'){
      const pages=subs.map(sub=>{
        const def=INT_MASTER_COLS.find(d=>matchSubDef(sub,d));
        return buildSubjectInternalSheetHTML(sub.students,subs,def.key)
          .replace('INTERNAL MARKSHEET','INTERNAL MARKSHEET'+version);
      });
      return printInternalHTML(pages.join(''),'portrait',title);
    }
    const pages=subs.map(sub=>{
      const split=isSplitExam(sub,exam);
      if(split && exam==='Board'){
        const practical=splitLimits(sub,false)[1];
        return sheet(sub.name+' • '+title,table(['Sr. No.','Roll No.','G.R. No.','Name','Seat No.','Th /50','Int /20','Pr /'+practical,'Th Grade','Pr Grade'],
          number(sub.students.map(s=>{
            const {th,pr}=electiveGrades(s.id,sub);
            return [s.roll,s.grNo,s.name,boardNumber(s),...['Board Theory','Internal','Board Practical'].map(part=>getStudentMarkVal(s.id,part+' / '+sub.id)),th,pr];
          }))));
      }
      const rows=sub.students.map(s=>{
        const get=key=>getStudentMarkVal(s.id,key+' / '+sub.id);
        const key=exam+' / '+sub.id;
        const revised=rev&&['First','Second'].includes(exam);
        const mark=revised?ensureResultStore().overrides[s.id]?.[key]??get(exam):get(exam);
        return [s.roll,s.grNo,s.name,...(exam==='Board'?[boardNumber(s)]:[]),
          ...(split?[get(exam+' Theory'),get(exam+' Practical')]:[]),...(sub.maxFor(exam)?[mark]:[])];
      });
      return sheet(sub.name+' • '+title,table(['Sr. No.','Roll No.','G.R. No.','Name',
        ...(exam==='Board'?['Seat No.']:[]),...(split?['Theory','Practical']:[]),
        ...(sub.maxFor(exam)?['Marks / '+sub.maxFor(exam)]:[])],number(rows)));
    });
    print(title,pages.join(''));
  }

  function open(){
    const host=getResultContainerEl();
    const students=getActiveStudents(),subs=getClassSubjects().filter(sub=>sub.students.length);
    const nine=String(appData.teacher.std)==='9';
    const final=nine?'Annual':'Board';
    const exams=['First','Second',final];
    const results=exam=>students.map(s=>computeStudentResult(s,subs,exam));
    const rows=results(final);
    const actions=[];
    function button(label,fn,secondary=false){
      const i=actions.push(fn)-1;
      return `<button type="button" data-action="${i}" class="${secondary?'rcAlt':''}">${esc(label)}</button>`;
    }
    // The existing print routine snapshots the current DOM synchronously.
    function register(exam,rev=false,id=''){
      const saved=[resExam,revised9,resSelectedStudentId];
      try{
        resExam=exam;revised9=rev;resSelectedStudentId=id;
        renderResultModuleUI();
        printResultRegister();
      }finally{
        [resExam,revised9,resSelectedStudentId]=saved;
        open();
      }
    }
    function list(exam,label,filter){
      const selected=results(exam).filter(filter);
      const title=exam+' Exam • '+label;
      print(title,sheet(title,table(['Sr. No.','Roll No.','G.R. No.','Name','Remarks'],
        number(selected.map(({student:s})=>[s.roll,s.grNo,s.name,''])))));
    }
    const header=ex=>nine&&ex==='Annual'?'Third':ex;
    function subjectRow(sub){
      return '<tr><th>'+esc(sub?.name||'બધા વિષય')+'</th>'+[...exams,'Internal'].map(ex=>{
        const selected=(sub?[sub]:subs).filter(s=>s.maxFor(ex)||ex==='Board');
        if(!selected.length)return '<td>–</td>';
        return '<td>'+button(header(ex),()=>marksheets(selected,ex,false))+
          (nine?button('Revise',()=>marksheets(selected,ex,true),true):'')+'</td>';
      }).join('')+'</tr>';
    }
    const count=fn=>students.filter(fn).length;
    const missing=[
      ['અધૂરાં પરિણામ',rows.filter(r=>r.status==='PENDING').length],
      ['આંતરિક ગુણ',count(s=>subs.some(sub=>sub.match(s)&&
        !String(getStudentMarkVal(s.id,'Internal / '+sub.id)??'').trim()&&
        (nine||sub.kind!=='core'||!String(getStudentMarkVal(s.id,'Revised / '+sub.id)??'').trim())))],
      ['કેટેગરી',count(s=>!CATEGORIES.includes(s.category))],['લિંગ',count(s=>!studentGender(s.gender))],
      ['મોબાઇલ',count(s=>!phone(s))],['સરનામું',count(s=>!s.address)],
      ['સીટ નંબર',nine?0:count(s=>!boardNumber(s))]
    ].filter(([,n])=>n).map(([label,n])=>label+' '+n);
    const selected=students.find(s=>s.id===resSelectedStudentId);
    host.innerHTML=`<section id="rc">
      <div class="rcHead">${button('← પરિણામ',()=>renderResultModuleUI())}<h2>Print / PDF</h2> ${esc(getCurrentClassLabel())}</div>
      <p>${final} • કુલ ${rows.length} · પાસ ${rows.filter(passed).length} · નાપાસ ${rows.filter(failed).length} · ગેરહાજર ${rows.filter(r=>r.status==='Absent').length}</p>
      ${missing.length?'<p class="rcWarn">બાકી વિગતો • '+esc(missing.join(' · '))+'</p>':''}
      ${selected?button('Result Card • '+selected.name,()=>register(resExam,revised9,selected.id)):''}
      <h3>વિષય મુજબ માર્કશીટ</h3>
      ${nine?'<p>ત્રીજી અને આંતરિક પરીક્ષામાં મૂળ અને Revise બન્નેમાં મુખ્ય એન્ટ્રીના હાલના ગુણ આવશે.</p>':''}
      <div class="rcScroll"><table><thead><tr><th>Subject</th>${[...exams,'Internal'].map(ex=>'<th>'+header(ex)+'</th>').join('')}</tr></thead>
      <tbody>${subjectRow()}${subs.map(subjectRow).join('')}</tbody></table></div>
      <h3>પરિણામ અને રિપોર્ટ</h3>
      <table class="rcResults"><tbody>${exams.map(ex=>`<tr><th>${ex} Exam</th><td>
        ${button('Result Sheet',()=>register(ex))}
        ${nine&&ex!==final?button('Revised Result',()=>register(ex,true),true):''}
        ${ex!==final?button('Passing Students List',()=>list(ex,'Passing Students List',passed)):
          nine?button('Declaration Form',()=>list(ex,'Declaration Form',()=>true))+
            button('Fail Students List',()=>list(ex,'Fail Students List',failed)):
            button('Full Result Reports • 1 PDF',()=>boardReport(rows,subs))}
      </td></tr>`).join('')}
      <tr><th>Internal</th><td>${button('Class Marksheet',()=>printInternalHTML(buildMasterInternalHTML(students,subs)))}</td></tr></tbody></table>
      <p>PDF બનાવવા પ્રિન્ટ વિન્ડોમાં Save as PDF પસંદ કરો.</p></section>`;
    host.querySelectorAll('[data-action]').forEach(b=>b.onclick=actions[b.dataset.action]);
  }
  return {open};
})();
