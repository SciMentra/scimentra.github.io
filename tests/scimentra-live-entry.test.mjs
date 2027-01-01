import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';

const context={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra'};
const headings=['Constants and Variables','Simple Equations'];
const stage={heading:'Let us begin',kind:'concept',board:'Constants and Variables',diagram:[],narration:'Hi, Ravi. What do you already know?',actions:[{narration:'Hi, Ravi. What do you already know?',lines:[0],diagram:[]}]};
function page({connected=true,activate,microphone,speech,role='student',realParent=false,savedTicket=false,failMount=false,deferOpen=false,topics=headings,selectInitial=true}={}){
 const {document}=parseHTML('<!doctype html><html><head></head><body></body></html>');
 const events=[],requests=[],paints=[];let ready=connected,parentOptions,micHandlers;
 const selectPrototype=Object.getPrototypeOf(document.createElement('select'));
 Object.defineProperty(selectPrototype,'value',{configurable:true,get(){return [...this.querySelectorAll('option')].find(o=>o.selected)?.value||this.querySelector('option')?.value||'';},set(value){for(const option of this.querySelectorAll('option'))option.selected=option.value===value;}});
 Object.defineProperty(selectPrototype,'selectedOptions',{configurable:true,get(){return [...this.querySelectorAll('option')].filter(o=>o.selected);}});
 const q=name=>document.querySelector('.tm-overlay [data-tm="'+name+'"]');
 class Voice{constructor(){this.enabled=false;this.buffers=new Map();}setRemote(fn){this.remote=fn;}stop(){}async close(){}async unlock(){}}
 const parent={get ready(){return ready;},get lessonReady(){return false;},update(){},stopPlayback(){},stopLiveSpeech(){},destroy(){},
  async authorize(){events.push('activate');if(activate)await activate();ready=true;parentOptions.onChange(true);return true;},
  async unlockLive(){events.push('unlock');},
  async requestInteraction(path,input){requests.push({path,...input});if(path!=='live')throw Error('Unexpected prepared-lesson request');return {live:true,id:'live-class',voiceId:'live-class',revision:input.action==='reply'?1:0,stage};},
  async speakLive(reply,at,options){events.push('speak');if(speech)await speech();options.onProgress({seconds:.5,duration:1});},prefetchLive:async()=>{},
 };
 const board={clear(){},stop(){},pages:()=>1,prepare:s=>events.push('board:'+s.heading),paintTargets:(...args)=>paints.push(args)};
 const sandbox={document,URL,AbortController,crypto:globalThis.crypto,console,Event:document.defaultView.Event,
  setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},
  SciMentraMentorContract:globalThis.SciMentraMentorContract,
  SciMentraLessonPlayer:{...globalThis.SciMentraLessonPlayer,AdultPilotVoice:Voice,ModalHistory:class{release(){}rearm(){}}},
  SciMentraMentorStorage:{Store:class{constructor(owner){this.owner=owner;}},Recorder:class{}},
  SciMentraGeminiConnection:{uid:()=> 'teacher-only',mount:()=>()=>{}},SciMentraChalkBoard:{create:()=>board},
  SciMentraLiveAudio:{LiveAudio:Voice},
  SciMentraExplanationPopup:{createFullscreen:()=>({active:false,destroy(){}}),mount:()=>({show(){},hide(){},destroy(){}})},
  SciMentraStudentInteraction:{Mic:class{async start(handlers){micHandlers=handlers;events.push('mic');if(microphone)await microphone();}stop(){}},isEcho:()=>false},
  SciMentraParentTutor:{mount:options=>{events.push('parent-mounted');parentOptions=options;return parent;}},
 };
 sandbox.window=sandbox;
 if(realParent){sandbox.AbortSignal=AbortSignal;sandbox.sessionStorage={getItem:()=>savedTicket?JSON.stringify({provider:'gemini',token:'a'.repeat(64),expires:Date.now()+60000,scope:{...context,subtopic:headings[0]},subtopics:headings}):null,setItem(){},removeItem(){}};sandbox.SciMentraMentorConfig={endpoint:'https://mentor.test/',teacherFirebase:{projectId:'parent-project'}};sandbox.fetch=async(url,options)=>{requests.push({url,options});return Response.json(url.endsWith('/library')?{lessons:[]}:{authReady:true,firebase:{projectId:'parent-project'}});};const auth={currentUser:null,setPersistence:async()=>{},onAuthStateChanged(callback){queueMicrotask(()=>callback(null));return ()=>{};},signOut:async()=>{}};sandbox.firebase={apps:[{name:'scimentraParent',auth:()=>auth}],auth:{Auth:{Persistence:{NONE:'none'}}}};}
 for(const name of ['scimentra-select.js','scimentra-explanation-popup.js','scimentra-personal-player.js','scimentra-live-tutor.js',...(realParent?['scimentra-parent-tutor.js']:[]),'scimentra-mentor-ui.js'])runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8'),sandbox);
 if(failMount)sandbox.SciMentraPersonalPlayer={...sandbox.SciMentraPersonalPlayer,mount(){throw Error('Mount failed');}};
 const open=()=>sandbox.SciMentraMentorUI.open(context,topics,'',{role,displayName:'Ravi'});if(!deferOpen){open();if(role==='student'&&selectInitial&&!q('topicValue').textContent.includes(topics[0]))q('topicOptions').children[0].onclick();}
 const visible=node=>{for(let n=node;n&&n.nodeType===1;n=n.parentElement)if(n.hidden||(n.tagName==='DETAILS'&&!n.open))return false;return node.isConnected;};
 return {q,document,open,visible,get visibleButtons(){return [...document.querySelectorAll('.tm-overlay button')].filter(visible).map(b=>b.getAttribute('aria-label')||b.textContent);},get nodes(){return [...document.querySelectorAll('*')];},events,requests,paints,parent,click:name=>q(name).onclick?.(),say:async text=>{micHandlers.onStart();await micHandlers.onText(text);},find:className=>document.querySelector('.'+className)};
}
test('the selected student scope has one visible Start button that opens live teaching directly',async()=>{
 const f=page();assert.equal(f.q('topicValue').textContent,headings[0]);assert.equal(f.q('play').getAttribute('aria-label'),'Start class');assert.equal(f.q('play').disabled,false);assert.equal(f.q('prepare').hidden,true);
 await f.click('play');assert.equal(f.requests.length,1);assert.equal(f.requests[0].path,'live');assert.equal(f.requests[0].action,'start');assert.equal(f.requests[0].subtopic,headings[0]);assert.equal(f.requests[0].name,'Ravi');
 assert.ok(f.events.includes('mic'));assert.ok(f.events.includes('speak'));assert.ok(f.paints.length>0);assert.equal(f.q('shell').hidden,false);assert.equal(f.q('prepare').hidden,true);assert.equal(f.q('status').textContent,'Listening for your answer…');
 assert.equal(f.find('tm-live-compose'),null);assert.equal(f.q('fullcaption').hidden,true);assert.equal(f.q('fullcaption').textContent,'');
 const buttons=f.find('tm-tutor-toolbar');assert.equal([...buttons.children].some(n=>/question|chat/i.test(n.getAttribute('aria-label')||'')),false);
 await f.say('I do not know.');
 assert.equal(f.requests.at(-1).action,'reply');assert.equal(f.requests.at(-1).heard,'I do not know.');assert.ok(f.requests.every(x=>x.path==='live'));
});
test('Start activates an already saved parent key before live/start and unlocks audio during the gesture',async()=>{
 const f=page({connected:false});await f.click('play');assert.deepEqual(f.events.filter(x=>x!=='parent-mounted').slice(0,2),['unlock','activate']);assert.equal(f.requests[0].action,'start');assert.equal(f.q('prepare').hidden,true);
});
test('missing authorisation shows a visible message and never starts generation',async()=>{
 const f=page({connected:false,activate:async()=>{throw Error('Confirm parent authorisation above.');}});await f.click('play');
 assert.equal(f.requests.length,0);assert.equal(f.q('connectionDetails').open,true);assert.equal(f.q('status').hidden,false);assert.match(f.q('status').textContent,/Confirm parent authorisation/);assert.equal(f.q('play').disabled,false);assert.equal(f.q('prepare').hidden,true);
});
test('a pending chapter activation cannot launch twice or start after the tutor closes',async()=>{
 let release;const f=page({connected:false,activate:()=>new Promise(resolve=>{release=resolve;})});const pending=f.click('play');await new Promise(setImmediate);
 await f.click('play');assert.equal(f.events.filter(x=>x==='activate').length,1);assert.equal(f.q('play').disabled,true);
 f.q('close').click();release();await pending;assert.equal(f.requests.length,0);
});
test('voice quota or microphone failure leaves a visible voice retry without a text box',async()=>{
 const quota=page({speech:async()=>{throw Object.assign(Error('Gemini voice quota reached.'),{status:429});}});await quota.click('play');assert.equal(quota.q('status').hidden,false);assert.match(quota.q('status').textContent,/voice quota/);assert.equal(quota.q('play').disabled,false);
 let attempts=0;const denied=page({microphone:async()=>{if(!attempts++)throw Object.assign(Error('Microphone access denied.'),{name:'NotAllowedError'});}});await denied.click('play');
 const retry=denied.nodes.find(n=>n.textContent==='Retry microphone');assert.ok(retry);assert.equal(retry.hidden,false);assert.equal(denied.requests.length,0);await retry.onclick();assert.equal(denied.requests[0].action,'start');assert.equal(denied.find('tm-live-compose'),null);
});
test('the real DOM mounts the parent connection and exposes only classroom controls',async()=>{
 const f=page();assert.ok(f.events.includes('parent-mounted'));assert.equal(f.q('shell').hidden,false);
 assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Start class','Full screen']);
 for(const name of ['prepare','regenerate','download','stop','repeat','example','previous','next','nexttopic','preview','question','image','microphone'])assert.equal(f.visible(f.q(name)),false,name+' must stay out of the classroom');
 for(const name of ['fsplay','fspause','exit','caption','fullcaption','seek'])assert.ok(f.q(name)?.isConnected,'Keep shared control '+name+' in the hidden compatibility container');
 await f.click('play');assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Pause class','Full screen']);await f.click('play');assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Resume class','Full screen']);
});
test('the actual parent connection is visible above the board without a settings button',async()=>{
 const f=page({realParent:true});await new Promise(setImmediate);
 assert.ok(f.document.querySelector('[data-parent="signin"]'));assert.match(f.q('connection').textContent,/Sign in with Google/);assert.equal(f.q('connectionDetails').open,true);assert.equal(f.q('connectionDetails').querySelector('summary').hidden,false);assert.equal(f.document.querySelector('[aria-label="Parent settings"]'),null);
 const sections=[...f.q('connectionDetails').parentElement.children];assert.ok(sections.indexOf(f.q('connectionDetails'))<sections.indexOf(f.q('shell')));
 await f.click('play');assert.equal(f.q('connectionDetails').open,true);assert.equal(f.q('status').hidden,false);assert.match(f.q('status').textContent,/Sign in with the parent/);
 assert.equal(f.visible(f.document.querySelector('[data-parent="signin"]')),true);assert.equal(f.visible(f.q('question')),false);assert.equal(f.visible(f.q('image')),false);
});
test('a saved chapter connection restores through the actual parent module without another sign-in',async()=>{
 const f=page({realParent:true,savedTicket:true});await new Promise(setImmediate);
 const connection=f.q('connectionDetails');assert.equal(connection.dataset.connected,'true');assert.equal(connection.querySelector('summary').hidden,false);assert.equal(f.q('connectionDetails').open,false);
 assert.match(f.q('connection').textContent,/Gemini connected for this chapter/);assert.equal(f.requests.find(r=>r.url.endsWith('/library')).options.headers['X-Tutor-Token'],'a'.repeat(64));
 assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Start class','Full screen']);
});
test('a mounting failure removes the incomplete screen instead of exposing the teacher tools',()=>{
 const f=page({failMount:true,deferOpen:true});assert.throws(f.open,/Personal Tutor could not open/);assert.equal(f.document.querySelector('.tm-overlay'),null);assert.notEqual(f.document.body.style.overflow,'hidden');
});
test('the teacher entry retains its preparation action and requires a topic selection',()=>{
 const f=page({role:'teacher'});assert.equal(f.q('prepare').textContent,'Prepare lesson');assert.equal(f.q('prepare').disabled,true);assert.equal(f.requests.length,0);
});

