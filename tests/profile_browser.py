"""Run from repo with static server at 127.0.0.1:8183, Playwright, Pillow,
Chromium and TAILWIND_JS pointing to a cached copy of the portal CDN script.
All external requests are intercepted. Only fake users and in-memory files."""
from playwright.sync_api import sync_playwright, expect
from urllib.parse import urlparse, parse_qs
from pathlib import Path
from PIL import Image
import io, json, os, re

account_test=os.getenv('ACCOUNT_TEST')=='1'
pw=sync_playwright().start()
browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'))
p=browser.new_page(viewport=dict(width=1280,height=900), accept_downloads=True)
p.set_default_timeout(6000)
errors=[]
p.on('pageerror',lambda e: errors.append(str(e)))
p.on('console',lambda m:errors.append(m.text) if m.type=='error' and 'Failed to load resource' not in m.text else None)
p.on('dialog',lambda d:d.accept())
files={}; requests=[]; master=[]; faults=set(); delayed=[]
private='teacher-private-v1.json'
normal='kavyam_teacher_data.json'
def route(r):
    req=r.request; url=urlparse(req.url)
    if url.scheme not in ('https','http'):return r.continue_()
    if url.hostname=='127.0.0.1':return r.continue_()
    if url.hostname=='cdn.tailwindcss.com':return r.fulfill(path=os.environ['TAILWIND_JS'],content_type='text/javascript')
    headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'*','Access-Control-Allow-Methods':'GET,POST,PATCH,DELETE,OPTIONS'}
    def respond(data):return r.fulfill(json=data,headers=headers)
    if url.hostname=='accounts.google.com':
        return r.fulfill(body="window.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:window.testUser,expires_in:3600})})}}}",content_type='text/javascript')
    if req.method=='OPTIONS':return respond({})
    user=req.headers.get('authorization','').split(' ')[-1]
    if 'userinfo' in url.path:return respond(dict(sub=user,email=user+'@example.invalid',email_verified=True,name='Test '+user))
    if 'script.google.com'==url.hostname:
        if account_test:
            if req.method=='GET':return respond({'protocol':'teacher-account-v1' if 'offline' not in faults else ''})
            body=req.post_data_json
            assert body['credential']=='mock-id' and body['email']=='A@example.invalid'
            master.append(body['mode'])
            return respond(dict(ok=True,nonce=body['nonce'],mode=body['mode']))
        if req.method=='POST':master.append(req.post_data)
        return respond({'ok':True,'teachers':[],'schools':[]})
    if '/drive/v3/files' not in url.path:
        return r.fulfill(body='',headers=headers,content_type='text/css' if req.resource_type=='stylesheet' else 'application/javascript' if req.resource_type=='script' else 'text/plain')
    assert user in ['A','B','C']
    db=files.setdefault(user,{})
    query=parse_qs(url.query); fid=url.path.split('/')[-1]
    if 'q' in query:
        name=query['q'][0].split("'")[1]
        requests.append((user,'list',name))
        assert query['spaces']==['appDataFolder']
        if name==private and 'load' in faults:return r.fulfill(status=503,headers=headers)
        if name==private and 'delay' in faults:
            delayed.append(r);return
        if account_test and 'certificate-' in query['q'][0]:
            return respond({'files':[dict(id=k,size=str(len(v)),**m) for k,(m,v) in db.items()
                              if m['name'] in [normal,private] or m['name'].startswith('certificate-')]})
        return respond({'files':[{'id':k} for k,v in db.items() if v[0]['name']==name]})
    if req.method=='POST':
        b=req.post_data_buffer
        marker=b.split(b'\r\n',1)[0]
        parts=b.split(marker)[1:3]
        meta,body=[v.split(b'\r\n\r\n',1)[1][:-2] for v in parts]
        meta=json.loads(meta)
        assert meta['parents']==['appDataFolder']
        fid='fake-'+user+'-'+str(len(requests))
        requests.append((user,'create',meta['name']))
        if 'upload' in faults and meta['name'].startswith('certificate-'):return r.abort()
        db[fid]=(meta,body)
        return respond({'id':fid})
    meta,body=db[fid]
    requests.append((user,req.method,meta['name']))
    if req.method=='PATCH':
        if 'patch' in faults and meta['name']==private:return r.abort()
        body=req.post_data_buffer
        if req.headers['content-type'].startswith('multipart/'):
            marker=body.split(b'\r\n',1)[0]
            body=body.split(marker)[2].split(b'\r\n\r\n',1)[1][:-2]
        db[fid]=(meta,body)
        return respond({'id':fid})
    if req.method=='DELETE':
        if account_test and 'interrupt' in faults and meta['name']==private:return r.abort()
        assert meta['name'].startswith('certificate-') or account_test and meta['name'] in [normal,private,'kavyam-account-state-v1.json']
        del db[fid];return respond({})
    if 'alt' in query:return r.fulfill(body=body,content_type=meta.get('mimeType','application/json'),headers=headers)
    return respond(dict(**meta,size=str(len(body))))
