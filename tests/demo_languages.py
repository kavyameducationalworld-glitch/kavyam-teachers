"""Sandboxed demo, generated records only. Set TAILWIND_JS to the cached CDN file."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright,expect

saved=None
writes=[]
def route(r):
    global saved
    u=r.request.url
    if u.startswith('https://www.googleapis.com/'):
        if r.request.method=='PATCH':
            saved=r.request.post_data_json
            writes.append(saved)
            return r.fulfill(json={})
        if 'spaces=appDataFolder' in u:return r.fulfill(json={'files':[{'id':'test'}]})
        if 'test?alt=media' in u:return r.fulfill(json=saved)
        return r.abort()
    if u.startswith('https://cdn.tailwindcss.com'):
        return r.fulfill(path=os.environ['TAILWIND_JS'],content_type='application/javascript')
    if u.startswith('https://test.local/'):
        f=Path(u.split('test.local/')[1].split('?')[0]).resolve()
        if f.is_relative_to(Path.cwd()) and f.is_file():return r.fulfill(path=f)
    r.abort()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/chromium')
    p=b.new_page()
    p.context.route('**/*',route)
    p.goto('https://test.local/index.html')
    source=Path('demo-frame.js').read_text()
    p.add_script_tag(content=source[source.index('  function sample('):source.index('  function checks(')])
    p.evaluate("""()=>{
      window.isAdminUser=()=>true;
      accessToken='mock';adminExpires=Date.now()+300000;
      const body=document.createElement('div');
      document.body.append(body);
      PortalDemo.dashboard(body,async()=>{});
    }""")
    status=p.locator('#demoPanel [role=status]')
    for group in ['9 General','9 Vocational']:
        data=p.evaluate("""g=>{
          sample(g);
          delete appData.marks.bothLanguages9;
          delete appData.marks.tenSlots9;
          for(const s of appData.students){
            const row=appData.marks.classMarks[s.id];
            delete s.tradeSlot9;
            for(const k of Object.keys(row))if(["DRAWING","P_T","COMPUTER"].includes(k.split(" / ")[1]))delete row[k];
            const missing=s.thirdLang==='હિન્દી'?'SANSKRIT':'HINDI';
            for(const k of Object.keys(row))if(k.endsWith(' / '+missing))delete row[k];
          }
          setStudentMarkVal('demo_1','First / SANSKRIT',39);
          setStudentMarkVal('demo_2','First / HINDI',0);
          return appData;
        }""",group)
        saved={'format':'kavyam-demo-v1','section':group,'data':data}
        writes.clear()
        launch=p.locator('#demoGrid button').filter(has_text=group)
        launch.evaluate('b=>b.click()')
        expect(status).to_contain_text('નમૂના ગુણ',timeout=15000)
        assert not writes
        frame=p.locator('#demoPanel iframe').element_handle().content_frame()
        frame.evaluate("setStudentMarkVal('demo_4','Second / SANSKRIT','')")
        p.get_by_text('Save Demo',exact=True).click()
        expect(status).to_contain_text('✓')
        assert len(writes)==1
        marks=saved['data']['marks']['classMarks']
        for sid,old in data['marks']['classMarks'].items():
            assert old.items()<=marks[sid].items()
            for lang in ['HINDI','SANSKRIT']:
                for exam in ['First','Second','Annual','Internal','Internal 1','Internal 2','Internal 3','Internal 4']:
                    if (sid,exam,lang)!=('demo_4','Second','SANSKRIT'):
                        assert marks[sid][exam+' / '+lang]!=''
        assert marks['demo_3']['Annual / HINDI']=='AB'
        assert marks["demo_1"]["Annual / P_T"] and marks["demo_1"]["Annual / COMPUTER"]
        assert marks["demo_2"]["Annual / DRAWING"]
        assert ("Annual / DRAWING" in marks["demo_1"]) == (group=="9 General")
        assert ("Annual / COMPUTER" in marks["demo_2"]) == (group=="9 General")
        p.evaluate('PortalDemo.close()')
        launch.evaluate('b=>b.click()')
        expect(status).to_contain_text('Driveમાંથી',timeout=15000)
        frame=p.locator('#demoPanel iframe').element_handle().content_frame()
        assert frame.evaluate('appData.marks.classMarks')==marks
        p.evaluate('PortalDemo.close()')
        print(group,'upgrade and reopen PASS')
    for group in ['11 Science','11 General','12 Science','12 General']:
        data=p.evaluate("""g=>{
          sample(g);
          for(const s of appData.students)for(const f of SeniorSubjects.fields())delete s[f.key];
          return appData;
        }""",group)
        saved={'format':'kavyam-demo-v1','section':group,'data':data}
        writes.clear()
        launch=p.locator('#demoGrid button').filter(has_text=group)
        launch.evaluate('b=>b.click()')
        expect(status).to_contain_text('Driveમાંથી',timeout=15000)
        assert not writes
        frame=p.locator('#demoPanel iframe').element_handle().content_frame()
        assert frame.evaluate('appData.students.every(s=>!SeniorSubjects.validate(s))')
        frame.evaluate("openStudentFormModal('demo_1')")
        expect(frame.locator('#seniorSelection')).to_be_visible()
        if 'Science' in group:frame.select_option('#sr-scienceGroup','AB')
        else:frame.select_option('#sr-choice5','Economics')
        before=frame.locator('#seniorPreview li').all_text_contents()
        frame.evaluate('handleSaveStudentMaster({preventDefault(){}})')
        assert len(writes)==1
        p.evaluate('PortalDemo.close()')
        launch.evaluate('b=>b.click()')
        expect(status).to_contain_text('Driveમાંથી',timeout=15000)
        frame=p.locator('#demoPanel iframe').element_handle().content_frame()
        frame.evaluate("openStudentFormModal('demo_1')")
        assert before==frame.locator('#seniorPreview li').all_text_contents()
        p.evaluate('PortalDemo.close()')
        print(group,'mock save reopen PASS')
    # Separate private comparison file. Simulate replacing an existing mock copy.
    import json
    def row(roll):
        return dict(roll=roll,left=roll==2,names=['Test','Sample','Demo'],profile=dict(grNo=str(100+roll),category='ST',birthDate='2011-01-01'),opt='Computer',grades=['C1','B2'],
                    marks=[[40]*6,[42]*6],internal=[16]*6,bd=[55]*6,rev=['']*6,
                    grace=[False]*6,school=[34,37,17])
    pkg=dict(format='kavyam-10-general-v1',rows=[row(1),row(2)])
    assert p.evaluate("""pkg=>{const old=appData;
        try{loadComparison({...pkg,rows:[pkg.rows[0],pkg.rows[0]]},'10 General')}
        catch{return appData===old}return false}""",pkg)
    saved={'format':'kavyam-demo-v1','section':'10 General','data':p.evaluate("()=>{sample('10 General');return appData}")}
    writes.clear()
    p.once('dialog',lambda d:d.accept())
    p.locator('#replaceMarks10').set_input_files(dict(name='fixture.json',mimeType='application/json',buffer=json.dumps(pkg).encode()))
    expect(status).to_contain_text('ગુણ લોડ',timeout=15000)
    frame=p.locator('#demoPanel iframe').element_handle().content_frame()
    assert not writes
    frame.evaluate("setStudentMarkVal('past_1','First / GUJARATI','22')")
    p.get_by_text('Save Demo',exact=True).click()
    expect(status).to_contain_text('✓')
    p.evaluate('PortalDemo.close()')
    p.locator('#demoGrid button').filter(has_text='10 General').evaluate('b=>b.click()')
    expect(status).to_contain_text('Driveમાંથી',timeout=15000)
    frame=p.locator('#demoPanel iframe').element_handle().content_frame()
    assert frame.evaluate("[getActiveStudents().length,appData.students.length,getStudentMarkVal('past_1','First / GUJARATI'),appData.classSettings.privateComparison]")==[1,2,'22',True]
    print('Private 10 General mock save reopen PASS')
    b.close()
