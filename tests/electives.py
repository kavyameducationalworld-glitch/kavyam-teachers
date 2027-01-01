"""Run from repo with Playwright, Chromium and TAILWIND_JS cached locally."""
from pathlib import Path
import os, tempfile
from playwright.sync_api import sync_playwright,expect

def route(r):
    u=r.request.url
    if u.startswith("https://cdn.tailwindcss.com"):
        return r.fulfill(path=os.environ["TAILWIND_JS"],content_type="application/javascript")
    if u.startswith("https://test.local/"):
        f=Path(u.split("test.local/")[1].split("?")[0]).resolve()
        if f.is_relative_to(Path.cwd()) and f.is_file():
            return r.fulfill(path=f)
    r.abort()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page(viewport=dict(width=360,height=840),is_mobile=True,has_touch=True)
    p.set_default_timeout(15000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    p.context.route("**/*",route)
    p.goto("https://test.local/index.html")
    # Run the portal's synthetic fixture only, without its frame messaging or Drive sync.
    source=Path('demo-frame.js').read_text()
    p.add_script_tag(content=source[source.index('  function sample('):source.index('  function checks(')])
    shots=Path(os.environ.get('SHOTS',tempfile.gettempdir()))
    p.evaluate("""()=>{
      sample('10 General');
      appData.teacher.role='Class Teacher';
      document.querySelector('#loginScreen').classList.add('hidden');
      document.querySelector('#appShell').classList.remove('hidden');
      window.syncWithDrive=async()=>{};
    }""")
    p.evaluate("""()=>{
      function check(ok,msg){if(!ok)throw Error(msg)}
      for(const group of ['9 General','9 Vocational','10 General','10 Vocational']){
        sample(group);
        const s=appData.students[0], nine=group.startsWith('9');
        const result=()=>computeStudentResult(s,getClassSubjects(),nine?'Annual':'Board');
        for(const ex of ['First','Second']){
          const r=computeStudentResult(s,getClassSubjects(),ex);
          check(r.subjects.length===(nine?7:6)&&r.subjects.every(x=>x.kind==='core'),ex);
        }
        const subs=getClassSubjects().filter(x=>x.match(s)&&x.kind!=='core');
        for(const sub of subs){
          const row={...appData.marks.classMarks[s.id]};
          const put=(k,v)=>setStudentMarkVal(s.id,k+' / '+sub.id,v);
          if(nine){
            for(const [total,status] of [[33,'PASS'],[32,'ACHIV'],[24,'FAIL']]){
              put('Annual',total-20);
              const r=result();
              check(r.status===status&&r.total===700&&r.max===700,sub.id+status);
            }
          }else{
            const trade=sub.kind==='trade';
            for(const [th,pr,status] of [[4,trade?10:17,'PASS'],[3,30,'FAIL'],[50,trade?9:16,'FAIL'],[50,'','PENDING']]){
              put('Board Theory',th);put('Board Practical',pr);
              const r=result();
              check(r.status===status&&(status==='PENDING'||r.total===600),sub.id+status);
            }
          }
          appData.marks.classMarks[s.id]=row;
          const b={subject:sub.name,std:appData.teacher.std,n:1,tests:[]};
          const t=getOrCreateTest(b,'Annual');
          check(t.split===(sub.kind==='trade'?'50+30':nine?'40+40':'50+50'),t.split);
          check(getSbInternalRow(b,0).tot===''&&getSbInternalRow(b,0).v4==='','auto');
          const intr=ensureBookInternal(b);
          for(const k of ['p1','p2','p3','p4'])intr[k][0]='5';
          t.rows[0]=['10','20'];
          check(subjectBookGrade(b,t,0)===(nine?'C2':sub.kind==='trade'?'C2/B2':'C2/D'),'subject grade');
        }
      }
    }""")
    p.evaluate("""()=>{
      sample('9 Vocational');appData.teacher.role='Class Teacher';renderAllViews();
      openStudentFormModal('demo_1');
    }""")
    assert p.locator('#fMusic9 option[value="8"]').evaluate("o=>o.disabled")
    p.select_option('#fMusic9','9')
    p.locator("#nineSelection").screenshot(path=shots/"music9.png")
    p.evaluate("handleSaveStudentMaster({preventDefault(){}})")
    assert p.evaluate("computeStudentResult(appData.students[0],getClassSubjects(),'Annual').subjects.slice(7).map(x=>x.name)")==['IT/ITES','Music','Computer']
    p.evaluate("""()=>{
      sample('10 Vocational');appData.teacher.role='Class Teacher';
      for(let n=1;n<=4;n++)setStudentMarkVal('demo_1','Internal '+n+' / P_T','');
      for(const key of ['First','Second'])setStudentMarkVal('demo_1',key+' / P_T',80);
      setStudentMarkVal('demo_1','Internal / P_T','');
      mkClassTab='internal';mkSubjectId='P_T';openSplitMarksheet('class');
      mkClassTab='internal';mkSubjectId='P_T';renderClassMarksUI();
    }""")
    parts=p.locator('#mkClassWorkspace input[data-sid="demo_1"]')
    expect(parts).to_have_count(4)
    for i in range(4):
        expect(parts.nth(i)).to_have_value('')
        parts.nth(i).evaluate('(e,n)=>{e.value=n;e.dispatchEvent(new Event("input"))}',i+2)
        assert p.evaluate("getStudentMarkVal('demo_1','Internal / P_T')")==('14' if i==3 else '')
    assert not errors,errors
    print('Electives, grade boundaries, manual internal, Music and trade PASS')
    b.close()
