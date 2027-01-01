import test from 'node:test';
import assert from 'node:assert/strict';
import '../backend/teacher-mentor/worker.mjs';
import {parentTutorManage,tutorIdentity,tutorRun,tutorMetadata} from '../backend/teacher-mentor/parent-tutor.mjs';
import {openParentKey} from '../backend/teacher-mentor/parent-connection.mjs';
import {textbookAdmin} from '../backend/teacher-mentor/textbook-content.mjs';
import {groqCredential,groqText} from '../backend/teacher-mentor/parent-groq.mjs';
import {geminiJSON,geminiVoice,geminiTranscript} from './helpers/parent-gemini-fixture.mjs';

const uid='dual-parent',geminiKey='AIza'+'synthetic_gemini_'.repeat(3),groqKey='gsk_'+'synthetic_groq_'.repeat(3);
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'};
const consent={guardianConsent:true,costConsent:true};
const sourceText='Approved SciMentra example: x + 3 = 7. Subtract 3 from both sides, so x = 4. Check the original equation: 4 + 3 = 7. Preserve equality at every step.';
const sentence='An equation states that both sides have the same value. We use an inverse operation on both sides to preserve this equality. We calculate carefully and substitute the result into the original statement to check that it works.';
const paragraph=count=>Array.from({length:Math.ceil(count/sentence.split(' ').length)},()=>sentence).join(' ');
function preparationResult(data){
 if(data.task==='accuracy-review')return {corrections:[]};
 if(data.task==='narration'||data.task==='narration-repair'){
  const words=[140,120,140,90][data.part.index];
  return [paragraph(words),paragraph(words)].join(data.part.index?'\n\n[NEXT]\n\n':'\n\n');
 }
 const kinds=['concept','worked-example','worked-example','misconception'];
 return {title:scope.subtopic,subtopic:scope.subtopic,stages:data.stageGroups.map((group,i)=>({
  heading:data.part.index===2?(i?'Advanced-level':'Main-level')+' Foundation example':'Teaching board '+(i+1),
  kind:data.part.index===3&&i===1?'recap':kinds[data.part.index],
  boardLines:['x + 3 = 7','Subtract 3 from both sides','x = 4','Check: 4 + 3 = 7'],diagram:[],
  actions:group.map((paragraph,i)=>({paragraph,lines:i?[]:[0,1,2,3],diagram:[]}))
 }))};
}
function fixture(){
 const rows=new Map(),kv=new Map(),counts=new Map(),calls=[];let expectedGemini=geminiKey,blockGroq=false;
 const env={PARENT_TUTOR_ENABLED:'1',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),GEMINI_MODEL:'gemini-3.8-flash',GEMINI_API_ROUTE:'generateContent',
  LESSONS:{async put(k,v){kv.set(k,v);},async get(k,type){const value=kv.get(k);return value===undefined?null:type==='json'?JSON.parse(value):value;},async list({prefix}){return {keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))};}},
  TEACHER_DB:{prepare(sql){return {bind(...args){return {
   async first(){
    if(sql.includes('mentor_account_roles'))return {parent_allowed:1,teacher_allowed:0};
    if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;
    if(sql.includes('mentor_usage')){const event=/RETURNING (\w+)/.exec(sql)[1],key=args[0]+':'+event,count=(counts.get(key)||0)+1;counts.set(key,count);return {[event]:count};}
    throw Error('Unexpected read '+sql);
   },
   async run(){rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3],updated_at:args[4]});}
  };}};}}
 };
 const fetcher=async(url,init)=>{
  calls.push({url,init});const body=JSON.parse(init.body);assert.equal(init.redirect,'manual');
  assert.ok(!init.body.includes(geminiKey)&&!init.body.includes(groqKey));
  if(url==='https://api.groq.com/openai/v1/chat/completions'){
   assert.equal(init.headers.Authorization,'Bearer '+groqKey);assert.equal(init.headers['x-goog-api-key'],undefined);
   assert.equal(body.model,'openai/gpt-oss-120b');assert.equal(body.include_reasoning,false);
   const data=JSON.parse(body.messages[1].content);
   if(blockGroq&&data.task)return Response.json({error:{message:groqKey}},{status:429});
   const content=data.task?preparationResult(data):{ok:true};
   return Response.json({choices:[{finish_reason:'stop',message:{content:typeof content==='string'?content:JSON.stringify(content),reasoning:'Separate internal provider field.'}}]});
  }
  assert.match(url,/^https:\/\/generativelanguage.googleapis.com\/v1beta\//);assert.equal(init.headers.Authorization,undefined);assert.equal(init.headers['x-goog-api-key'],expectedGemini);
  if(body.response_format?.type==='audio')return geminiVoice();
  if(body.input?.some?.(part=>part.type==='audio'))return geminiTranscript('Why subtract three?');
  const data=JSON.parse(body.contents[0].parts[0].text);
  if(data.heard)return geminiJSON({intent:'doubt',speech:'We subtract three from both sides to keep them equal.',lines:['x + 3 - 3 = 7 - 3','x = 4']});
  if(data.mode)return geminiJSON({question:'What is four plus three?',expected:'Seven.',hint:'Count three more from four.',explanation:'Four plus three is seven.',boardQuestion:['4 + 3 = ?'],hintLines:['4, 5, 6, 7'],solutionLines:['4 + 3 = 7']});
  return geminiJSON({ok:true});
 };
 const manage=(path,input,options={})=>parentTutorManage({env,uid,path,input,fetcher,...options});
 async function connect(){await manage('/parent/tutor/connect',{apiKey:geminiKey,...consent});}
 async function connectGroq(options={}){return manage('/parent/tutor/preparation/connect',{apiKey:groqKey,...consent},options);}
 async function publish(){const draft=await textbookAdmin(env,globalThis.SciMentraMentorContract,'POST',{scope,action:'draft',title:'SciMentra approved teaching source',text:sourceText});await textbookAdmin(env,globalThis.SciMentraMentorContract,'POST',{scope,action:'approve',revision:draft.draft.revision,confirm:true});}
 async function ticket(){
  const value=await manage('/parent/tutor/session',{...scope,subtopics:[scope.subtopic],...consent});
  const session=await tutorIdentity(new Request('https://tutor.test',{headers:{'X-Tutor-Token':value.token}}),env);
  return {value,session,run:(path,input)=>tutorRun({env,session,path:'/student/tutor/'+path,input,fetcher})};
 }
 async function prepare(t){let id;for(let i=0;i<14;i++){const result=await t.run('lesson',{...scope,preparationVersion:4,...(id?{preparationId:id}:{})});if(!result.preparing)return result;id=result.preparationId;}throw Error('Preparation did not finish');}
 return {env,rows,kv,counts,calls,fetcher,manage,connect,connectGroq,publish,ticket,prepare,set blockGroq(value){blockGroq=value;},set expectedGemini(value){expectedGemini=value;}};
}

