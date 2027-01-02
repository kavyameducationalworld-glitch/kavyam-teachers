"""Run from repository root with Playwright and Chromium. No external requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

HTML = """<meta charset="utf-8"><div id="app"></div>
<script>function isAdminUser(){return true}
const adminExpires=Infinity,portalLogo=new Image();portalLogo.src="print-logo.png";
const original=CanvasRenderingContext2D.prototype.fillText;
window.lines=[];
window.styled=[];
CanvasRenderingContext2D.prototype.fillText=function(t,x,y,...args){
 if(t==='Sample')lines.push(y);
 if(this.fillStyle==='#aa1133'||this.font.includes('italic'))styled.push({color:this.fillStyle,font:this.font});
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
    md=p.evaluate('s=>StudioMath.chatText(s,40)','## શીર્ષક\n\n- **Bold** <img>')
    assert md['text']=='શીર્ષક\n\n• Bold <img>',md['text']
    assert md['styles']['0']['size']==64 and md['styles'][str(md['text'].index('Bold'))]['bold']
    assert p.evaluate("StudioMath.chatText('2 * 3',40)===null")
    assert p.evaluate("""StudioMath.formatted('<span data-tex="x^2"></span>',40).text""")==r'\(x^2\)'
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
        p.click('#lineReset')
        area=p.locator('textarea').last
        html=('<h2 style="color:#aa1133">મથાળું</h2><p><strong>Bold</strong> '
              '<em><u>Italic</u></em> <mark>Bright</mark></p>'
              '<ul><li><p>ગુજરાતી</p></li><li>List</li></ul><ol start="3"><li>Number</li></ol>'
              '<script>window.pwned=1</script><img src="invalid" onerror="window.pwned=1">')
        expected='મથાળું\nBold Italic Bright\n• ગુજરાતી\n• List\n3. Number'
        def paste():
            area.evaluate("""(a,h)=>{
              const dt=new DataTransfer();
              dt.setData('text/html',h);dt.setData('text/plain','Plain');
              a.focus();a.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,cancelable:true,bubbles:true}))
            }""",html)
        before=area.input_value()
        area.select_text()
        paste()
        assert area.input_value()==expected,repr(area.input_value())
        assert not p.evaluate('window.pwned')
        styles=p.evaluate("s=>StudioMath.formatted(s,40).styles",html)
        assert styles['0']['size']==64 and styles['0']['color']=='#aa1133'
        assert styles[str(expected.index('Bold'))]['bold']
        italic=styles[str(expected.index('Italic'))]
        assert italic['italic'] and italic['underline']
        assert styles[str(expected.index('Bright'))]['highlight']
        p.click('#undo')
        assert area.input_value()==before
        p.click('#redo')
        assert area.input_value()==expected
        p.locator('.pasteMode').last.select_option('plain')
        area.evaluate('a=>a.setSelectionRange(0,0)')
        paste()
        assert area.input_value()=='Plain'+expected,repr(area.input_value()[:80])
        p.once('dialog',lambda dialog:dialog.accept())
        p.fill('#key','Sample')
        p.click('#draft')
        expect(p.locator('#note')).to_contain_text('Draft સાચવ્યો')
        p.click('#list')
        p.click('#open')
        expect(p.locator('#note')).to_contain_text('Draft ખોલ્યો')
        assert area.input_value()=='Plain'+expected,repr(area.input_value()[:80])
        p.evaluate('styled.length=0')
        with p.expect_download(timeout=20000) as download:
            p.click('#exportBook')
        assert download.value.path().read_bytes().startswith(b'%PDF' if tab=='generator' else b'PK')
        assert p.evaluate("styled.some(s=>s.color==='#aa1133' && s.font.includes('bold'))"),p.evaluate('styled.slice(-5)')
        assert p.evaluate("styled.some(s=>s.font.includes('italic'))")
        print(tab,'formatted paste, plain paste, draft, undo/redo and export PASS')
    assert not errors,errors
    browser.close()
