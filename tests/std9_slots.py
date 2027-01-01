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
    for group in ['9 General','9 Vocational']:
        for medium in ['Gujarati','English']:
            p.evaluate("""([group,medium])=>{
              sample(group);appData.teacher.role='Class Teacher';
              appData.teacher.medium=medium;renderAllViews();
            }""",[group,medium])
            for slot in [8,10,0]:
                p.evaluate("openStudentFormModal('demo_1')")
                p.select_option('#fTrack9','Vocational' if slot else 'Regular')
                if slot:
                    p.select_option('#fSlot9',str(slot))
                    p.select_option('#fVocTrade','Retail')
                else:
                    expect(p.locator('#fVocTrade')).to_be_hidden()
                names=p.locator('#ninthPreview li').all_text_contents()
                assert len(names)==10 and names[0]=='1 · '+medium+' (FL)'
                assert names[7:]==['8 · '+('Retail' if slot==8 else 'Drawing'),'9 · P.T.','10 · '+('Retail' if slot==10 else 'Computer')]
                if group=='9 General' and medium=='English' and slot==10:
                    p.locator('#nineSelection').screenshot(path=shots/'selection.png')
                p.evaluate("handleSaveStudentMaster({preventDefault(){}})")
                p.evaluate("""()=>{
                  applySavedPayload(structuredClone(appData));renderAllViews();
                  openStudentFormModal('demo_1')
                }""")
                assert names==p.locator('#ninthPreview li').all_text_contents()
                p.evaluate('closeStudentFormModal()')
                ids=p.evaluate("""()=>{
                  const student=appData.students[0],subs=getClassSubjects();
                  return ['First','Second','Annual'].map(ex=>computeStudentResult(student,subs,ex).subjects.map(x=>x.id))
                }""")
                core=['GUJARATI','ENGLISH'] if medium=='Gujarati' else ['ENGLISH','GUJARATI']
                core+=['HINDI','SANSKRIT','MATHS','SCIENCE','SOCIAL_SCIENCE']
                assert ids==[core,core,core+['TRADE_RETAIL' if slot==8 else 'DRAWING','P_T','TRADE_RETAIL' if slot==10 else 'COMPUTER']],ids
            print(group,medium,'PASS')
    assert not errors,errors
