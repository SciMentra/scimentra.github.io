import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../scimentra-textbook-tools.js',import.meta.url),'utf8');
const freeRules=readFileSync(new URL('../scimentra-free-chapters.js',import.meta.url),'utf8');
const context={className:'6th Class',board:'IIT & NEET Foundation',subject:'Biology NEET',chapter:'Nutrition in Plants'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));

class Element {
  constructor(tag){this.tag=tag;this.children=[];this.attributes={};this.events={};this.className='';this.value='';this.ownText='';
    this.classList={add:name=>{this.className+=' '+name;},remove:name=>{this.className=this.className.split(' ').filter(x=>x!==name).join(' ');}};}
  set textContent(text){this.ownText=String(text);this.children=[];}
  get textContent(){return this.ownText+this.children.map(child=>child.textContent).join(' ');}
  append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
  setAttribute(name,value){this.attributes[name]=value;}
  addEventListener(name,handler){this.events[name]=handler;}
  showModal(){this.open=true;}
  close(){this.open=false;}
  remove(){this.parent.children=this.parent.children.filter(child=>child!==this);}
  find(className){if(this.className.split(' ').includes(className))return this;for(const child of this.children){const found=child.find(className);if(found)return found;}}
}

function browser({mode='textbook',popupError=null,teacherToken=null,shared=null}={}){
  const body=new Element('body'),head=new Element('head'),requests=[],persistence=[],popups=[];
  const auth=shared?.auth||{
    currentUser:null,
    onAuthStateChanged(callback){queueMicrotask(()=>callback(this.currentUser));return ()=>{};},
    async setPersistence(value){persistence.push(value);},
    async signInWithPopup(provider){popups.push(provider);if(popupError)throw popupError;this.currentUser={uid:'google-user',getIdToken:async()=> 'google-reader-token'};return {user:this.currentUser};},
    async signOut(){this.currentUser=null;}
  };
  const storage=shared?.storage||new Map();
  const localStorage={getItem:k=>storage.has(k)?storage.get(k):null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)};
  // Sharing the mock auth and storage represents a Firebase LOCAL connection
  // restored in a new same-origin QR tab.
  if(shared){shared.auth=auth;shared.storage=storage;}
  class GoogleAuthProvider {setCustomParameters(value){this.parameters=value;}}
  const location=new URL('https://scimentra.github.io/scimentra-teacher-ai-tools.html?'+new URLSearchParams({...context,class:context.className}));
  const b={URL,URLSearchParams,AbortSignal,location,localStorage,
    document:{body,head,createElement:tag=>new Element(tag)},
    firebase:{apps:[{name:'scimentraTextbookReader',auth:()=>auth}],auth:{GoogleAuthProvider,Auth:{Persistence:{LOCAL:'local',SESSION:'session'}}}},
    SciMentraMentorConfig:{endpoint:'https://mentor.test/',teacherFirebase:{projectId:'reader-project'}},
    fetch:async(url,options)=>{requests.push({url,options});return Response.json(url.endsWith('/availability')?{mode}:{mode,missing:[],references:[{scope:{...context,subtopic:'Photosynthesis'},title:'SciMentra Biology VI',text:'Plants make food using light energy.'}]});},
    ...(teacherToken?{SciMentraGeminiConnection:{token:async()=>teacherToken}}:{})
  };
  b.window=b;
  runInNewContext(freeRules,b);runInNewContext(source,b);
  return {b,auth,body,requests,persistence,popups,get dialog(){return body.children.find(child=>child.tag==='dialog');}};
}