test('subtopics remain visible outside a collapsed parent connection and start only after selection',async()=>{
 const f=page({selectInitial:false});const parent=f.q('connectionDetails'),picker=f.q('topicPicker').closest('.tm-topic'),shell=f.q('shell');
 const sections=[...shell.parentElement.children];parent.open=false;
 assert.equal(picker.parentElement,shell.parentElement);assert.equal(picker.hidden,false);
 assert.ok(sections.indexOf(parent)<sections.indexOf(picker)&&sections.indexOf(picker)<sections.indexOf(shell));
 assert.equal(f.visible(f.q('topic')),true);assert.equal(f.q('topicOptions').children.length,2);
 await f.click('play');assert.equal(f.requests.length,0);assert.equal(f.q('topicMenu').hidden,false);
 f.q('topicOptions').children[1].onclick();assert.equal(f.q('topicValue').textContent,headings[1]);
 assert.equal(f.q('topicMenu').hidden,true);await f.click('play');
 assert.equal(f.requests[0].subtopic,headings[1]);assert.equal(f.requests[0].action,'start');
 assert.ok(f.find('tm-tutor-mic-orb'));assert.equal(f.find('tm-live-compose'),null);
});
test('a single supplied subtopic is still visible and remains selected',()=>{
 const f=page({topics:[headings[0]],selectInitial:false});
 assert.equal(f.visible(f.q('topic')),true);assert.equal(f.q('topicValue').textContent,headings[0]);
 assert.equal(f.q('topicOptions').children.length,1);
});
test('changing the subtopic during a class starts the chosen scope',async()=>{
 const f=page();await f.click('play');f.q('topicOptions').children[1].onclick();
 assert.equal(f.q('topicValue').textContent,headings[1]);await f.click('play');
 assert.equal(f.requests.filter(x=>x.action==='start').at(-1).subtopic,headings[1]);
});