p.context.route('**/*',route)
p.goto('http://127.0.0.1:8183/')
root=p.locator('#privateProfile')
def login(user):
    p.wait_for_function('()=>!document.querySelector("#teacherGoogle").disabled')
    p.evaluate('(u)=>window.testUser=u',user)
    p.click('#teacherGoogle')
    if user=='A' and not files:
        p.locator('#ktPin input').first.wait_for()
        for inp in p.locator('#ktPin input').all():inp.fill('4826')
        p.locator('#ktPin button').first.click()
    p.wait_for_function('()=>profileReady && !document.querySelector("#appShell").inert',timeout=12000)
    if p.locator('#roleWelcome[open]').count():p.evaluate("chooseRole('Class Teacher')")
    p.evaluate("switchMainTab('profile')")
if account_test:
    import zipfile
    login('A')
    p.evaluate('''()=>{google.accounts.id={initialize(o){this.o=o},renderButton(el){
        const b=document.createElement('button');b.textContent='Verify mock identity';
        b.onclick=()=>this.o.callback({credential:'mock-id'});el.append(b)}};
        return syncWithDrive(false)}''')
    db=files['A']
    key='01234567-89ab-4def-8888-0123456789ab'
    db['owned']=({'name':'certificate-'+key,'appProperties':{'certificate':key},'mimeType':'application/pdf'},b'%PDF-sample')
    db['other']=({'name':'certificate-other'},b'untouched')
    db['private']=({'name':private},b'{"owner":"A","schema":1,"records":{},"revision":"r"}')
    p.locator('#accountSettings summary').click()
    with p.expect_download() as dl:p.locator('[data-account=backup]').click()
    with zipfile.ZipFile(dl.value.path()) as z:
        assert len([n for n in z.namelist() if not n.endswith('/')])==4 and z.read('certificates/owned.pdf')==b'%PDF-sample'
    d=p.locator('dialog[open]').last
    def verify(pin='4826',delete=False):
        d.locator('input').first.fill(pin)
        if delete:d.locator('input').last.fill('DELETE')
        d.locator('form button').click()
    p.locator('[data-account=inactive]').click()
    verify('4387')
    expect(d.locator('[role=alert]')).to_contain_text('ખોટો')
    faults.add('offline')
    verify()
    expect(d.locator('[role=alert]')).to_contain_text('તૈયાર નથી')
    assert not master
    faults.clear()
    verify()
    p.get_by_text('Verify mock identity').click()
    expect(p.locator('#loginScreen')).to_be_visible()
    assert master==['inactive'] and len(db)==5
    p.click('#teacherGoogle')
    expect(d.locator('h2')).to_contain_text('Reactivate')
    assert not p.evaluate('profileReady')
    verify()
    p.get_by_text('Verify mock identity').click()
    expect(p.locator('#loginScreen')).to_be_visible()
    assert master[-1]=='active' and len(db)==4
    login('A')
    p.locator('#accountSettings summary').click()
    p.locator('[data-account=delete]').click()
    verify()
    assert not p.get_by_text('Verify mock identity').count()
    faults.add('interrupt')
    verify(delete=True)
    p.get_by_text('Verify mock identity').click()
    expect(d.locator('[role=alert]')).to_contain_text('જોડાણ')
    assert 'private' in db
    d.locator('button').last.click()
    faults.clear()
    p.click('#teacherGoogle')
    expect(d.locator('h2')).to_contain_text('Delete')
    verify(delete=True)
    with p.expect_navigation():
        p.get_by_text('Verify mock identity').click()
    expect(p.locator('#loginScreen')).to_be_visible()
    assert list(db)==['other'] and master==['inactive','active','delete','delete']
    assert not p.evaluate("localStorage.getItem('kavyam_data_backup_a@example.invalid')")
    print('Mock backup, PIN, unavailable backend, deactivation, reactivation, delete interruption/retry and isolation PASS')
    browser.close()
    pw.stop()
    raise SystemExit
