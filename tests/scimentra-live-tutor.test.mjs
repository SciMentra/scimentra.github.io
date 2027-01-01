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
 const run=input=>runLiveTutor({env,session,input:{id,...input},storage,authorize,generate:async(system,data,schema)=>{calls.push({system,data,schema});return structuredClone(typeof output==='function'?output(data,calls.length,system):output);}});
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
test('a malformed board gets one format repair before the answer is committed',async()=>{
 const f=fixture();await f.start();f.output=(data,count)=>count===1?{...next(),stage:{...next().stage,actions:[{narration:'We begin with the balance.',lines:[9],diagram:[]}]}}:{...next(),stage:{...next().stage,board:undefined,boardLines:['x + 3 = 5']},awaitingAnswer:false};
 const reply=await f.run({action:'reply',revision:0,requestId:rid(1),heard:'Explain it.'});
 assert.equal(f.calls.length,2);assert.match(f.calls[1].system,/Format correction/);assert.equal(f.calls[1].data.student.heard,'Explain it.');assert.equal(reply.stage.board,'x + 3 = 5');assert.equal(reply.awaitingAnswer,false);assert.equal(f.rows.get('class').history.length,1);
 const bad=fixture();await bad.start();bad.output={...next(),stage:{...next().stage,diagram:[{kind:'script'}]}};
 await assert.rejects(bad.run({action:'reply',revision:0,requestId:rid(1),heard:'Explain.'}),e=>e.status===502);assert.equal(bad.calls.length,2);assert.equal(bad.rows.get('class').revision,0);
});
test('silent continuation never invents an answer and periodic checks do not block the lesson',async()=>{
 const f=fixture();await f.start();f.output=data=>({...next(),awaitingAnswer:data.followup.mustCheck});
 await assert.rejects(f.run({action:'continue',reason:'teaching',revision:0,requestId:rid(1)}),e=>e.status===409);assert.equal(f.calls.length,0);
 await f.run({action:'continue',reason:'silence',revision:0,requestId:rid(1)});assert.equal(f.calls[0].data.student,null);assert.equal(f.rows.get('class').history[0].student,null);
 const input={action:'continue',reason:'teaching',revision:1,requestId:rid(2)},second=await f.run(input);assert.deepEqual(await f.run(input),second);assert.equal(f.calls.length,2);
 const check=await f.run({action:'continue',reason:'teaching',revision:2,requestId:rid(3)});assert.equal(check.awaitingAnswer,true);assert.equal(f.calls[2].data.followup.mustCheck,true);
 const continued=await f.run({action:'continue',reason:'silence',revision:3,requestId:rid(4)});assert.equal(continued.awaitingAnswer,false);assert.equal(f.calls[3].data.student,null);assert.equal(f.calls[3].data.followup.mustCheck,false);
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
 let scheduled=null;
 const options={mic,schedule:(run,ms)=>{scheduled={run,ms};return()=>{scheduled=null;};},request:async(path,p)=>{requests.push({path,...p});return {...reply,revision:p.action==='reply'?1:0};},status:m=>events.push(m),stopSpeech:()=>events.push('speech-stop'),speak:async(r,i,o)=>{o.onProgress({seconds:1,duration:2});},paint:(r,i,p)=>paints.push(p)};
 c=new V.Controller(options);return {c,events,requests,paints,options,mic,get scheduled(){return scheduled;}};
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
test('the microphone stays active after a rejected step and the next spoken question can recover',async()=>{
 const f=client();await f.c.start(scope,'Ravi');let failed=true;
 f.options.request=async(path,p)=>{f.requests.push({path,...p});if(p.action==='status')return {found:false,reply:f.c.reply};if(failed)throw Object.assign(Error('A teaching step could not be formed.'),{status:502});return {...f.c.reply,revision:1};};
 await f.c.heard('Please explain.');assert.equal(f.c.active,true);assert.equal(f.c.phase,'waiting');assert.ok(!f.events.includes('mic-stop'));assert.equal(f.scheduled,null);
 failed=false;await f.c.heard('Why do we subtract three?');assert.equal(f.c.reply.revision,1);assert.equal(f.c.active,true);assert.equal(f.c.phase,'waiting');
});
test('a doubt spoken during an automatic continuation is queued and answered before the unspoken turn',async()=>{
 const f=client();await f.c.start(scope,'Ravi');let finish;let calls=0;
 f.options.request=async(path,p)=>{f.requests.push({path,...p});if(!calls++)return new Promise(resolve=>{finish=resolve;});return {...f.c.reply,revision:2,awaitingAnswer:true};};
 f.c.reply={...f.c.reply,awaitingAnswer:false};const advancing=f.c.advance();await new Promise(setImmediate);
 f.c.started();assert.equal(f.mic.handlers.accept(),true);await f.c.heard('Why must both sides remain equal?');
 const speaks=f.events.filter(x=>x==='speech-stop').length;finish({...f.c.reply,revision:1,awaitingAnswer:false});await advancing;
 assert.deepEqual(f.requests.slice(-2).map(x=>x.action),['continue','reply']);assert.match(f.requests.at(-1).heard,/both sides/);assert.equal(f.requests.at(-1).heardDuringRevision,0);assert.equal(f.requests.at(-1).revision,1);assert.equal(f.c.reply.revision,2);assert.ok(f.events.filter(x=>x==='speech-stop').length>=speaks);
});
test('the lesson keeps teaching through silence, handles a spoken doubt, and resumes automatically',async()=>{
 const f=fixture(),spoken=[],requests=[];let scheduled,handlers;
 f.output=(data,count)=>({...next(count===2?'What is the inverse of addition?':data.student?'Subtracting the same amount preserves equality. Let us return to our equation.':'We use a balance to understand an equation.'),awaitingAnswer:count===2});
 const c=new V.Controller({mic:{start:async h=>{handlers=h;},stop(){}},schedule:(run,ms)=>{scheduled={run,ms};return()=>{scheduled=null;};},request:async(path,p)=>{requests.push(p);return f.run(p);},status(){},stopSpeech(){},speak:async(reply,at,o)=>{spoken.push(reply.stage.actions[at].narration);o.onProgress({seconds:1,duration:1});}});
 await c.start(scope,'Ravi');assert.equal(scheduled.ms,5000);await scheduled.run();assert.equal(scheduled.ms,0);await scheduled.run();assert.equal(scheduled.ms,5000);
 handlers.onStart();assert.equal(scheduled,null);await handlers.onText('Why do we subtract on both sides?');assert.equal(scheduled.ms,0);await scheduled.run();
 assert.deepEqual(requests.map(x=>x.action),['start','continue','continue','reply','continue']);assert.equal(requests[1].reason,'silence');assert.match(spoken.join(' '),/return to our equation/);assert.equal(c.active,true);assert.equal(f.calls[2].data.student.heard,'Why do we subtract on both sides?');c.pause();assert.equal(scheduled,null);
});
test('starting to speak or closing cancels a scheduled continuation',async()=>{
 const f=client();await f.c.start(scope,'Ravi');const stale=f.scheduled;assert.equal(stale.ms,5000);f.c.started();assert.equal(f.scheduled,null);await stale.run();assert.equal(f.requests.length,1);f.c.pause();await stale.run();assert.equal(f.requests.length,1);
});
test('retained writing preserves only matching line and diagram positions',()=>{
 assert.deepEqual(V.retained({board:'x + 3 = 5',diagram:[]},{board:'x + 3 = 5\nx = 2',diagram:[]}),['l:0']);
});
test('both entry points load live teaching and keep matching deployed scripts',async()=>{
 for(const entry of ['scimentra-teacher-ai-tools.html','teacher-mentor-v2/index.html'])assert.match(await readFile(new URL('../'+entry,import.meta.url),'utf8'),/scimentra-live-tutor\.js\?v=2/);
 for(const name of ['scimentra-live-tutor.js','scimentra-parent-tutor.js','scimentra-student-interaction.js','scimentra-personal-player.js','scimentra-mentor-ui.js'])assert.equal(await readFile(new URL('../'+name,import.meta.url),'utf8'),await readFile(new URL('../teacher-mentor-v2/'+name,import.meta.url),'utf8'));
});

test('health identifies the prepared student tutor deployment',async()=>{
 const response=await handle(new Request('https://mentor.test/health',{headers:{Origin:'https://scimentra.github.io'}}),{ALLOWED_ORIGINS:'https://scimentra.github.io'});
 assert.equal(response.status,200);
 const health=await response.json();assert.equal(health.studentPreparedTutorVersion,2);assert.equal(health.studentDualProviderVersion,1);assert.equal(health.studentPreparationProvider,'groq');assert.equal(health.studentInteractionProvider,'gemini');assert.equal(health.studentVoiceLocale,'en-IN');
});