test('student uses a deliberate Ariv-style brand header and footer, not the host banner',()=>{
 const f=page({selectInitial:false});
 assert.ok(f.document.querySelector('.tm-overlay').classList.contains('tm-student-overlay'));
 const header=f.find('tm-tutor-header'),footer=f.find('tm-tutor-footer');
 assert.ok(header&&footer);assert.match(header.textContent,/Personal Tutor/);
 assert.match(header.textContent,/SciMentra IIT & NEET Foundation/);
 const robot=header.querySelector('.tm-tutor-brand-icon img');assert.ok(robot);
 assert.match(robot.getAttribute('src'),/assets\/scimentra-mentor-robot\.webp$/);assert.equal(robot.getAttribute('alt'),'');
 assert.match(footer.textContent,/Every Step Forward Counts/);
 const css=[...f.document.querySelectorAll('style')].map(s=>s.textContent).join('\n');
 const brand=css.match(/\.tm-classroom>\.tm-tutor-header\{([^}]+)\}/)?.[1];
 const foot=css.match(/\.tm-classroom>\.tm-tutor-footer\{([^}]+)\}/)?.[1];
 assert.match(brand,/background:#12344b!important/);assert.match(brand,/color:#fff!important/);
 assert.match(foot,/background:#12344b!important/);
 assert.match(css,/\.tm-overlay\.tm-student-overlay\{padding:0;background:#f2f6f7\}/);
});

test('the student board and subtopic picker are visible before parent sign-in', async () => {
 const f=page({realParent:true,selectInitial:false});await new Promise(setImmediate);
 assert.equal(f.visible(f.q('shell')),true);
 assert.equal(f.visible(f.q('topic')),true);
 assert.ok(f.document.querySelector('[data-parent="signin"]'));
 assert.equal(f.requests.some(r=>r.action==='start'),false,'No lesson starts without parent authorization');
});

test('student selector, title and status keep the same centered column as the board',()=>{
 const f=page({selectInitial:false});
 const css=[...f.document.querySelectorAll('style')].map(s=>s.textContent).join('\n');
 for(const selector of ['.tm-classroom>.tm-topic','.tm-classroom .tm-tutor-topic','.tm-classroom>.tm-status']){
   assert.ok(css.includes(selector+'{margin:0 auto;'),selector+' must retain centered margins');
 }
});
