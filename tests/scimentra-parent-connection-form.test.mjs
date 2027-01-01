import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../scimentra-parent-tutor.js',import.meta.url),'utf8');
const key='AQ.'+'synthetic_key-09_'.repeat(45);
function element(){
 const children=new Map(),attributes=new Map();
 return {hidden:false,disabled:false,readOnly:false,value:'',textContent:'',checked:false,open:false,attributes,
  append(){},before(){},setAttribute:(k,v)=>attributes.set(k,v),removeAttribute:k=>attributes.delete(k),focus(){this.focused=true;},
  querySelector(selector){if(!children.has(selector))children.set(selector,element());return children.get(selector);},
 };
}
async function form({connect=async()=>Response.json({connected:true,provider:'gemini'}),reauthenticate,authTime=new Date().toISOString()}={}){
 const root=element(),details=element(),requests=[],storage=new Map();let meta={tutorAvailable:true,tutorConnected:false,connected:false},onAuth;
 const el=name=>root.querySelector('[data-parent="'+name+'"]');
 const user={getIdToken:async()=> 'synthetic-parent-token',getIdTokenResult:async()=>({authTime}),reauthenticateWithPopup:reauthenticate};
 const auth={currentUser:user,setPersistence:async()=>{},signOut:async()=>{},onAuthStateChanged(callback){onAuth=callback;queueMicrotask(()=>callback(user));return ()=>{};}};
 const sandbox={URL,AbortSignal,queueMicrotask,document:{createElement:element},sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  SciMentraMentorContract:{key:()=> 'sample-chapter'},SciMentraLessonPlayer:{},SciMentraPersonalPlayer:{icon(){}},
  SciMentraMentorConfig:{endpoint:'https://mentor.test/',teacherFirebase:{projectId:'sample-parent-project'}},
  firebase:{apps:[{name:'scimentraParent',auth:()=>auth}],auth:{Auth:{Persistence:{NONE:'none'}},GoogleAuthProvider:class{setCustomParameters(){}}}},
  fetch:async(url,options)=>{
   requests.push({url,options});
   if(url.endsWith('/connection-status'))return Response.json({authReady:true,firebase:{projectId:'sample-parent-project'}});
   if(url.endsWith('/tutor/connect')){const response=await connect(url,options);if(response.ok)meta={tutorAvailable:true,tutorConnected:true,connected:true};return response;}
   if(url.endsWith('/parent/connection'))return Response.json(meta);
   throw Error('Unexpected request');
  },
 };
 runInNewContext(source,sandbox);
 const player={helpBody:element(),help:element(),options:element()};
 const tutor=sandbox.SciMentraParentTutor.mount({q:name=>name==='connection'?root:details,player,live:{},context:{},headings:['Constants'],onChange(){}});
 await new Promise(setImmediate);el('key').value=key;el('consent').checked=true;el('save').textContent='Connect Gemini';el('result').hidden=true;
 return {el,details,requests,storage,root,tutor,signOut:async()=>{auth.currentUser=null;await onAuth(null);},submit:()=>el('fields').onsubmit({preventDefault(){}})};
}
test('a pasted authorization key stays masked and intact while connecting, then clears only after save',async()=>{
 let finish;const f=await form({connect:()=>new Promise(resolve=>{finish=resolve;})});
 const pending=f.submit();await new Promise(setImmediate);
 assert.equal(f.el('key').value,key);assert.equal(f.el('key').readOnly,true);assert.equal(f.el('save').disabled,true);
 assert.equal(f.el('save').textContent,'Connecting Gemini…');assert.equal(f.el('result').hidden,false);assert.match(f.el('result').textContent,/Checking/);assert.equal(f.details.open,true);
 const calls=f.requests.filter(r=>r.url.endsWith('/tutor/connect'));assert.equal(calls.length,1);assert.equal(JSON.parse(calls[0].options.body).apiKey,key);
 assert.equal(f.submit(),undefined);assert.equal(f.requests.filter(r=>r.url.endsWith('/tutor/connect')).length,1);
 finish(Response.json({connected:true,provider:'gemini'}));await pending;
 assert.equal(f.el('key').value,'');assert.equal(f.el('key').readOnly,false);assert.equal(f.el('save').disabled,false);
 assert.equal(f.el('fields').hidden,true);assert.equal(f.el('start').hidden,false);assert.match(f.el('state').textContent,/Gemini connected/);assert.equal(f.storage.size,0);
 assert.match(f.root.innerHTML,/type="password" maxlength="1600"/);
});
test('rejected, timed-out, offline and unreadable connections retain the key and show an inline retry message',async()=>{
 for(const connect of [
  async()=>Response.json({message:'The parent’s Gemini quota or rate limit was reached.'},{status:429}),
  async()=>{throw Object.assign(Error('synthetic timeout'),{name:'TimeoutError'});},
  async()=>{throw TypeError('offline');},
  async()=>new Response('incomplete',{status:502}),
 ]){
  const f=await form({connect});await f.submit();
  assert.equal(f.el('key').value,key);assert.equal(f.el('key').readOnly,false);assert.equal(f.el('save').disabled,false);
  assert.equal(f.el('result').hidden,false);assert.equal(f.el('result').attributes.get('role'),'alert');assert.equal(f.details.open,true);
  assert.match(f.el('result').textContent,/quota|timed out|internet connection|incomplete response/);assert.ok(!f.el('result').textContent.includes(key));assert.equal(f.storage.size,0);
 }
});
test('local validation and cancelled reauthentication never erase the entered key or call Gemini',async()=>{
 const invalid=await form();invalid.el('key').value='not a key';await invalid.submit();
 assert.equal(invalid.el('key').value,'not a key');assert.equal(invalid.el('key').attributes.get('aria-invalid'),'true');assert.equal(invalid.requests.filter(r=>r.url.endsWith('/tutor/connect')).length,0);
 const noConsent=await form();noConsent.el('consent').checked=false;await noConsent.submit();assert.equal(noConsent.el('key').value,key);assert.match(noConsent.el('result').textContent,/authorise/);
 const oldSignIn=await form({authTime:'2020-01-01T00:00:00Z',reauthenticate:async()=>{throw Error('Sign-in cancelled.');}});await oldSignIn.submit();
 assert.equal(oldSignIn.el('key').value,key);assert.match(oldSignIn.el('result').textContent,/Sign-in cancelled/);assert.equal(oldSignIn.requests.filter(r=>r.url.endsWith('/tutor/connect')).length,0);
});
test('a failed connection can be retried without pasting again; sign-out and close clear unsaved keys',async()=>{
 let count=0;const f=await form({connect:async()=>++count===1?Response.json({message:'Retry this connection.'},{status:503}):Response.json({connected:true,provider:'gemini'})});
 await f.submit();assert.equal(f.el('key').value,key);await f.submit();assert.equal(count,2);assert.equal(f.el('key').value,'');
 const signedOut=await form();await signedOut.signOut();assert.equal(signedOut.el('key').value,'');assert.equal(signedOut.el('result').hidden,true);
 const closed=await form();closed.tutor.destroy();assert.equal(closed.el('key').value,'');
});
