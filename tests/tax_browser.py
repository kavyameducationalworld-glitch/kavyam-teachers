"""Run from repo with Playwright, Chromium and TAILWIND_JS cached locally."""
from pathlib import Path
import os, subprocess, tempfile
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
      appData.govtDuties=[{id:'demo',category:'training',venue:'Demo School',role:'Teacher'}];
      document.querySelector('#loginScreen').classList.add('hidden');
      document.querySelector('#appShell').classList.remove('hidden');
      window.syncWithDrive=async()=>{};
    }""")
    p.set_viewport_size(dict(width=1440,height=920))
    p.click('#sideBtn-result')
    p.locator('#resultTabHost button').filter(has_text='આંતરિક').first.click()
    expect(p.locator('#resultTabHost')).not_to_contain_text('Master PDF')
    p.click('[onclick="ReportCentre.open()"]')
    expect(p.locator('#rc table')).to_have_count(2)
    p.screenshot(path=shots/'result.png')
    p.click('#sideBtn-govtduty')
    expect(p.locator('#govtDutyHost table')).to_contain_text('Demo School')
    p.screenshot(path=shots/'duty.png')
    print('Result and Govt Duty navigation PASS')
    p.click('#sideBtn-incomeTax')
    tax=p.locator('#view-incomeTax')
    def field(name):return tax.locator('[name='+name+']')
    def total(name):return tax.locator('[data-total='+name+']')
    expect(total('annual')).to_have_text('₹0')
    field('employee').fill('નમૂના શિક્ષક')
    field('basic').fill('1500000')
    field('basic').press('Enter')
    expect(field('da')).to_be_focused()
    expect(field('basic')).to_have_value('15,00,000')
    expect(total('annual')).to_have_text('₹97,500')
    field('paid').fill('100000')
    expect(total('refund')).to_have_text('₹2,500')
    for bad in ['-200','2.5','1e5','abc']:
        field('bank').fill(bad)
        expect(tax.locator('[role=alert]')).to_be_visible()
        expect(total('annual')).to_have_count(0)
    field('bank').fill('')
    field('gain').fill('200000')
    expect(field('long')).to_be_visible()
    expect(total('annual')).to_have_count(0)
    field('long').fill('200000')
    expect(total('specialTax')).to_have_text('₹9,375')
    field('unsupported').check()
    expect(tax.locator('[data-op=pdf]')).to_be_disabled()
    field('unsupported').uncheck()
    field('months').select_option('4')
    for width,cols in [(1440,3),(768,2),(390,1),(360,1)]:
        p.set_viewport_size(dict(width=width,height=900))
        p.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        p.wait_for_timeout(180)
        assert tax.locator('.txGrid').first.evaluate('e=>getComputedStyle(e).gridTemplateColumns.split(" ").length')==cols
        assert p.evaluate('document.body.scrollWidth<=innerWidth+1'),width
        p.screenshot(path=shots/f'tax-{width}.png')
    tax.locator('button[type=submit]').click()
    with p.expect_download(timeout=15000) as event:
        tax.locator('[data-op=pdf]').click()
    pdf=shots/'sample-tax.pdf'
    event.value.save_as(pdf)
    assert 'Pages:           2' in subprocess.check_output(['pdfinfo',pdf],text=True)
    with p.expect_popup() as event:
        tax.locator('[data-op=print]').click()
    page=event.value
    expect(page.locator('img')).to_have_count(2)
    page.pdf(path=shots/'printed.pdf',prefer_css_page_size=True)
    assert 'Pages:           2' in subprocess.check_output(['pdfinfo',shots/'printed.pdf'],text=True)
    page.close()
    p.on('dialog',lambda d:d.accept())
    tax.locator('[data-op=reset]').click()
    expect(field('employee')).to_have_value('')
    expect(total('annual')).to_have_text('₹0')
    field('basic').fill('1300000')
    p.click('#navBtn-govtduty')
    p.click('#navBtn-incomeTax')
    expect(total('annual')).to_have_text('₹26,000')
    assert '1300000' not in p.evaluate("JSON.stringify([appData, localStorage, sessionStorage])")
    p.evaluate('logoutUser(true)')
    expect(tax.locator('form')).to_have_count(0)
    assert not errors,errors
    print('Tax UI, responsive, PDF, print, reset and logout PASS')
    b.close()
