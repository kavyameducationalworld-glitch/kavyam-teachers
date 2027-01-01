"""Run from repo with Playwright, Chromium and TAILWIND_JS cached locally."""
from pathlib import Path
import os, subprocess, tempfile, re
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
    p.evaluate("""()=>{
      document.body.innerHTML='<div id="resWorkspace"></div>';
      window.summary=exam=>{
        resExam=exam;
        const subs=getClassSubjects();
        const rows=assignRanks(getActiveStudents().map(s=>computeStudentResult(s,subs,exam)));
        const snapshot=JSON.stringify([rows,appData.marks]);
        renderClassResultTable(rows,subs);
        if(snapshot!==JSON.stringify([rows,appData.marks]))throw Error('Report changed results');
      };
    }""")
    def stats():
        return p.locator('.res-sum-left tbody tr').evaluate_all(
            "rows=>Object.fromEntries(rows.map(r=>[r.cells[0].firstChild.textContent.trim(),[...r.cells].slice(1,5).map(c=>c.textContent)]))")
    for stream in ['General','Vocational']:
        p.evaluate("stream=>{sample('10 '+stream);summary('Board')}",stream)
        data=stats()
        print(stream,{k:data[k] for k in ['PT','Comp','Draw','Music']})
        assert data['PT']==['13','0','13','100.00%']
        assert data['Comp']==['12','1','13','92.31%']
        assert data['Draw']==['12','0','12','100.00%']
        assert data['Music']==['11','0','11','100.00%']
        expect(p.locator('.res-sum-left')).to_contain_text('AB 1')
        for width in (360,390,768,1280):
            p.set_viewport_size(dict(width=width,height=860))
            assert p.locator('.res-summary-page').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        if os.getenv('SHOTS'):
            p.locator('.res-sum-left').screenshot(path=os.environ['SHOTS']+'/summary-'+stream+'.png')
        with p.expect_popup() as popup:
            p.evaluate("printResultRegister()")
        page=popup.value
        page.evaluate('window.print=()=>{}')
        expect(page.locator('.res-sum-left')).to_contain_text('92.31%')
        page.emulate_media(media='print')
        with tempfile.TemporaryDirectory() as folder:
            pdf=Path(folder)/'print.pdf'
            page.pdf(path=pdf,prefer_css_page_size=True)
            pages=subprocess.check_output(['pdftotext','-layout',pdf,'-'],text=True).split('\f')
            assert 'Th/Pr' in pages[0] and 'Th/Pr' not in pages[1]
            assert re.search(r'(?m)^\s*Total\s+\d+.*13\s+13\s+12\s+11',pages[0])
            print('First page contains full summary PASS')
        page.close()
    p.evaluate("""()=>{
      sample('10 General');
      for(const [i,th,pr] of [[1,'A1','D'],[5,'E1','A2'],[9,'C1','E2'],[13,'AB','D'],[17,'B1',''],[21,'','']]){
        setStudentMarkVal('demo_'+i,'Board Theory / P_T',th);
        setStudentMarkVal('demo_'+i,'Board Practical / P_T',pr);
      }
      summary('Board');
    }""")
    assert stats()['PT']==['8','2','10','80.00%']
    expect(p.locator('.res-sum-left')).to_contain_text('AB 1 · બાકી 2')
    assert p.locator('.res-sum-gradesub table').evaluate("""table=>{
      const i=[...table.rows[0].cells].findIndex(c=>c.textContent.startsWith('PT'));
      const sums=[0,0];
      for(const r of [...table.rows].slice(1,-1))
        r.cells[i].textContent.split('/').forEach((n,j)=>sums[j]+=Number(n));
      return sums;
    }""")==[10,10]
    for exam in ['First','Second']:
        p.evaluate('exam=>summary(exam)',exam)
        assert 'PT' not in stats() and 'Comp' not in stats()
        expect(p.locator('.res-sum-gradesub')).not_to_contain_text('Th/Pr')
    assert not errors,errors
    print('PASS mixed grades, absence, incomplete entries, separate grade counts, regular exams')
    b.close()
