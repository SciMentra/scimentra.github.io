import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {parseHTML} from 'linkedom';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';

const context={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra'};
const headings=['Constants and Variables','Simple Equations'];
const stage={heading:'What this concept means',kind:'concept',board:'A variable can change.',diagram:[],narration:'A variable can change. We use a letter to represent it.',actions:[{narration:'A variable can change. We use a letter to represent it.',lines:[0],diagram:[]}]};
const settle=()=>new Promise(setImmediate);
function fixture({teacher=false,teachingRevision=3,voiceRevision=2,saved=false,connected=true,realParent=false,savedTicket=false,activate,libraryCall,microphone,topics=headings}={}){
 const {document}=parseHTML('<!doctype html><html><head></head><body></body></html>');
 const events=[],calls=[],timers=new Map(),storage=new Map();let nextTimer=0,ready=connected,parentOptions,voice;
 const selectPrototype=Object.getPrototypeOf(document.createElement('select'));
 Object.defineProperties(selectPrototype,{
  value:{configurable:true,get(){return [...this.querySelectorAll('option')].find(o=>o.hasAttribute('selected'))?.value||this.querySelector('option')?.value||'';},set(value){const options=[...this.querySelectorAll('option')];for(const option of options)option.removeAttribute('selected');options.find(option=>option.value===value)?.setAttribute('selected','');}},
  selectedOptions:{configurable:true,get(){return [...this.querySelectorAll('option')].filter(o=>o.selected);}},
  options:{configurable:true,get(){return [...this.querySelectorAll('option')];}},
 });
 const mediaPrototype=Object.getPrototypeOf(document.createElement('video'));
 Object.defineProperties(mediaPrototype,{
  paused:{configurable:true,get(){return this._paused!==false;}},
  duration:{configurable:true,get(){return 300;}},
  currentTime:{configurable:true,get(){return this._at||0;},set(value){this._at=value;}},
  src:{configurable:true,get(){return this.getAttribute('src')||'';},set(value){this.setAttribute('src',value);}},
 });
 mediaPrototype.play=async function(){events.push('video-play');this._paused=false;this.onplay?.();};
 mediaPrototype.pause=function(){if(this._paused===false)events.push('video-pause');this._paused=true;this.onpause?.();};
 mediaPrototype.load=function(){this.currentTime=0;};
 const scope={...context,subtopic:topics[0],language:'English',duration:'complete'},row={id:'a'.repeat(32),title:topics[0],scope,status:'ready',duration:300};
 const manifest={scope,duration:300,captions:false,voice:{revision:'student-concept-1'},lesson:{title:scope.subtopic,subtopic:scope.subtopic,stages:[stage,{...stage,heading:'Illustrative example',kind:'worked-example'}]}};
 async function videoCall(path,data,method='POST'){
  calls.push({path,data,method});
  if(path==='/videos'&&method==='GET')return libraryCall?libraryCall():{videos:saved?[row]:[]};
  if(path==='/videos')return row;
  if(path.endsWith('/manifest'))return teacher?{manifest:{...manifest,teachingRevision,voice:{revision:voiceRevision}},currentVoice:{revision:3},currentTeachingRevision:4}:{manifest,currentVoice:{revision:'student-concept-1'}};
  if(path.endsWith('/play'))return {token:'synthetic-video-permit',expires:Date.now()+3600000};
  if(path==='/live-token')return {token:'synthetic-live-token'};
  throw Error('Unexpected student video action: '+path);
 }
 const parent={get ready(){return ready;},videoCall,destroy(){events.push('parent-destroy');},async authorize(){events.push('authorize');if(activate)await activate();ready=true;parentOptions.onChange(true);return true;}};
 class LiveAudio{
  constructor(options){this.o=options;this.microphone=false;this.questions=[];voice=this;}
  stop(){this.microphone=false;}
  async close(){this.stop();}
  async listen(scope){events.push('microphone');if(microphone)await microphone();await this.o.requestToken(scope);this.microphone=true;this.o.onMicrophoneChange();}
  async ask(scope,text){this.questions.push({scope,text});await this.o.requestToken(scope);}
 }
 const sandbox={document,URL,AbortController,AbortSignal,crypto:globalThis.crypto,console,Event:document.defaultView.Event,innerWidth:400,innerHeight:800,
  setTimeout(fn,ms){const id=++nextTimer;timers.set(id,{fn,ms});return id;},clearTimeout(id){timers.delete(id);},addEventListener(){},removeEventListener(){},
  SciMentraMentorConfig:{endpoint:'https://mentor.test/',teacherFirebase:{projectId:'parent-project'}},
  SciMentraMentorContract:globalThis.SciMentraMentorContract,
  SciMentraLessonPlayer:{...globalThis.SciMentraLessonPlayer,ModalHistory:class{release(){}rearm(){}}},
  SciMentraGeminiConnection:{uid(){throw Error('Student must not read teacher identity');},mount(){throw Error('Student must not mount teacher credentials');},call(){throw Error('Student must not use teacher transport');},videoURL:(id,token)=>'https://mentor.test/videos/'+id+'/media?token='+token},
  SciMentraChalkBoard:{create:()=>({clear(){},stop(){},prepare:s=>events.push('board:'+s.heading),finish(){}})},
  SciMentraLiveAudio:{LiveAudio},
  SciMentraParentTutor:{mount(options){parentOptions=options;assert.equal(options.connectionOnly,true);return parent;}},
 };
 if(teacher)Object.assign(sandbox.SciMentraGeminiConnection,{uid:()=> 'teacher-one',mount:()=>()=>{},call:(path,data,profile,method)=>videoCall(path,data,method)});
 sandbox.window=sandbox;
 if(realParent){
  if(savedTicket)storage.set('scimentra-parent-gemini-tutor:'+globalThis.SciMentraMentorContract.key(scope),JSON.stringify({provider:'gemini',token:'c'.repeat(64),expires:Date.now()+60000,scope,subtopics:topics}));
  sandbox.sessionStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
  let onAuth;const user={getIdToken:async()=> 'synthetic-parent-token',getIdTokenResult:async()=>({authTime:new Date().toISOString()})};
  const auth={currentUser:savedTicket?null:user,setPersistence:async()=>{},onAuthStateChanged(callback){onAuth=callback;queueMicrotask(()=>callback(auth.currentUser));return ()=>{};},signOut:async()=>{auth.currentUser=null;await onAuth?.(null);}};
  sandbox.firebase={apps:[{name:'scimentraParent',auth:()=>auth}],auth:{Auth:{Persistence:{NONE:'none'}}}};
  sandbox.fetch=async(url,options)=>{
   if(url.endsWith('/connection-status'))return Response.json({authReady:true,firebase:{projectId:'parent-project'}});
   if(url.endsWith('/parent/connection'))return Response.json({tutorAvailable:true,tutorConnected:true,connected:true,preparationConnected:true});
   if(url.endsWith('/tutor/session'))return Response.json({provider:'gemini',token:'c'.repeat(64),expires:Date.now()+60000,scope,subtopics:topics});
   if(url.endsWith('/video')){const input=JSON.parse(options.body);return Response.json(await videoCall(input.path,input.data,input.method));}
   throw Error('Unexpected parent request: '+url);
  };
 }
 for(const name of ['scimentra-select.js','scimentra-explanation-popup.js','scimentra-personal-player.js',...(realParent?['scimentra-parent-tutor.js']:[]),'scimentra-saved-videos.js','scimentra-teacher-mentor.js'])runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8'),sandbox);
 if(teacher)sandbox.SciMentraSavedVideoUI.open(context,topics,'',{displayName:'Example Teacher',schoolName:'Example School'});
 else sandbox.SciMentraPersonalTutor.open(context,topics,'',{displayName:'Ravi',schoolName:'Example School'});
 const q=name=>document.querySelector('.tm-overlay [data-v="'+name+'"]');
 const nativeQuery=q('shell').querySelector;q('shell').querySelector=function(selector){return selector===':focus-visible'?null:nativeQuery.call(this,selector);};
 return {q,document,calls,events,scope,row,storage,get voice(){return voice;},get parentOptions(){return parentOptions;},parent,
  async select(topic=topics[0]){q('topic').value=topic;await q('topic').onchange();await settle();},
  async click(name){const result=await q(name).onclick?.();await settle();return result;},
  async connection(value){ready=value;parentOptions.onChange(value);await settle();},
  async timer(ms){const item=[...timers].find(([,v])=>v.ms===ms);assert.ok(item,'Expected a '+ms+'ms timer');timers.delete(item[0]);await item[1].fn();},
  close(){q('back')?.onclick();},
 };
}
test('the production Personal Tutor entry prepares a saved video, plays without a mic, and resumes exactly after a spoken doubt',async t=>{
 const f=fixture();t.after(()=>f.close());
 assert.equal(f.q('play').disabled,true);assert.equal(f.calls.length,0,'No generation or connection until a subtopic is chosen');
 await f.select();assert.equal(f.calls.filter(x=>x.method==='POST').length,0);
 assert.equal(f.q('play').getAttribute('aria-label'),'Prepare video');
 await f.click('play');assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,1);assert.equal(f.q('video').paused,true);
 assert.equal(f.events.includes('microphone'),false);assert.equal(f.q('video').playbackRate,1);
 await f.click('play');assert.equal(f.q('video').paused,false);assert.equal(f.events.includes('microphone'),false);
 f.q('video').currentTime=42.5;await f.click('askVoice');assert.equal(f.q('video').paused,true);
 const request=f.calls.find(x=>x.path==='/live-token');assert.equal(request.data.videoContext.seconds,42.5);assert.equal(request.data.videoContext.id,f.row.id);
 assert.equal(f.q('chat').hidden,false,'Voice questions open the same question popup as Teacher Mentor');assert.equal(f.q('question').closest('[hidden]'),null);
 await f.voice.o.onBoard({...stage,heading:'Let us clear your doubt'});
 const board=f.q('questionBoard').querySelector('svg');assert.ok(board);assert.equal(f.q('questionBoard').hidden,false);assert.equal(f.q('questionBoard').open,true);assert.ok(f.q('chat').contains(board));
 assert.equal(f.q('video').hidden,false);assert.equal(f.q('play').getAttribute('aria-label'),'Resume video');
 await f.click('closeChat');assert.equal(f.q('chat').hidden,true);await f.click('play');assert.equal(f.q('video').paused,false);assert.equal(f.q('video').currentTime,42.5);assert.equal(f.voice.microphone,false);
 await f.click('forward');assert.equal(f.q('video').currentTime,52.5);assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,1);
 assert.equal(f.events.filter(x=>x==='microphone').length,1,'Watching and resuming never opens the microphone automatically');
});
test('student board keeps the approved parent, subtopic and 16:9 layout with icon-only controls and fullscreen tap controls',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());await f.select();
 assert.ok(f.q('connectionDetails').compareDocumentPosition(f.q('shell'))&4);assert.ok(f.q('topic').closest('.tm-topic'));
 assert.equal(f.q('boardSchool').textContent,'Example School');assert.equal(f.q('boardTeacher').textContent,'Ravi');
 const toolbar=f.q('shell').querySelector('.tm-video-toolbar'),buttons=toolbar.querySelector('.tm-video-buttons');assert.deepEqual([...buttons.children].map(n=>n.dataset.v),['rewind','play','forward','next','showChat','askVoice','full']);
 assert.equal(toolbar.parentElement,f.q('shell'));assert.equal(f.q('seek').closest('.tm-video-timeline').parentElement,toolbar);assert.equal(f.q('elapsed').textContent,'0:00');assert.equal(f.q('duration').textContent,'5:00');
 assert.equal(f.q('rewind').getAttribute('aria-label'),'Back 10 seconds');assert.equal(f.q('forward').getAttribute('aria-label'),'Forward 10 seconds');assert.equal(f.q('forward').querySelector('text').textContent,'10');
 for(const button of toolbar.querySelectorAll('button'))assert.ok(button.querySelector('svg'),'Every classroom control uses an icon');
 assert.equal(f.q('chat').hidden,true);assert.equal(f.q('caption').textContent,'');assert.equal(f.document.querySelector('.tm-tutor-mic-orb'),null);
 const css=[...f.document.querySelectorAll('style')].map(n=>n.textContent).join('\n');assert.match(css,/\.tm-tutor-stage\{[^}]*aspect-ratio:16\/9/);assert.match(css,/\.tm-student-video \.tm-fullcaption/);
 let nativeRequests=0;const overlay=f.q('shell').closest('.tm-overlay');overlay.requestFullscreen=async()=>{nativeRequests++;f.document.fullscreenElement=overlay;};
 await f.click('play');await f.click('full');assert.equal(f.q('shell').classList.contains('tm-theater'),true);assert.equal(overlay.dataset.playerFullscreen,'expanded');assert.equal(nativeRequests,0,'The student expand icon must not trigger Chrome’s fullscreen notice');
 await f.timer(2800);assert.equal(f.q('shell').classList.contains('tm-controls-visible'),false);
 f.q('shell').dispatchEvent(new f.document.defaultView.Event('pointerdown'));assert.equal(f.q('shell').classList.contains('tm-controls-visible'),true);
 assert.doesNotMatch(f.q('shell').textContent,/minimi[sz]e|exit fullscreen|microphone ready/i);
 await f.click('full');assert.equal(overlay.dataset.playerFullscreen,'inline');assert.equal(f.q('shell').classList.contains('tm-theater'),false);
});
test('the question icon opens the Teacher Mentor text popup, sends a typed question and resumes at the paused time',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());await f.select();await f.click('play');f.q('video').currentTime=84;
 await f.click('showChat');assert.equal(f.q('video').paused,true);assert.equal(f.voice.microphone,false);assert.equal(f.q('chat').hidden,false);assert.equal(f.q('showChat').getAttribute('aria-expanded'),'true');assert.ok(f.q('chat').querySelector('.tm-explanation-bubble'));
 assert.equal(f.q('question').closest('[hidden]'),null);assert.equal(f.q('send').disabled,false);assert.equal(f.calls.some(x=>x.path==='/live-token'),false,'Opening the text box does not start a model or microphone session');
 f.q('question').value='Why do we use a letter?';await f.click('send');assert.equal(f.voice.questions[0].text,'Why do we use a letter?');assert.equal(f.q('question').value,'');
 f.voice.o.onTranscript('A letter represents a value that can change.');assert.match(f.q('messages').textContent,/Why do we use a letter\?/);assert.match(f.q('messages').textContent,/A letter represents/);
 assert.equal(f.calls.find(x=>x.path==='/live-token').data.videoContext.seconds,84);
 await f.click('closeChat');assert.equal(f.voice.microphone,false);assert.equal(f.q('chat').hidden,true);assert.equal(f.q('video').paused,true);assert.equal(f.q('video').currentTime,84);assert.equal(f.q('showChat').getAttribute('aria-expanded'),'false');
 await f.click('play');assert.equal(f.q('video').paused,false);assert.equal(f.q('video').currentTime,84);
});
test('spoken questions show their transcript, answer and a usable text box in the same popup',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());await f.select();await f.click('play');f.q('video').currentTime=53;
 await f.click('askVoice');f.voice.o.onInputStart();f.voice.o.onInputTranscript('What is a constant?');f.voice.o.onTranscript('A constant has a fixed value.');
 assert.equal(f.q('chat').hidden,false);assert.equal(f.voice.microphone,true);assert.equal(f.q('question').closest('[hidden]'),null);assert.match(f.q('messages').textContent,/What is a constant\?/);assert.match(f.q('messages').textContent,/A constant has a fixed value/);assert.equal(f.q('video').currentTime,53);
 await f.click('popupVoice');assert.equal(f.voice.microphone,false);assert.equal(f.q('chat').hidden,false);f.q('question').value='Give me one example.';await f.click('send');assert.equal(f.voice.questions[0].text,'Give me one example.');
 await f.click('closeChat');assert.equal(f.q('video').currentTime,53);assert.equal(f.q('video').paused,true);
});
test('the question popup stays usable in the expanded student board and closes before resuming',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());await f.select();await f.click('play');f.q('video').currentTime=116;await f.click('full');await f.click('showChat');
 const overlay=f.q('shell').closest('.tm-overlay'),panel=f.q('shell').closest('.tm-panel');assert.equal(overlay.dataset.playerFullscreen,'expanded');assert.equal(f.q('chat').parentElement,overlay);assert.equal(f.q('chat').hidden,false);assert.equal(panel.inert,true);assert.equal(panel.getAttribute('aria-hidden'),'true');
 await f.click('closeChat');assert.ok(!panel.inert);assert.equal(panel.getAttribute('aria-hidden'),null);assert.equal(overlay.dataset.playerFullscreen,'expanded');assert.equal(f.q('video').currentTime,116);await f.click('play');assert.equal(f.q('video').paused,false);
});
test('My saved videos is visible below the student board and reopens an existing lesson without generation',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());const saved=f.q('saved'),panel=f.q('shell').parentElement;
 assert.equal(saved.parentElement,panel);assert.equal(saved.closest('.tm-tutor-compatibility'),null);assert.equal(saved.closest('[hidden]'),null);assert.equal(saved.querySelector('summary').textContent,'My saved videos');
 const sections=[...panel.children];assert.ok(sections.indexOf(saved)>sections.indexOf(f.q('shell')));assert.ok(sections.indexOf(saved)<sections.indexOf(panel.querySelector('.tm-tutor-footer')));
 saved.open=true;await saved.ontoggle();await settle();assert.match(f.q('library').textContent,new RegExp(headings[0]));
 const reopen=()=>f.q('library').querySelector('button').onclick();await reopen();await settle();
 assert.equal(f.q('topic').value,headings[0]);assert.ok(f.q('video').src.includes(f.row.id));assert.equal(f.q('video').paused,true);
 await f.select(headings[1]);assert.equal(f.q('video').getAttribute('src'),null);await reopen();await settle();
 assert.equal(f.q('topic').value,headings[0]);assert.ok(f.q('video').src.includes(f.row.id));assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,0,'Reopening saved lessons must not prepare or charge another generation');
});
test('opening the saved-video list without parent authorization explains how to reconnect and sends no library request',async t=>{
 const f=fixture({connected:false});t.after(()=>f.close());f.q('saved').open=true;await f.q('saved').ontoggle();await settle();
 assert.match(f.q('library').textContent,/Connect the parent’s Gemini account above/);assert.equal(f.calls.length,0);assert.equal(f.q('saved').closest('[hidden]'),null);
});
test('the Teacher Mentor timeline, 10-second arrows and next-subtopic control work on the student player',async t=>{
 const f=fixture({saved:true});t.after(()=>f.close());await f.select();await f.click('play');f.q('video').currentTime=42;
 await f.click('rewind');assert.equal(f.q('video').currentTime,32);await f.click('forward');assert.equal(f.q('video').currentTime,42);
 f.q('seek').onpointerdown();assert.equal(f.q('video').paused,true);f.q('seek').value='125.5';f.q('seek').oninput();f.q('seek').onpointerup();await settle();
 assert.equal(f.q('video').currentTime,125.5);assert.equal(f.q('video').paused,false);assert.equal(f.q('elapsed').textContent,'2:05');
 f.q('video').currentTime=4;await f.click('rewind');assert.equal(f.q('video').currentTime,0);f.q('video').currentTime=298;await f.click('forward');assert.equal(f.q('video').currentTime,300);
 assert.equal(f.q('next').disabled,false);await f.click('next');assert.equal(f.q('topic').value,headings[1]);assert.equal(f.q('video').paused,true);assert.equal(f.q('play').getAttribute('aria-label'),'Prepare video');
 assert.equal(f.events.includes('microphone'),false);assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,0,'Navigation does not automatically generate a lesson');
});
test('an expired parent connection can be authorised only once and closing prevents a late video-generation request',async()=>{
 let release;const f=fixture({connected:false,activate:()=>new Promise(resolve=>{release=resolve;})});await f.select();
 const pending=f.click('play');await settle();await f.click('play');assert.equal(f.events.filter(x=>x==='authorize').length,1);f.close();release();await pending;
 assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,0);
});
test('microphone denial keeps the text box available and the student can type, retry voice and resume',async t=>{
 let attempts=0;const f=fixture({saved:true,microphone:async()=>{if(!attempts++)throw Object.assign(Error('Denied'),{name:'NotAllowedError'});}});t.after(()=>f.close());await f.select();await f.click('play');f.q('video').currentTime=73;
 await f.click('askVoice');assert.equal(f.q('status').hidden,false);assert.match(f.q('questionState').textContent,/Microphone access was not allowed/);assert.match(f.q('questionState').textContent,/type your question/);assert.equal(f.q('chat').hidden,false);assert.equal(f.q('question').closest('[hidden]'),null);
 f.q('question').value='Please explain this step.';await f.click('send');assert.equal(f.voice.questions[0].text,'Please explain this step.');await f.click('popupVoice');assert.equal(f.voice.microphone,true);await f.click('closeChat');await f.click('play');assert.equal(f.q('video').currentTime,73);assert.equal(f.q('video').paused,false);
});
test('disconnecting the parent discards an in-flight saved-video library response',async t=>{
 let release;const f=fixture({libraryCall:()=>new Promise(resolve=>{release=resolve;})});t.after(()=>f.close());const selecting=f.select();await settle();await f.connection(false);release({videos:[f.row]});await selecting;
 assert.equal(f.q('video').getAttribute('src'),null);assert.match(f.q('library').textContent,/Connect the parent’s Gemini account above/);assert.equal(f.calls.some(x=>x.path.endsWith('/manifest')),false);
});
test('the actual Gemini-only parent connection restores the existing chapter ticket and removes all Groq fields',async t=>{
 const f=fixture({realParent:true,savedTicket:true,saved:true,topics:[headings[0]]});t.after(()=>f.close());await settle();await settle();
 assert.equal(f.q('connectionDetails').querySelector('summary').textContent,'Parent Gemini connected');assert.equal(f.q('connectionDetails').open,false);
 assert.equal(f.document.querySelector('[data-parent="groqFields"]'),null);assert.equal(f.document.querySelector('[data-parent="groqKey"]'),null);assert.equal(f.document.querySelector('[data-parent="groqChange"]'),null);assert.doesNotMatch(f.q('connection').textContent,/Groq|Cloudflare/);
 assert.ok(f.q('video').getAttribute('src'));assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,0);
 await f.click('play');assert.equal(f.events.includes('microphone'),false);
 const disconnect=f.document.querySelector('[data-parent="device"]');disconnect.onclick();assert.equal(f.storage.size,0);assert.equal(f.q('video').getAttribute('src'),null);assert.equal(f.q('video').paused,true);
});
test('an existing Gemini key can activate this chapter without asking for a Groq key or pasting Gemini again',async t=>{
 const f=fixture({realParent:true});t.after(()=>f.close());await settle();await settle();
 f.document.querySelector('[data-parent="consent"]').checked=true;await f.select();await f.click('play');
 assert.equal(f.q('connectionDetails').querySelector('summary').textContent,'Parent Gemini connected');assert.equal(f.document.querySelector('[data-parent="fields"]').hidden,true);assert.equal(f.document.querySelector('[data-parent="groqFields"]'),null);assert.ok(f.storage.size);
 assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,1);
});


test('an older Teacher Mentor video stays playable and upgrades its teaching only when requested',async t=>{
 const f=fixture({teacher:true,saved:true});t.after(()=>f.close());await f.select();
 assert.equal(f.q('upgrade').hidden,false);assert.equal(f.q('upgrade').textContent,'Update teaching');
 assert.equal(f.calls.filter(x=>x.path==='/videos'&&x.method==='POST').length,0);
 await f.click('play');assert.equal(f.q('video').paused,false);
 await f.click('upgrade');const create=f.calls.find(x=>x.path==='/videos'&&x.method==='POST');
 assert.equal(create.data.regenerate,true);assert.equal(create.data.reuseVideo,undefined);
});
test('a Teacher Mentor voice-only update can reuse the current reviewed board lesson',async t=>{
 const f=fixture({teacher:true,saved:true,teachingRevision:4,voiceRevision:2});t.after(()=>f.close());await f.select();
 assert.equal(f.q('upgrade').textContent,'Update teacher voice');await f.click('upgrade');
 assert.equal(f.calls.find(x=>x.path==='/videos'&&x.method==='POST').data.reuseVideo,f.row.id);
});
