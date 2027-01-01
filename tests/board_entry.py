"""Run from repo with Playwright, Chromium and TAILWIND_JS cached locally."""
from pathlib import Path
import os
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
    p.route("**/*",route)
    p.goto("https://test.local/index.html")
    p.evaluate("""()=>{
      document.body.replaceChildren(document.getElementById('view-marksheet'));
      const root=document.getElementById('view-marksheet');
      root.className='p-2';root.hidden=false;
      window.saved=null;
      syncWithDrive=async()=>{saved=structuredClone(appData);return true};
      showToast=()=>{};
      appData.teacher={std:'10',stream:'General'};
      appData.students=Array.from({length:5},(_,i)=>({
        id:'s'+i,roll:i+1,name:'Sample '+(i+1),firstName:'Sample',firstLang:'Gujarati',
        mathsType:i%2?'Standard':'Basic',thirdLang:i===2||i===3?'સંસ્કૃત':'હિન્દી',
        optionalSub:i===4?'Drawing':'Computer'
      }));
      setStudentMarkVal('s0','Internal / GUJARATI','20');
      setStudentMarkVal('s0','Board / MATHS','55');
      openSplitMarksheet('class');
    }""")
    p.get_by_text('બોર્ડ પરીક્ષા',exact=False).first.click()
    entry=p.locator('#mkBoardEntry')
    order=p.locator('#mkBoardOrder')
    board=entry.locator('[data-lane=board]')
    revised=entry.locator('[data-lane=revised]')
    expect(board).to_have_count(8)
    assert board.first.get_attribute('inputmode')=='numeric'
    board.first.tap()
    p.keyboard.type('72')
    expect(board.nth(1)).to_be_focused()
    expect(entry.locator('[data-grand]')).to_contain_text('92 / 100')
    p.keyboard.type('07')
    expect(board.nth(2)).to_be_focused()
    p.keyboard.type('5')
    p.keyboard.press('Enter')
    expect(board.nth(3)).to_be_focused()
    p.keyboard.type('81')
    expect(board.nth(3)).to_have_value('55')
    expect(board.nth(3)).to_be_focused()
    entry.locator('[data-absent]').nth(4).click()
    expect(board.nth(4)).to_have_value('AB')
    expect(board.nth(5)).to_be_focused()
    revised.first.click()
    p.keyboard.type('18')
    expect(revised.nth(1)).to_be_focused()
    expect(entry.locator('[data-grand]')).to_contain_text('90 / 100')
    print('Numeric keyboard attributes, board focus, AB, revised, totals, limits PASS')
    p.click('[data-board-tab=order]')
    expect(entry).to_be_hidden()
    expect(p.locator('#mkBoardPicker')).to_be_hidden()
    tables=order.locator('table')
    expect(tables).to_have_count(4)
    for i in range(4):
        table=tables.nth(i)
        expect(table.locator('tbody tr')).to_have_count(6)
        assert 'Computer' not in table.inner_text()
        for j in range(i+1):
            table.locator('tbody tr').nth(j).locator('button').last.click()
    for width in [360,390,768,1280]:
        p.set_viewport_size(dict(width=width,height=850))
        assert order.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if os.getenv('SHOTS') and width in [390,1280]:
            p.locator('#marksModuleBody').screenshot(path=os.environ['SHOTS']+f'/order-{width}.png')
    p.evaluate('window.storedSync=syncWithDrive;syncWithDrive=async()=>false')
    order.locator('[data-save]').click()
    expect(order.locator('[role=status]')).to_contain_text('સેવ બાકી')
    p.evaluate('syncWithDrive=storedSync')
    order.locator('[data-save]').click()
    p.evaluate('applySavedPayload(structuredClone(saved));renderClassMarksUI()')
    for i in range(5):
        p.select_option('#mkBoardPicker select','s'+str(i))
        labels=entry.locator('tbody tr td:first-child').all_text_contents()
        assert 'ગુજરાતી' in labels[[1,3,2,4,1][i]],labels
        assert ('Standard' if i%2 else 'Basic') in str(labels)
        assert ('સંસ્કૃત' if i in [2,3] else 'હિન્દી') in str(labels)
        assert ('Drawing' if i==4 else 'Computer') in labels[-1]
    assert p.evaluate("getStudentMarkVal('s0','Board / MATHS')")=='55'
    p.click('[data-board-tab=order]')
    order.get_by_text('મૂળ ક્રમ').first.click()
    order.locator('[data-save]').click()
    expect(board.first).to_have_attribute('aria-label','ગુજરાતી FL (01) Board / 80')
    print('Four combinations, shared order, saved reload, default, responsive PASS')
    p.evaluate('appData.students=appData.students.slice(0,1);renderClassMarksUI()')
    p.click('[data-board-tab=order]')
    expect(tables).to_have_count(4)
    for i in range(4):
        expect(tables.nth(i).locator('tbody tr')).to_have_count(6)
    p.evaluate("""()=>{
      appData.teacher.stream='Vocational';
      appData.students[0].vocationalTrade='Retail';
      mkBoardStudentId='s0';renderClassMarksUI()
    }""")
    expect(board).to_have_count(10)
    board.nth(7).click()
    p.keyboard.type('45')
    expect(board.nth(8)).to_be_focused()
    p.keyboard.type('45')
    expect(board.nth(9)).to_be_focused()
    p.keyboard.type('28')
    expect(entry.locator("tbody tr").last.locator("td").last).to_have_text("A1")
    p.evaluate("appData.teacher.std='9';renderClassMarksUI()")
    expect(p.locator('[data-board-tab]')).to_have_count(0)
    assert not errors,errors
    print('Vocational theory, practical, elective marks and grade 9 PASS')
    b.close()
