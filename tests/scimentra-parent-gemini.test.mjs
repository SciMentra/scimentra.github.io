import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import '../backend/teacher-mentor/worker.mjs';
import '../scimentra-live-audio.js';
import {parentTutorManage,tutorIdentity,tutorRun,tutorMetadata,StudentTutorSession} from '../backend/teacher-mentor/parent-tutor.mjs';
import {saveParentKey,openParentKey} from '../backend/teacher-mentor/parent-connection.mjs';
import {geminiCredential,geminiSpeech,geminiText} from '../backend/teacher-mentor/parent-gemini.mjs';
import {geminiTestKey,geminiJSON,geminiVoice,geminiTranscript,voiceWav} from './helpers/parent-gemini-fixture.mjs';
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Constants and Variables',language:'English'};
const uid='gemini-parent',consent={guardianConsent:true,costConsent:true};
const stage={heading:'A constant',kind:'concept',board:'5 is a constant',diagram:[],actions:[{narration:'Five stays the same. Can you name another constant?',lines:[0],diagram:[]}]};
function fixture(apiKey=geminiTestKey){
 const rows=new Map(),kv=new Map(),calls=[],actors=new Map(),counts=new Map();
 const env={PARENT_TUTOR_ENABLED:'1',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),GEMINI_MODEL:'gemini-3.8-flash',GEMINI_FALLBACK_MODEL:'gemini-3.6-flash',GEMINI_TTS_MODEL:'gemini-3.8-flash-tts',
  LESSONS:{put:async(k,v)=>kv.set(k,v),get:async(k,type)=>{const v=kv.get(k);return v===undefined?null:type==='json'?JSON.parse(v):v;},list:async()=>({keys:[]})},
  TEACHER_DB:{prepare:sql=>({bind:(...args)=>({first:async()=>{
   if(sql.includes('mentor_account_roles'))return {parent_allowed:1,teacher_allowed:0};
   if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;
   if(sql.includes('mentor_usage')){const event=/RETURNING (\w+)/.exec(sql)[1];counts.set(event,(counts.get(event)||0)+1);return {[event]:counts.get(event)};}
   throw Error('Unexpected database read');
  },run:async()=>{rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3],updated_at:args[4]});}})})}
 };
 env.STUDENT_TUTOR={idFromName:name=>name,get:name=>{
  if(!actors.has(name)){
   const map=new Map(),storage={get:async k=>structuredClone(map.get(k)),put:async(k,v)=>map.set(k,structuredClone(v)),setAlarm:async()=>{},deleteAll:async()=>map.clear()};
   actors.set(name,new StudentTutorSession({storage},env));
  }
  return {fetch:(url,init)=>actors.get(name).fetch(new Request(url,init))};
 }};
 const fetcher=async(url,init)=>{
  calls.push({url,init});assert.match(url,/^https:\/\/generativelanguage.googleapis.com\/v1beta\//);assert.ok(!url.includes(apiKey));assert.equal(init.headers['x-goog-api-key'],apiKey);assert.equal(init.redirect,'manual');
  const body=JSON.parse(init.body);
  if(body.response_format?.type==='audio'){assert.deepEqual(body.generation_config.speech_config,[{voice:'Charon'}]);assert.equal(body.store,false);return geminiVoice();}
  if(body.input?.some?.(p=>p.type==='audio')){assert.equal(body.input[0].mime_type,'audio/wav');assert.equal(body.store,false);return geminiTranscript('Why does five stay the same?');}
  const data=JSON.parse(body.contents[0].parts[0].text);
  return geminiJSON(data.student?{stage,expected:'Another fixed number.',learning:'Explained a constant; waiting for a new example.',complete:false}:{ok:true});
 };
 const manage=(path,input,overrides={})=>parentTutorManage({env,uid,path,input,fetcher,...overrides});
 async function ticket(){const value=await manage('/parent/tutor/session',{...scope,subtopics:[scope.subtopic],...consent});const session=await tutorIdentity(new Request('https://tutor.test',{headers:{'X-Tutor-Token':value.token}}),env);return {value,session,run:(path,input)=>tutorRun({env,session,path:'/student/tutor/'+path,input,fetcher})};}
 return {env,rows,kv,calls,actors,counts,fetcher,manage,ticket,connect:()=>manage('/parent/tutor/connect',{apiKey,...consent})};
}
test('long AI Studio authorization keys reach both Gemini probes and the encrypted vault intact',async()=>{
 const apiKey='AQ.'+'synthetic_key-09_'.repeat(45),f=fixture(apiKey);
 assert.equal(geminiCredential({apiKey:'  '+apiKey+'\n'}).apiKey,apiKey);
 await f.connect();assert.equal(f.calls.length,2);
 const saved=JSON.parse(await openParentKey(f.env,uid,'gemini',f.rows.get(uid)));assert.equal(saved.apiKey,apiKey);
 const {value}=await f.ticket();assert.equal(value.provider,'gemini');assert.ok(!JSON.stringify(value).includes(apiKey));
});
test('parent key validation rejects missing, oversized and unsafe header values',()=>{
 for(const apiKey of ['', 'short', 'AQ.'+'x'.repeat(1600), 'AQ.'+'a'.repeat(30)+'\r\nX-Injected: value', 'AQ.'+'a'.repeat(30)+' b'])assert.throws(()=>geminiCredential({apiKey}),e=>e.status===400);
});
test('new parent setup accepts only a Gemini key and stores it encrypted after both probes pass',async()=>{
 const f=fixture();await assert.rejects(f.manage('/parent/tutor/connect',{accountId:'a'.repeat(32),apiToken:'old_workers_account_token',...consent}),e=>e.status===400);assert.equal(f.calls.length,0);
 const result=await f.connect();assert.deepEqual(result,{connected:true,provider:'gemini'});assert.equal(f.calls.length,2);assert.equal(f.rows.get(uid).provider,'gemini');assert.ok(!JSON.stringify(result).includes(geminiTestKey));assert.ok(!f.rows.get(uid).ciphertext.includes(geminiTestKey));
 const saved=JSON.parse(await openParentKey(f.env,uid,'gemini',f.rows.get(uid)));assert.equal(saved.apiKey,geminiTestKey);assert.equal(saved.route.model,'gemini-3.8-flash');
 const {value}=await f.ticket();assert.equal(value.provider,'gemini');assert.ok(!JSON.stringify(value).includes(geminiTestKey));assert.equal((await tutorMetadata(f.env,uid)).tutorConnected,true);
});
test('a rejected Gemini voice probe does not overwrite an existing credential',async()=>{
 const f=fixture();await f.connect();const previous=f.rows.get(uid);
 const fetcher=(url,init)=>JSON.parse(init.body).response_format?.type==='audio'?Response.json({error:{message:'private diagnostics'}},{status:429}):f.fetcher(url,init);
 await assert.rejects(f.manage('/parent/tutor/connect',{apiKey:geminiTestKey,...consent},{fetcher}),e=>e.status===429&&/quota/.test(e.message));assert.deepEqual(f.rows.get(uid),previous);
});
test('the complete live teaching, speech and answer-recognition path uses only the parent Gemini key',async t=>{
 const f=fixture();await f.connect();const {run}=await f.ticket(),oldFetch=globalThis.fetch;globalThis.fetch=f.fetcher;t.after(()=>{globalThis.fetch=oldFetch;});
 const before=f.calls.length,opening=await run('live',{...scope,action:'start',requestId:crypto.randomUUID(),name:'Ravi'});assert.equal(f.calls.length,before);assert.match(opening.stage.narration,/Hi, Ravi/);
 const speech=await run('voice',{kind:'live',id:opening.id,revision:0,text:opening.stage.actions[0].narration});assert.equal(speech.mimeType,'audio/wav');assert.equal(Buffer.from(speech.audio).subarray(0,4).toString(),'RIFF');
 const reply=await run('live',{action:'reply',id:opening.id,revision:0,requestId:crypto.randomUUID(),heard:'I do not know.'});assert.equal(reply.revision,1);assert.equal(reply.stage.board,'5 is a constant');assert.equal(reply.expected,undefined);assert.equal(reply.learning,undefined);
 const latest=JSON.parse(f.calls.at(-1).init.body);assert.equal(JSON.parse(latest.contents[0].parts[0].text).student.heard,'I do not know.');assert.equal(latest.generationConfig.thinkingConfig.thinkingLevel,'low');assert.equal(latest.generationConfig.responseMimeType,'application/json');
 const audio=voiceWav(),view=new DataView(audio.buffer);view.setUint32(24,16000,true);view.setUint32(28,32000,true);const size=f.kv.size;
 const recognised=await run('transcribe',{audio:Buffer.from(audio).toString('base64')});assert.equal(recognised.text,'Why does five stay the same?');assert.equal(f.kv.size,size);
 assert.ok(f.calls.every(x=>x.url.startsWith('https://generativelanguage.googleapis.com/')));
});
test('a student cannot synthesize arbitrary text with the parent key',async()=>{
 const f=fixture();await f.connect();const {run}=await f.ticket();const opening=await run('live',{...scope,action:'start',requestId:crypto.randomUUID()});const before=f.calls.length;
 await assert.rejects(run('voice',{kind:'live',id:opening.id,revision:0,text:'Read an arbitrary private message.'}),e=>e.status===403);assert.equal(f.calls.length,before);
});
test('old Workers AI connections do not count as Gemini connections and cannot start live teaching',async()=>{
 const f=fixture();await saveParentKey(f.env,uid,'cloudflare-workers-ai',JSON.stringify({accountId:'a'.repeat(32),apiToken:'legacy_workers_token_123456'}));
 assert.equal((await tutorMetadata(f.env,uid)).tutorConnected,false);const {run}=await f.ticket();await assert.rejects(run('live',{...scope,action:'start',requestId:crypto.randomUUID()}),e=>e.status===409&&/Gemini API key/.test(e.message));assert.equal(f.calls.length,0);
});
test('an already encrypted plain Gemini key can be reused without requesting an account ID',async()=>{
 const f=fixture();await saveParentKey(f.env,uid,'gemini',geminiTestKey);const {value}=await f.ticket();assert.equal(value.provider,'gemini');assert.equal(f.calls.length,0);
});
test('Gemini authentication and quota errors never fall back to another project or provider',async()=>{
 const c={...geminiCredential({apiKey:geminiTestKey}),settings:{GEMINI_MODEL:'gemini-3.8-flash',GEMINI_FALLBACK_MODEL:'gemini-3.6-flash',GEMINI_TTS_MODEL:'gemini-3.8-flash-tts',GEMINI_TTS_FALLBACK:'gemini-3.8-flash-lite-tts'}};
 for(const status of [401,403,429])for(const run of [fetcher=>geminiText(c,'Return JSON.',{},fetcher),fetcher=>geminiSpeech(c,'Hello.',fetcher)]){
  let calls=0;await assert.rejects(run(async()=>{calls++;return Response.json({error:{message:geminiTestKey}},{status});}),e=>e.status===status&&!e.message.includes(geminiTestKey));assert.equal(calls,1);
 }
});
test('the parent Gemini voice rejects redirects and invalid or incomplete audio',async()=>{
 const c={...geminiCredential({apiKey:geminiTestKey}),settings:{}};let calls=0;
 await assert.rejects(geminiSpeech(c,'Hello.',async(url,init)=>{calls++;assert.equal(init.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://untrusted.invalid/'}});}),e=>e.status===502);assert.equal(calls,1);
 await assert.rejects(geminiSpeech(c,'Hello.',async()=>Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'audio',mime_type:'audio/wav',data:'invalid'}]}]})),e=>e.status===502);
});
test('the student form requests a Gemini key and discards the previous provider session namespace',async()=>{
 const text=await readFile(new URL('../scimentra-parent-tutor.js',import.meta.url),'utf8');assert.match(text,/Parent’s Gemini API key/);assert.match(text,/https:\/\/aistudio.google.com\/apikey/);assert.match(text,/scimentra-parent-gemini-tutor:/);assert.match(text,/saved\?\.provider==='gemini'/);assert.doesNotMatch(text,/Cloudflare Account ID|Workers AI API token|data-parent="account"|accountId,apiToken/);
});
