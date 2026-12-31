"""Run from repo with Playwright, Chromium and TAILWIND_JS cached locally."""
from pathlib import Path
import os, tempfile
from playwright.sync_api import sync_playwright,expect

def route(r):
    u=r.request.url
    if u=='https://links.swiftchat.ai/r0pKQ8':
        return r.fulfill(body='Mock Xamta',content_type='text/html')
    if u=='https://links.swiftchat.ai/aW65Au':
        return r.fulfill(body='Mock SwiftChat Lite',content_type='text/html')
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
    p.set_default_timeout(4000)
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
    p.evaluate('applyRoleVisibility()')
    expect(p.locator('[onclick="openStudentFormModal()"]')).to_have_count(1)
    tabs=p.locator('#registerTabs button')
    for w in [360,390,768,1440]:
        p.set_viewport_size(dict(width=w,height=900))
        prefix='#navBtn-' if w<1024 else '#sideBtn-'
        p.click(prefix+'register')
        expect(tabs.first).to_have_attribute('aria-pressed','true')
        expect(p.locator('#classRegisterTableBody tr')).to_have_count(50)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        if w in (390,1440):p.screenshot(path=shots/f'register-{w}.png')
        tabs.nth(1).click()
        expect(p.locator('#registerFilters')).to_contain_text('ત્રણ')
        tabs.nth(2).click()
        p.fill('#studentSearchInput','ASHA')
        expect(p.locator('#studentMasterList')).to_contain_text('Asha')
        p.fill('#studentSearchInput','')
        p.click('[onclick="openStudentFormModal()"]')
        expect(p.locator('#studentModal')).to_be_visible()
        p.evaluate('closeStudentFormModal()')
        p.click('#subBtn-regTable')
        p.locator('#classRegisterTableBody tr').first.click()
        expect(tabs.nth(2)).to_have_attribute('aria-pressed','true')
        expect(p.locator('#studentFullProfileView')).to_be_visible()
        tabs.nth(3).click()
        p.get_by_label('રિપોર્ટનો પ્રકાર',exact=True).select_option(label='G.R. No wise')
        expect(p.locator('.rgList h3')).to_contain_text('G.R. No wise')
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        p.click('#subBtn-attendance')
        if w in (390,1440):
            # Check the direct link and local copy without sending any data.
            p.evaluate("window.copiedSummary=null;window.copyTextFallback=text=>window.copiedSummary=text")
            link=p.get_by_role('link',name='SwiftChat')
            expect(link).to_have_attribute('href','https://links.swiftchat.ai/aW65Au')
            assert link.locator('img').evaluate('img=>img.complete && img.naturalWidth===512')
            assert link.evaluate('a=>a.scrollWidth<=a.clientWidth')
            link.screenshot(path=shots/f'swiftchat-{w}.png')
            with p.expect_popup() as popup:
                link.click()
            expect(popup.value.locator('body')).to_have_text('Mock SwiftChat Lite')
            assert popup.value.evaluate('window.opener===null && !document.referrer')
            popup.value.close()
            assert p.evaluate("window.copiedSummary===null")
            p.get_by_role('button',name='સમરી કોપી').click()
            assert p.evaluate("window.copiedSummary.startsWith('VSK હાજરી')")
            expect(link).to_be_visible()
        # Intercept all WhatsApp actions locally. Never navigate to a recipient.
        p.evaluate("""()=>{
            window.sentLinks=[];
            window.open=url=>window.sentLinks.push(url);
            appData.students.find(s=>s.roll==1).whatsapp='0000000000';
            setDayAbsentSet(new Set([1]));
            renderAttendanceUI();
        }""")
        for kind in ('Group','Parent','Summary'):
            if kind=='Summary':p.click('#subBtn-summary')
            button=p.locator('.wa'+kind)
            expect(button).to_be_visible()
            assert button.evaluate("b=>b.scrollWidth<=b.clientWidth && b.getBoundingClientRect().height>=44")
            if w==390:
                button.evaluate("b=>b.scrollIntoView({block:'center',behavior:'instant'})")
                button.screenshot(path=shots/f'wa-{kind}.png')
            button.click()
        links=p.evaluate('window.sentLinks')
        assert len(links)==3 and links[1].startswith('https://wa.me/910000000000?text=')
        assert all(links[i].startswith('https://wa.me/?text=') for i in (0,2))
        p.click('#subBtn-regTable')
        expect(tabs.first).to_have_attribute('aria-pressed','true')
        for role in ['Class Teacher','Subject Teacher']:
            p.evaluate('role=>{appData.teacher.role=role;applyRoleVisibility()}',role)
            p.click(prefix+'anyaMarksheet')
            xamta=p.get_by_role('link',name='Xamta Online Marks')
            expect(xamta).to_have_attribute('href','https://links.swiftchat.ai/r0pKQ8')
            expect(xamta).to_be_visible()
            assert xamta.evaluate('a=>a.scrollWidth<=a.clientWidth && a.getBoundingClientRect().right<=innerWidth')
            if role=='Class Teacher' and w in (390,1440):
                xamta.locator('..').screenshot(path=shots/f'xamta-{w}.png')
            before=p.evaluate('JSON.stringify(appData.marks)')
            with p.expect_popup() as popup:
                xamta.click()
            expect(popup.value.locator('body')).to_have_text('Mock Xamta')
            assert popup.value.evaluate('window.opener===null && !document.referrer')
            popup.value.close()
            assert p.evaluate('JSON.stringify(appData.marks)')==before
        p.evaluate("appData.teacher.role='Class Teacher';applyRoleVisibility();switchMainTab('vargMarksheet')")
        expect(xamta).to_have_count(0)
        print(w,'PASS')
    assert not errors,errors
    b.close()