test('free chapter requires its own Google textbook sign-in, even with an existing teacher connection',async()=>{
  const p=browser({teacherToken:'existing-teacher-token'});
  const pending=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await tick();
  assert.equal(p.requests.length,0);
  assert.match(p.dialog.textContent,/Welcome to SciMentra/);
  assert.match(p.dialog.textContent,/Hello, Sir \/ Madam/);
  assert.match(p.dialog.textContent,/access this chapter from your SciMentra textbook/);
  assert.match(p.dialog.textContent,/Nutrition in Plants/);
  assert.doesNotMatch(p.dialog.textContent,/start using|uploaded textbook|Teacher textbook connection/);
  assert.equal(p.dialog.children.some(node=>node.tag==='input'),false);
  await p.dialog.find('sc-textbook-primary').onclick();await pending;
  assert.deepEqual(p.persistence,['local']);assert.equal(p.popups.length,1);
  assert.equal(p.popups[0].parameters.prompt,'select_account');
  assert.equal(p.dialog,undefined);
  const prompt=await p.b.SciMentraTextbookTools.prepare('Prepare board work.',{context,role:'teacher'});
  assert.match(prompt,/Plants make food/);
  assert.equal(p.requests[1].options.headers['X-Teacher-Token'],'existing-teacher-token');
  assert.equal(p.popups.length,1);
});

test('school login still asks for Google on first textbook use and preserves school authorization',async()=>{
  const p=browser();
  const pending=p.b.SciMentraTextbookTools.prepare('Prepare board work.',{context,role:'teacher',schoolToken:async()=> 'school-token',displayName:'Example Teacher Sir'});
  await tick();
  assert.equal(p.requests.length,0);
  assert.match(p.dialog.textContent,/Your school login is complete/);
  assert.match(p.dialog.textContent,/access your SciMentra textbook and chapter content/);
  assert.match(p.dialog.textContent,/Example Teacher Sir/);
  await p.dialog.find('sc-textbook-primary').onclick();await pending;
  assert.equal(p.requests[1].options.headers.Authorization,'Bearer school-token');
  await p.b.SciMentraTextbookTools.prepare('Make a revision sheet.',{context,role:'teacher',schoolToken:async()=> 'school-token'});
  assert.equal(p.popups.length,1);
});

test('a missing uploaded section does not skip the chapter sign-in, and fallback remains honestly labelled',async()=>{
  const p=browser({mode:'general'});
  const pending=p.b.SciMentraTextbookTools.prepare('Prepare board work.',{context,role:'teacher'});
  await tick();assert.ok(p.dialog);assert.equal(p.requests.length,0);
  await p.dialog.find('sc-textbook-primary').onclick();
  assert.match(await pending,/CONTENT SOURCE: General content/);
  assert.equal(p.requests.length,1);
});

test('cancel and Escape leave the chapter closed without requesting source text or opening an AI app',async()=>{
  const p=browser();
  let pending=p.b.SciMentraTextbookTools.openChatGPT('Board work.',{context,role:'teacher'});
  await tick();
  let cancelled=assert.rejects(pending,{cancelled:true});
  p.dialog.find('sc-textbook-return').onclick();await cancelled;
  assert.equal(p.requests.length,0);assert.equal(p.b.location.origin,'https://scimentra.github.io');
  pending=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher'});await tick();
  cancelled=assert.rejects(pending,{cancelled:true});
  let prevented=false;p.dialog.events.cancel({preventDefault(){prevented=true;}});await cancelled;
  assert.equal(prevented,true);assert.equal(p.dialog,undefined);
});

test('a blocked Google popup stays recoverable inside the branded dialog',async()=>{
  const p=browser({popupError:{code:'auth/popup-blocked',message:'Technical details'}});
  const pending=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher'});await tick();
  const button=p.dialog.find('sc-textbook-primary');await button.onclick();
  assert.equal(button.disabled,false);assert.equal(button.textContent,'Continue with Google');
  assert.match(p.dialog.find('sc-textbook-status').textContent,/Allow pop-ups for SciMentra/);
  assert.equal(p.requests.length,0);
  const cancelled=assert.rejects(pending,{cancelled:true});p.dialog.find('sc-textbook-dismiss').onclick();await cancelled;
});

