"""Check the textbook selectors without signing in or opening any PDF."""
from pathlib import Path
import os
import re
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
csv = '''"Std","Subject","Title","DriveLink","Medium","Stream"
"9","Maths","Maths","","Gujarati",""
"10","Science","Science","","Gujarati",""
"11","Maths","Algebra","","Gujarati","Science"
"11","History","History","","Gujarati","Arts-Commerce"
"11","Computer","Computer","","Both","Both"
"12","Physics","Physics","","English","Science"
"12","Economics","Economics","","English","Arts-Commerce"
"12","Computer","Computer","","Both","Both"'''
source = Path(os.getenv('BOOK_SOURCE', root))
if os.getenv('BOOK_CSV'):
    csv = Path(os.environ['BOOK_CSV']).read_text()
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox'])
    page = browser.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    styles = ''.join(re.findall(r'<style[^>]*>(.*?)</style>', (source/'index.html').read_text(), re.S))
    page.set_content('<style>'+styles+'</style><input id="tbSubFilter"><div id="textbooksListBox"></div>')
    page.add_script_tag(content='var appData={teacher:{}};'+(source/'resources.js').read_text())
    page.evaluate('csv=>{resTextbooks=parseGvizCSV(csv);renderTextbooksList()}', csv)
    assert page.locator('.tb-stream').count() == 2
    for width in (360,390,768,1440):
        page.set_viewport_size(dict(width=width,height=800))
        for grade in ('9','10','11','12'):
            section = page.locator(f'details[data-std="{grade}"]')
            section.evaluate('s=>s.open=true')
            senior = grade in ('11','12')
            assert section.locator('[data-stream]').count() == (2 if senior else 0)
            for medium in ('Gujarati','English'):
                section.locator(f'[data-medium="{medium}"]').click()
                for stream in (['Science','Arts-Commerce'] if senior else ['']):
                    if senior:
                        btn = section.locator(f'[data-stream="{stream}"]')
                        btn.click()
                        assert btn.get_attribute('aria-pressed') == 'true'
                        assert btn.evaluate('b=>b.scrollWidth<=b.clientWidth && b.getBoundingClientRect().right<=innerWidth')
                    expected = page.evaluate("""([g,m,s])=>resTextbooks.filter(b=>b.Std===g&&
                        [m,'Both'].includes(b.Medium)&&(!s||[s,'Both'].includes(b.Stream))).map(b=>b.Title)""",
                        [grade,medium,stream])
                    assert section.locator('.tb-books > div p:first-child').all_text_contents() == expected
        print(width,'PASS')
    for subject,stream in [('Economics','Arts-Commerce'),('Physics','Science')]:
        page.fill('#tbSubFilter',subject)
        page.evaluate('renderTextbooksList()')
        assert page.locator('details[data-std="12"] [aria-pressed=true][data-stream]').get_attribute('data-stream') == stream
    assert not errors,errors
    browser.close()
