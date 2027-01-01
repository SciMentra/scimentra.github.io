import test from 'node:test';
import assert from 'node:assert/strict';
import '../scimentra-student-interaction.js';
const {Controller,stops,isEcho}=globalThis.SciMentraStudentInteraction;
const stages=[{kind:'concept'},{kind:'worked-example'},{kind:'misconception'},{kind:'recap'}];
const frames=stages.map(stage=>({stage,narration:'The lesson continues.'}));

test('checkpoints follow meaningful board stages, and spoken prompts are not answers',()=>{
  assert.deepEqual(stops(frames,stages).map(x=>[x.at,x.mode]),[[0,'warmup'],[3,'check']]);
  assert.equal(isEcho('What is 4 plus 3?','What is four plus three?'),true);
  assert.equal(isEcho('seven','What is four plus three?'),false);
});

test('spoken wrong answer gets a hint, then a correct answer continues without a resume button',async()=>{
  const turns=[],spoken=[],board=[],answers=['eight','seven'];let c;
  c=new Controller({
    lessonId:()=> 'lesson',
    request:async(_,p)=>{turns.push(p);if(p.action==='prompt')return {questionId:'q',speech:'What is four plus three?',lines:['4 + 3 = ?']};
      return p.heard==='eight'?{action:'retry',speech:'Count on from four.',lines:['4, 5, 6, 7']}:{action:'continue',speech:'Very good, seven.',lines:['4 + 3 = 7']};},
    speak:async(r,progress)=>{spoken.push(r.speech);progress(1);},stopSpeech:()=>{},
    board:(lines)=>board.push(lines),narration:()=>'',status:()=>{queueMicrotask(()=>c.heard(answers.shift()));}
  });
  c.active=true;c.controller=new AbortController();
  await c.question({mode:'warmup',round:0,stage:0});
  assert.deepEqual(turns.map(x=>x.action),['prompt','reply','reply']);
  assert.equal(turns[2].attempt,1);assert.deepEqual(board[0],['4 + 3 = ?']);
  assert.deepEqual(spoken,['What is four plus three?','Count on from four.','What is four plus three?','Very good, seven.']);
});

test('a spoken doubt interrupts board playback, is explained, and the lesson continues automatically',async()=>{
  const events=[];let c,position={index:0,seconds:1},rejectPlayback;
  c=new Controller({
    lessonId:()=> 'lesson',request:async(_,p)=>{events.push(p.mode);return {action:'resume',speech:'Here is another example.',lines:['2 + 1 = 3']};},
    speak:async(r,progress)=>{events.push(r.speech);progress(1);},stopSpeech:()=>{},
    stopPlayback:()=>rejectPlayback(Object.assign(Error('interrupted'),{cancelled:true})),
    board:()=>{},restore:()=>{},narration:()=>'',status:()=>{},complete:()=>events.push('complete'),
    playUntil:()=>{if(!rejectPlayback)return new Promise((_,reject)=>{rejectPlayback=reject;queueMicrotask(()=>{c.started();c.heard('Why do we add?');});});events.push('continued');return Promise.resolve();}
  });
  c.mic={start:async()=>{},stop:()=>{}};
  await c.run({frames:[frames[0]],stages:[stages[0]],position:()=>position,setPosition:(index,seconds)=>{position={index,seconds};},name:'Ravi',period:'evening',valid:()=>true});
  assert.deepEqual(events,['interrupt','Here is another example.','continued','complete']);
});