test('both parent keys stay encrypted, adding Groq renews the chapter ticket, and rotating Gemini preserves Groq',async()=>{
 const f=fixture();await f.connect();const old=await f.ticket();await f.connectGroq();
 const saved=JSON.parse(await openParentKey(f.env,uid,'gemini',f.rows.get(uid)));
 assert.equal(saved.apiKey,geminiKey);assert.equal(saved.preparation.apiKey,groqKey);
 assert.ok(!JSON.stringify(f.rows.get(uid)).includes(geminiKey)&&!JSON.stringify(f.rows.get(uid)).includes(groqKey));
 await assert.rejects(tutorIdentity(new Request('https://tutor.test',{headers:{'X-Tutor-Token':old.value.token}}),f.env),/connection changed/);
 const current=await f.ticket();assert.equal(current.value.preparationProvider,'groq');assert.equal(current.value.preparationConnected,true);assert.ok(!JSON.stringify(current.value).includes(groqKey));
 const nextKey='AQ.'+'rotated_synthetic_key_'.repeat(4);f.expectedGemini=nextKey;
 await f.manage('/parent/tutor/connect',{apiKey:nextKey,...consent});
 const rotated=JSON.parse(await openParentKey(f.env,uid,'gemini',f.rows.get(uid)));
 assert.equal(rotated.apiKey,nextKey);assert.equal(rotated.preparation.apiKey,groqKey);
 assert.equal((await tutorMetadata(f.env,uid)).preparationConnected,true);
});

