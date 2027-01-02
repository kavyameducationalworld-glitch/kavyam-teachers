// Install in the bound Kavyam_Teachers_Master project. Rename existing doGet/doPost
// to portalGet_/portalPost_ before adding this file. Keep the original deployment URL.
function doGet(e){
  if(e.parameter.action==='accountCapabilities')return accountJson_({protocol:'teacher-account-v1'});
  return portalGet_(e);
}
function doPost(e){
  var body;
  try{body=JSON.parse(e.postData.contents)}catch(ignore){}
  if(!body||body.action!=='teacher-account-v1')return portalPost_(e);
  try{return accountJson_(accountChange_(body))}catch(ignore){return accountJson_({ok:false})}
}
function accountJson_(data){
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}
function accountChange_(b){
  var client='147713368727-75986i26di4hgelefeqqtanu5ccn7fje.apps.googleusercontent.com';
  if(!['inactive','active','delete'].includes(b.mode)||typeof b.credential!=='string'||
     !/^(active|inactive|delete)\.[a-f0-9-]{36}$/.test(b.nonce)||b.nonce.split('.')[0]!==b.mode)throw Error();
  var r=UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token='+encodeURIComponent(b.credential),
    {muteHttpExceptions:true,followRedirects:false});
  if(r.getResponseCode()!==200)throw Error();
  var token=JSON.parse(r.getContentText());
  var claims=JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b.credential.split('.')[1])).getDataAsString());
  var email=String(token.email||'').trim().toLowerCase(), now=Date.now()/1000;
  if(!['accounts.google.com','https://accounts.google.com'].includes(token.iss)||
    token.aud!==client||!token.sub||token.sub!==b.sub||!email||String(token.email_verified)!=='true'||
    email!==String(b.email).toLowerCase()||email==='kavyameducationalworld@gmail.com'||
    claims.nonce!==b.nonce||!(token.exp>now&&token.iat>now-300&&token.iat<=now+30))throw Error();
  var lock=LockService.getScriptLock();
  lock.waitLock(10000);
  try{
    var props=PropertiesService.getScriptProperties(), key='accountNonce.'+b.nonce;
    if(props.getProperty(key))throw Error();
    props.getKeys().filter(k=>k.startsWith('accountNonce.')&&Number(props.getProperty(k))<now).forEach(k=>props.deleteProperty(k));
    props.setProperty(key,String(now+600));
    var sheet=SpreadsheetApp.openById('YOUR_MASTER_SPREADSHEET_ID').getSheetByName('Teachers');
    if(sheet.getRange('A1').getValue()!=='Email'||sheet.getRange('L1').getValue()!=='Status')throw Error();
    var rows=sheet.getDataRange().getValues();
    for(var i=rows.length-1;i>0;i--){
      if(String(rows[i][0]).trim().toLowerCase()!==email)continue;
      if(b.mode==='delete')sheet.deleteRow(i+1);
      else if(b.mode==='inactive'&&rows[i][11]==='Active')sheet.getRange(i+1,12).setValue('Inactive');
      else if(b.mode==='active'&&rows[i][11]==='Inactive')sheet.getRange(i+1,12).setValue('Active');
    }
    SpreadsheetApp.flush();
    return {ok:true,nonce:b.nonce,mode:b.mode};
  }finally{lock.releaseLock()}
}