def tab(key):
    root.locator('[data-tab='+key+']').click()
def save():
    root.locator('.pp-save').click()
    expect(root.locator('.pp-status')).to_have_text('Driveમાં સેવ થયું.')
    p.wait_for_function('()=>!document.querySelector("#privateProfile").inert')
def edit(i=0):
    root.locator('.pp-edit').nth(i).click()
def remove():
    root.locator('.pp-delete').first.click()
    expect(root.locator('form')).to_have_count(0)
    p.wait_for_function('()=>!document.querySelector("#privateProfile").inert')
def field(name):return root.locator('[name='+name+']').last
def add():
    root.locator('.pp-add').click()
    expect(root.locator('form article')).to_have_count(1)
    expect(root.locator('table')).to_have_count(0)
def logout():
    p.evaluate('logoutUser()')
    expect(root).to_be_hidden()
    p.wait_for_function('()=>!document.querySelector("#teacherGoogle").disabled')
def filedata(name,user='A'):
    return next(json.loads(b) for m,b in files[user].values() if m['name']==name)
def image(ext):
    b=io.BytesIO()
    Image.new('RGB',(40,40),'teal').save(b,format={'jpg':'JPEG'}.get(ext,ext.upper()))
    return dict(name='test.'+ext,mimeType='application/pdf' if ext=='pdf' else 'image/'+('jpeg' if ext=='jpg' else ext),buffer=b.getvalue())
def pick(f):
    if root.locator(".pp-add").count():edit()
    root.locator('[type=file]').set_input_files(f)
    p.wait_for_function('()=>!document.querySelector("#privateProfile").inert')
def shot(name):
    if os.getenv('SHOTS'):
        p.set_viewport_size(dict(width=p.viewport_size['width'],height=1900))
        root.evaluate('x=>x.scrollIntoView({block:"center"})')
        p.wait_for_timeout(350)
        root.screenshot(path=os.path.join(os.environ['SHOTS'],name+'.png'))
p.evaluate('PrivateProfile.mount()')
assert not requests and not root.is_visible()
login('A')
expect(root.locator('.pp-edit')).to_have_count(4)
edit()
assert not root.locator('.pp-delete').count() and root.locator('nav button').count()==3
root.locator('[name=percent]').first.fill('0')

root.locator('[name=year]').first.fill('2011')
save();edit(1);field('percent').fill('72.50');save()
add();field('board').fill('Fake Test University');save()
add();field('kind').select_option('Custom')
for name,value in [('custom',''),('year','3000'),('percent','101')]:
    field(name).fill(value)
    root.locator('.pp-save').click()
    assert not field(name).evaluate('x=>x.validity.valid')
    field(name).fill({'custom':'PrivateSample','year':'2021','percent':'78'}[name])
