const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync('apps-script/TeacherAccount.gs','utf8');
const rows=[['Email',,,,,,,,,,,'Status'],['a@example.invalid',,,,,,,,,,,'Active'],['b@example.invalid',,,,,,,,,,,'Active']];
const props=new Map(),now=Date.now()/1000;
let token={email:'A@example.invalid',iss:'https://accounts.google.com',sub:'a',aud:src.match(/client='([^']+)/)[1],email_verified:true,iat:now,exp:now+3600};
const sheet={getRange:(i,j)=>i==='A1'?{getValue:()=>'Email'}:i==='L1'?{getValue:()=>'Status'}:({getValue:()=>rows[i-1][j-1],setValue:v=>rows[i-1][j-1]=v}),getDataRange:()=>({getValues:()=>rows}),deleteRow:i=>rows.splice(i-1,1)};
let ctx={UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(token)})},Utilities:{base64DecodeWebSafe:t=>Buffer.from(t,'base64url'),newBlob:b=>({getDataAsString:()=>String(b)})},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},PropertiesService:{getScriptProperties:()=>({getKeys:()=>[...props.keys()],getProperty:k=>props.get(k),setProperty:(k,v)=>props.set(k,v),deleteProperty:k=>props.delete(k)})},SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush(){}}};
vm.runInNewContext(src,ctx);
function payload(mode){
 const nonce=mode+'.'+require('crypto').randomUUID();
 return {nonce,mode,credential:'mock.'+Buffer.from(JSON.stringify({nonce})).toString('base64url')+'.mock',sub:'a',email:token.email};
}
let b=payload('inactive');
assert.throws(()=>ctx.accountChange_({...b,email:'b@example.invalid'}));
assert.throws(()=>ctx.accountChange_({...b,mode:'delete'}));
ctx.accountChange_(b);assert.equal(rows[1][11],'Inactive');
assert.throws(()=>ctx.accountChange_(b));
ctx.accountChange_(payload('active'));assert.equal(rows[1][11],'Active');
rows[1][11]='Suspended';ctx.accountChange_(payload('active'));assert.equal(rows[1][11],'Suspended');
ctx.accountChange_(payload('delete'));assert.equal(rows.length,2);assert.equal(rows[1][0],'b@example.invalid');
console.log('Mock bound script account isolation, status, replay, suspended and deletion PASS');
