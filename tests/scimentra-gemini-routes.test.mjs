import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {callRoute,generateText,extractText} from '../backend/teacher-mentor/gemini-api.mjs';
import '../scimentra-handwriting-engine.js';
import '../scimentra-math-engine.js';
import '../scimentra-mentor-contract.js';
import '../scimentra-chalk-board.js';
import '../scimentra-live-audio.js';
import '../scimentra-prepared-science.js';
const C=globalThis.SciMentraMentorContract;
test('GenerateContent uses a structured schema and ignores thought parts',async()=>{
  let request;
  const result=await callRoute({},async(url,init)=>{request={url,headers:init.headers,body:JSON.parse(init.body)};return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{thought:true,text:'private reasoning'},{text:'{"answer":42}'}]}}]});},'private-test-key',{model:'gemini-3.5-flash-lite',api:'generateContent'},{input:'A lesson',system:'Teach accurately',schema:{type:'object'},maxOutputTokens:9000});
  assert.match(request.url,/models\/gemini-3\.5-flash-lite:generateContent$/);assert.equal(request.body.generationConfig.responseMimeType,'application/json');assert.deepEqual(request.body.generationConfig.responseJsonSchema,{type:'object'});assert.equal(request.headers['x-goog-api-key'],'private-test-key');assert.equal(result.text,'{"answer":42}');assert.doesNotMatch(JSON.stringify(request.body),/private-test-key/);
});
test('actual generation falls back within the configured models and returns the successful route',async()=>{
  const seen=[];
  const result=await generateText({GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODEL:'backup'},async(url,init)=>{const body=JSON.parse(init.body),model=body.model || /models\/([^:]+)/.exec(url)?.[1];seen.push(model);return model==='primary'?new Response('',{status:503}):Response.json({candidates:[{content:{parts:[{text:'OK'}]}}]});},'one-teacher-key',{input:'OK'});
  assert.deepEqual(seen,['primary','primary','backup']);assert.deepEqual(result.route,{model:'backup',api:'generateContent'});
});
test('authentication, permissions, credits and quota do not trigger repeated model requests',async()=>{
  for(const status of [401,402,403,429]){let calls=0;await assert.rejects(generateText({GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODEL:'backup'},async()=>{calls++;return new Response('',{status});},'test-key',{input:'OK'}),error=>error.status===status);assert.equal(calls,1);}
});
test('a transient failure retries the verified teacher model once before unverified fallbacks',async()=>{
  const seen=[],preferred={model:'verified-lite',api:'generateContent'};
  const result=await generateText({GEMINI_MODEL:'unverified-primary'},async url=>{seen.push(/models\/([^:]+)/.exec(url)?.[1]);return seen.length===1?new Response('',{status:503}):Response.json({candidates:[{content:{parts:[{text:'A complete answer'}]}}]});},'test-key',{input:'A lesson'},preferred);
  assert.deepEqual(seen,['verified-lite','verified-lite']);assert.deepEqual(result.route,preferred);
});
test('incomplete, empty or oversized HTTP 200 responses cannot establish successful generation',async()=>{
  assert.throws(()=>extractText({candidates:[{finishReason:'MAX_TOKENS',content:{parts:[{text:'unfinished'}]}}]},'generateContent'));
  for(const text of ['', 'x'.repeat(180001)])await assert.rejects(callRoute({},async()=>Response.json({candidates:[{content:{parts:[{text}]}}]}),'test-key',{model:'one',api:'generateContent'},{input:'OK'}));
});
test('lesson cache separates duration and explanation language',()=>{
  const scope={className:'6th Class',subject:'Math',chapter:'Powers',subtopic:'Multiplication'};
  assert.notEqual(C.key(scope),C.key({...scope,duration:10}));assert.notEqual(C.key(scope),C.key({...scope,language:'Telugu'}));
});
test('activation only accepts the entire phrase, with ordinary spacing and punctuation variations',()=>{
  const window={};vm.runInNewContext(readFileSync(new URL('../scimentra-mentor-ui.js',import.meta.url),'utf8'),{window});
  const match=window.SciMentraMentorUI.activation;
  for(const value of ['SciMentra, unlock wisdom!',' SCI MENTRA unlock WISDOM '])assert.equal(match(value),true);
  for(const value of ['start','unlock wisdom','please say SciMentra unlock wisdom','SciMentra123 unlock wisdom','SciMentra unlock wisdom and explain','SciMentraఆ unlock wisdom'])assert.equal(match(value),false);
});
test('clean-font mathematics keeps fractions, nested roots, powers and subscripts on valid baselines',()=>{
  const box=globalThis.SciMentraChalkBoard.mathBox(globalThis.SciMentraMath.parse('H_{2} + x^{3} = \\frac{1}{\\sqrt{4}}'),26,(s,size)=>s.length*size*.55);
  assert.ok(box.width>0);assert.ok(box.ascent>26);assert.ok(box.descent>0);for(const item of box.items){assert.ok(Number.isFinite(item.x));assert.ok(Number.isFinite(item.y));}assert.ok(box.items.some(i=>i.type==='line'));assert.ok(box.items.some(i=>i.type==='text'&&i.text==='3'&&i.y<0));assert.ok(box.items.some(i=>i.type==='text'&&i.text==='2'&&i.y>0));
});
test('generated natural audio is stored as a valid PCM WAV without altering samples',async()=>{
  const samples=new Uint8Array([0,0,255,127,0,128]),blob=globalThis.SciMentraLiveAudio.wav([samples],24000),bytes=new Uint8Array(await blob.arrayBuffer()),view=new DataView(bytes.buffer);
  assert.equal(new TextDecoder().decode(bytes.slice(0,4)),'RIFF');assert.equal(view.getUint32(24,true),24000);assert.equal(view.getUint16(22,true),1);assert.equal(view.getUint32(40,true),6);assert.deepEqual(bytes.slice(44),samples);
});
test('live interruptions stop every queued audio source',()=>{
  let stopped=0;const voice=new globalThis.SciMentraLiveAudio.LiveAudio({});voice.sources.add({stop(){stopped++;}});voice.sources.add({stop(){stopped++;}});voice.end=999;voice.clearAudio();assert.equal(stopped,2);assert.equal(voice.sources.size,0);assert.equal(voice.end,0);
});
test('prepared Mathematics, Physics and Chemistry pilots satisfy the full lesson and diagram contract',()=>{
  for(const [topic,stages] of Object.entries(globalThis.SciMentraPreparedScience.lessons)){
    const value={title:topic,subtopic:topic,stages};assert.equal(C.validate(value,{subtopic:topic}).stages.length,stages.length);assert.ok(stages.filter(s=>s.kind==='worked-example').length>=2);
    for(const stage of stages){const box=globalThis.SciMentraChalkBoard.mathBox(globalThis.SciMentraMath.parse(stage.board.replace(/\n/g,' ')),26,(s,size)=>s.length*size*.55);assert.ok(Number.isFinite(box.width));}
  }
});
test('scientific units use clean-font Unicode instead of a restricted handwriting alphabet',()=>{
  const value={title:'Units',subtopic:'Units',stages:[{heading:'Resistance',board:'R = 5 Ω',narration:'Resistance is five ohms.',kind:'concept',diagram:[]},{heading:'Worked example',board:'V = IR\nV = 2 × 5 = 10 V',narration:'Two amperes through five ohms gives ten volts.',kind:'worked-example',diagram:[]}]};assert.equal(C.validate(value,{subtopic:'Units'}).stages[0].board,'R = 5 Ω');
});

test('a new teacher cannot replay the previous teacher audio cache',async()=>{
  let reads=0;const voice=new globalThis.SciMentraLiveAudio.LiveAudio({getOwner:()=> 'teacher-b',store:{owner:'teacher-a',getAudio:async()=>{reads++;return new Blob();}}});voice.unlock=async()=>{};voice.open=async()=>{throw Error('new connection required');};
  await assert.rejects(voice.narrate({className:'6',subject:'Math',chapter:'Powers',subtopic:'Product'},'An explanation',{key:'old-audio'}),/new connection required/);assert.equal(reads,0);
});
test('an account switch closes the previous teacher Live socket before requesting another token',async()=>{
  let closed=false;const scope={className:'6',subject:'Math',chapter:'Powers',subtopic:'Product'},voice=new globalThis.SciMentraLiveAudio.LiveAudio({getOwner:()=> 'teacher-b',requestToken:async()=>{throw Error('fresh-token-request');}});voice.unlock=async()=>{};voice.ws={readyState:1,close(){closed=true;}};voice.scopeKey=C.key(scope)+'|teacher-a';
  await assert.rejects(voice.open(scope),/fresh-token-request/);assert.equal(closed,true);
});
