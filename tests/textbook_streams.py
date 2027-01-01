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
    page.set_content('<style>'+styles+'</style><select id="tbStdFilter"></select><select id="tbSubFilter"></select><div id="textbooksListBox"></div>')
    page.add_script_tag(content='var appData={teacher:{}};'+(source/'resources.js').read_text())
    page.evaluate('csv=>{resTextbooks=parseGvizCSV(csv);renderResourceFiltersAndLists()}', csv)
    labels = ['Standard - 9', 'Standard - 10', '11 - Science', '11 - Arts & Commerce',
              '12 - Science', '12 - Arts & Commerce']
    assert page.locator('summary span').all_text_contents() == labels
    assert page.locator('#tbStdFilter option').all_text_contents()[1:] == labels
    for width in (360,390,768,1440):
        page.set_viewport_size(dict(width=width,height=800))
        for index,label in enumerate(labels):
            section = page.locator('details').nth(index)
            summary = section.locator('summary')
            summary.click()
            assert page.locator('details[open]').count() == 1
            assert summary.evaluate('b=>b.scrollWidth<=b.clientWidth')
            assert section.locator('.tb-content > div:not(.tb-books) button').all_text_contents() == ['ગુજરાતી માધ્યમ','English Medium']
            grade = ['9','10','11','11','12','12'][index]
            stream = ['', '', 'Science','Arts-Commerce','Science','Arts-Commerce'][index]
            for medium in ('Gujarati','English'):
                section.locator(f'[data-medium="{medium}"]').click()
                expected = page.evaluate("""([g,m,s])=>resTextbooks.filter(b=>b.Std===g&&
                    [m,'Both'].includes(b.Medium)&&(!s||[s,'Both'].includes(b.Stream))).map(b=>b.Title)""",
                    [grade,medium,stream])
                assert section.locator('.tb-books > div p:first-child').all_text_contents() == expected
        page.locator('details[open] summary').click()
        if width==390 and os.getenv('BOOK_SHOT'):
            page.locator('#textbooksListBox').screenshot(path=os.environ['BOOK_SHOT'])
        print(width,'PASS')
    for label in labels:
        page.select_option('#tbStdFilter', label)
        page.evaluate('renderTextbooksList()')
        assert page.locator('details[open] summary span').all_text_contents() == [label]
    page.select_option('#tbStdFilter','')
    for subject,stream in [('Economics','Arts & Commerce'),('Physics','Science')]:
        page.select_option('#tbSubFilter',subject)
        page.evaluate('renderTextbooksList()')
        assert '12 - '+stream in page.locator('summary span').all_text_contents()
        assert all(stream in s for s in page.locator('summary span').all_text_contents())
    assert not errors,errors
    browser.close()
