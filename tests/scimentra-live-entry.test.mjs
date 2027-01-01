import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';

const context={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra'};
const headings=['Constants and Variables','Simple Equations'];
const stage={heading:'Let us begin',kind:'concept',board:'Constants and Variables',diagram:[],narration:'Hi, Ravi. What do you already know?',actions:[{narration:'Hi, Ravi. What do you already know?',lines:[0],diagram:[]}]};
function page({connected=true,activate,microphone,speech,role='student'}={}){
 const nodes=[],controls=new Map(),events=[],requests=[],paints=[];let ready=connected,parentOptions;
 function node(tag='div'){
  const queries=new Map(),attrs=new Map(),classes=new Set(),children=[];
  const el={tagName:tag.toUpperCase(),style:{setProperty(){}},dataset:{},children,hidden:false,disabled:false,value:'',textContent:'',innerHTML:'',parentElement:null,
   classList:{add:(...names)=>names.forEach(n=>classes.add(n)),remove:(...names)=>names.forEach(n=>classes.delete(n)),toggle:(name,on)=>on===undefined?(classes.has(name)?classes.delete(name):classes.add(name)):(on?classes.add(name):classes.delete(name)),contains:name=>classes.has(name)},
   setAttribute:(name,value)=>attrs.set(name,value),getAttribute:name=>attrs.get(name),removeAttribute:name=>attrs.delete(name),
   append(...items){for(const item of items.filter(Boolean)){item.remove?.();children.push(item);item.parentElement=el;}},appendChild(item){this.append(item);return item;},prepend(...items){this.append(...items);},replaceChildren(...items){children.splice(0);this.append(...items);},before(){},after(){},
   remove(){if(this.parentElement){const at=this.parentElement.children.indexOf(this);if(at>=0)this.parentElement.children.splice(at,1);}this.parentElement=null;},
   addEventListener(){},removeEventListener(){},contains(item){return children.includes(item);},getClientRects:()=>[{}],focus(){document.activeElement=el;},click(){return this.onclick?.();},
   querySelector(selector){
    const control=/^\[data-tm="([^"]+)"\]$/.exec(selector);if(control)return q(control[1]);
    if(!queries.has(selector))queries.set(selector,node());return queries.get(selector);
   },querySelectorAll:()=>[],closest(selector){return this.querySelector('closest:'+selector);},
  };
  Object.defineProperty(el,'firstChild',{get:()=>children[0]||el.querySelector('first-child')});nodes.push(el);return el;
 }
 function q(name){if(!controls.has(name)){const el=node();if(name==='prepare')el.textContent='Prepare lesson';controls.set(name,el);}return controls.get(name);}
 const document={body:node(),head:node(),createElement:node,createTextNode:text=>Object.assign(node('#text'),{textContent:text}),addEventListener(){},removeEventListener(){},activeElement:null};
 class Voice{constructor(){this.enabled=false;this.buffers=new Map();}stop(){}async close(){}async unlock(){}}
 const parent={get ready(){return ready;},get lessonReady(){return false;},update(){},stopPlayback(){},stopLiveSpeech(){},destroy(){},
  async authorize(){events.push('activate');if(activate)await activate();ready=true;parentOptions.onChange(true);return true;},
  async unlockLive(){events.push('unlock');},
  async requestInteraction(path,input){requests.push({path,...input});if(path!=='live')throw Error('Unexpected prepared-lesson request');return {live:true,id:'live-class',voiceId:'live-class',revision:input.action==='reply'?1:0,stage};},
  async speakLive(reply,at,options){events.push('speak');if(speech)await speech();options.onProgress({seconds:.5,duration:1});},prefetchLive:async()=>{},
 };
 const board={clear(){},stop(){},pages:()=>1,prepare:s=>events.push('board:'+s.heading),paintTargets:(...args)=>paints.push(args)};
 const sandbox={document,URL,AbortController,crypto:globalThis.crypto,console,
  setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},addEventListener(){},removeEventListener(){},
  SciMentraMentorContract:globalThis.SciMentraMentorContract,
  SciMentraLessonPlayer:{...globalThis.SciMentraLessonPlayer,AdultPilotVoice:Voice,ModalHistory:class{release(){}rearm(){}}},
  SciMentraMentorStorage:{Store:class{constructor(owner){this.owner=owner;}},Recorder:class{}},
  SciMentraGeminiConnection:{uid:()=> 'teacher-only',mount:()=>()=>{}},SciMentraChalkBoard:{create:()=>board},
  SciMentraLiveAudio:{LiveAudio:Voice},SciMentraSelect:{enhance(){},sync(){},closeAll(){},dispose(){}},
  SciMentraExplanationPopup:{createFullscreen:()=>({active:false,destroy(){}}),mount:()=>({show(){},hide(){},destroy(){}})},
  SciMentraStudentInteraction:{Mic:class{async start(){events.push('mic');if(microphone)await microphone();}stop(){}},isEcho:()=>false},
  SciMentraParentTutor:{mount:options=>{parentOptions=options;return parent;}},
 };
 sandbox.window=sandbox;
 for(const name of ['scimentra-personal-player.js','scimentra-live-tutor.js','scimentra-mentor-ui.js'])runInNewContext(readFileSync(new URL('../'+name,import.meta.url),'utf8'),sandbox);
 sandbox.SciMentraMentorUI.open(context,headings,'',{role,displayName:'Ravi'});
 return {q,nodes,events,requests,paints,parent,find:className=>nodes.find(n=>n.className===className)};
}
test('the selected student scope has one visible Start button that opens live teaching directly',async()=>{
 const f=page();assert.equal(f.q('topicValue').textContent,headings[0]);assert.equal(f.q('prepare').textContent,'Start live class');assert.equal(f.q('prepare').disabled,false);assert.equal(f.q('prepare').hidden,false);
 await f.q('prepare').click();assert.equal(f.requests.length,1);assert.equal(f.requests[0].path,'live');assert.equal(f.requests[0].action,'start');assert.equal(f.requests[0].subtopic,headings[0]);assert.equal(f.requests[0].name,'Ravi');
 assert.ok(f.events.includes('mic'));assert.ok(f.events.includes('speak'));assert.ok(f.paints.length>0);assert.equal(f.q('shell').hidden,false);assert.equal(f.q('prepare').hidden,true);assert.equal(f.q('status').textContent,'Listening for your answer…');
 const input=f.nodes.find(n=>n.getAttribute('aria-label')==='Your spoken or typed answer');input.value='I do not know.';await f.find('tm-live-compose').onsubmit({preventDefault(){}});
 assert.equal(f.requests.at(-1).action,'reply');assert.equal(f.requests.at(-1).heard,'I do not know.');assert.ok(f.requests.every(x=>x.path==='live'));
});
test('Start activates an already saved parent key before live/start and unlocks audio during the gesture',async()=>{
 const f=page({connected:false});await f.q('prepare').click();assert.deepEqual(f.events.slice(0,2),['unlock','activate']);assert.equal(f.requests[0].action,'start');assert.equal(f.q('prepare').hidden,true);
});
test('missing authorisation shows a visible message and never starts generation',async()=>{
 const f=page({connected:false,activate:async()=>{throw Error('Confirm parent authorisation above.');}});await f.q('prepare').click();
 assert.equal(f.requests.length,0);assert.equal(f.q('connectionDetails').open,true);assert.equal(f.q('status').hidden,false);assert.match(f.q('status').textContent,/Confirm parent authorisation/);assert.equal(f.q('prepare').disabled,false);assert.equal(f.q('prepare').hidden,false);
});
test('a pending chapter activation cannot launch twice or start after the tutor closes',async()=>{
 let release;const f=page({connected:false,activate:()=>new Promise(resolve=>{release=resolve;})});const pending=f.q('prepare').click();await new Promise(setImmediate);
 await f.q('prepare').click();assert.equal(f.events.filter(x=>x==='activate').length,1);assert.equal(f.q('prepare').disabled,true);
 f.q('close').click();release();await pending;assert.equal(f.requests.length,0);
});
test('a voice or microphone failure displays the cause and leaves a usable retry or text path',async()=>{
 const quota=page({speech:async()=>{throw Error('Gemini voice quota reached.');}});await quota.q('prepare').click();assert.equal(quota.q('status').hidden,false);assert.match(quota.q('status').textContent,/voice quota/);assert.equal(quota.q('play').disabled,false);
 const denied=page({microphone:async()=>{throw Object.assign(Error('Microphone access denied.'),{name:'NotAllowedError'});}});await denied.q('prepare').click();
 const text=denied.nodes.find(n=>n.textContent==='Use text answers');assert.ok(text);assert.equal(text.hidden,false);assert.equal(denied.requests.length,0);text.click();await new Promise(setImmediate);assert.equal(denied.requests[0].action,'start');
});
test('the teacher entry retains its preparation action and requires a topic selection',()=>{
 const f=page({role:'teacher'});assert.equal(f.q('prepare').textContent,'Prepare lesson');assert.equal(f.q('prepare').disabled,true);assert.equal(f.requests.length,0);
});
