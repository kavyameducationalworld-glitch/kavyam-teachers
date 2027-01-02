// No shared portal state, public links or browser storage. All requests use the
// session that opened this profile, including after an awaited file read.
function privateDrive(user,token,signal) {
  const filename='teacher-private-v1.json';
  const files='/drive/v3/files';
  const owner=user.sub;
  let id='',etag='',revision='';
  function guard(){
    if(signal.aborted||user!==googleUser||token!==accessToken||!profileReady||
       !owner||user.email_verified!==true||isAdminUser()||window!==top)
      throw Error('ખાતું ફરી ખોલો.');
  }
  async function request(path,options={}){
    guard();
    if(options.method&&window.AccountSettings){await AccountSettings.checkWrite(user);guard();}
    const res=await fetch('https://www.googleapis.com'+path,{
      ...options,signal,cache:'no-store',redirect:'error',
      headers:{...options.headers,Authorization:'Bearer '+token}
    });
    guard();
    if(!res.ok)throw Error(res.status===412?'બીજી ટૅબમાં ફેરફાર થયો છે. ફરી લોડ કરો.':'Drive સાથે જોડાણ અથવા પરવાનગી તપાસો.');
    return res;
  }
  async function find(){
    const query=encodeURIComponent("name='"+filename+"' and trashed=false");
    const list=await (await request(files+'?spaces=appDataFolder&fields=nextPageToken,files(id)&q='+query)).json();
    if(!Array.isArray(list.files)||list.files.length>1||list.nextPageToken)throw Error('પ્રોફાઇલ ફાઇલની ઓળખ તપાસો.');
    if(!list.files.length)return '';
    if(!list.files[0].id)throw Error('ફાઇલ મળી નથી.');
    return list.files[0].id;
  }
  const path=id=>files+'/'+encodeURIComponent(id);
  async function read(){
    const response=await request(path(id)+'?alt=media');
    const data=await response.json();
    if(data.owner!==owner||data.schema!==1||!data.revision)throw Error('પ્રોફાઇલનું બંધારણ તપાસો.');
    return {data,tag:response.headers.get('etag')};
  }
  async function load(){
    id=await find();
    if(!id)return null;
    const {data,tag}=await read();
    revision=data.revision;
    etag=tag;
    if(!data.records)throw Error('માહિતી મળી નથી.');
    return data.records;
  }
  async function create(name,body,properties={}){
    const boundary='part_'+crypto.randomUUID();
    const meta={name,parents:['appDataFolder'],mimeType:body.type,appProperties:properties};
    const part=type=>'--'+boundary+'\r\nContent-Type: '+type+'\r\n\r\n';
    const res=await request('/upload'+files+'?uploadType=multipart&fields=id',{
      method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},
      body:new Blob([part('application/json'),JSON.stringify(meta),'\r\n',part(body.type),body,'\r\n--'+boundary+'--'])
    });
    const created=await res.json();
    if(!created.id)throw Error('સેવની ખાતરી થઈ નથી.');
    return created.id;
  }
  async function save(records){
    if((await find())!==id)throw Error('ફાઇલ બદલાઈ છે. ફરી લોડ કરો.');
    const next=crypto.randomUUID();
    const body=new Blob([JSON.stringify({schema:1,owner,revision:next,records})],{type:'application/json'});
    if(id){
      const latest=await read();
      if(latest.data.revision!==revision)throw Error('માહિતી બદલાઈ છે. ફરી લોડ કરો.');
      await request('/upload'+path(id)+'?uploadType=media',{
        method:'PATCH',headers:{'Content-Type':body.type,...(etag?{'If-Match':etag}:{})},body
      });
    }else id=await create(filename,body);
    const check=await read();
    if(check.data.revision!==next)throw Error('સેવની ખાતરી થઈ નથી. ફરી લોડ કરો.');
    etag=check.tag;
    revision=next;
  }
  // Check our own tag before using a referenced ID, especially before DELETE.
  async function certificate(ref,remove=false){
    const url=path(ref.id);
    const meta=await (await request(url+'?fields=appProperties,mimeType,size')).json();
    if(meta.appProperties?.certificate!==ref.key||!ref.key||meta.mimeType!==ref.type||
      !Number(meta.size)||Number(meta.size)>5242880)throw Error('પ્રમાણપત્રની ઓળખ તપાસો.');
    if(remove)return request(url,{method:'DELETE'});
    const blob=await (await request(url+'?alt=media')).blob();
    guard();
    await validateCertificate(blob,ref.name);
    return blob;
  }
  async function upload(file){
    await validateCertificate(file,file.name);
    const key=crypto.randomUUID();
    const fileId=await create('certificate-'+key,file,{certificate:key});
    return {id:fileId,key,name:file.name,type:file.type};
  }
  async function discardUnused(refs){
    try{
      if(!id || await find()!==id)return;
      const {data}=await read();
      if(data.revision!==revision)return;
      const used=new Set(data.records.awards.map(row=>row.certificate?.id));
      for(const ref of refs)if(!used.has(ref.id))await certificate(ref,true);
    }catch{
      // Offline or changed session. Do not risk deleting a referenced file.
    }
  }
  return {load,save,upload,certificate,discardUnused};
}

async function validateCertificate(file,name){
  if(!file.size||file.size>5*1024*1024)throw Error('પ્રમાણપત્ર 5 MB સુધીનું હોવું જોઈએ.');
  const ext=name.split('.').pop().toLowerCase();
  const format=new Map([['pdf',['application/pdf','255044462d']],['png',['image/png','89504e470d0a1a0a']],
    ['jpg',['image/jpeg','ffd8ff']],['jpeg',['image/jpeg','ffd8ff']]]).get(ext);
  const bytes=new Uint8Array(await file.slice(0,8).arrayBuffer());
  const magic=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
  if(!format||!name.includes('.')||file.type!==format[0]||!magic.startsWith(format[1]))
    throw Error('માન્ય PDF, JPG, JPEG અથવા PNG પસંદ કરો.');
}
