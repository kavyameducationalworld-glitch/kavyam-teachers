"""Public Kavyam Classes catalog smoke test. No account or teacher data."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect

base=os.getenv('CLASSES_BASE','https://classes.test/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(ignore_https_errors=True)
    if base=='https://classes.test/':
        root=Path(__file__).resolve().parents[1]
        page.route(base+'**',lambda r:r.fulfill(path=root/r.request.url.split('?')[0].split('/')[-1]))
        def catalog(route):
            rows=['"Std","Subject","Title","DriveLink","Medium","Stream"']
            for g in range(9,13):
                rows.append(f'"{g}","Computer","Book","https://drive.google.com/file/d/example/view","Both","Both"')
            route.fulfill(body='\n'.join(rows),headers={'Access-Control-Allow-Origin':'*'})
        page.route('https://docs.google.com/**',catalog)
    page.goto(base+'textbooks.html')
    expect(page.locator('details')).to_have_count(6,timeout=25000)
    for width in [360,390,768,1440]:
        page.set_viewport_size({'width':width,'height':800})
        for section in page.locator('details').all():
            section.locator('summary').click()
            for medium in section.locator('[data-medium]').all():
                medium.click()
                assert section.locator('.tb-books button:enabled').count()
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        page.locator('details[open] summary').click()
        print(width,'PASS')
    page.locator('summary').first.click()
    page.evaluate('window.open=url=>window.bookUrl=url')
    page.locator('details[open] .tb-books button:enabled').first.click()
    assert page.evaluate("window.bookUrl.startsWith('./pdf-viewer.html?id=')")
    browser.close()
