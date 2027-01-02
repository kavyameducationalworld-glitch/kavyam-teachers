// Kavyam Teachers Portal — trusted-browser quick unlock. Google remains the authority.
// No new scopes, no server, no refresh tokens.
const TeacherPin = (() => {
  'use strict';
  const byId = id => document.getElementById(id);
  const googleButton = byId('teacherGoogle');
  const status = byId('loginStatusMsg');
  const box = document.createElement('div');
  box.id = 'ktPin';
  googleButton.before(box);
  const style = document.createElement('style');
  style.textContent = `
    #ktPin:not(:empty){width:100%;max-width:370px;margin:0 0 16px;padding:18px;
      box-sizing:border-box;border-radius:22px;border:1px solid #818cf899;
      background:linear-gradient(135deg,#34398eaa,#141e52ee);color:white;text-align:left}
    #ktPin h2{font-size:19px;line-height:1.6;font-weight:800;color:#ffdf87;margin:0}
    #ktPin p,#ktPin label{display:block;margin:6px 0 8px;font-size:14px;line-height:1.65;color:#e0e7ff}
    #ktPin input{display:block;box-sizing:border-box;width:100%;border:1px solid #a5b4fc;
      margin-top:4px;border-radius:12px;background:#11183e;color:white;font:22px/1.3 monospace;
      padding:10px 0;text-align:center;letter-spacing:.38em;text-indent:.38em}
    #ktPin button{display:block;font-size:15px;font-weight:700;padding:11px 6px;width:100%;
      margin-top:6px;min-height:44px;border-radius:12px;cursor:pointer;background:transparent;
      border:0;color:#e0e7ff;text-decoration:underline;text-underline-offset:4px}
    #ktPin button.primary{background:linear-gradient(115deg,#5eead4,#7dd3fc);color:#101842;
      text-decoration:none;margin-top:14px}
    #ktPin :focus-visible{outline:3px solid #fbbf24;outline-offset:3px}
    #ktPin :disabled{opacity:.6;cursor:wait}
    #ktPin [role=alert]{font-size:14px;color:#ffdf87;line-height:1.6;overflow-wrap:anywhere}
    #teacherGoogle[hidden]{display:none!important}
  `;
  document.head.append(style);
  // One trusted teacher per browser profile. No cleartext PIN, email or bearer token stored.
  const enc = new TextEncoder(), dec = new TextDecoder();
  const random = n => crypto.getRandomValues(new Uint8Array(n));
  const id = () => Array.from(random(16),v=>v.toString(16).padStart(2,'0')).join('');
  let db, current = null, epoch = 0, activeId = null;
  // Only random enrollment IDs cross tabs, never credentials or profile fields.
  let channel;
  try {
    if (window.BroadcastChannel) {
      channel=new BroadcastChannel('kavyam-teacher-signout');
      channel.onmessage=({data})=>{
        if (!data) return;
        if (activeId===data) logoutUser(true);
        else if (!accessToken && current?.id===data) home('બીજી ટૅબમાં સેશન બદલાયું છે.');
      };
    }
  } catch {}
  const maxAttempts = 5;
  const usable = s => s?.token && s.expiry > Date.now()+60000;
  const statusText = msg => { status.textContent = msg || ''; };
  function openVault() {
    return new Promise((resolve,reject) => {
      const timeout=setTimeout(()=>reject(Error('Storage timeout')),5000);
      const req = indexedDB.open('kavyam-teachers-quick-v1',1);
      req.onupgradeneeded = () => req.result.createObjectStore('vault');
      req.onsuccess = () => {clearTimeout(timeout);resolve(req.result)};
      req.onerror = req.onblocked = () => reject(Error('Storage unavailable'));
    });
  }
  // Serialize changes, including the attempt counter across tabs.
  function record(edit) {
    return new Promise((resolve,reject) => {
      const tx = db.transaction('vault', edit ? 'readwrite' : 'readonly');
      const store = tx.objectStore('vault'), req = store.get('teacher');
      let value, error;
      req.onsuccess = () => {
        try {
          value = req.result || null;
          if (edit) { value = edit(value); store.put(value,'teacher'); }
        } catch (e) { error=e; tx.abort(); }
      };
      tx.oncomplete = () => resolve(value);
      tx.onabort = () => reject(error || tx.error);
    });
  }
  function update(v, edit) {
    return record(old => {
      if (old?.rev !== v?.rev) throw Error('Changed in another tab');
      return {...edit(old), rev:id()};
    });
  }
  async function derive(pin,v) {
    const material = await crypto.subtle.sign('HMAC',v.device,enc.encode(pin));
    const base = await crypto.subtle.importKey('raw',material,'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:v.salt,iterations:600000,hash:'SHA-256'},
      base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function seal(key, data, purpose) {
    const iv=random(12);
    const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(purpose)},
      key,enc.encode(JSON.stringify(data)));
    return {iv,bytes};
  }
  async function read(key, sealed, purpose) {
    const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:sealed.iv,
      additionalData:enc.encode(purpose)},key,sealed.bytes);
    return JSON.parse(dec.decode(bytes));
  }
  const owner = async sub => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
    enc.encode('kavyam-teacher:'+sub)))).join('.');
  async function profile(token) {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo',{
      headers:{Authorization:'Bearer '+token},cache:'no-store'});
    if(!response.ok) throw Error('Google session unavailable');
    const u=await response.json();
    if(!u.sub || !u.email || u.email_verified!==true) throw Error('Verify Google account');
    return u;
  }
  function clear(hideGoogle=false) {
    box.replaceChildren(); statusText('');
    googleButton.hidden=hideGoogle; googleButton.disabled=false;
  }
  function busy(value) {
    googleButton.disabled=value;
    box.querySelectorAll('input,button').forEach(el=>el.disabled=value);
  }
  function panel(title,description) {
    clear(true);
    box.innerHTML='<h2></h2><p></p><form autocomplete="off"><div role="alert"></div></form>';
    box.querySelector('h2').textContent=title;
    box.querySelector('p').textContent=description;
    return box.querySelector('form');
  }
  function warn(message) {
    const area=box.querySelector('[role=alert]');
    if(area) area.textContent=message; else statusText(message);
  }
  function field(form,label) {
    const wrap=document.createElement('label');
    wrap.textContent=label;
    const input=document.createElement('input');
    Object.assign(input,{type:'password',inputMode:'numeric',maxLength:4,required:true,
      pattern:'[0-9]{4}',autocomplete:'off',title:'૪ અંકનો PIN લખો'});
    wrap.append(input); form.insertBefore(wrap,form.querySelector('[role=alert]'));
    return input;
  }
  function button(form,label,fn) {
    const b=document.createElement('button');
    b.textContent=label;
    if(fn) { b.type='button'; b.onclick=fn; }
    else { b.type='submit'; b.className='primary'; }
    form.append(b);
  }
  function onSubmit(form,action) {
    form.onsubmit=async e=>{
      e.preventDefault();
      if(!form.isConnected || form.querySelector('button').disabled) return;
      busy(true); warn('');
      try { await action(); }
      catch { await home('પ્રક્રિયા પૂરી થઈ નથી. ફરી Googleથી લૉગિન કરો.'); }
      finally { if(form.isConnected) busy(false); }
    };
  }
  function loginScreen(message) {
    clear();
    if(current) {
      const blocked=current.tries>=maxAttempts;
      const form=panel(blocked?'PIN લૉક છે':'PINથી લૉગિન',
        blocked?'પાંચ પ્રયત્ન થયા. નવો PIN સેટ કરવા એ જ Google ખાતું ચકાસો.':
        'આ બ્રાઉઝર માટે સેટ કરેલો 4 અંકનો PIN લખો. સેશન પૂરું થયું હોય તો Google સાથે ફરી જોડાવું પડશે.');
      googleButton.hidden=false;
      if(!blocked) {
        const input=field(form,'તમારો PIN');
        button(form,'લૉગિન કરો');
        onSubmit(form,async()=>{
          const pin=input.value; input.value='';
          if(!/^[0-9]{4}$/.test(pin)) return warn('4 અંકનો PIN લખો.');
          await unlock(pin,epoch);
        });
      }
      button(form,'PIN ભૂલી ગયા? · Forgot PIN',()=>authorize('reset'));
      if(message) warn(message);
    } else statusText(message);
  }
  async function home(message) {
    const turn=++epoch;
    clear(); busy(true);
    try { current=db ? await record() : null; }
    catch { db=null; current=null; }
    if(turn===epoch) loginScreen(message);
  }
  async function enter(s,u,turn,quickId=null) {
    if(turn!==epoch) return;
    if(!usable(s)) return home('Google સેશન પૂરું થયું. ફરીથી લૉગિન કરો.');
    clear(); busy(true);
    accessToken=s.token; googleUser=u; adminExpires=s.expiry;
    if(quickId && isAdminUser()) { accessToken=googleUser=null; adminExpires=0; return home(); }
    activeId=quickId;
    document.querySelectorAll('[data-pin-lock]').forEach(el=>el.hidden=!quickId || !current?.session || current.tries>=maxAttempts);
    ++epoch;
    try { await enterApp(); }
    catch { logoutUser(); }
  }
  async function saveAndEnter(v,key,s,u,turn) {
    if(turn!==epoch || !usable(s)) return home('ફરીથી Google ખાતું ચકાસો.');
    const session=await seal(key,s,'session:'+v.id);
    if(turn!==epoch) return;
    current=await update(v,old=>({...old,tries:0,session}));
    await enter(s,u,turn,current.id);
  }
  function setup(s,u,v,turn,reset) {
    const form=panel(reset?'નવો PIN સેટ કરો':'ઝડપી લૉગિન સેટ કરો',
      'ફક્ત તમારા અંગત મોબાઇલ કે કમ્પ્યુટર પર PIN સેટ કરો. સહિયારા ઉપકરણ પર આ પગલું છોડો.');
    const a=field(form,'નવો PIN (4 અંક)'), b=field(form,'PIN ફરી લખો');
    button(form,'PIN સેવ કરો');
    button(form,reset?'રદ કરો':'હમણાં રહેવા દો',()=>reset?home():enter(s,u,turn));
    onSubmit(form,async()=>{
      if(a.value!==b.value) { b.value=''; warn('બંને PIN સરખા હોવા જોઈએ.'); return; }
      if(!/^[0-9]{4}$/.test(a.value) || /^(.)\1{3}$/.test(a.value) ||
        '0123456789012345 987654321098765'.includes(a.value)){
        warn('સરખા કે સળંગ અંકને બદલે બીજો PIN પસંદ કરો.'); return;
      }
      const pin=a.value; a.value=b.value='';
      const next={id:id(),owner:await owner(u.sub),salt:random(16),tries:0,
        device:await crypto.subtle.generateKey({name:'HMAC',hash:'SHA-256'},false,['sign'])};
      const key=await derive(pin,next);
      next.identity=await seal(key,u.sub,'account:'+next.id);
      next.session=await seal(key,s,'session:'+next.id);
      if(turn!==epoch || !usable(s)) return home('ફરીથી Google ખાતું ચકાસો.');
      current=await update(v,()=>next);
      if(reset) channel?.postMessage(v.id);
      return enter(s,u,turn,current.id);
    });
  }
  function reconnect(v,key,sub,turn) {
    const form=panel('PIN ચકાસાયો','Drive સાથે ફરી જોડાવા માટે Google ચાલુ રાખો.');
    button(form,'Google સાથે ચાલુ રાખો');
    form.onsubmit=e=>{e.preventDefault(); if(turn===epoch) authorize('renew',{v,key,sub});};
    button(form,'પાછા જાઓ',()=>home());
  }
  async function unlock(pin,turn) {
    const v=await update(current,old=>{
      if(old.tries>=maxAttempts) throw Error('Locked');
      return {...old,tries:old.tries+1};
    });
    const key=await derive(pin,v);
    let sub;
    try { sub=await read(key,v.identity,'account:'+v.id); }
    catch {
      if(turn===epoch) return home(v.tries>=maxAttempts?'PIN લૉક છે.':'ખોટો PIN. બાકી પ્રયત્નો '+(maxAttempts-v.tries));
      return;
    }
    if(turn!==epoch || await owner(sub)!==v.owner) return home();
    current=await update(v,old=>({...old,tries:0}));
    const verified=current;
    if(turn!==epoch) return;
    if(verified.session) {
      try {
        const s=await read(key,verified.session,'session:'+verified.id);
        if(usable(s)) {
          const u=await profile(s.token);
          if(u.sub===sub && (await record())?.rev===verified.rev) return enter(s,u,turn,verified.id);
        }
      } catch { /* Reconnect below without loading any cached student data. */ }
    }
    if(turn===epoch) reconnect(verified,key,sub,turn);
  }
  function authorize(mode,renew) {
    if(accessToken || (mode==='login' && googleButton.disabled)) return;
    if(!window.google?.accounts?.oauth2) {
      warn('Google હજી લોડ થઈ રહ્યું છે. થોડી વાર પછી ફરી પ્રયત્ન કરો.'); return;
    }
    const turn=++epoch, v=current;
    clear(); busy(true); statusText('Google ખાતું ચકાસી રહ્યા છીએ…');
    const fail=(message)=>turn===epoch && home(message);
    const cancelled=()=>fail('Google લૉગિન પૂર્ણ થયું નથી. ફરી પ્રયત્ન કરો.');
    const callback=async resp=>{
      if(turn!==epoch) return;
      if(resp.error || !resp.access_token) return cancelled();
      try {
        const s={token:resp.access_token,expiry:Date.now()+Number(resp.expires_in)*1000};
        const u=await profile(s.token), subject=db?await owner(u.sub):null;
        if(turn!==epoch) return;
        if(mode==='reset' || mode==='renew') {
          if(!v || v.owner!==subject || (await record())?.rev!==v.rev)
            return fail('આ PIN સાથે જોડાયેલું મૂળ Google ખાતું પસંદ કરો.');
        }
        if(turn!==epoch) return;
        // Reuse the portal's existing, verified admin check before offering a PIN.
        googleUser=u;
        const admin=isAdminUser();
        googleUser=null;
        if(admin) return mode==='login'?enter(s,u,turn):fail('Admin માટે Google લૉગિન વાપરો.');
        if(resp.scope && !resp.scope.split(/\s+/).includes('https://www.googleapis.com/auth/drive.appdata'))
          return fail('Drive સાથે સિંક કરવા Googleની Drive પરવાનગી આપો.');
        if(mode==='reset') return setup(s,u,v,turn,true);
        if(mode==='renew') {
          if(renew.sub!==u.sub || renew.v.rev!==v.rev) return cancelled();
          return await saveAndEnter(v,renew.key,s,u,turn);
        }
        if(!db || v) return enter(s,u,turn,v && v.owner===subject?v.id:null);
        setup(s,u,null,turn,false);
      } catch { cancelled(); }
    };
    try {
      const client=google.accounts.oauth2.initTokenClient({
        client_id:CLIENT_ID, scope:SCOPES, include_granted_scopes:false,
        ...(renew?{hint:renew.sub}:{}), callback, error_callback:cancelled
      });
      client.requestAccessToken({prompt:renew?'':'select_account'});
    } catch { cancelled(); }
  }
  async function signedOut(remote=false) {
    const was=activeId; activeId=null;
    ++epoch; clear(); busy(true);
    try {
      if(db && was && !remote) {
        await record(v=>v?.id===was?{...v,session:null,rev:id()}:v);
        channel?.postMessage(was);
      }
    } catch {
      db=null;
      return home('સેશન દૂર કરવાની ખાતરી થઈ નથી. આ બ્રાઉઝરમાં Google ખાતાની પરવાનગી તપાસો.');
    }
    await home();
  }
  async function boot() {
    busy(true);
    try { localStorage.removeItem(AUTH_CACHE_KEY); } catch {}
    try { if(window.isSecureContext && window.crypto?.subtle) db=await openVault(); }
    catch { db=null; }
    await home();
  }
  // The vault does not depend on external fonts, images or the Google SDK loading.
  busy(true);
  window.addEventListener('DOMContentLoaded',boot,{once:true});
  function lock() {
    if(!activeId || !accessToken) return;
    if(!confirm('સેવ ન કરેલા ફેરફારો ગુમાઈ શકે છે. પોર્ટલ લૉક કરવું છે?')) return;
    channel?.postMessage(activeId);
    logoutUser(true);
  }
  async function verifyAccount(pin,user){
    if(!db||!activeId||current?.id!==activeId||!user||user!==googleUser)
      throw Error('પહેલાં તમારા અંગત ઉપકરણ પર Google લૉગિન સાથે PIN સેટ કરો.');
    if(!/^[0-9]{4}$/.test(pin))throw Error('4 અંકનો PIN લખો.');
    const turn=epoch;
    const v=await update(current,old=>{
      if(old.tries>=maxAttempts)throw Error('PIN લૉક છે. ફરી Google લૉગિન કરો.');
      return {...old,tries:old.tries+1};
    });
    if(user!==googleUser||turn!==epoch)throw Error('ફરી લૉગિન કરો.');
    current=v;
    let sub;
    try{sub=await read(await derive(pin,v),v.identity,'account:'+v.id)}catch{}
    if(user!==googleUser||turn!==epoch)throw Error('ફરી લૉગિન કરો.');
    if(sub!==user.sub){
      if(v.tries>=maxAttempts)logoutUser();
      throw Error('ખોટો PIN. બાકી પ્રયત્નો '+(maxAttempts-v.tries));
    }
    const clean=await update(v,old=>({...old,tries:0}));
    if(user!==googleUser||turn!==epoch)throw Error('ફરી લૉગિન કરો.');
    current=clean;
  }
  async function forgetAccount(user){
    if(!activeId||user!==googleUser||!user?.sub)throw Error('ફરી લૉગિન કરો.');
    const was=activeId, expected=await owner(user.sub);
    if(user!==googleUser)throw Error('ફરી લૉગિન કરો.');
    await record(v=>v?.id===was&&v.owner===expected?null:v);
    channel?.postMessage(was);
  }
  return {verifyAccount,forgetAccount,lock,googleLogin:()=>authorize('login'),signedOut};
})();
