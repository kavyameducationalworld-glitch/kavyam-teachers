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
    p.on('dialog',lambda d:d.accept())
    p.evaluate("""()=>{
      document.body.replaceChildren(document.querySelector('#govtDutyHost'));
      appData.teacher={name:'Demo Teacher',school:'Demo School',year:'2026-27'};
      appData.govtDuties=[];
      window.syncWithDrive=async()=>{};
      window.showToast=()=>{};
      renderGovtDutyView();
    }""")
    shots=Path(os.environ.get('SHOTS',tempfile.gettempdir()))
    host=p.locator('#govtDutyHost')
    for i,cat in enumerate(['training','assessment','election','blo','hlo','otherDuty']):
        host.locator('[onclick^="switchDutySubTab"]').nth(i).click()
        expect(host.locator('form')).to_have_count(0)
        expect(host.locator('table')).to_contain_text('કોઈ નોંધ નથી')
        host.locator('[onclick="toggleDutyForm()"]').click()
        p.fill('#dutyFromDate','2026-03-01')
        if cat=='blo':
            p.check('#dutyOngoing')
            p.fill('#dutyAcName','Demo AC')
            p.fill('#dutyPartNo','21')
        else:
            p.fill('#dutyToDate','2026-03-03')
        if cat in ('training','assessment'):
            p.fill('#dutySubject','Demo subject')
        p.fill('#dutyVenue','Demo Hall')
        p.click('button[type=submit]')
        expect(host.locator('form')).to_have_count(0)
        expect(host.locator('table')).to_contain_text('Demo Hall')
        if cat=='blo':
            expect(host.locator('.dc-toDate')).to_have_text('ચાલુ છે')
        p.locator('.dutyScroll').evaluate('el=>el.scrollLeft=el.scrollWidth')
        p.click('[data-duty=edit]')
        expect(p.locator('#dutyVenue')).to_have_value('Demo Hall')
        p.fill('#dutyVenue','Example <Hall>')
        p.click('button[type=submit]')
        expect(host.locator('.dc-venue')).to_have_text('Example <Hall>')
        p.evaluate("""()=>{
          const list=appData.govtDuties;
          const entry=list.at(-1);
          entry.orderScan=entry.certScan={type:'image/png',name:'demo.png',dataUrl:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='};
          for(let j=0;j<3;j++)list.push({...entry,id:'demo'+j,venue:'School '+j,fromDate:'2025-02-01',orderScan:null,certScan:null});
          renderGovtDutyView();
        }""")
        for width in (360,390,768,1440):
            p.set_viewport_size(dict(width=width,height=830))
            assert p.evaluate('document.body.scrollWidth<=innerWidth+1')
            if i==0 and width in (390,1440):
                host.screenshot(path=shots/f'duty-{width}.png')
        if not i:
            for key in ['orderScan','certScan']:
                with p.expect_popup() as win:
                    p.click('[data-duty='+key+']')
                expect(win.value.locator('body>img')).to_have_count(1)
                win.value.close()
        p.evaluate("""()=>{
          const list=appData.govtDuties;
          const entry=list.at(-1);
          for(let j=0;j<48;j++)list.push({...entry,id:'row'+j,venue:'DemoVenue'+j,remarks:'Sample text '+j});
          renderGovtDutyView();
        }""")
        with p.expect_popup() as win:
            p.click('[onclick="printGovtDutyTab()"]')
        page=win.value
        page.evaluate('window.print=()=>{}')
        expect(page.locator('tbody tr')).to_have_count(52)
        expect(page.locator('table')).to_contain_text('✓')
        expect(page.locator('button')).to_have_count(0)
        assert page.locator('th').all_text_contents()==host.locator('th').all_text_contents()[:-1]
        path=shots/f'duty-{cat}.pdf'
        page.pdf(path=path,prefer_css_page_size=True)
        pages=subprocess.check_output(['pdftotext','-layout',path,'-'],text=True).split('\f')[:-1]
        assert len(pages)>=2 and all('From Date' in x for x in pages), (cat,len(pages))
        assert 'DemoVenue47' in ''.join(pages)
        page.close()
        host.locator('[data-duty=delete]').first.click()
        expect(host.locator('tbody tr')).to_have_count(51)
        p.evaluate('appData.govtDuties=[]')
        print(cat,'PASS')
    p.evaluate("switchDutySubTab('leave')")
    def leave(kind,start,end,half=False):
        host.locator('[onclick="toggleDutyForm()"]').click()
        host.locator('[name=kind]').select_option(kind)
        host.locator('[name=start]').fill(start)
        host.locator('[name=end]').fill(end)
        if half:host.locator('[name=half]').check()
        host.locator('[name=reason]').fill('Example')
        if kind=='Special':host.locator('[name=leaveNote]').fill('રમતોત્સવ')
        host.locator('form button').first.click()
    def totals():
        return host.locator('.leaveBar b').all_text_contents()
    leave('CL','2026-06-01','2026-06-15',True)
    assert totals()[1:3]==['14.5','0.5']
    leave('CL','2027-05-31','2027-05-31')
    expect(host.locator('[role=alert]')).to_contain_text('15')
    host.locator('[name=half]').check()
    host.locator('form button').first.click()
    for i,k in enumerate(['DL','EL','Special','EDL'],7):
        leave(k,f'2026-{i:02}-01',f'2026-{i:02}-20')
    assert totals()==['15','15','0','20','20','20','20']
    host.locator('[data-duty=edit]').first.click()
    host.locator('[name=half]').uncheck()
    expect(host.locator('output')).to_have_text('1')
    host.locator('form button').last.click()
    host.locator('[data-duty=delete]').first.click()
    assert totals()[2]=='0.5'
    host.locator('tr').filter(has_text='Special').locator('[data-duty=edit]').click()
    expect(host.locator('[name=leaveNote]')).to_have_value('રમતોત્સવ')
    host.locator('[name=leaveNote]').fill('રમતોત્સવ <રાજ્ય> & તાલીમ')
    host.locator('form button').first.click()
    expect(host.locator('.dc-leaveNote')).to_contain_text(['રમતોત્સવ <રાજ્ય> & તાલીમ'])
    for w in (360,390,768,1440):
        p.set_viewport_size(dict(width=w,height=840))
        assert host.evaluate('e=>e.scrollWidth<=innerWidth')
        if w==390:host.screenshot(path=shots/'leave.png')
    p.evaluate("appData.teacher.year='2027-28';renderGovtDutyView()")
    assert totals()==['15','0','15','0','0','0','0']
    leave('CL','2027-05-31','2027-06-01')
    assert not host.locator('form').evaluate('e=>e.checkValidity()')
    p.evaluate("appData.teacher.year='2026-27';switchDutySubTab('leave')")
    assert totals()[1]=='14.5'
    with p.expect_popup() as win:
        p.click('[onclick="printGovtDutyTab()"]')
    page=win.value
    expect(page.locator('body')).to_contain_text('CL બાકી 0.5')
    expect(page.locator('tbody tr')).to_have_count(5)
    expect(page.locator('.dc-leaveNote')).to_contain_text(['રમતોત્સવ <રાજ્ય> & તાલીમ'])
    expect(page.locator('.dc-remarks')).to_have_text(['Example']*5)
    page.close()
    p.evaluate("clearDutyView()")
    expect(host).to_be_empty()
    print('leave PASS')
    assert not errors,errors
    b.close()