test('spoken board replies use measured audio seconds for progressive writing',async()=>{
  const paints=[];
  const c=new Controller({
    board:(_,__,p)=>paints.push(p),
    speak:async(_,progress)=>{
      progress({seconds:0,duration:8,known:true,audible:true});
      progress({seconds:2,duration:8,known:true,audible:true});
      progress({seconds:8,duration:8,known:true,audible:false});
    }
  });
  c.active=true;
  await c.say({speech:'We add one to two.',lines:['2 + 1 = 3']},'feedback');
  assert.deepEqual(paints,[0,0,.25,1]);
});
test('invalid or out-of-range audio progress cannot hide the reply board',async()=>{
  const paints=[];
  const c=new Controller({board:(_,__,p)=>paints.push(p),speak:async(_,p)=>{p({seconds:3,duration:0});p({seconds:20,duration:10});p(NaN);}});
  c.active=true;await c.say({speech:'Example.',lines:['Example']},'feedback');
  assert.deepEqual(paints,[0,0,1,0]);
});
test('a silent understanding check explains and continues without inventing an answer',async()=>{
 const calls=[],spoken=[];let fire,cancelled=false;
 const c=new Controller({lessonId:()=> 'lesson',schedule(fn,ms){assert.equal(ms,5000);fire=fn;return()=>{cancelled=true;};},
  request:async(_,payload)=>{calls.push(payload);return payload.action==='prompt'?{questionId:'q',speech:'Why keep both sides equal?',lines:[]}:{action:'continue',speech:'Let us work through the equality together.',lines:['Both sides stay equal']};},
  speak:async r=>spoken.push(r.speech),stopSpeech(){},board(){},narration:()=>'',status(){}});
 c.active=true;c.controller=new AbortController();const question=c.question({mode:'check',stage:1});await new Promise(setImmediate);fire();await question;
 assert.deepEqual(calls.map(p=>p.action),['prompt','silence']);assert.equal(calls[1].heard,undefined);assert.match(spoken.at(-1),/together/);c.stop();
});
test('starting a spoken answer cancels the silence timer until the complete answer arrives',async()=>{
 let cancelled=false;const calls=[];
 const c=new Controller({lessonId:()=> 'lesson',schedule(){return()=>{cancelled=true;};},
  request:async(_,payload)=>{calls.push(payload);return payload.action==='prompt'?{questionId:'q',speech:'What is four plus three?',lines:[]}:{action:'continue',speech:'Seven.',lines:[]};},
  speak:async()=>{},stopSpeech(){},board(){},narration:()=>'',status(){}});
 c.active=true;c.controller=new AbortController();const question=c.question({mode:'warmup',stage:0});await new Promise(setImmediate);c.started();assert.equal(cancelled,true);c.heard('Seven');await question;
 assert.deepEqual(calls.map(p=>p.action),['prompt','reply']);assert.equal(calls[1].heard,'Seven');c.stop();
});
test('a doubt spoken while Gemini is thinking is answered before the older feedback is spoken',async()=>{
 let release;const calls=[];
 const c=new Controller({lessonId:()=> 'lesson',request:async(_,payload)=>{calls.push(payload);return calls.length===1?new Promise(resolve=>{release=resolve;}):{action:'resume',speech:'We subtract three to undo addition.',lines:[]};},narration:()=>'',status(){},stopSpeech(){}});
 c.active=true;c.controller=new AbortController();const pending=c.response({action:'reply',mode:'warmup',stage:0,heard:'Four'});await new Promise(setImmediate);
 c.started();c.heard('Why do we subtract three?');release({action:'continue',speech:'Older feedback.',lines:[]});const result=await pending;
 assert.equal(calls.length,2);assert.equal(calls[1].mode,'interrupt');assert.equal(calls[1].heard,'Why do we subtract three?');assert.match(result.speech,/undo addition/);assert.equal(result.action,'continue');c.stop();
});
test('a completed classroom keeps listening for a final doubt until the student ends it',async()=>{
 const events=[];let c;
 c=new Controller({lessonId:()=> 'lesson',keepListening:true,request:async(_,payload)=>{events.push(payload.heard);return {action:'resume',speech:'A final explanation.',lines:[]};},
  speak:async()=>{events.push('explained');queueMicrotask(()=>c.stop());},stopSpeech(){},stopPlayback(){},board(){},restore(){},narration:()=>'',status(){},playUntil:async()=>{},
  complete(){events.push('complete');setImmediate(()=>{assert.equal(c.active,true);c.started();c.heard('One final doubt');});}});
 c.mic={start:async()=>events.push('microphone'),stop:()=>events.push('stopped')};
 await c.run({frames:[frames[0]],stages:[stages[0]],position:()=>({index:0,seconds:1}),setPosition(){},valid:()=>true});
 assert.deepEqual(events.slice(0,4),['microphone','complete','One final doubt','explained']);assert.ok(events.includes('stopped'));
});