test('a complete textbook-based class prepares only through Groq; Gemini alone handles voice and doubts',async()=>{
 const f=fixture();await f.connect();await f.connectGroq();await f.publish();const t=await f.ticket(),before=f.calls.length;
 const lesson=await f.prepare(t),preparation=f.calls.slice(before);
 assert.equal(lesson.preparationProvider,'groq');assert.equal(lesson.source.mode,'textbook');assert.ok(lesson.lesson.stages.length>=8);
 assert.equal(preparation.length,9);assert.ok(preparation.every(call=>call.url.startsWith('https://api.groq.com/')));
 assert.ok(preparation.every(call=>JSON.parse(call.init.body).messages[0].content.includes(sourceText)));
 assert.ok(!JSON.stringify([...f.kv]).includes('Separate internal provider field.'));
 const cached=await f.prepare(t);assert.equal(cached.id,lesson.id);assert.equal(f.calls.length,before+9);
 const interactionStart=f.calls.length;
 const prompt=await t.run('interaction',{id:lesson.id,action:'prompt',mode:'warmup',stage:0});
 const silenceStart=f.calls.length;
 const continued=await t.run('interaction',{id:lesson.id,action:'silence',mode:'warmup',stage:0,questionId:prompt.questionId});
 assert.equal(continued.action,'continue');assert.equal(f.calls.length,silenceStart,'silence reuses the checked explanation without a model request');
 const doubt=await t.run('interaction',{id:lesson.id,action:'reply',mode:'interrupt',stage:0,heard:'Why subtract three?'});
 assert.match(doubt.speech,/subtract three/);
 await t.run('voice',{kind:'answer',id:doubt.voiceId,text:doubt.speech});
 assert.ok(f.calls.slice(interactionStart).every(call=>call.url.startsWith('https://generativelanguage.googleapis.com/')));
 const voice=JSON.parse(f.calls.at(-1).init.body);
 assert.match(voice.input[0].content[0].annotations[0].style,/male Indian school teacher.*Indian English/);
 assert.deepEqual(voice.generation_config.speech_config,[{voice:'Charon'}]);
 assert.ok(f.counts.has('parent-preparation:'+uid+':questions'));assert.ok(f.counts.has('parent-tutor:'+uid+':questions'));
});

test('Groq quota failure preserves the checked script and never sends preparation to Gemini',async()=>{
 const f=fixture();await f.connect();await f.connectGroq();await f.publish();const t=await f.ticket();
 const progress=await t.run('lesson',{...scope,preparationVersion:4});assert.equal(progress.completed,1);
 f.blockGroq=true;const before=f.calls.length;
 await assert.rejects(t.run('lesson',{...scope,preparationVersion:4,preparationId:progress.preparationId}),error=>error.status===429&&!error.message.includes(groqKey));
 assert.equal(f.calls.length,before+1);assert.match(f.calls.at(-1).url,/api.groq.com/);
 const checkpoint=JSON.parse([...f.kv].find(([key])=>key.startsWith('tutor-draft:'))[1]);assert.ok(checkpoint.pending.length);assert.equal(checkpoint.parts.length,0);
 f.blockGroq=false;const complete=await f.prepare(t);assert.equal(complete.preparationProvider,'groq');
});

test('new Gemini lessons require a Groq connection and matching approved textbook, while wrong keys never overwrite the vault',async()=>{
 const f=fixture();await f.connect();await f.publish();const t=await f.ticket();const before=f.calls.length;
 await assert.rejects(f.prepare(t),error=>error.status===409&&/Groq key/.test(error.message));assert.equal(f.calls.length,before);
 const previous=f.rows.get(uid);
 await assert.rejects(f.connectGroq({fetcher:async()=>Response.json({error:{message:groqKey}},{status:401})}),error=>error.status===401&&!error.message.includes(groqKey));assert.deepEqual(f.rows.get(uid),previous);
 await assert.rejects(f.manage('/parent/tutor/preparation/connect',{apiKey:groqKey}),/authorise/);
 const noBook=fixture();await noBook.connect();await noBook.connectGroq();const s=await noBook.ticket();
 await assert.rejects(noBook.prepare(s),error=>error.status===409&&/uploaded textbook/.test(error.message));
});

test('Groq rejects header injection and redirects without forwarding a parent key or exposing provider diagnostics',async()=>{
 for(const apiKey of ['short',groqKey+'\r\nInjected: value',groqKey+' bad'])assert.throws(()=>groqCredential({apiKey}),error=>error.status===400);
 const c=groqCredential({apiKey:groqKey});let calls=0;
 await assert.rejects(groqText(c,'Return JSON.',{},async(url,init)=>{calls++;assert.equal(init.redirect,'manual');return new Response(null,{status:302,headers:{Location:'https://untrusted.invalid/'}});}),error=>error.status===502);
 assert.equal(calls,1);
 for(const status of [401,403,429])await assert.rejects(groqText(c,'Return JSON.',{},async()=>Response.json({error:{message:groqKey}},{status})),error=>error.status===status&&!error.message.includes(groqKey));
});
test('a Gemini key rotated during a slow Groq connection check is preserved',async()=>{
 const f=fixture();await f.connect();const rotated='AQ.'+'second_tab_gemini_key_'.repeat(3);let changed=false;
 await f.connectGroq({fetcher:async(url,init)=>{
  if(!changed&&url.startsWith('https://api.groq.com/')){changed=true;f.expectedGemini=rotated;await f.manage('/parent/tutor/connect',{apiKey:rotated,...consent});}
  return f.fetcher(url,init);
 }});
 const saved=JSON.parse(await openParentKey(f.env,uid,'gemini',f.rows.get(uid)));
 assert.equal(saved.apiKey,rotated);assert.equal(saved.preparation.apiKey,groqKey);
});