root.locator('.pp-save').evaluate('b=>{b.click();b.click()}')
expect(root.locator('.pp-status')).to_have_text('Driveમાં સેવ થયું.')
assert requests.count(('A','create',private))==1
assert not master
assert 'PrivateSample' not in p.evaluate('JSON.stringify(localStorage)')
root.locator('button').first.click()
expect(root.locator('.pp-edit')).to_have_count(6)
expect(root.locator('table')).to_contain_text('PrivateSample')
expect(root.locator('table')).to_contain_text('72.50')
edit(4);remove()
assert len(filedata(private)['records']['education'])==5
expect(root.locator('table')).to_contain_text('PrivateSample')
shot('education')
print('Education, validation, refresh, duplicate click OK')
tab('jobs');add()
field('school').fill('Sample Academy')
field('position').fill('Teacher')
field('section').select_option('Both')
field('medium').select_option('Both')
for sub in ['Maths','Science','Custom']:root.locator('[value='+sub+']').check()
field('custom').fill('Robotics')
field('join').fill('2024-01-01')
field('leave').fill('2023-12-01')
assert not field('leave').evaluate('x=>x.validity.valid')
field('leave').fill('2024-01-31')
save();add();field('school').fill('Sample Two');field('join').fill('2024-01-04');field('leave').fill('2024-01-15')
assert '31' in root.locator('.pp-total').inner_text()
field('current').check()
assert field('leave').is_disabled() and not field('leave').input_value()
save()
expect(root.locator('table')).to_contain_text('હાલમાં કાર્યરત')
edit(1);remove()
expect(root.locator('tbody td:last-child')).to_have_text('0 Years 1 Month 0 Days')
expect(root.locator('tfoot td')).to_have_text('0 Years 1 Month 0 Days')
expect(root.locator('.pp-experience strong')).to_have_text('0 Years 1 Month 0 Days')
edit()
field('custom').fill('Test robotics')
save()
root.locator('button').first.click()
edit();expect(field('custom')).to_have_value('Test robotics')
assert root.locator('.pp-subjects :checked').count()==3 and field('section').input_value()=='Both'
root.locator('.pp-cancel').click()
add();field('school').fill('Demo School');field('join').fill('2024-02-01');field('current').check();save()
for width in [360,390,768,1280]:
    p.set_viewport_size(dict(width=width,height=900))
    for key in ['education','awards','jobs']:
        tab(key)
        assert root.locator('table').count()==1 and not root.locator('form').count()
        assert root.evaluate("el=>el.querySelector('.pp-add').getBoundingClientRect().top>=el.querySelector('table').getBoundingClientRect().bottom")
        assert root.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    expect(root.locator('tfoot td')).to_have_text(root.locator('.pp-experience strong').text_content())
    assert root.locator('.pp-experience').evaluate("el=>el.nextElementSibling.matches('.pp-scroll') && el.scrollWidth<=el.clientWidth && el.querySelector('strong').getClientRects().length===1")
    assert root.locator('.pp-scroll').evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert root.locator('thead th').all_inner_texts()==['ક્રમ','School','Joining Date','Leaving Date','Experience']
    edit()
    field('section').select_option('Both')
    field('join').click()
    p.keyboard.press('Escape')
    root.locator('[value=Maths]').uncheck();root.locator('[value=Maths]').check()
    assert root.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    assert root.locator('.pp-save').is_enabled()
    root.locator('.pp-cancel').click()
    if width in (390,1280):shot('private-'+str(width))
print('Jobs, overlap, responsive OK')
tab('awards');add()
field('description').fill('PrivateAchievement')
save()
assert 'certificate' not in filedata(private)['records']['awards'][0]
def download(expected):
    with p.expect_download() as out:root.get_by_text('ડાઉનલોડ',exact=True).click()
    assert out.value.path().read_bytes()==expected['buffer']
def view(ext):
    root.get_by_text('જુઓ',exact=True).click()
    dialog=p.locator('.pp-preview')
    expect(dialog).to_be_visible()
    if ext=='pdf':
        expect(dialog.locator('iframe')).to_have_attribute('src',re.compile('^blob:'))
    else:p.wait_for_function("()=>document.querySelector('.pp-preview img')?.naturalWidth===40")
def close_view():p.locator('.pp-preview button').click()
for ext in ['pdf','jpg','jpeg','png']:
    sample=image(ext)
    pick(sample);save()
    view(ext);close_view();download(sample)
    assert sum(m['name'].startswith('certificate-') for m,b in files['A'].values())==1
    edit();root.get_by_text('પ્રમાણપત્ર કાઢો',exact=True).click();save()
    expect(root.locator('table')).to_contain_text('PrivateAchievement')
    assert not any(m['name'].startswith('certificate-') for m,b in files['A'].values())
    pick(sample);save()
print('All file operations OK')
for invalid in [dict(name='bad.png',mimeType='image/png',buffer=b'not png'),dict(name='bad.exe',mimeType='application/octet-stream',buffer=b'x')]:
    pick(invalid)
    expect(root.locator('.pp-status')).to_contain_text('માન્ય')
