"""Run from repo with Playwright, Chromium, PyMuPDF and TAILWIND_JS cached locally."""
from pathlib import Path
import os, subprocess, tempfile
import fitz
from playwright.sync_api import sync_playwright,expect

def check_credit(path):
    with fitz.open(path) as doc:
        for page in doc:
            assert 'Manish Sir' not in page.get_text()
            spans=[span for block in page.get_text('dict',flags=0)['blocks'] for line in block['lines']
                   for span in line['spans'] if 'Created with Kavyam Educational World' in span['text']]
            assert len(spans)==1,(path,page.number,page.get_text()[-150:])
            credit=spans[0]
            assert credit['color']==0x666666,credit
            assert abs(credit['size']-7)<0.2 and credit['flags']&2,credit
            assert 0<page.rect.width-credit['bbox'][2]<30 and 0<page.rect.height-credit['bbox'][3]<35,credit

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
    p.add_script_tag(content=source[source.index('  function sample('):source.index('  function run(')])
    p.evaluate("""()=>{
      document.body.replaceChildren(document.querySelector('#regTableCount'),document.querySelector('#registerDesk'),document.querySelector('#resultTabHost'));
      window.print=()=>{};
      window.showToast=()=>{};
    }""")
    shots=Path(os.environ.get('SHOTS',tempfile.gettempdir()))
    def preview(locator):
        with p.expect_popup() as popup:
            locator.click()
        page=popup.value
        page.evaluate('window.print=()=>{}')
        assert not page.locator('.portalBrand').count()
        return page

    for group in ['9 General','9 Vocational','10 General','10 Vocational']:
        print(group)
        nine=group.startswith('9')
        failures=p.evaluate('group=>{const rows=[];checks(group,rows);return rows.filter(r=>!r.ok)}',group)
        assert not failures,failures
        p.evaluate("""group=>{
          sample(group);
          appData.teacher.role='Class Teacher';
          for(const s of appData.students){
            s.address='Demo Street '+s.roll;
            s.village='Example Village';
            s.mobile='0000000000';
            s.aadhaar='000000000000';
            s.uid='TEST-'+s.roll;
          }
          RegisterDesk.reset();
          RegisterDesk.render();
          resExam='Internal';
          resSelectedStudentId='';
          renderResultModuleUI();
          ensureResultStore().overrides.demo_1={'First / GUJARATI':'19'};
          window.saved=JSON.stringify([appData.students,appData.results,appData.marks]);
        }""",group)
        if group=='9 General':
            for fn in ['downloadSubjectBookPDF','downloadSubjectBookInternalPDF']:
                with p.expect_download() as dl:
                    p.evaluate("fn=>window[fn]('demo_math',ensureMarksStore().subjectBooks[0].tests[0].title)",fn)
                path=shots/(fn+'.pdf')
                dl.value.save_as(path)
                check_credit(path)
        if nine:
            assert p.evaluate("""()=>{
              const subs=getClassSubjects(), students=getActiveStudents();
              for(const exam of ['First','Second']){
                for(const student of students){
                  const r=computeStudentResult(student,subs,exam);
                  if(r.subjects.length!==7 || r.subjects.some(x=>x.kind!=='core') ||
                     !['HINDI','SANSKRIT'].every(id=>r.subjects.some(x=>x.id===id)))return false;
                }
                const top=students[0];
                const r=computeStudentResult(top,subs,exam);
                if(r.total!==350 || r.max!==350)return false;
                for(const lang of ['HINDI','SANSKRIT']){
                  const missing=computeStudentResult(top,subs,exam,{[exam+' / '+lang]:''});
                  if(missing.status!=='PENDING')return false;
                }
              }
              return ['P.T.','Computer','Drawing','Trade'].every(subject=>
                !getSbExamList({std:'9',subject}).some(x=>['First','Second'].includes(x)));
            }""")
        tabs=p.locator('#registerTabs button')
        assert tabs.all_text_contents()==['Main','માહિતી સુધારો','વિદ્યાર્થી યાદી','રિપોર્ટ','Address','Board Form']
        expect(tabs.first).to_have_attribute('aria-pressed','true')
        tabs.nth(3).click()
        report=p.get_by_label('રિપોર્ટનો પ્રકાર',exact=True)
        for name in ['Cast wise','G.R. No wise','Subject wise']:
            report.select_option(label=name)
            expect(p.locator('.rgList tbody tr').first).to_be_visible()
            p.click('#registerPrint')
            expect(p.locator('#registerPaper tbody tr').first).to_be_attached()
            p.evaluate("document.querySelector('#registerPaper')?.remove()")
        hindi='હિન્દી (SL)' if nine else 'હિન્દી'
        p.get_by_label('વિષય',exact=True).select_option(label=hindi)
        expect(p.locator('.rgList tbody tr')).to_have_count(50 if nine else 25)
        assert p.locator('.rgList tbody tr').first.locator('td').all_text_contents()[-2:]==[hindi,'']
        tabs.nth(5).click()
        p.fill('#rgQuery','1')
        expect(p.locator('.rgBoard tbody')).to_contain_text('ASHA')
        tabs.nth(4).click()
        expect(p.locator('.rgAddresses article')).to_have_count(50)
        expect(p.locator('.rgAddresses article').first).to_contain_text('0000 0000 0000')
        if group=='10 General':
            p.click('#registerPrint')
            # Force a conflicting printer default to verify that CSS selects A4.
            pdf=p.pdf(path=shots/'addresses.pdf',prefer_css_page_size=True,format='Letter')
            with fitz.open(stream=pdf,filetype='pdf') as document:
                records=[]
                assert len(document)==4
                assert all("Manish Sir" in page.get_text() for page in document)
                for page in document:
                    assert abs(page.rect.width-595)<1 and abs(page.rect.height-842)<1
                    labels=[word[4] for word in page.get_text('words') if word[4].startswith('TEST-')]
                    assert len(labels)==page.get_text().count('Name')==(14 if page.number<3 else 8)
                    records.extend(labels)
                assert sorted(records)==sorted(f'TEST-{i}' for i in range(1,51))
                print('Address A4 portrait, all 50 records PASS')
            p.evaluate("document.querySelector('#registerPaper')?.remove()")
        p.evaluate("document.querySelector('#registerDesk').hidden=true")
        expect(p.locator('#resultTabHost button').filter(has_text='Print')).to_have_count(1)
        p.click('[onclick="ReportCentre.open()"]')
        for width in (360,390,768,1280):
            p.set_viewport_size(dict(width=width,height=860))
            assert p.evaluate("document.body.scrollWidth<=innerWidth+1")
            if group=='9 General' and width in [390,1280]:
                p.locator('#rc').screenshot(path=shots/f'centre-{width}.png')
        assert bool(p.locator('#rc .rcAlt').count())==nine
        if nine:
            for subject in ['હિન્દી','સંસ્કૃત']:
                row=p.locator('.rcScroll tbody tr').filter(has_text=subject).first
                for i in [0,1]:
                    exam_page=preview(row.locator('td').nth(i).locator('button').first)
                    expect(exam_page.locator('tbody tr')).to_have_count(50)
                    exam_page.close()
        for label in (['P.T.','IT/ITES'] if group.endswith('Vocational') else ['P.T.']):
            elective=p.locator('.rcScroll tbody tr').filter(has_text=label).first
            for i in [0,1]:
                expect(elective.locator('td').nth(i).locator('button')).to_have_count(0)
            page=preview(elective.locator('td').nth(2).locator('button').first)
            expect(page.locator('thead')).to_contain_text('Theory' if nine else 'Th Grade')
            page.close()
            page=preview(elective.locator('td').nth(3).locator('button').first)
            expect(page.locator('thead')).to_contain_text('Part 1')
            page.close()
        row=p.locator('.rcScroll tbody tr').nth(1)
        for index in range(4):
            cell=row.locator('td').nth(index)
            page=preview(cell.locator('button').first)
            if group=='9 General':
                path=shots/f'marks-{index}.pdf'
                page.pdf(path=path,prefer_css_page_size=True)
                check_credit(path)
            if index==0:
                assert page.locator('tbody tr').first.locator('td').last.inner_text()!='19'
            page.close()
            if nine:
                page=preview(cell.locator('.rcAlt'))
                if index==0:
                    assert page.locator('tbody tr').first.locator('td').last.inner_text()=='19'
                page.close()
        page=preview(p.get_by_text('Passing Students List',exact=True).first)
        path=shots/'passing.pdf'
        page.pdf(path=path,prefer_css_page_size=True)
        check_credit(path)
        assert page.locator('tbody tr').count()==p.evaluate("getActiveStudents().filter(s=>computeStudentResult(s,getClassSubjects(),'First').status==='PASS').length")
        page.close()
        page=preview(p.get_by_text('Result Sheet',exact=True).first)
        expect(page.locator('.res-students-table')).to_be_visible()
        path=shots/('result-'+group+'.pdf')
        page.pdf(path=path,prefer_css_page_size=True)
        check_credit(path)
        page.close()
        if nine:
            page=preview(p.get_by_text('Declaration Form',exact=True))
            path=shots/'declaration.pdf'
            page.pdf(path=path,prefer_css_page_size=True)
            check_credit(path)
            expect(page.locator('tbody tr')).to_have_count(50)
            page.close()
            page=preview(p.get_by_text('Fail Students List',exact=True))
            path=shots/'failed.pdf'
            page.pdf(path=path,prefer_css_page_size=True)
            check_credit(path)
            expect(page.locator('thead')).to_contain_text('Remarks')
            page.close()
        else:
            page=preview(p.get_by_text('Full Result Reports',exact=False))
            expect(page.locator('section')).to_have_count(21)
            path=shots/('board-'+group.split()[1]+'.pdf')
            page.pdf(path=path,prefer_css_page_size=True)
            check_credit(path)
            pages=subprocess.check_output(['pdftotext','-layout',path,'-'],text=True).split('\f')[:-1]
            print(len(pages),'pages')
            assert len(pages)==21 and all(len(x.strip())>130 for x in pages)
            assert 'Fail Students List' in pages[-1]
            page.close()
        p.click('#rc .rcHead button')
        assert p.evaluate("saved===JSON.stringify([appData.students,appData.results,appData.marks])")
        p.evaluate("document.querySelector('#registerDesk').hidden=false")
        assert not errors,errors
        print('PASS')
    # All tied at the top, including places 5 and 6. Unknown category stays in totals.
    p.evaluate("""()=>{
      sample('10 General');
      appData.students=appData.students.slice(0,6);
      appData.students[0].category='';
      for(const sub of getClassSubjects())for(const s of sub.students){
        if(sub.kind==='opt'){
          for(const part of ['Theory','Practical'])setStudentMarkVal(s.id,'Board '+part+' / '+sub.id,'A1');
        }else{
          setStudentMarkVal(s.id,'Board / '+sub.id,'75');
          setStudentMarkVal(s.id,'Internal / '+sub.id,'20');
        }
      }
      ReportCentre.open();
    }""")
    page=preview(p.get_by_text('Full Result Reports',exact=False))
    expect(page.locator('section').nth(2).locator('tbody tr')).to_have_count(6)
    expect(page.locator('section').nth(18)).to_contain_text('Unspecified')
    assert page.locator('section').nth(19).locator('tbody tr').nth(3).locator('td').last.inner_text()=='6'
    assert not errors,errors
    print('Tied ranks and missing category PASS')
    b.close()
