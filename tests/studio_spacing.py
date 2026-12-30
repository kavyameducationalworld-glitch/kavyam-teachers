"""Run from repository root with Playwright and Chromium. No external requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HTML = """<meta charset="utf-8"><div id="app"></div>
<script>function isAdminUser(){return true}
const adminExpires=Infinity,portalLogo=new Image();portalLogo.src="print-logo.png";
const original=CanvasRenderingContext2D.prototype.fillText;
window.lines=[];
CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...args){
 if(t==='Sample')lines.push(y);
 return original.call(this,t,x,y,...args)
}
</script>""" + ''.join(f'<script src="{name}.js"></script>' for name in ['creator','formulas','publishing'])

def route(r):
    url = r.request.url
    if url=='https://test.local/':
        return r.fulfill(content_type='text/html',body=HTML)
    path = Path(url.removeprefix('https://test.local/').split('?')[0]).resolve()
    if path.is_relative_to(Path.cwd()) and path.is_file():
        return r.fulfill(path=path)
    r.abort()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=browser.new_page()
    p.set_default_timeout(6000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.route('**/*',route)
    p.goto('https://test.local/')
    def gap():
        return round(p.evaluate('lines.at(-1)-lines.at(-2)'))
    for tab in ['generator','ppt']:
        p.evaluate("tab=>Publishing.show(tab,document.getElementById('app'))",tab)
        if tab=='generator':
            p.locator('textarea').first.fill('પ્રશ્ન')
        p.locator('textarea').last.fill('Sample\nSample')
        base=gap()
        p.click('#lineLess')
        assert gap()<base
        p.click('#undo')
        assert gap()==base
        p.click('#redo')
        assert gap()<base
        p.click('#lineReset')
        assert gap()==base
        p.click('#lineMore')
        large=gap()
        assert large>base
        p.locator('summary').filter(has_text='Draft').first.click()
        p.fill('#key','Sample')
        p.click('#draft')
        expect(p.locator('#note')).to_contain_text('Draft સાચવ્યો')
        p.click('#lineReset')
        p.click('#list')
        p.click('#open')
        expect(p.locator('#linePercent')).to_have_text('105%')
        assert gap()==large
        for width in (360,390,768,1280):
            p.set_viewport_size({'width':width,'height':900})
            assert p.locator('.lineControls').evaluate('el=>el.scrollWidth<=el.clientWidth+1 && el.getBoundingClientRect().right<=innerWidth')
        p.evaluate('lines.length=0')
        with p.expect_download(timeout=20000) as download:
            p.click('#exportBook')
        assert download.value.path().stat().st_size>1000
        assert gap()==large
        p.locator('textarea').last.fill('\n'.join(['ગુજરાતી લખાણ']*60))
        def pages():
            return int(p.locator('#position').inner_text().split('/')[-1])
        p.locator('#lineLess').evaluate('b=>{for(let i=0;i<5;i++)b.click()}')
        expect(p.locator('#linePercent')).to_have_text('85%')
        compact=pages()
        p.locator('#lineMore').evaluate('b=>{for(let i=0;i<24;i++)b.click()}')
        expect(p.locator('#linePercent')).to_have_text('200%')
        assert pages()>compact
        print(tab,base,large,compact,pages(),'PASS')
    assert not errors,errors
    browser.close()
