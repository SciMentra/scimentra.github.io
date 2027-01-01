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
function page({connected=true,activate,microphone,speech,role='student',realParent=false,savedTicket=false,failMount=false,deferOpen=false,topics=headings,selectInitial=true,profile={displayName:'Ravi',schoolName:'St. Patrick’s School'}}={}){
 const {document}=parseHTML('<!doctype html><html><head></head><body></body></html>');
 const events=[],requests=[],paints=[];let ready=connected,parentOptions,micHandlers;
 const selectPrototype=Object.getPrototypeOf(document.createElement('select'));
 Object.defineProperty(selectPrototype,'value',{configurable:true,get(){return [...this.querySelectorAll('option')].find(o=>o.selected)?.value||this.querySelector('option')?.value||'';},set(value){for(const option of this.querySelectorAll('option'))option.selected=option.value===value;}});
 Object.defineProperty(selectPrototype,'selectedOptions',{configurable:true,get(){return [...this.querySelectorAll('option')].filter(o=>o.selected);}});
 const q=name=>document.querySelector('.tm-overlay [data-tm="'+name+'"]');
 class Voice{constructor(){this.enabled=false;this.buffers=new Map();}setRemote(fn){this.remote=fn;}stop(){}async close(){}async unlock(){}}
 const parent={get ready(){return ready;},get lessonReady(){return !!parent.lessonId;},lessonId:null,update(){},dismiss(){},stopPlayback(){},stopInteractionSpeech(){},destroy(){},
  async authorize(){events.push('activate');if(activate)await activate();ready=true;parentOptions.onChange(true);return true;},
  async unlockPrepared(){events.push('unlock');},
  async prepare(scope){events.push('prepare');requests.push({path:'lesson',...scope});parent.lessonId='saved-lesson';return {title:scope.subtopic,stages:[stage]};},
  async requestInteraction(path,input){requests.push({path,...input});if(path!=='interaction')throw Error('Unexpected live generation');if(input.action==='greeting')return {speech:'Good morning, Ravi.',lines:[]};if(input.action==='prompt')return {questionId:'q',speech:'What is four plus three?',lines:['4 + 3 = ?']};return {action:'continue',speech:'Very good, seven.',lines:['4 + 3 = 7']};},
  async speakInteraction(reply,progress){events.push('speak');if(speech)await speech();progress({seconds:1,duration:1});},
  async playFrames(frames,index,seconds,{onProgress}){events.push('play-board');onProgress(index,1,1);},
 };
 const board={clear(){},stop(){},paint:(...args)=>paints.push(args),pages:()=>1,prepare:s=>events.push('board:'+s.heading),paintTargets:(...args)=>paints.push(args)};
 const sandbox={document,URL,AbortController,crypto:globalThis.crypto,console,Event:document.defaultView.Event,
  setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},
  SciMentraMentorContract:globalThis.SciMentraMentorContract,
  SciMentraLessonPlayer:{...globalThis.SciMentraLessonPlayer,AdultPilotVoice:Voice,ModalHistory:class{release(){}rearm(){}}},
  SciMentraMentorStorage:{Store:class{constructor(owner){this.owner=owner;}},Recorder:class{}},
  SciMentraGeminiConnection:{uid:()=> 'teacher-only',mount:()=>()=>{}},SciMentraChalkBoard:{create:()=>board},
  SciMentraLiveAudio:{LiveAudio:Voice},
  SciMentraExplanationPopup:{createFullscreen:()=>({active:false,destroy(){}}),mount:()=>({show(){},hide(){},destroy(){}})},
  SciMentraStudentInteraction:null,
  SciMentraParentTutor:{mount:options=>{events.push('parent-mounted');parentOptions=options;return parent;}},
 };
 sandbox.window=sandbox;
 if(realParent){sandbox.AbortSignal=AbortSignal;sandbox.sessionStorage={getItem:()=>savedTicket?JSON.stringify({provider:'gemini',token:'a'.repeat(64),expires:Date.now()+60000,scope:{...context,subtopic:headings[0]},subtopics:headings}):null,setItem(){},removeItem(){}};sandbox.SciMentraMentorConfig={endpoint:'https://mentor.test/',teacherFirebase:{projectId:'parent-project'}};sandbox.fetch=async(url,options)=>{requests.push({url,options});return Response.json(url.endsWith('/library')?{lessons:[]}:{authReady:true,firebase:{projectId:'parent-project'}});};const auth={currentUser:null,setPersistence:async()=>{},onAuthStateChanged(callback){queueMicrotask(()=>callback(null));return ()=>{};},signOut:async()=>{}};sandbox.firebase={apps:[{name:'scimentraParent',auth:()=>auth}],auth:{Auth:{Persistence:{NONE:'none'}}}};}
 for(const name of ['scimentra-select.js','scimentra-explanation-popup.js','scimentra-personal-player.js','scimentra-student-interaction.js',...(realParent?['scimentra-parent-tutor.js']:[]),'scimentra-mentor-ui.js'])runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8'),sandbox);
 const Base=sandbox.SciMentraStudentInteraction.Controller;
 sandbox.SciMentraStudentInteraction={Controller:class extends Base{constructor(options){super({...options,mic:{async start(handlers){micHandlers=handlers;events.push('mic');if(microphone)await microphone();},stop(){}}});}}};
 if(failMount)sandbox.SciMentraPersonalPlayer={...sandbox.SciMentraPersonalPlayer,mount(){throw Error('Mount failed');}};
 const open=()=>sandbox.SciMentraMentorUI.open(context,topics,'',{...profile,role});if(!deferOpen){open();if(role==='student'&&selectInitial&&!q('topicValue').textContent.includes(topics[0]))q('topicOptions').children[0].onclick();}
 const visible=node=>{for(let n=node;n&&n.nodeType===1;n=n.parentElement)if(n.hidden||(n.tagName==='DETAILS'&&!n.open))return false;return node.isConnected;};
 return {q,document,open,visible,get visibleButtons(){return [...document.querySelectorAll('.tm-overlay button')].filter(visible).map(b=>b.getAttribute('aria-label')||b.textContent);},get nodes(){return [...document.querySelectorAll('*')];},events,requests,paints,parent,click:async name=>{const value=await q(name).onclick?.();await new Promise(setImmediate);return value;},say:async text=>{micHandlers.onStart();await micHandlers.onText(text);await new Promise(setImmediate);},find:className=>document.querySelector('.'+className)};
}
test('student Start prepares once, then uses Teacher Mentor style board playback and voice questions',async()=>{
 const f=page();assert.equal(f.q('topicValue').textContent,headings[0]);assert.equal(f.q('play').getAttribute('aria-label'),'Start class');
 assert.equal(f.requests.length,0,'Selecting a topic does not spend quota');
 await f.click('play');assert.equal(f.requests[0].path,'lesson');assert.equal(f.requests[0].subtopic,headings[0]);
 assert.ok(f.events.includes('mic'));assert.ok(f.events.includes('speak'));assert.ok(f.paints.length>0);
 assert.equal(f.requests.some(r=>r.path==='live'),false);assert.equal(f.requests.at(-1).action,'prompt');
 await f.say('seven');assert.ok(f.events.includes('play-board'));assert.equal(f.requests.at(-1).action,'reply');
 assert.equal(f.find('tm-live-compose'),null);assert.equal(f.q('fullcaption').textContent,'');
});
test('Start unlocks the narration audio before activating the existing parent key',async()=>{
 const f=page({connected:false});await f.click('play');assert.deepEqual(f.events.filter(x=>x!=='parent-mounted').slice(0,2),['unlock','activate']);assert.equal(f.requests[0].path,'lesson');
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
 const retry=denied.nodes.find(n=>n.textContent==='Retry microphone');assert.ok(retry);assert.equal(retry.hidden,false);assert.equal(denied.requests.filter(r=>r.path==='lesson').length,1);await retry.onclick();assert.equal(denied.requests.filter(r=>r.path==='lesson').length,1);assert.equal(denied.find('tm-live-compose'),null);
});
test('the real DOM mounts the parent connection and exposes only classroom controls',async()=>{
 const f=page();assert.ok(f.events.includes('parent-mounted'));assert.equal(f.q('shell').hidden,false);
 assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Start class','Forward 1 minute','Full screen']);
 for(const name of ['prepare','regenerate','download','stop','repeat','example','previous','next','nexttopic','preview','question','image','microphone'])assert.equal(f.visible(f.q(name)),false,name+' must stay out of the classroom');
 for(const name of ['fsplay','fspause','exit','caption','fullcaption','seek'])assert.ok(f.q(name)?.isConnected,'Keep shared control '+name+' in the hidden compatibility container');
 await f.click('play');assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Pause class','Forward 1 minute','Full screen']);await f.click('play');assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Resume class','Forward 1 minute','Full screen']);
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
 assert.match(f.q('connection').textContent,/Gemini connected/);assert.equal(f.requests.find(r=>r.url.endsWith('/library')).options.headers['X-Tutor-Token'],'a'.repeat(64));
 assert.deepEqual(f.visibleButtons,['Back to Student AI Learning Tools','Choose a subtopic: Constants and Variables','Start class','Forward 1 minute','Full screen']);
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
 assert.equal(f.requests[0].subtopic,headings[1]);assert.equal(f.requests[0].path,'lesson');
 assert.equal(f.find('tm-tutor-mic-orb'),null);assert.equal(f.find('tm-live-compose'),null);
});
test('a single supplied subtopic is still visible and remains selected',()=>{
 const f=page({topics:[headings[0]],selectInitial:false});
 assert.equal(f.visible(f.q('topic')),true);assert.equal(f.q('topicValue').textContent,headings[0]);
 assert.equal(f.q('topicOptions').children.length,1);
});
test('changing the subtopic during a class starts the chosen scope',async()=>{
 const f=page();await f.click('play');f.q('topicOptions').children[1].onclick();
 assert.equal(f.q('topicValue').textContent,headings[1]);await f.click('play');
 assert.equal(f.requests.filter(x=>x.path==='lesson').at(-1).subtopic,headings[1]);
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

test('board uses saved school and student names safely in separate left and right slots',()=>{
 const school='St. Patrick’s <School>',name='Ravi <Student>';
 const f=page({profile:{schoolName:school,displayName:name}}),left=f.q('boardSchool'),right=f.q('boardStudent');
 assert.equal(left.textContent,school);assert.equal(right.textContent,name);
 assert.equal(left.children.length+right.children.length,0,'Names remain text');
 assert.equal(left.parentElement.getAttribute('x'),'42');assert.equal(right.parentElement.getAttribute('x'),'496');
 assert.equal(right.getAttribute('text-anchor'),'end');
 assert.equal(f.q('svg').querySelector('.tm-brand'),null);
 assert.equal(f.q('svg').getAttribute('preserveAspectRatio'),'xMidYMid meet');
});

test('student player puts icon controls over the board without a microphone strip or instruction overlay',async()=>{
 const f=page(),toolbar=f.find('tm-tutor-toolbar');
 assert.equal(toolbar.parentElement,f.find('tm-tutor-stage'));
 assert.equal(f.find('tm-tutor-voice-badge'),null);assert.equal(f.find('tm-tutor-mic-status'),null);
 assert.equal(f.q('hint').hidden,true);assert.equal(f.q('forward').disabled,true);
 for(const name of ['play','forward','full']){
   assert.ok(f.q(name).querySelector('svg'));assert.equal(f.q(name).getAttribute('title'),null);
   assert.equal(f.q(name).querySelector('.tm-tutor-button-label'),null);
 }
 assert.equal(f.q('play').textContent,'');assert.equal(f.q('full').textContent,'');
 assert.equal(f.q('forward').textContent,'60');
 await f.click('full');assert.equal(f.document.querySelector('.tm-overlay').classList.contains('tm-player-expanded'),true);
 assert.equal(f.q('hint').hidden,true);assert.equal(f.q('full').getAttribute('aria-label'),'Exit full screen');
 await f.click('full');assert.equal(f.q('full').getAttribute('aria-label'),'Full screen');
});

test('one-minute forward seeks the actual playback timeline, cancels old audio and resumes at the selected time',async()=>{
 const f=page(),calls=[];let cancelAudio;
 f.parent.playFrames=async(frames,index,seconds,{onProgress})=>{
   calls.push({index,seconds});onProgress(index,seconds,120);
   return new Promise((resolve,reject)=>{cancelAudio=()=>reject(Object.assign(Error('Stopped'),{cancelled:true}));});
 };
 f.parent.stopPlayback=()=>cancelAudio?.();
 await f.click('play');await f.say('seven');
 assert.deepEqual(calls,[{index:0,seconds:0}]);assert.equal(f.q('forward').disabled,false);
 await f.click('forward');assert.deepEqual(calls.at(-1),{index:0,seconds:60});
 assert.equal(f.q('clock').textContent,'1:00 / 2:00');assert.equal(f.q('play').getAttribute('aria-label'),'Pause class');
 assert.equal(f.requests.filter(x=>x.action==='greeting').length,1,'Seeking must not restart the greeting');
 await f.click('play');assert.equal(f.q('play').getAttribute('aria-label'),'Resume class');
 await f.click('forward');assert.equal(f.q('clock').textContent,'2:00 / 2:00');assert.equal(f.q('forward').disabled,true);
 f.q('close').click();
});
