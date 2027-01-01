import test from 'node:test';
import assert from 'node:assert/strict';
import '../scimentra-parent-tutor.js';
const {lessonSteps,streamFrames}=globalThis.SciMentraParentTutor;
const scope={className:'6th Class',chapter:'Algebra'};
const fast=async()=>{};
test('a lost generation response resumes from a saved checkpoint without repeating a paid step',async()=>{
  const calls=[],progress=[];
  const request=async(_,p)=>{
    calls.push({...p});
    if(calls.length===1)return {preparing:true,preparationId:'a',progress:0,checkpoint:0,message:'Starting'};
    if(calls.length===2)throw TypeError('Failed to fetch');
    if(calls.length===3){assert.equal(p.startOnly,true);return {preparing:true,preparationId:'a',progress:4,checkpoint:2,message:'Saved'};}
    assert.equal(p.preparationId,'a');return {id:'lesson',lesson:{}};
  };
  const out=await lessonSteps(request,scope,{wait:fast,onProgress:m=>progress.push(m)});
  assert.equal(out.id,'lesson');assert.equal(calls.length,4);
  assert.equal(calls.filter(x=>!x.startOnly).length,2);assert.ok(progress.some(x=>x.includes('Checking saved')));
});
test('a disconnected request with no saved advance stops without repeating generation',async()=>{
  let writes=0;
  const request=async(_,p)=>{
    if(!p.startOnly){writes++;throw TypeError('Failed to fetch');}
    return {preparing:true,preparationId:'a',progress:0,checkpoint:0,message:'Starting'};
  };
  await assert.rejects(lessonSteps(request,scope,{wait:fast}),/Select Prepare lesson to resume/);
  assert.equal(writes,1);
});
test('a failed start of a fresh regeneration does not silently open an old lesson',async()=>{
  let calls=0;await assert.rejects(lessonSteps(async()=>{calls++;throw TypeError('Failed to fetch');},scope,{regenerate:true,wait:fast}),/starting the new class/);
  assert.equal(calls,1);
});
test('voice clips are loaded one ahead while the first explanation is already playing',async()=>{
  const events=[];let release;
  const second=new Promise(r=>release=r);
  const run=streamFrames([0,1,2],{
    load:async i=>{events.push('load'+i);if(i===1)await second;return i;},
    play:async i=>{events.push('play'+i);},
    ready:i=>i===0,onBuffering:b=>events.push('buffer'+b)
  });
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(events,['load0','load1','play0','buffertrue']);
  release();await run;
  assert.deepEqual(events,['load0','load1','play0','buffertrue','bufferfalse','load2','play1','buffertrue','bufferfalse','play2']);
});
test('voice failures and cancellation stop the stream instead of skipping a section',async()=>{
  const played=[],ac=new AbortController();
  await assert.rejects(streamFrames([0,1,2],{
    load:async i=>{if(i===1)throw Error('Voice unavailable');return i;},
    play:async i=>played.push(i),ready:()=>true,signal:ac.signal
  }),/Voice unavailable/);
  assert.deepEqual(played,[0]);
  ac.abort();
  await assert.rejects(streamFrames([0],{load:async()=>0,play:async()=>assert.fail(),ready:()=>true,signal:ac.signal}),e=>e.cancelled);
});

