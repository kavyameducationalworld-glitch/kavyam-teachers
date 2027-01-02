// Executed only inside the opaque, sandboxed teacher view.
function isAdminUser(){return false}
function escapeNoticeHtml(value){
  const el=document.createElement('div');
  el.textContent=String(value??'');
  return el.innerHTML.replace(/"/g,'&quot;');
}
(()=>{
  if(parent===window || window.origin!=='null')return;
  const host=new URL(document.baseURI).origin;
  const send=(type,data)=>parent.postMessage({type,data},host);
  const $=id=>document.getElementById(id);
  let group,started=false,resolveSave,resetting=false;
  function sample(section){
    const [std,stream]=section.split(' '),nine=std==='9',voc=stream==='Vocational';
    appData=structuredClone(initialData);
    Object.assign(appData.teacher,{std,stream,roleConfirmed:true,school:'DEMO • Kavyam School',email:'demo@example.invalid',name:'Demo Teacher',div:'A'});
    appData.classSettings.seatPrefix='A';
    const names=['Asha','Diya','Jiya','Nisha','Riya','Dev','Jay','Om','Raj','Yash'];
    for(let i=0;i<50;i++){
      const id='demo_'+(i+1);
      appData.students.push(normalizeStudentRecord({
        ...(Number(std)>10?SeniorSubjects.sample(i):{}),
        id,roll:i+1,grNo:String(5000+(i*17)%50),gender:i<25?'Girl':'Boy',
        firstName:names[i%5+(i<25?0:5)],fatherName:'Test',surname:'Demo '+(i+1),motherName:'Sample',
        birthDate:(new Date().getFullYear()-Number(std)-5)+'-04-'+String(i%28+1).padStart(2,'0'),
        category:CATEGORIES[i%4],primarySchoolType:PRIMARY_TYPES[i%3],
        thirdLang:i%2?'હિન્દી':'સંસ્કૃત',mathsType:i%2?'Basic':'Standard',
        optionalSub:['P.T.','Computer','Music','Drawing'][i%4],
        musicSlot9:nine && i%5===4?9:0,
        tradeSlot9:nine&&voc?(i%2?10:8):0,
        vocationalTrade:voc?(i%2?'Retail':'IT/ITES'):''
      }));
      if(std==='10')appData.classSettings.seatNos[id]=String(10001+i);
    }
    for(let i=1;i<=6;i++){
      const date=new Date(currentDate+'T12:00:00Z');
      date.setUTCDate(date.getUTCDate()-i);
      appData.attendance[date.toISOString().slice(0,10)]={type:date.getUTCDay()?'W':'S',saved:true,absentRolls:date.getUTCDay()?[1,i+1,26+i]:[]};
    }
    if(Number(std)>10)return;
    const subjects=getClassSubjects();
    for(const s of appData.students){
      const rate=s.roll===1?1:s.roll===2?.15:.42+((s.roll*13)%55)/100;
      const mark=max=>s.roll===3?'AB':String(Math.round(max*rate));
      for(const sub of subjects.filter(x=>x.match(s))){
        if(nine && ['HINDI','SANSKRIT'].includes(sub.id)){
          for(const [key,value] of Object.entries(languageExample(s.roll,sub.id)))setStudentMarkVal(s.id,key,value);
          continue;
        }
        const put=(exam,v)=>setStudentMarkVal(s.id,exam+' / '+sub.id,v);
        for(const exam of ['First','Second',nine?'Annual':'Board']){
          const max=sub.maxFor(exam);
          if(isSplitExam(sub,exam)){
            const [th,pr]=splitLimits(sub).map(mark);
            put(exam+' Theory',th);put(exam+' Practical',pr);
            if(nine)put(exam,th==='AB'?'AB':Number(th)+Number(pr));
          }else if(max)put(exam,mark(max));
        }
        for(let j=1;j<=4;j++)put('Internal '+j,mark(5));
        put('Internal',s.roll===3?'AB':4*Number(mark(5)));
      }
    }
    for(const [roll,value] of [[4,0],[5,''],[6,'AB'],[7,nine?16:25],[8,nine?17:26]]){
      setStudentMarkVal('demo_'+roll,'First / MATHS',value);
    }
    if(nine)Object.assign(ensureMarksStore(),{bothLanguages9:true,tenSlots9:true});
    const book={id:'demo_math',std,div:'A',subject:'Maths',n:50,tests:[],internal:{ut1:'Unit 1',ut2:'Unit 2',p1:[],p2:[],p3:[],p4:[]}};
    ensureBookInternal(book);
    for(const title of getSbExamList(book)){
      const test=getOrCreateTest(book,title);
      test.rows.forEach((row,i)=>row[0]=i===2?'AB':String((i*7+9)%(test.max+1)));
    }
    ensureMarksStore().subjectBooks.push(book);
  }
  // Only the sandbox's numbered sample students receive generated marks.
  function languageExample(roll,subject){
    const rate=roll===1?1:roll===2?.15:.42+((roll*13)%55)/100;
    const offset=roll<=3?0:subject==='HINDI'?2:-2;
    const first=Math.min(50,Math.round(50*rate)+offset);
    const second=Math.min(50,Math.round(50*rate)-offset);
    const part=Math.round(5*rate);
    const values={First:first,Second:second,Annual:Math.min(80,Math.round(80*rate)+offset),
      'Internal 1':first/10,'Internal 2':second/10,'Internal 3':part,'Internal 4':part,
      Internal:Math.round((first+second)/10+2*part)};
    return Object.fromEntries(Object.entries(values).map(([key,value])=>
      [key+' / '+subject,roll===3?'AB':String(value)]));
  }

  function upgradeDemoLanguages(){
    if(String(appData.teacher.std)!=='9')return 0;
    const store=ensureMarksStore();
    if(store.bothLanguages9)return 0;
    let added=0;
    for(const student of appData.students){
      const match=/^demo_([1-9]|[1-4]\d|50)$/.exec(student.id);
      const marks=store.classMarks[student.id];
      if(!match||!marks)continue;
      const keys=Object.keys(marks);
      for(const subject of ['HINDI','SANSKRIT']){
        // A partially entered subject may include intentionally blank cells.
        if(keys.some(key=>key.endsWith(' / '+subject)))continue;
        if(!keys.some(key=>/ \/ (HINDI|SANSKRIT)$/.test(key)))continue;
        Object.assign(marks,languageExample(Number(match[1]),subject));
        added++;
      }
    }
    store.bothLanguages9=true;
    return added;
  }

  function upgradeDemoSlots(){
    if(String(appData.teacher.std)!=='9')return 0;
    const store=ensureMarksStore();
    if(store.tenSlots9)return 0;
    let added=0;
    for(const s of appData.students){
      const match=/^demo_([1-9]|[1-4]\d|50)$/.exec(s.id);
      const row=store.classMarks[s.id];
      if(!match||!row)continue;
      const roll=Number(match[1]);
      for(const [slot,id] of [[8,'DRAWING'],[9,'P_T'],[10,'COMPUTER']]){
        if(musicSlot(s)===slot||ninthSlot(s)===slot||Object.keys(row).some(k=>k.endsWith(' / '+id)))continue;
        const rate=roll===1?1:roll===2?.15:.42+((roll*13)%55)/100;
        const part=roll===3?'AB':String(Math.round(5*rate));
        row['Annual / '+id]=roll===3?'AB':String(Math.round(80*rate));
        for(let n=1;n<=4;n++)row['Internal '+n+' / '+id]=part;
        row['Internal / '+id]=roll===3?'AB':String(4*Number(part));
        added++;
      }
    }
    store.tenSlots9=true;
    return added;
  }

  // Private Gujarati-medium, Hindi / Basic comparison set. Never seed the public samples.
  function loadComparison(pkg,section){
    const nine=section==="9 General";
    if(!nine&&section!=="10 General")throw Error("વિભાગ તપાસો.");
    const fail=()=>{throw Error(section+' માટે માન્ય ગુણ ફાઇલ પસંદ કરો.')};
    const list=(a,n)=>Array.isArray(a)&&a.length===n;
    if(pkg?.format!==(nine?'kavyam-9-general-v1':'kavyam-10-general-v1')||!Array.isArray(pkg.rows)||!pkg.rows.length||pkg.rows.length>500)fail();
    const ids=['GUJARATI','ENGLISH','HINDI','MATHS','SCIENCE','SOCIAL_SCIENCE'];
    if(nine)ids.splice(3,0,'SANSKRIT');
    const rolls=new Set();
    const score=(v,max)=>{
      if(v==null||v==='')return '';
      if(typeof v==='string'&&/^ab$/i.test(v))return 'AB';
      if(!['number','string'].includes(typeof v)||!/^\d{1,2}$/.test(String(v))||Number(v)>max)fail();
      return String(Number(v));
    };
    const old=appData;
    try{
      appData=structuredClone(initialData);
      Object.assign(appData.teacher,{roleConfirmed:true,school:'DEMO • 10-D',email:'demo@example.invalid',name:'Demo Teacher',div:'D',year:'2025-26'});
      if(nine)Object.assign(appData.teacher,{std:'9',div:'C',year:'2024-25',school:'DEMO • 9-C'});
      appData.classSettings.privateComparison=true;
      appData.classSettings.comparisonRefs={};
      for(const r of pkg.rows){
        if(!Number.isSafeInteger(r?.roll)||r.roll<1||rolls.has(r.roll)||typeof r.left!=='boolean'||
          !list(r.names,3)||!r.names.every(n=>typeof n==='string'&&/^[\p{L}\p{M} .’'()-]{0,100}$/u.test(n))||
          !list(r.marks,2)||!list(r.school,3))fail();
        if(!nine&&(!['Computer','P.T.'].includes(r.opt)||!list(r.grades,2)||
          !list(r.grace,6)||!r.grace.every(g=>typeof g==='boolean')))fail();
        rolls.add(r.roll);
        const [surname,firstName,fatherName]=r.names,id='past_'+r.roll;
        if(list(r.ref,3)&&r.ref.every(Array.isArray)){
          appData.classSettings.comparisonRefs[id]=r.ref.map(a=>a.slice(0,6).map(v=>
            typeof v==='string'&&/^[A-Z0-9.%# /]{1,16}$/i.test(v)?v:''));
        }
        appData.students.push(normalizeStudentRecord({id,roll:r.roll,surname,firstName,fatherName,
          thirdLang:'હિન્દી',mathsType:'Basic',optionalSub:nine?'P.T.':r.opt,status:r.left?'Left':'Active'}));
        const put=(exam,key,v,max)=>setStudentMarkVal(id,exam+' / '+key,score(v,max));
        const exams=[['First',r.marks[0],nine?50:80],['Second',r.marks[1],nine?50:80],['Internal',r.internal,20]];
        if(nine)exams.push(['Annual',r.annual,80]);
        else exams.push(['Board',r.bd,80],['Revised',r.rev,20]);
        for(const [exam,values,max] of exams){
          if(!list(values,ids.length))fail();
          ids.forEach((key,i)=>put(exam,key,values[i],max));
        }
        if(nine){
          ['P_T','DRAWING','COMPUTER'].forEach((key,i)=>{
            if(!list(r.school[i],3))fail();
            const [th,pr,int]=r.school[i].map((v,j)=>score(v,j===2?20:40));
            put('Annual Theory',key,th,40);
            put('Annual Practical',key,pr,40);
            put('Internal',key,int,20);
            if(th&&pr)put('Annual',key,[th,pr].includes('AB')?'AB':Number(th)+Number(pr),80);
          });
        }else{
          ensureResultStore().boardGrace[id]=ids.filter((_,i)=>r.grace[i]);
          const opt=r.opt==='Computer'?'COMPUTER':'P_T';
          put('Internal',opt,r.school[2],20);
          ['Board Theory','Board Practical'].forEach((exam,i)=>{
            const grade=r.grades[i];
            if(typeof grade!=='string'||!/^([ABCE][12]|D|AB)?$/.test(grade))fail();
            setStudentMarkVal(id,exam+' / '+opt,grade);
          });
        }
      }
    }catch(e){appData=old;fail()}
  }
  function checks(section,rows){
    sample(section);
    const students=getActiveStudents(),[top,low,absent]=students;
    const {std,stream}=appData.teacher,nine=std==='9',voc=stream==='Vocational';
    const check=(rule,expected,actual)=>rows.push({rule,expected,actual,ok:expected===actual});
    check('વિદ્યાર્થી અને અલગ રોલ નંબર','50 / 50',students.length+' / '+new Set(students.map(s=>s.roll)).size);
    for(const gender of ['કુમાર','કન્યા'])check(gender,25,students.filter(s=>s.gender===gender).length);
    const dates=Object.keys(appData.attendance).filter(k=>appData.attendance[k].type==='W');
    check('રોલ 1 • દરેક કાર્યદિવસે ગેરહાજર',0,getStudentAttendanceSummary(top).present);
    check('રોલ 50 • રવિવાર સિવાય રોજ હાજર',dates.length,getStudentAttendanceSummary(students[49]).present);
    check('એક જ દિવસે રોલ 1 અને 50', 'A / P',[top,students[49]].map(s=>getStudentMarkOnDate(s,dates[0])).join(' / '));
    students[49].status='Left';
    check('એક વિદ્યાર્થી શાળા છોડે પછી સક્રિય સંખ્યા',49,getActiveStudents().length);
    students[49].status='Active';
    if(+std>10){
      check('દરેક વિદ્યાર્થીની વિષય પસંદગી',50,students.filter(s=>!SeniorSubjects.validate(s)).length);
      check('વિષયવાર યાદી',50,students.filter(s=>getClassSubjects().filter(sub=>sub.match(s)).length===(stream==='Science'?(s.scienceGroup==='AB'?6:5):7)).length);
      return;
    }
    const subs=getClassSubjects(),final=nine?'Annual':'Board';
    const result=(student,exam)=>computeStudentResult(student,subs,exam);
    check(nine?'દરેકને 7 મુખ્ય વિષય સાથે હિન્દી અને સંસ્કૃત':'દરેકને 6 મુખ્ય વિષય અને એક જ ત્રીજી ભાષા',50,students.filter(s=>subs.filter(x=>x.kind==='core'&&x.match(s)).length===(nine?7:6)&&subs.filter(x=>['SANSKRIT','HINDI'].includes(x.id)&&x.match(s)).length===(nine?2:1)).length);
    check('વૈકલ્પિક વિષય ધરાવતા વિદ્યાર્થીઓ',50,students.filter(s=>subs.filter(x=>x.kind==='opt'&&x.match(s)).length===(nine?(voc?2:3):1)).length);
    check('વિદ્યાર્થીની પસંદગીનો એક જ Trade',voc?50:0,students.filter(s=>{
      const trades=subs.filter(x=>x.kind==='trade'&&x.match(s));
      return trades.length===1&&trades[0].name===s.vocationalTrade;
    }).length);
    if(nine){
      for(const exam of ['First','Second']){
        check(exam+' • દરેકને હિન્દી અને સંસ્કૃત સહિત 7 વિષય',50,students.filter(s=>{
          const parts=result(s,exam).subjects;
          return parts.length===7 && parts.every(x=>x.kind==='core') &&
            ['HINDI','SANSKRIT'].every(id=>getStudentMarkVal(s.id,exam+' / '+id)!=='');
        }).length);
      }
    }
    const finalMax=nine?700:600;
    if(nine){
      const preview=values=>computeStudentResult(top,subs,final,values);
      const maths=values=>preview(values).subjects.find(x=>x.id==='MATHS').mark;
      check('Correction • ગણિત પ્રથમ 50ને બદલે 0 • 150/200',75,maths({'First / MATHS':'0'}));
      check('Correction • ગણિત પ્રથમ 1 • 151/200',76,maths({'First / MATHS':'1'}));
      check('Correction • સુધારો દૂર કર્યા પછી મૂળ ગુણ',100,maths({}));
      const extra=subs.find(x=>x.kind===(voc?'trade':'opt')&&x.match(top));
      const revised=preview({['Annual / '+extra.id]:'10'});
      check('Correction • '+extra.name+' 10 + 20, ગ્રેસ પહેલાં',30,revised.subjects.find(x=>x.id===extra.id).mark);
      check('Correction • '+extra.name+'ના સુધારાથી મુખ્ય કુલ',700,revised.total);
    }
    for(const exam of ['First','Second',final]){
      const max=exam===final?finalMax:nine?350:finalMax*.8;
      const r=result(top,exam);
      check(exam+' • રોલ 1 પૂરા ગુણ',max+'/'+max+' PASS A1',r.total+'/'+r.max+' '+r.status+' '+r.grade);
      check(exam+' • રોલ 2 ઓછા ગુણ','FAIL',result(low,exam).status);
      check(exam+' • રોલ 3 બધા વિષયમાં AB','Absent',result(absent,exam).status);
      if(voc){
        const trade=r.subjects.find(x=>x.kind==='trade');
        if(exam!==final)check(exam+' • માત્ર મુખ્ય વિષયો',true,!trade);
        else if(nine)check('Trade 50+30+20',100,trade.mark);
        else check('Trade • Th + Internal /70 અને Pr /30','A1/A1',trade.th+'/'+trade.pr);
      }
    }
    const first=students.map(s=>result(s,'First'));
    check('રોલ 3 બધા AB, રોલ 5 એક વિષય બાકી, રોલ 6 આંશિક AB • હાજર',49,first.filter(x=>x.appeared).length);
    check('રોલ 4 • ગણિતમાં શૂન્ય છતાં હાજર',true,first[3].appeared);
    setStudentMarkVal(absent.id,'First / MATHS',0);
    check('રોલ 3 • ગણિતમાં 0 અને બાકીના બધા AB છતાં હાજર',true,result(absent,'First').appeared);
    setStudentMarkVal(absent.id,'First / MATHS','AB');
    check('રોલ 5 • એક ખાલી ગુણ','PENDING',first[4].status);
    check('રોલ 6 • એક વિષયમાં AB','FAIL',first[5].status);
    check('રોલ 1 • પ્રથમ ક્રમ',1,assignRanks(first)[0].rank);
    check('રોલ 2 • નાપાસ, ક્રમ નહીં','',first[1].rank);
    for(const value of [0,nine?16:25,nine?17:26]){
      setStudentMarkVal(top.id,'First / MATHS',value);
      check('First • ગણિત '+value+'/'+(nine?50:80),value<(nine?17:26)?'FAIL':'PASS',result(top,'First').status);
    }
    for(const [value,grade] of [[100,'A1'],[90,'A2'],[80,'B1'],[70,'B2'],[60,'C1'],[50,'C2'],[33,'D'],[32,'E1'],[20,'E2']])
      check('ગ્રેડ • '+value+'/100',grade,mkCalcGrade(value,100));
    const book=ensureMarksStore().subjectBooks[0];
    check('Unit Test 1 થી 5 • કુલ ગુણ','25,25,25,25,25',SB_UNIT_TESTS.map(name=>getOrCreateTest(book,name).max).join(','));
    if(voc){
      const tb={std,subject:'Trade',tests:[],n:1};
      check('Trade પરીક્ષાઓ','Annual,Internal',getSbExamList(tb).join(','));
      const test=getOrCreateTest(tb,'Annual');
      check('Theory + Practical','50+30',test.split);
      check('એક ભાગ ખાલી હોય તો કુલ ખાલી','',sbRowTotal(test,['20','']));
      check('એક ભાગ AB હોય તો કુલ AB','AB',sbRowTotal(test,['20','AB']));
      const tr=subs.find(x=>x.kind==='trade'&&x.match(top));
      const original={...appData.marks.classMarks[top.id]};
      for(const practical of [13,12]){
        setStudentMarkVal(top.id,final+' Theory / '+tr.id,0);
        setStudentMarkVal(top.id,final+' Practical / '+tr.id,practical);
        setStudentMarkVal(top.id,final+' / '+tr.id,sbRowTotal(test,['0',String(practical)]));
        const t=result(top,final).subjects.find(x=>x.kind==='trade');
        if(!nine)check('Trade • થિયરી 20/70, પ્રેક્ટિકલ '+practical+'/30',true,t.fail);
        else check('Trade • 0 + '+practical+' + 20, ગ્રેસ પહેલાં',practical===13?'33 PASS':'32 FAIL',t.mark+(t.need?' FAIL':' PASS'));
      }
      appData.marks.classMarks[top.id]=original;
    }
    if(nine){
      setStudentMarkVal(top.id,'First / MATHS',50);
      for(const sub of subs.filter(x=>x.match(top))){
        for(const exam of ['First','Second','Annual','Internal'])setStudentMarkVal(top.id,exam+' / '+sub.id,sub.maxFor(exam));
      }
      for(const [points,status] of [[32,'ACHIV'],[24,'FAIL']]){
        for(const [exam,v] of [['First',points],['Second',points],['Annual',0],['Internal',0]])setStudentMarkVal(top.id,exam+' / MATHS',v);
        check('વાર્ષિક • ગણિત '+points+', બીજા બધા પૂરા',status,result(top,final).status);
      }
      for(const sub of subs.filter(x=>x.match(top))){
        for(const exam of ['First','Second','Annual','Internal']){
          const value=sub.kind==='core' ? (['First','Second'].includes(exam)?33:0) : (exam==='Annual'?33:0);
          setStudentMarkVal(top.id,exam+' / '+sub.id,value);
        }
      }
      for(const [score,expected] of [[31,'GRACE 10'],[30,'FAIL 0']]){
        const keys=subs.filter(x=>x.match(top)&&x.kind==='core').slice(0,2);
        keys.forEach((sub,i)=>{
          for(const exam of ['First','Second'])setStudentMarkVal(top.id,exam+' / '+sub.id,i?score:25);
        });
        const r=result(top,final);
        check('વાર્ષિક • બે વિષયમાં 25 અને '+score+', બાકીના 33 • સ્થિતિ અને ગ્રેસ',expected,r.status+' '+r.grace);
      }
    }else{
      setStudentMarkVal(top.id,'Board / MATHS',25);
      check('બોર્ડ ગણિત • 25+20 છતાં બોર્ડના 26થી ઓછા','FAIL',result(top,final).status);
      const grace=ensureResultStore().boardGrace;
      grace[top.id]=['MATHS'];
      check('બોર્ડ ગણિત • 25+20, ગ્રેસ પસંદ કર્યા પછી','PASS',result(top,final).status);
      delete grace[top.id];
      setStudentMarkVal(top.id,'Board / MATHS',26);
      setStudentMarkVal(top.id,'Revised / MATHS',6);
      check('બોર્ડ ગણિત • સુધારેલા 6 સાથે 26+6','FAIL',result(top,final).status);
      setStudentMarkVal(top.id,'Revised / MATHS',7);
      check('બોર્ડ ગણિત • 26 અને સુધારેલા આંતરિક 7','PASS',result(top,final).status);
      const opt=subs.find(x=>x.kind==='opt'&&x.match(top));
      for(const [grade,status] of [['E1','FAIL'],['','PENDING'],['D','PASS']]){
        setStudentMarkVal(top.id,'Board Practical / '+opt.id,grade===''?'':grade==='D'?17:16);
        check('વૈકલ્પિક વિષય • થિયરી A1, પ્રેક્ટિકલ '+(grade||'ખાલી'),status,result(top,final).status);
      }
    }
  }
  function run(groups){
    const report=document.createElement('main');
    report.style.cssText='max-width:900px;margin:20px auto;padding:12px;color:#182946';
    report.innerHTML='<h1 style="font-size:22px;font-weight:bold">નિયમોની તપાસ</h1><p>દરેક વિભાગ ખોલીને દાખલો અને પરિણામ જુઓ. દરેક દાખલો નમૂનાના ડેટા પર ચાલે છે. પ્રિન્ટ અને મોબાઇલનો દેખાવ અલગથી ચકાસો.</p>';
    for(const section of groups){
      const rows=[];
      try{checks(section,rows)}catch(e){rows.push({rule:'તપાસ અટકી',expected:'પૂર્ણ',actual:e.message,ok:false})}
      const failed=rows.filter(r=>!r.ok).length;
      const block=document.createElement('details'),partial=parseInt(section)>10;
      block.style.cssText='margin:10px 0;border-radius:10px;overflow:hidden;border:1px solid #ddd';
      block.open=!!failed;
      const summary=document.createElement('summary');
      summary.style.cssText='padding:14px;cursor:pointer;font-weight:bold;background:'+(failed?'#fee2e2':partial?'#fff3d6':'#dbf7ed');
      summary.textContent=section+' • '+(rows.length-failed)+'/'+rows.length+' સફળ'+(failed?' • ખામી '+failed:'')+(partial?' • ગુણ અને પરિણામ બાકી.':'');
      block.append(summary);
      const table=document.createElement('table');
      table.style.cssText='width:100%;font-size:13px;overflow-wrap:anywhere;table-layout:fixed';
      table.innerHTML='<thead><tr style="text-align:left;background:#edf1fc"><th style="width:50%;padding:8px">નિયમ / ઉદાહરણ</th><th>અપેક્ષિત</th><th>મળ્યું</th></tr></thead>';
      const tbody=table.createTBody();
      for(const r of rows){
        const tr=tbody.insertRow();
        tr.style.cssText='border-bottom:1px solid #ddd;'+(r.ok?'':'background:#fff1f1;color:#951732');
        for(const value of [(r.ok?'✓ ':'✗ ')+r.rule,r.expected,r.actual]){
          const td=tr.insertCell();td.style.padding='7px';td.textContent=value===''?'ખાલી':String(value);
        }
      }
      block.append(table);report.append(block);
    }
    document.body.replaceChildren(report);
  }
  // Keep all writes in the parent. No real account or OAuth token enters this frame.
  saveLocalBackup=()=>send('dirty');
  loadFromDriveAppData=async()=>showToast('ફરી ખોલવા Exit કરીને વિભાગ પસંદ કરો.');
  syncWithDrive=async()=>{
    if(resolveSave)return false;
    setDrivePill('busy','Demo સેવ…');
    appData.updatedAt=new Date().toISOString();
    $('appShell').inert=true;
    const ok=await new Promise(resolve=>{resolveSave=resolve;send('save',appData)});
    $('appShell').inert=false;
    setDrivePill(ok?'ok':'error',ok?'Demo સેવ થયું':'સેવ બાકી');
    showToast(ok?'Demo Driveમાં સેવ થયું':'સેવ થયું નથી. ફરી પ્રયત્ન કરો.',ok?'✓':'⚠');
    return ok;
  };
  logoutUser=()=>send('exit');
  saveTeacherProfile=async()=>false;
  const originalOpen=window.open.bind(window);
  // Blank popups cannot be written from a sandbox with an opaque origin.
  window.open=(url,...args)=>{
    if(String(url).startsWith('./pdf-viewer.html?'))return originalOpen(url,...args);
    if(url&&url!=='about:blank'){
      showToast('ડેમોમાં બહાર મેસેજ મોકલવાનું બંધ છે.');
      return null;
    }
    let page='';
    return {document:{
      write(html){page+=html},
      close(){
        const dialog=document.createElement('dialog');
        dialog.style.cssText='width:96vw;height:94vh;margin:auto;padding:8px;border-radius:10px';
        dialog.innerHTML='<button style="background:#312e81;color:white;padding:6px 12px;border-radius:6px">પ્રિન્ટ પ્રિવ્યૂ બંધ કરો</button><iframe title="Demo print preview" style="width:100%;height:calc(100% - 40px)"></iframe>';
        dialog.onclose=()=>dialog.remove();
        dialog.querySelector('button').onclick=()=>dialog.close();
        dialog.querySelector('iframe').srcdoc=page;
        document.body.append(dialog);
        dialog.showModal();
      }
    }};
  };
  function comparisonTable(){
    const details=document.createElement('details');
    details.style.cssText='padding:12px;background:#f0fdfa;color:#134e4a;overflow:auto;border-radius:12px';
    details.innerHTML='<summary style="cursor:pointer;font-weight:700">મૂળ શીટ અને ડેમોનું પરિણામ સરખાવો</summary><p>ગુણ બદલ્યા પછી આ યાદી બંધ કરીને ફરી ખોલો. અધૂરા ગુણની ગણતરી બાકી રહેશે.</p><table style="width:100%;white-space:nowrap;text-align:left"></table>';
    details.ontoggle=()=>{
      if(!details.open)return;
      const table=details.querySelector('table'),subjects=getClassSubjects();
      table.replaceChildren();
      const row=values=>{
        const tr=table.insertRow();
        for(const value of values){
          const td=tr.insertCell();
          td.style.cssText='padding:7px;border-bottom:1px solid #cbd5e1';
          td.textContent=value;
        }
        return tr;
      };
      const exams=['First','Second',group==='9 General'?'Annual':'Board'];
      row(['રોલ','નામ',...exams.flatMap(e=>[e+' • શીટ',e+' • ડેમો'])]).style.fontWeight='bold';
      for(const student of getActiveStudents()){
        const refs=appData.classSettings.comparisonRefs?.[student.id];
        row([student.roll,student.name,...exams.flatMap((exam,i)=>{
          const x=computeStudentResult(student,subjects,exam);
          const ref=refs?.[i]||[];
          const status=ref[5]||(/^[0-9.]+%?$/.test(ref[1])?'PASS':ref[1]);
          return [[ref[0],status,ref[2]].filter(Boolean).join(' · ')||'–',
            x.status==='PENDING'?'ગુણ બાકી':[x.total,x.status,x.grade].join(' · ')];
        })]);
      }
    };
    $('view-register').prepend(details);
  }
  function display(){
    const {std,stream}=appData.teacher;
    googleUser={email:appData.teacher.email};
    profileReady=true;
    $('loginScreen').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    $('appShell').inert=false;
    if(+std>10){
      document.body.classList.add('demoSenior');
      for(const tab of ['vargMarksheet','anyaMarksheet','result']){
        for(const prefix of ['sideBtn-','navBtn-'])$(prefix+tab)?.remove();
      }
      const info=document.createElement('p');
      info.style.cssText='padding:10px;background:#fff4d6;color:#744300;font-size:14px';
      info.textContent='ધોરણ '+std+' • વિદ્યાર્થી યાદીમાં વિષયો પસંદ કરો. ગુણ અને પરિણામની સુવિધા બાકી છે.';
      $('view-register').prepend(info);
    }
    if(+std<=10&&!appData.classSettings.privateComparison){
      const note=document.createElement('details');
      note.style.cssText='padding:10px;background:#fffbeb;color:#713805;font-size:13px';
      note.innerHTML='<summary style="cursor:pointer;font-weight:bold">પ્રથમ પરીક્ષા • નમૂનાના રોલ નંબર અને ગુણ</summary><p>1 પૂરા ગુણ · 2 નાપાસ · 3 બધા AB · 4 ગણિતમાં 0 · 5 ગણિત ખાલી · 6 ગણિત AB · 7 અને 8 ગણિતમાં '+(std==='9'?'16 અને 17':'25 અને 26')+'. ગુણ બદલીને Save Demo કરો. Reset કરવાથી મૂળ નમૂનો પાછો આવશે.</p>';
      if(String(std)==='9'){
        const languages=document.createElement('p');
        languages.textContent='હિન્દી અને સંસ્કૃત બંને ફરજિયાત છે. પ્રથમ અને બીજી પરીક્ષામાં 7 વિષય × 50 = 350 ગુણ. વૈકલ્પિક વિષય અને ટ્રેડ વાર્ષિક તથા આંતરિકમાં જ છે.';
        note.append(languages);
      }
      $('view-register').prepend(note);
    }
    if(appData.classSettings.privateComparison)comparisonTable();
    $('attendanceDate').value=currentDate;
    $('displayDateText').textContent=formatDDMMYYYY(currentDate);
    hydrateProfileUI();
    $('view-profile').querySelectorAll('button,select,input').forEach(el=>el.disabled=true);
    document.querySelectorAll('[onclick="logoutUser()"]').forEach(el=>el.textContent='Exit Demo');
    setDrivePill('ok','Save Demo');
    renderAllViews();
    switchMainTab('register');
    document.addEventListener('input',()=>send('dirty'));
  }
  addEventListener('message',async event=>{
    if(event.source!==parent||event.origin!==host)return;
    const m=event.data;
    try{
      if(m.type==='start'&&!started){
        started=true;group=m.group;
        if(!group)run(m.groups);
        else{
          let added=0;
          if(m.comparison)loadComparison(m.comparison,group);
          else if(m.data){
            if(group.startsWith('9 ')&&!m.data.marks?.tenSlots9){
              for(const s of m.data.students){
                if(/^demo_\d+$/.test(s.id)&&s.vocationalTrade&&!s.tradeSlot9)
                  s.tradeSlot9=Number(s.id.slice(5))%2?8:10;
              }
            }
            if(parseInt(group)>10){
              for(const s of m.data.students){
                const sampleId=/^demo_([1-9]|[1-4]\d|50)$/.exec(s.id);
                if(sampleId&&!('choice2' in s || 'choice3' in s))Object.assign(s,SeniorSubjects.sample(Number(sampleId[1])-1,group.endsWith('Science')));
              }
            }
            applySavedPayload(m.data);
            added=upgradeDemoLanguages()+upgradeDemoSlots();
          }else sample(group);
          if(appData.classSettings.privateComparison){
            for(const student of appData.students.filter(s=>/^past_/.test(s.id))){
              for(const field of ['gender','category','religion','prevSchoolType','childOfWidow','bpl'])student[field]='';
            }
          }
          display();
          send('loaded',{added});
          return;
        }
        send('loaded');
      }else if(m.type==='saved'&&resolveSave){
        const done=resolveSave;resolveSave=null;done(m.ok);
      }else if(m.type==='saveNow'&&group)await syncWithDrive();
      else if(m.type==='reset'&&group&&!resolveSave&&!resetting){
        resetting=true;
        const old=appData;
        sample(group);
        if(await syncWithDrive())send('restart');
        else appData=old;
        resetting=false;
      }
    }catch(err){send('error',err.message)}
  });
  send('ready');
})();
