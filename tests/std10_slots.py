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
    for group in ['10 General','10 Vocational']:
        voc=group.endswith('Vocational')
        for medium in ['Gujarati','English']:
            p.evaluate("""([group,medium])=>{
              sample(group);appData.teacher.role='Class Teacher';
              appData.teacher.medium=medium;renderAllViews();
            }""",[group,medium])
            check=p.evaluate("""()=>{
              const subs=getClassSubjects(),student=appData.students[0];
              return ['First','Second','Board'].map(e=>{
                const r=computeStudentResult(student,subs,e);
                return [r.total,r.max,r.subjects.filter(x=>x.gradeOnly).map(x=>x.th)];
              });
            }""")
            assert check==[[m,m,(['A1']*(2 if voc else 1)) if m==600 else []] for m in [480,480,600]],check
            for i,opt in enumerate(['P.T.','Music','Drawing','Computer']):
                p.evaluate("openStudentFormModal('demo_1')")
                p.select_option('#fThirdLang','હિન્દી' if i%2 else 'સંસ્કૃત')
                p.select_option('#fMathsType','Basic' if i<2 else 'Standard')
                p.select_option('#fOptionalSub',opt)
                assert p.locator('#fVocTrade').count()==int(voc)
                if voc:p.select_option('#fVocTrade','Retail')
                names=p.locator('#tenthPreview li').all_text_contents()
                assert len(names)==7+voc and names[0].endswith('FL (04)' if medium=='English' else 'FL (01)')
                assert names[1].endswith('SL (13)' if medium=='English' else 'SL (16)')
                assert names[3].endswith('(18)' if i<2 else '(14)')
                assert names[6].endswith(['(40)','(38)','(37)','(24)'][i])
                if voc and medium=='English' and i==2:
                    p.locator('#tenSelection').screenshot(path=shots/'std10.png')
                p.evaluate("handleSaveStudentMaster({preventDefault(){}})")
                actual=p.evaluate("""()=>{
                  applySavedPayload(structuredClone(appData));renderAllViews();
                  const s=appData.students[0];
                  return computeStudentResult(s,getClassSubjects(),'Board').subjects.map(x=>x.name);
                }""")
                assert actual==[n.split(' · ')[1] for n in names],actual
            print(group,medium,'PASS')
    assert not errors,errors
    p.context.unroute_all(behavior="wait")
    b.close()