test('a repeated preparation checkpoint is checked without repeating generation',async()=>{
  const calls=[];
  const request=async(_,p)=>{
    calls.push({...p});
    if(calls.length<=2)return {preparing:true,preparationId:'a',progress:4,checkpoint:2,message:'Saved'};
    assert.equal(p.startOnly,true);
    return {preparing:true,preparationId:'a',progress:4,checkpoint:2,message:'Saved'};
  };
  await assert.rejects(lessonSteps(request,scope,{wait:fast}),/stopped at the same saved section/);
  assert.equal(calls.length,5);
  assert.equal(calls.filter(x=>!x.startOnly).length,1);
});
test('a delayed checkpoint can advance during read-only recovery and finish',async()=>{
  const calls=[];
  const request=async(_,p)=>{
    calls.push({...p});
    if(calls.length<=2)return {preparing:true,preparationId:'a',progress:0,checkpoint:0,message:'Starting'};
    if(calls.length===3)return {preparing:true,preparationId:'a',progress:4,checkpoint:2,message:'Saved'};
    return {id:'lesson',lesson:{}};
  };
  assert.equal((await lessonSteps(request,scope,{wait:fast})).id,'lesson');
  assert.equal(calls[2].startOnly,true);
  assert.equal(calls.filter(x=>!x.startOnly).length,2);
});
test('a completed lesson recovered while waiting does not trigger another generation',async()=>{
  let calls=0;
  const request=async()=>++calls<3?{preparing:true,preparationId:'a',progress:0,checkpoint:0,message:'Starting'}:{id:'lesson',lesson:{}};
  assert.equal((await lessonSteps(request,scope,{wait:fast})).id,'lesson');
  assert.equal(calls,3);
});
test('cancelling a stalled preparation prevents further status or generation requests',async()=>{
  let calls=0;const ac=new AbortController();
  const request=async()=>{calls++;return {preparing:true,preparationId:'a',progress:0,checkpoint:0,message:'Starting'};};
  await assert.rejects(lessonSteps(request,scope,{signal:ac.signal,wait:async()=>{ac.abort();}}),e=>e.cancelled);
  assert.equal(calls,2);
});

test('a temporary Groq rate limit waits for the supplied delay and resumes the same saved step',async()=>{
 const calls=[],waits=[],messages=[];
 const request=async(_,input)=>{
  calls.push({...input});
  if(calls.length===1)return {preparing:true,preparationId:'saved',progress:10,checkpoint:2,message:'Saved'};
  if(calls.length===2)throw Object.assign(Error('Groq needs a pause.'),{provider:'groq',status:429,retryable:true,retryAfterSeconds:12});
  assert.equal(input.preparationId,'saved');assert.equal(input.regenerate,false);return {id:'ready'};
 };
 assert.equal((await lessonSteps(request,scope,{wait:async ms=>waits.push(ms),onProgress:m=>messages.push(m)})).id,'ready');
 assert.deepEqual(waits,[5000,5000,2000]);assert.equal(calls.length,3);assert.ok(messages.some(m=>m.includes('continue automatically')));
});

test('a successful checkpoint cooldown is honored without being mistaken for stalled preparation',async()=>{
 const waits=[];let calls=0;
 const request=async(_,input)=>{
  calls++;
  if(calls===1)return {preparing:true,preparationId:'saved',progress:10,checkpoint:2,waitSeconds:6};
  assert.equal(input.preparationId,'saved');assert.equal(input.startOnly,false);return {id:'ready'};
 };
 assert.equal((await lessonSteps(request,scope,{wait:async ms=>waits.push(ms)})).id,'ready');assert.deepEqual(waits,[5000,1000]);assert.equal(calls,2);
});

test('daily limits, oversized requests and unrelated application limits never trigger automatic Groq retries',async()=>{
 for(const error of [Object.assign(Error('Daily limit'),{provider:'groq',status:429,retryable:false,retryAfterSeconds:60}),Object.assign(Error('Too large'),{provider:'groq',status:413,retryable:false}),Object.assign(Error('App limit'),{status:429})]){
  let calls=0;await assert.rejects(lessonSteps(async()=>{calls++;throw error;},scope,{wait:async()=>assert.fail('Must not wait')}),e=>e===error);assert.equal(calls,1);
 }
});

test('temporary rate retries are bounded and a cancel during a cooldown sends no further generation',async()=>{
 let calls=0;const rate=Object.assign(Error('Temporary rate'),{provider:'groq',status:429,retryable:true,retryAfterSeconds:1});
 await assert.rejects(lessonSteps(async()=>{calls++;throw rate;},scope,{wait:fast}),e=>e===rate);assert.equal(calls,4);
 calls=0;const ac=new AbortController();
 await assert.rejects(lessonSteps(async()=>{calls++;return {preparing:true,preparationId:'saved',progress:10,checkpoint:2,waitSeconds:60};},scope,{signal:ac.signal,wait:async()=>ac.abort()}),e=>e.cancelled);
 assert.equal(calls,1);
});

