import test from 'node:test';
import assert from 'node:assert/strict';
import '../backend/teacher-mentor/worker.mjs';
import '../scimentra-parent-tutor.js';
import {parentTutorManage,tutorIdentity,tutorRun,tutorBody} from '../backend/teacher-mentor/parent-tutor.mjs';
import {saveParentKey} from '../backend/teacher-mentor/parent-connection.mjs';
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'},uid='parent-one';
const creds={accountId:'a'.repeat(32),apiToken:'test_parent_scoped_token_123456'},consent={guardianConsent:true,costConsent:true};
const lesson={title:'Simple Equations',subtopic:scope.subtopic,stages:[{heading:'Balance',board:'x + 5 = 12',kind:'concept',diagram:[],narration:'We keep both sides equal.',actions:[{narration:'We keep both sides equal.',diagram:[],lines:[0]}]},{heading:'Worked example',board:'x = 7',kind:'worked-example',diagram:[],narration:'Subtract five from both sides.',actions:[{narration:'Subtract five from both sides.',diagram:[],lines:[0]}]}]};
function fixture(){
  const rows=new Map(),kv=new Map(),counts=new Map(),calls=[];let allowed=true;
  const env={PARENT_TUTOR_ENABLED:'1',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),
    LESSONS:{async put(k,v){kv.set(k,typeof v==='string'?v:v.slice(0));},async get(k,type){const v=kv.get(k);if(v===undefined)return null;return type==='json'?JSON.parse(v):type==='arrayBuffer'?v.slice(0):v;},async list({prefix}){return {keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}},
    TEACHER_DB:{prepare(sql){return {bind(...args){return {async first(){if(sql.includes('mentor_account_roles'))return {parent_allowed:Number(allowed),teacher_allowed:0};if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;if(sql.includes('mentor_usage')){const event=sql.match(/RETURNING (\w+)/)[1],key=args[0]+event,n=(counts.get(key)||0);if(n>=args[3])return null;counts.set(key,n+1);return {[event]:n+1};}throw Error('Unexpected query '+sql);},async run(){rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3],updated_at:args[4]});}};}};}}
  };
  const fetcher=async(url,init)=>{calls.push({url,init});assert.equal(init.headers.Authorization,'Bearer '+creds.apiToken);assert.match(url,/^https:\/\/api.cloudflare.com\/client\/v4\/accounts\/a{32}\/ai\/run\//);assert.equal(init.redirect,'manual');
    const body=JSON.parse(init.body);if(url.includes('aura-2-en')){assert.equal(body.speaker,'orion');return new Response(new Uint8Array([73,68,51,...new Uint8Array(93)]),{headers:{'Content-Type':'audio/mpeg'}});}if(url.includes('whisper'))return Response.json({result:{text:'Why subtract five?'}});
    assert.ok(url.endsWith('/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast'));assert.equal(body.reasoning_effort,undefined);assert.equal(body.chat_template_kwargs,undefined);
    const probe=body.max_tokens===128,question=body.max_tokens===1800,review=JSON.parse(body.messages[1].content).task==='accuracy-review';return Response.json({success:true,result:{response:JSON.stringify(probe?{ok:true}:question?{answer:'Subtract five from both sides to preserve equality.'}:review?{corrections:[]}:{...lesson,stages:lesson.stages.map(({narration,...stage})=>stage)})}});
  };
  const manage=(path,input,extra={})=>parentTutorManage({env,uid,path,input,fetcher,...extra});
  async function start(){await saveParentKey(env,uid,'cloudflare-workers-ai-pilot',JSON.stringify(creds));const ticket=await manage('/parent/tutor/session',{...scope,subtopics:[scope.subtopic],...consent});const session=await tutorIdentity(new Request('https://tutor.test',{headers:{'X-Tutor-Token':ticket.token}}),env);return {ticket,session,run:(path,input,overrides={})=>tutorRun({env,session,path:'/student/tutor/'+path,input,fetcher,...overrides})};}
  return {env,rows,kv,calls,counts,manage,start,fetcher,set allowed(value){allowed=value;}};
}
test('parent grants a chapter-only teaching session using its existing encrypted connection; no credential reaches the child',async()=>{
  const f=fixture(),s=await f.start();assert.match(s.ticket.token,/^[a-f0-9]{64}$/);assert.doesNotMatch(JSON.stringify(s.ticket),new RegExp(creds.apiToken));assert.equal(f.calls.length,0);
  const saved=await s.run('lesson',scope);assert.equal(saved.lesson.title,lesson.title);assert.equal(f.calls.length,2);await s.run('lesson',scope);assert.equal(f.calls.length,2);
  await assert.rejects(s.run('lesson',{...scope,chapter:'Other chapter'}),e=>e.status===403);assert.equal(f.calls.length,2);
  const list=await s.run('library',{});assert.equal(list.lessons.length,1);assert.equal(list.lessons[0].id,saved.id);
});
test('parent consent, approved roles, token expiration and key revocation are enforced before provider usage',async()=>{
  const f=fixture();await assert.rejects(f.manage('/parent/tutor/connect',creds),/authorise/);assert.equal(f.calls.length,0);
  const {ticket}=await f.start(),request=new Request('https://tutor.test',{headers:{'X-Tutor-Token':ticket.token}});
  f.allowed=false;await assert.rejects(tutorIdentity(request,f.env),e=>e.status===403);f.allowed=true;
  const key=[...f.kv.keys()].find(k=>k.startsWith('tutor-session:')),session=JSON.parse(f.kv.get(key));f.kv.set(key,JSON.stringify({...session,expires:0}));await assert.rejects(tutorIdentity(request,f.env),/expired/);
  f.kv.set(key,JSON.stringify(session));f.rows.delete(uid);await assert.rejects(tutorIdentity(request,f.env),/connection changed/);assert.equal(f.calls.length,0);
});
test('lesson generation writes narration once and reuses its draft after an accuracy-review timeout',async()=>{
  const f=fixture(),s=await f.start();let drafts=0,reviews=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='accuracy-review'){reviews++;assert.equal(body.reasoning_effort,undefined);assert.equal(data.draft.stages[0].narration,undefined);if(reviews===1)throw Object.assign(new Error('Timed out'),{name:'TimeoutError'});}else{drafts++;assert.equal(body.chat_template_kwargs,undefined);assert.match(body.messages[0].content,/at most 500 characters/);}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),e=>e.status===504);assert.equal(drafts,1);assert.equal(reviews,1);assert.ok([...f.kv.keys()].some(k=>k.startsWith('tutor-draft:')));
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(drafts,1);assert.equal(reviews,2);assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);
});
test('accuracy review applies validated stage corrections and refuses out-of-range corrections',async()=>{
  const f=fixture(),s=await f.start();let invalid=true;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='accuracy-review'){const {narration,...stage}=lesson.stages[1];return Response.json({success:true,result:{response:JSON.stringify({corrections:[{index:invalid?999:1,stage:{...stage,board:'x = 7; check: 7 + 5 = 12'}}]})}});}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),e=>e.status===502);invalid=false;
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages[1].board,'x = 7; check: 7 + 5 = 12');assert.equal(saved.lesson.stages[1].narration,lesson.stages[1].narration);
});
test('long classes accept bounded streamed content across split UTF-8 chunks without storing reasoning text',async()=>{
  const f=fixture(),s=await f.start();
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);assert.equal(body.stream,true);assert.equal(body.response_format,undefined);
    const answer=JSON.stringify(data.task==='accuracy-review'?{corrections:[]}:{...lesson,title:'Simple Equations — balance',stages:lesson.stages.map(({narration,...stage})=>stage)});
    let wire='data: '+JSON.stringify({choices:[{delta:{reasoning_content:'Private reasoning must not be saved.'}}]})+'\n\n';
    for(let i=0;i<answer.length;i+=13)wire+='data: '+JSON.stringify(i%26?{choices:[{delta:{content:answer.slice(i,i+13)}}]}:{response:answer.slice(i,i+13)})+'\n\n';wire+='data: [DONE]\n\n';
    const bytes=new TextEncoder().encode(wire);let at=0;return new Response(new ReadableStream({pull(controller){if(at>=bytes.length){controller.close();return;}controller.enqueue(bytes.slice(at,at+7));at+=7;}}),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}});
  };
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.title,'Simple Equations — balance');assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);assert.doesNotMatch(JSON.stringify([...f.kv.values()]),/Private reasoning/);
});
test('an invalid board target receives one scoped format correction before the accuracy review',async()=>{
  const f=fixture(),s=await f.start(),bad=structuredClone(lesson);bad.stages[0].actions[0].lines=[99];let drafts=0,repairs=0,reviews=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='format-repair'){repairs++;assert.match(data.validationError,/teaching action target/);assert.equal(data.scope.subtopic,scope.subtopic);assert.match(body.messages[0].content,/ZERO-BASED/);}else if(data.task==='accuracy-review')reviews++;else{drafts++;return Response.json({result:{response:JSON.stringify(bad)}});}return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.deepEqual(saved.lesson.stages[0].actions[0].lines,[0]);assert.deepEqual([drafts,repairs,reviews],[1,1,1]);
});
test('complete one-based board numbering is normalised without another model call',async()=>{
  const f=fixture(),s=await f.start(),oneBased=structuredClone(lesson);for(const stage of oneBased.stages)stage.actions[0].lines=[1];let drafts=0;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(!data.task){drafts++;return Response.json({result:{response:JSON.stringify(oneBased)}});}assert.equal(data.task,'accuracy-review');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(drafts,1);assert.ok(saved.lesson.stages.every(stage=>stage.actions[0].lines[0]===0));
});
test('long spoken actions are split without losing explanation or repeating a board target',async()=>{
  const f=fixture(),s=await f.start(),long=structuredClone(lesson),words='We apply the same operation to each side to keep equality. '.repeat(14).trim();long.stages[0].actions[0].narration=words;long.stages[0].narration=words;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);return data.task?f.fetcher(url,init):Response.json({result:{response:JSON.stringify(long)}});};
  const saved=await s.run('lesson',scope,{fetcher}),stage=saved.lesson.stages[0];assert.equal(stage.narration,words);assert.ok(stage.actions.every(a=>a.narration.length<=500));assert.deepEqual(stage.actions.flatMap(a=>a.lines),[0]);
});
test('a failed format correction stops after one retry and never saves an invalid class',async()=>{
  const f=fixture(),s=await f.start(),bad=structuredClone(lesson);bad.stages[0].actions[0].lines=[99];let attempts=0;
  await assert.rejects(s.run('lesson',scope,{fetcher:async()=>{attempts++;return Response.json({result:{response:JSON.stringify(bad)}});}}),e=>e.status===502);
  assert.equal(attempts,2);assert.ok(![...f.kv.keys()].some(k=>k.startsWith('tutor-lesson:')));
});
test('connection saves the encrypted parent credential only after text and male voice probes both pass',async()=>{
  const f=fixture(),result=await f.manage('/parent/tutor/connect',{...creds,...consent});
  assert.equal(result.connected,true);assert.equal(f.calls.length,2);assert.equal(f.rows.get(uid).provider,'cloudflare-workers-ai');
  assert.doesNotMatch(JSON.stringify(f.rows.get(uid)),new RegExp(creds.apiToken));
});
test('connection rejects redirects without forwarding credentials and reports safe transport failures without saving the key',async()=>{
  const f=fixture(),calls=[];
  for(const status of [301,302,303,307,308]){
    await assert.rejects(f.manage('/parent/tutor/connect',{...creds,...consent},{fetcher:async(url,init)=>{calls.push(url);assert.equal(init.redirect,'manual');return new Response(null,{status,headers:{Location:'https://untrusted.invalid/collect'}});}}),e=>e.status===502&&/unexpected redirect/.test(e.message));
  }
  assert.equal(calls.length,5);assert.ok(calls.every(url=>url.startsWith('https://api.cloudflare.com/')));assert.equal(f.rows.size,0);
  await assert.rejects(f.manage('/parent/tutor/connect',{...creds,...consent},{fetcher:async()=>{throw new TypeError('Transport error '+creds.apiToken);}}),e=>e.status===503&&!e.message.includes(creds.apiToken)&&/could not be reached/.test(e.message));
  await assert.rejects(f.manage('/parent/tutor/connect',{...creds,...consent},{fetcher:async()=>{throw Object.assign(new Error('Timeout'),{name:'TimeoutError'});}}),e=>e.status===504&&/did not respond in time/.test(e.message));
  assert.equal(f.rows.size,0);
});
test('questions use the authorised paused lesson and bounded previous clarification; narration and replies use the same cached male voice',async()=>{
  const f=fixture(),s=await f.start(),saved=await s.run('lesson',scope);
  const result=await s.run('question',{id:saved.id,question:'Why subtract five?',step:1,previous:{question:'Which side?',answer:'Both sides.'}});
  const sent=JSON.parse(f.calls.at(-1).init.body).messages[1].content;assert.match(sent,/Why subtract five/);assert.match(sent,/Both sides/);assert.match(sent,/Worked example/);
  await s.run('voice',{id:saved.id,text:lesson.stages[0].narration});await s.run('voice',{id:result.id,kind:'answer',text:result.answer});const before=f.calls.length;
  await s.run('voice',{id:result.id,kind:'answer',text:result.answer});assert.equal(f.calls.length,before);
  await assert.rejects(s.run('voice',{id:saved.id,text:'An arbitrary private message'}),e=>e.status===403);
  await assert.rejects(s.run('question',{id:'f'.repeat(64),question:'Other parent lesson?'}),e=>e.status===404);
});
test('silent or malformed audio is rejected before ASR; a bounded spoken question is transcribed without storing the recording',async()=>{
  const f=fixture(),s=await f.start(),{wav}=globalThis.SciMentraLiveAudio||await import('../scimentra-live-audio.js').then(()=>globalThis.SciMentraLiveAudio);
  const pcm=new Int16Array(16000);for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(Math.sin(i*.1)*9000);
  const bytes=await wav([new Uint8Array(pcm.buffer)],16000).arrayBuffer(),audio=Buffer.from(bytes).toString('base64');
  const before=f.kv.size,result=await s.run('transcribe',{audio});assert.equal(result.text,'Why subtract five?');assert.equal(f.kv.size,before);
  const silent=await wav([new Uint8Array(32000)],16000).arrayBuffer(),count=f.calls.length;
  await assert.rejects(s.run('transcribe',{audio:Buffer.from(silent).toString('base64')}),/No clear speech/);assert.equal(f.calls.length,count);
  const malformed=Buffer.from(bytes).subarray(0,bytes.byteLength-1);malformed.writeUInt32LE(malformed.length-44,40);
  await assert.rejects(s.run('transcribe',{audio:malformed.toString('base64')}),e=>e.status===400);assert.equal(f.calls.length,count);
  assert.deepEqual(await tutorBody(new Request('https://tutor.test',{method:'POST',body:JSON.stringify({audio})})),{audio});
});
test('automatic speech capture waits through short pauses and ends after a natural silence without a Finish button',()=>{
  const {SpeechTurn}=globalThis.SciMentraParentTutor,t=new SpeechTurn(),loud=new Int16Array(512).fill(3000),quiet=new Int16Array(512);
  for(let i=0;i<8;i++)assert.equal(t.push(new Uint8Array(loud.buffer)),false);
  for(let i=0;i<10;i++)assert.equal(t.push(new Uint8Array(quiet.buffer)),false);
  for(let i=0;i<6;i++)assert.equal(t.push(new Uint8Array(loud.buffer)),false);
  let ended=false;for(let i=0;i<29;i++)ended=t.push(new Uint8Array(quiet.buffer));assert.equal(ended,true);assert.equal(t.started,true);t.reset();assert.equal(t.started,false);
});