large=image('png')
large['buffer']=large['buffer'].ljust(5242880,b'\0')
pick(dict(large,buffer=large['buffer']+b'x'))
expect(root.locator('.pp-status')).to_contain_text('5 MB')
pick(large);save();download(large)
for fault in ['upload','patch']:
    faults.add(fault)
    pick(image('jpeg'))
    root.locator('.pp-save').click()
    expect(root.locator('.pp-status')).to_contain_text('ખાતરી થઈ નથી')
    faults.clear()
    download(large)
    root.locator('button').first.click()
    expect(root.locator('table').first).to_contain_text('PrivateAchievement')
    download(large)
add();field('description').fill('Delete this only');save()
edit(1);remove();shot('awards')
assert len(filedata(private)['records']['awards'])==1
assert sum(m['name'].startswith('certificate-') for m,b in files['A'].values())==1
assert not master
assert 'PrivateAchievement' not in p.evaluate("JSON.stringify(appData)")
p.evaluate("appData.govtDuties=[{id:'sample',category:'achievement',title:'Example Award',fromDate:'2023-02-05'}]")
tab('awards')
expect(root.locator('table').last).to_contain_text('Example Award')
p.fill('#tName','Sample Teacher')
p.fill('#tSchool','Example School')
p.evaluate('saveTeacherProfile()')
assert master and all('Private' not in str(v) and 'certificate' not in str(v) and 'Robotics' not in str(v) for v in master)
assert 'Private' not in json.dumps(filedata(normal))
print('File boundaries, failed replacements and payload separation OK')
p.click('#sideBtn-profile')
pay=p.locator('#payIdentity')
pay.locator('button').click()
pay.locator('[name=pan]').fill('BAD')
pay.locator('[type=submit]').click()
expect(pay.locator('[role=alert]')).to_contain_text('પાંચ')
pay.locator('[name=pan]').fill('abcde1234f')
pay.locator('[name=code]').fill('PrivateCode')
pay.locator('[type=submit]').click()
expect(pay).to_contain_text('••••••234F')
assert filedata(private)['records']['pay']['pan']=='ABCDE1234F'
p.evaluate('saveTeacherProfile()')
for t in ['register','result','anyaMarksheet','govtduty','circulars','textbook','incomeTax','profile']:
    p.click('#sideBtn-'+t)
    assert p.evaluate('activeMainTab')==t
    if t=='govtduty':
        assert not p.locator('#view-govtduty').get_by_text('સિદ્ધિઓ',exact=False).count()
        assert p.evaluate("DUTY_TABS.length===7 && appData.govtDuties[0].title==='Example Award'")
    if t=='register':
        p.click('#subBtn-teachers')
        expect(p.locator('#subView-teachers')).to_be_visible()
        p.click('#subBtn-attendance')
        expect(p.locator('#subView-attendance')).to_be_visible()
    if t=='incomeTax':
        expect(p.locator('#view-incomeTax [name=pan]')).to_have_value('••••••234F')
        expect(p.locator('#view-incomeTax [name=employee]')).to_have_value('Sample Teacher')
        p.click('[data-route=salary]')
        expect(p.locator('#salaryIdentity')).to_contain_text('PrivateCode')
        salary=p.locator('#salaryLedger')
        salary.locator('tbody button').first.click()
        salary.locator('[name=received]').fill('45,000.50')
        salary.locator('[name=note]').fill('PrivateSalary')
        salary.locator('button[type=submit]').click()
        expect(salary.locator('tfoot')).to_contain_text('45,000.50')
        assert 'PrivateSalary' not in json.dumps(filedata(normal))
        for width in (360,390,768,1280):
            p.set_viewport_size(dict(width=width,height=1600))
            assert salary.evaluate('e=>e.scrollWidth<=innerWidth')
            if width==390 and os.getenv('SHOTS'):salary.screenshot(style=".fixed, .sticky {visibility:hidden!important}",path=os.path.join(os.environ['SHOTS'],'salary.png'))
assert 'ABCDE1234F' not in str(master)+p.content()+json.dumps(filedata(normal))
p.reload()
expect(root).to_be_hidden()
def unlock():
    p.locator('#ktPin input').first.fill('4826')
    p.locator('#ktPin button').first.click()
    p.wait_for_function('()=>profileReady && !document.querySelector("#appShell").inert',timeout=12000)
    p.evaluate("switchMainTab('profile')")
