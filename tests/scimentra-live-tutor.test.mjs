import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {handle,StudentTutorSession} from '../backend/teacher-mentor/worker.mjs';
import {runLiveTutor} from '../backend/teacher-mentor/live-tutor.mjs';
import {textbookKey} from '../backend/teacher-mentor/textbook-content.mjs';
import '../scimentra-student-interaction.js';
import '../scimentra-live-tutor.js';
const C=globalThis.SciMentraMentorContract,V=globalThis.SciMentraLiveTutor;
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'};
const session={scope,subtopics:[scope.subtopic],uid:'parent-one',fingerprint:'connection-one',expires:Date.now()+86400000};
const id='a'.repeat(64),rid=n=>'request-number-'+String(n).padStart(4,'0');
function next(speech='An equation keeps two sides equal. What is five minus three?',board='x + 3 = 5'){
 return {stage:{heading:'Equal sides',kind:'concept',board,diagram:[],actions:[{narration:speech,lines:board.split('\n').map((_,i)=>i),diagram:[]}]},expected:'The answer is two.',learning:'Working on inverse addition. Wait for evidence before advancing.',complete:false};
}
function fixture(){
 const rows=new Map(),sources=new Map(),calls=[];
 const storage={get:async k=>structuredClone(rows.get(k)),put:async(k,v)=>rows.set(k,structuredClone(v)),setAlarm:async()=>{},deleteAll:async()=>rows.clear()};
 const env={LESSONS:{get:async k=>sources.get(k)||null}};
 const authorize=value=>{const out=C.scope(value);if(['className','board','subject','chapter','subtopic'].some(k=>out[k]!==scope[k]))throw Object.assign(Error('Outside chapter'),{status:403});return out;};
 let output=next();
 const run=input=>runLiveTutor({env,session,input:{id,...input},storage,authorize,generate:async(system,data,schema)=>{calls.push({system,data,schema});return structuredClone(typeof output==='function'?output(data):output);}});
 return {run,rows,sources,calls,storage,env,authorize,set output(v){output=v;},start:()=>run({...scope,action:'start',requestId:rid(0),name:'Ravi'})};
}
test('a live class greets and asks immediately, without preparing a lesson or calling a text model',async()=>{
 const f=fixture(),reply=await f.start();assert.equal(f.calls.length,0);assert.match(reply.stage.narration,/Hi, Ravi/);assert.match(reply.stage.narration,/what do you already know/);assert.equal(reply.revision,0);assert.equal(reply.live,true);assert.equal(reply.lesson,undefined);
});
test('each answer controls one short next turn with private guides and cumulative understanding',async()=>{
 const f=fixture();await f.start();
 const first=await f.run({action:'reply',revision:0,requestId:rid(1),heard:'I do not know what an equation means.'});
 f.output=next('Let us count backwards together. What comes before four?','5, 4, ?');
 const second=await f.run({action:'reply',revision:1,requestId:rid(2),heard:'I think it is four.'});
 assert.equal(f.calls.length,2);assert.equal(second.revision,2);assert.match(second.stage.narration,/count backwards/);
 assert.equal(f.calls[1].data.student.heard,'I think it is four.');assert.equal(f.calls[1].data.expected,'The answer is two.');assert.equal(f.calls[1].data.learning,'Working on inverse addition. Wait for evidence before advancing.');assert.equal(f.calls[1].data.history[0].student,'I do not know what an equation means.');
 assert.equal(first.expected,undefined);assert.equal(first.learning,undefined);assert.doesNotMatch(JSON.stringify(first),/answer is two/);
});
test('a doubt supplies the actual interrupted teaching position instead of resuming a fixed script',async()=>{
 const f=fixture();await f.start();await f.run({action:'reply',revision:0,requestId:rid(1),heard:'Why must we do it on both sides?',interrupted:true,deliveredAction:0});
 assert.equal(f.calls[0].data.student.interrupted,true);assert.equal(f.calls[0].data.student.deliveredAction,0);assert.match(f.calls[0].system,/student may not have heard/);
});
test('lost-response receipts and stale-turn rejection prevent repeated generation',async()=>{
 const f=fixture();await f.start();const input={action:'reply',revision:0,requestId:rid(1),heard:'I do not know.'};
 const reply=await f.run(input);assert.deepEqual(await f.run(input),reply);assert.equal(f.calls.length,1);
 assert.deepEqual(await f.run({action:'status',requestId:rid(1)}),{found:true,reply});assert.equal(f.calls.length,1);
 await assert.rejects(f.run({...input,requestId:rid(2)}),e=>e.status===409);assert.equal(f.calls.length,1);
});
test('live turns use the approved matching textbook while keeping it out of public responses',async()=>{
 const f=fixture(),key=await textbookKey(C,scope);f.sources.set(key,{approved:{title:'Approved Algebra',text:'A confidential, approved balance explanation.',revision:'one'}});await f.start();
 const reply=await f.run({action:'reply',revision:0,requestId:rid(1),heard:'Please explain.'});
 assert.match(f.calls[0].system,/confidential, approved balance/);assert.doesNotMatch(JSON.stringify(reply),/confidential/);
});
test('malformed, oversized and premature-completion teaching steps do not advance the class',async()=>{
 for(const change of [x=>{x.stage.actions[0].lines=[4];},x=>{x.stage.board='long '.repeat(100);},x=>{x.complete=true;},x=>{x.stage.diagram=[{kind:'script'}];}]){
  const f=fixture();await f.start();const value=next();change(value);f.output=value;
  await assert.rejects(f.run({action:'reply',revision:0,requestId:rid(1),heard:'Explain.'}),e=>e.status===502);assert.equal(f.rows.get('class').revision,0);
 }
});
test('a different parent, changed credentials, expired class and unauthorised scope cannot reuse live state',async()=>{
 const f=fixture();await f.start();
 for(const altered of [{...session,uid:'another-parent'},{...session,fingerprint:'new-key'}])await assert.rejects(runLiveTutor({env:f.env,storage:f.storage,session:altered,input:{action:'status'},authorize:f.authorize}),e=>e.status===403);
 await assert.rejects(f.run({...scope,subtopic:'Outside chapter',action:'start',requestId:rid(2)}),e=>e.status===403);
 f.rows.get('class').expires=0;await assert.rejects(f.run({action:'status'}),e=>e.status===410);
});
test('speech accepts only validated actions for this live class and revision',async()=>{
 const f=fixture(),reply=await f.start(),text=reply.stage.actions[0].narration;
 assert.deepEqual(await f.run({action:'speech',revision:0,text}),{text});
 await assert.rejects(f.run({action:'speech',revision:0,text:'Speak arbitrary text.'}),e=>e.status===403);
 await assert.rejects(f.run({action:'speech',revision:99,text}),e=>e.status===403);
});
test('the Durable Object serialises duplicate starts and charges only one class start',async()=>{
 const f=fixture();let starts=0;
 const env={...f.env,TEACHER_DB:{prepare:()=>({bind:()=>({first:async()=>{starts++;return {generatedLessons:1};}})})}};
 const actor=new StudentTutorSession({storage:f.storage},env);
 const request=()=>new Request('https://internal/turn',{method:'POST',body:JSON.stringify({session,input:{...scope,id,action:'start',requestId:rid(0)}})});
 const responses=await Promise.all([actor.fetch(request()),actor.fetch(request())]);assert.equal(responses[0].status,200);assert.equal(responses[1].status,200);assert.deepEqual(await responses[0].json(),await responses[1].json());assert.equal(starts,1);
});
function client(){
 const events=[],requests=[],paints=[];let c,reply={live:true,id,revision:0,stage:C.validateStage({...next().stage,narration:next().stage.actions[0].narration})};
 const mic={start:async handlers=>{mic.handlers=handlers;},stop:()=>events.push('mic-stop')};
 const options={mic,request:async(path,p)=>{requests.push({path,...p});return {...reply,revision:p.action==='reply'?1:0};},status:m=>events.push(m),stopSpeech:()=>events.push('speech-stop'),speak:async(r,i,o)=>{o.onProgress({seconds:1,duration:2});},paint:(r,i,p)=>paints.push(p)};
 c=new V.Controller(options);return {c,events,requests,paints,options,mic};
}
test('client starts with live/start, waits for speech, and never calls lesson preparation',async()=>{
 const f=client();await f.c.start(scope,'Ravi');assert.equal(f.c.phase,'waiting');assert.deepEqual(f.requests.map(x=>x.path),['live']);assert.equal(f.requests[0].action,'start');assert.deepEqual(f.paints,[.5,1]);
 await f.c.heard('I do not know.');assert.equal(f.requests[1].action,'reply');assert.equal(f.requests[1].heard,'I do not know.');assert.equal(f.c.phase,'waiting');
});
test('interrupting stops speech immediately and the next request contains the actual doubt',async()=>{
 const f=client();await f.c.start(scope,'Ravi');f.c.phase='speaking';f.c.action=0;f.c.started();assert.equal(f.c.phase,'listening');assert.equal(f.c.interrupted,true);
 await f.c.heard('Why is that equal?');assert.equal(f.requests[1].interrupted,true);assert.equal(f.requests[1].heard,'Why is that equal?');assert.ok(f.events.includes('speech-stop'));
});
test('a late reply after pause cannot write or speak on a closed topic',async()=>{
 const f=client();await f.c.start(scope,'Ravi');let release;f.options.request=()=>new Promise(r=>release=r);const heard=f.c.heard('Please explain.');f.c.pause();const before=f.paints.length;release({live:true,id,revision:1,stage:f.c.reply.stage});await heard;assert.equal(f.paints.length,before);assert.equal(f.c.active,false);
});
test('read-only recovery returns a saved response without repeating the student answer',async()=>{
 const f=client();await f.c.start(scope,'Ravi');f.options.request=async(path,p)=>{f.requests.push({path,...p});if(p.action==='reply')throw TypeError('Connection interrupted');return {found:true,reply:{...f.c.reply,revision:1}};};
 await f.c.heard('I think it is two.');assert.deepEqual(f.requests.map(x=>x.action),['start','reply','status']);assert.equal(f.c.reply.revision,1);
});
test('retained writing preserves only matching line and diagram positions',()=>{
 assert.deepEqual(V.retained({board:'x + 3 = 5',diagram:[]},{board:'x + 3 = 5\nx = 2',diagram:[]}),['l:0']);
});
test('both entry points load live teaching and keep matching deployed scripts',async()=>{
 for(const entry of ['scimentra-teacher-ai-tools.html','teacher-mentor-v2/index.html'])assert.match(await readFile(new URL('../'+entry,import.meta.url),'utf8'),/scimentra-live-tutor\.js\?v=1/);
 for(const name of ['scimentra-live-tutor.js','scimentra-parent-tutor.js','scimentra-student-interaction.js','scimentra-personal-player.js','scimentra-mentor-ui.js'])assert.equal(await readFile(new URL('../'+name,import.meta.url),'utf8'),await readFile(new URL('../teacher-mentor-v2/'+name,import.meta.url),'utf8'));
});
