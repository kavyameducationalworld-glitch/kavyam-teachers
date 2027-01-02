"""Run from repo with Playwright, Chromium and EXCEL_JS (local ExcelJS 4.4.0) and TAILWIND_JS cached locally."""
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
      window.syncWithDrive=async()=>{};window.showToast=()=>{};
    }""")
    p.add_script_tag(path=os.environ['EXCEL_JS'])
    p.evaluate("window.confirm=()=>true")
    for group in ['11 Science','11 General','12 Science','12 General','9 General','9 Vocational','10 General','10 Vocational']:
        senior=int(group.split()[0])>10
        sci=group.endswith('Science')
        for medium in (['English','Gujarati'] if senior else ['Gujarati']):
            p.evaluate("""([group,medium])=>{
                sample(group);appData.teacher.role='Class Teacher';appData.teacher.medium=medium;
                hydrateProfileUI();renderAllViews();switchMainTab('register');
            }""",[group,medium])
            assert p.input_value('#tStream')==group.split()[1]
            assert p.input_value('#tStd')==group.split()[0]
            if senior:
                expect(p.locator('#sideBtn-result')).to_be_hidden()
                assert p.evaluate('appData.students.every(s=>!SeniorSubjects.validate(s))')
                p.evaluate("openStudentFormModal('demo_1')")
                expect(p.locator('#seniorSelection')).to_be_visible()
                preview=p.locator('#seniorPreview li')
                assert preview.first.inner_text().endswith('(006)' if medium=='English' else '(013)')
                if sci:
                    p.select_option('#sr-choice2','Gujarati')
                    for key in ['A','B','AB']:
                        p.select_option('#sr-scienceGroup',key)
                        expect(preview).to_have_count(6 if key=='AB' else 5)
                        assert ('008' in preview.nth(1).inner_text())==(medium=='English')
                    p.select_option('#sr-abFirst','Biology')
                    assert 'Maths' in preview.last.inner_text()
                else:
                    expect(preview).to_have_count(7)
                    p.select_option('#sr-choice5','P.T.')
                    assert preview.nth(4).inner_text()=='5 · P.T.'
                    assert p.locator('#sr-choice7 option[value="P.T."]').evaluate("o=>o.disabled")
                    assert p.evaluate("!!SeniorSubjects.validate({...appData.students[0],choice4:'Sanskrit'})")
                before=preview.all_text_contents()
                p.locator('#seniorSelection').screenshot(path=shots/(group.replace(' ','-')+'.png'))
                p.evaluate("handleSaveStudentMaster({preventDefault(){}})")
                p.evaluate("applySavedPayload(structuredClone(appData));openStudentFormModal('demo_1')")
                assert preview.all_text_contents()==before
                p.evaluate("closeStudentFormModal()")
                assert p.evaluate('appData.students.every(s=>getClassSubjects().filter(x=>x.match(s)).length===studentSubjects(s).length)')
            roster=p.evaluate("appData.students.map(s=>studentSubjects(s))")
            with p.expect_download() as dl:
                p.evaluate("downloadStudentExcel('filled')")
            file=dl.value.path()
            p.evaluate('appData.students=[]')
            p.locator('#studentExcelFile').set_input_files(dict(name='students.xlsx',mimeType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',buffer=file.read_bytes()))
            p.evaluate('importStudentExcel()')
            assert p.evaluate("appData.students.map(s=>studentSubjects(s))")==roster,p.evaluate('document.body.innerText.slice(-130)')
            print(group,medium,'PASS')
    assert not errors,errors
    b.close()