unlock()
expect(pay).to_contain_text('PrivateCode')
tab('awards')
expect(root.locator('table').first).to_contain_text('PrivateAchievement')
view('png')
ref=filedata(private)['records']['awards'][0]['certificate']['id']
p.evaluate('TeacherPin.lock()')
expect(root).to_be_hidden()
assert not p.locator('.pp-preview').count()
login('B');tab('awards')
assert 'PrivateCode' not in p.content() and '234F' not in p.content()
assert not root.locator('.pp-edit').count()
assert not p.evaluate("(id)=>[document.body.innerHTML,JSON.stringify(appData)].some(x=>x.includes('PrivateAchievement')||x.includes(id))",ref)
logout()
faults.add('delay')
unlock()
p.wait_for_timeout(400)
assert delayed
p.evaluate('TeacherPin.lock()')
faults.clear()
login('B')
try:delayed[0].fulfill(json={'files':[{'id':ref}]},headers={'Access-Control-Allow-Origin':'*'})
except Exception as exc:print('Delayed request aborted',type(exc).__name__)
tab('awards');p.wait_for_timeout(300)
assert not root.locator('.pp-edit').count() and not p.locator('.pp-preview').count()
logout()
faults.add('load')
unlock()
expect(root).to_contain_text('સેવ બંધ')
assert not root.locator('form').count()
faults.clear()
root.locator('button').click()
expect(root.locator('table')).to_contain_text('PrivateSample')
print('Reload, logout, PIN lock, delayed response, second account and load failure OK')
p.evaluate("appData.govtDuties.push({id:'leave',category:'leave',role:'CL',days:1,fromDate:'2026-07-01',toDate:'2026-07-01',remarks:'PrivateLeave'})")
profile_snapshot=filedata(private)['records']
# Old class records must return after a section switch.
p.evaluate("appData.students.push(normalizeStudentRecord({id:'test',roll:1,firstName:'Example',surname:'Student'}))")
p.evaluate('syncWithDrive()')
for role,div,year in [('Class Teacher','B','2027-28'),('Subject Teacher','','2027-28'),('Class Teacher','A','2026-27')]:
    p.evaluate('editSection()')
    p.select_option('#tRole',role)
    p.fill('#tYear',year)
    if div:p.fill('#tDiv',div)
    p.evaluate('saveTeacherProfile()')
    expect(root).to_be_hidden()
    print('Reopening',role,div)
    login('A')
    expect(root.locator('table')).to_contain_text('PrivateSample')
    assert p.evaluate("appData.teacher.role")==role
    assert root.locator('nav button').count()==3
    assert p.evaluate("getSortedDutyItems('leave').length")==int(year=='2026-27')
    assert p.evaluate("appData.govtDuties.some(r=>r.id==='sample')")
    assert filedata(private)['records']==profile_snapshot
    p.evaluate("switchMainTab('salary')")
    assert salary.locator('select').input_value()==year[:4]
    if year=='2027-28':
        expect(salary).not_to_contain_text('PrivateSalary')
        salary.locator('select').select_option('2026')
    expect(salary).to_contain_text('PrivateSalary')
    p.evaluate("switchMainTab('profile')")
    if div:assert p.evaluate("appData.students.length")==int(div=='A')
    tab('awards')
    expect(root.locator('table').first).to_contain_text('PrivateAchievement')
assert all(set(json.loads(v))=={'email','name','school','udise','mobile','role','year','std','stream','medium','div'} for v in master)
assert all('Private' not in str(v) and 'certificate' not in str(v) for v in master)
logout()
before=len(requests)
p.evaluate("""()=>{accessToken='mock';googleUser={sub:'admin',email:ADMIN_EMAIL,email_verified:true};profileReady=true;PrivateProfile.mount()}""")
assert len(requests)==before and not root.is_visible()
p.evaluate("""()=>{accessToken=null;googleUser={email:'demo@example.invalid'};profileReady=true;PrivateProfile.mount()}""")
assert len(requests)==before and not root.is_visible()
print('Roles, sections, profile persistence, access checks OK')
print('Errors:',errors)
assert not errors
browser.close()
pw.stop()