test('concurrent tool requests share one Google dialog; signing out requires a fresh textbook connection',async()=>{
  const p=browser();
  const first=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher'});
  const second=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher'});
  await tick();assert.equal(p.body.children.filter(node=>node.tag==='dialog').length,1);
  await p.dialog.find('sc-textbook-primary').onclick();await Promise.all([first,second]);
  assert.equal(p.popups.length,1);
  await p.b.SciMentraTextbookTools.disconnect();
  const next=p.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher'});await tick();assert.ok(p.dialog);
  const cancelled=assert.rejects(next,{cancelled:true});p.dialog.find('sc-textbook-return').onclick();await cancelled;
});


const schoolUser=(authTime='2026-12-28T18:00:00Z',uid='school-one')=>({uid,getIdTokenResult:async()=>({authTime})});

test('free Google connection is local and reused in a different QR tab and chapter',async()=>{
  const shared={};const a=browser({shared});
  let pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await tick();await a.dialog.find('sc-textbook-primary').onclick();await pending;
  assert.deepEqual(a.persistence,['local']);assert.equal(a.popups.length,1);
  const b=browser({shared});await b.b.SciMentraTextbookTools.ensureAccess({context:{...context,chapter:'Nutrition in Animals'},role:'teacher',access:'complimentary'});
  assert.equal(b.dialog,undefined);assert.equal(a.popups.length,1);
});

test('free-to-school transition requires exactly one fresh Google sign-in, then free and school chapters reuse it',async()=>{
  const shared={};const a=browser({shared});
  let pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await tick();await a.dialog.find('sc-textbook-primary').onclick();await pending;
  const school=schoolUser();await a.b.SciMentraTextbookTools.beginSchoolSession(school);
  assert.equal(a.popups.length,1,'mark transition without an unsolicited popup');
  pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'school'});
  await tick();assert.match(a.dialog.textContent,/Your school login is complete/);assert.equal(a.auth.currentUser,null);
  await a.dialog.find('sc-textbook-primary').onclick();await pending;
  assert.equal(a.popups.length,2);
  const b=browser({shared});await b.b.SciMentraTextbookTools.beginSchoolSession(school);
  await b.b.SciMentraTextbookTools.ensureAccess({context:{...context,chapter:'Cell'},role:'teacher',access:'school'});
  await b.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await b.b.SciMentraTextbookTools.prepare('Quiz',{context,role:'teacher'});
  assert.equal(b.dialog,undefined);assert.equal(a.popups.length,2);
});

test('first free chapter after a newly verified school login asks for school Google connection once',async()=>{
  const shared={};const a=browser({shared});
  await a.b.SciMentraTextbookTools.beginSchoolSession(schoolUser());
  const pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await tick();assert.match(a.dialog.textContent,/Your school login is complete/);
  await a.dialog.find('sc-textbook-primary').onclick();await pending;
  await a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  assert.equal(a.popups.length,1);
});

test('same school session stays connected, cancelled new school sign-in does not falsely confirm, logout resets',async()=>{
  const shared={};const a=browser({shared});
  await a.b.SciMentraTextbookTools.beginSchoolSession(schoolUser());
  let pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'school'});
  await tick();await a.dialog.find('sc-textbook-primary').onclick();await pending;
  await a.b.SciMentraTextbookTools.beginSchoolSession(schoolUser());
  await a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'school'});
  assert.equal(a.popups.length,1);
  await a.b.SciMentraTextbookTools.beginSchoolSession(schoolUser('2026-12-28T18:10:00Z'));
  pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'school'});
  await tick();let cancelled=assert.rejects(pending,{cancelled:true});a.dialog.find('sc-textbook-return').onclick();await cancelled;
  pending=a.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'school'});
  await tick();assert.ok(a.dialog);await a.dialog.find('sc-textbook-primary').onclick();await pending;
  assert.equal(a.popups.length,2);
  await a.b.SciMentraTextbookTools.disconnect();assert.equal(a.auth.currentUser,null);
  const next=browser({shared});pending=next.b.SciMentraTextbookTools.ensureAccess({context,role:'teacher',access:'complimentary'});
  await tick();assert.match(next.dialog.textContent,/Welcome to SciMentra/);
  cancelled=assert.rejects(pending,{cancelled:true});next.dialog.find('sc-textbook-return').onclick();await cancelled;
});
