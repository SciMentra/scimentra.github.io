import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../backend/teacher-mentor/worker.mjs';
import {parentTutorManage,tutorIdentity,tutorRun,tutorMetadata} from '../backend/teacher-mentor/parent-tutor.mjs';
import {textbookAdmin} from '../backend/teacher-mentor/textbook-content.mjs';
import {VideoJobCore,normalizeSpeech} from '../backend/teacher-mentor/video-jobs.mjs';
import {conceptLesson,conceptHeadings,prepareStudentVideo,studentVideoSpeech,studentVoiceProfile,studentVideoOwner} from '../backend/teacher-mentor/student-video.mjs';
import {geminiTestKey,geminiJSON,geminiVoice} from './helpers/parent-gemini-fixture.mjs';

const uid='saved-video-parent',scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'};
const consent={guardianConsent:true,costConsent:true};
test('health identifies the configured Gemini-only saved-video mode',async()=>{
 const response=await handle(new Request('https://mentor.test/health',{headers:{Origin:'https://scimentra.github.io'}}),{ALLOWED_ORIGINS:'https://scimentra.github.io',PARENT_TUTOR_MODE:'gemini-video',STUDENT_TUTOR:{}});
 const health=await response.json();assert.equal(response.status,200);assert.equal(health.studentPreparationProvider,'gemini');assert.equal(health.studentSavedVideoVersion,1);assert.equal(health.studentTutorMode,'saved-video');assert.equal(health.studentVoicePaceWpm,130);assert.equal(health.studentDualProviderVersion,0);assert.equal(health.studentLiveTutorConfigured,false);
});
function candidate(){return {stages:conceptHeadings.map((heading,i)=>({boardLines:i===8?['Solve x + 2 = 9.']:i===4||i===5?['x + 3 = 7','Subtract 3 from both sides','x = 4','Check: 4 + 3 = 7']:[i===0?'Both sides of an equation are equal.':'Preserve equality at every step.'],explanations:i===8?['The answer is forty-two.']:Array(i===4||i===5?4:1).fill('We use the same operation on both sides, and substitute the result to verify that the original equality still holds.'),diagram:i===2?[{kind:'line',color:'white',x1:20,y1:30,x2:160,y2:30},{kind:'label',color:'yellow',x:60,y:60,text:'Equal sides'}]:[],diagramExplanation:'The line connects the two equal sides of our comparison.'}))};}
function pcm(seconds=1,rate=8000){const data=new Uint8Array(Math.ceil(seconds*rate)*2),view=new DataView(data.buffer);for(let i=0;i<data.length;i+=2)view.setInt16(i,Math.round(Math.sin(i*.1)*2000),true);return data;}

function fixture(){
 const rows=new Map(),kv=new Map(),records=new Map(),actors=new Map(),calls=[],counts=new Map();
 const env={PARENT_TUTOR_ENABLED:'1',PARENT_TUTOR_MODE:'gemini-video',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),GEMINI_MODEL:'gemini-3.8-flash',GEMINI_API_ROUTE:'generateContent',
  IP_LIMIT:{limit:async()=>({success:true})},TUTOR_REQUEST_LIMIT:{limit:async()=>({success:true})},VIDEO_BROWSER:{},
  LESSONS:{async put(k,v){kv.set(k,v instanceof Uint8Array?v.slice():v);},async get(k,type){const value=kv.get(k);if(value===undefined)return null;if(type==='json')return JSON.parse(value);if(type==='arrayBuffer'&&value instanceof Uint8Array)return value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength);return value;},async list({prefix}){return {keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name}))};}},
  TEACHER_DB:{async exec(){},prepare(sql){return {bind(...args){return {async first(){
   if(sql.includes('mentor_account_roles'))return {parent_allowed:1,teacher_allowed:0};
   if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;
   if(sql.includes('mentor_usage')){const event=/RETURNING (\w+)/.exec(sql)[1];counts.set(event,(counts.get(event)||0)+1);return {[event]:counts.get(event)};}
   if(sql.includes('FROM mentor_videos'))return [...records.values()].find(row=>row.uid===args[0]&&(sql.includes('scopeKey=?')?row.scopeKey===args[1]&&!['failed','cancelled'].includes(row.status):['queued','lesson','voice','rendering','saving'].includes(row.status)))||null;
   throw Error('Unexpected SQL '+sql);
  },async all(){return {results:[...records.values()].filter(row=>row.uid===args[0])};},async run(){
   if(sql.includes('INSERT INTO parent_api_credentials'))rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3],updated_at:args[4]});
   else if(sql.startsWith('INSERT INTO mentor_videos')){const names=['id','uid','scopeKey','scope','title','status','progress','duration','bytes','message','createdAt','updatedAt'];records.set(args[0],Object.fromEntries(names.map((name,i)=>[name,args[i]])));}
   else throw Error('Unexpected write '+sql);
  }};}};}}
 };
 const fetcher=async(url,options)=>{
  calls.push({url,options});assert.match(url,/^https:\/\/generativelanguage.googleapis.com\//);assert.equal(options.headers['x-goog-api-key'],geminiTestKey);
  const body=JSON.parse(options.body);
  if(url.endsWith('/auth_tokens'))return Response.json({name:'auth_tokens/student-safe-token'});
  if(body.response_format?.type==='audio')return geminiVoice();
  if(body.contents?.[0]?.parts?.[0]?.text){const data=JSON.parse(body.contents[0].parts[0].text);return geminiJSON(data.scope?candidate():{ok:true});}
  throw Error('Unexpected Gemini request');
 };
 const services={lesson:(s,parent,environment,signal,reference)=>prepareStudentVideo(s,parent,environment,signal,reference,fetcher),voiceProfile:(job,environment)=>studentVoiceProfile(environment),speech:async()=>normalizeSpeech(pcm(),'audio/pcm;rate=8000'),render:async(job,secret,callbacks)=>{assert.equal(job.manifest.captions,false);await callbacks.chunk(0,Buffer.from([0x1a,0x45,0xdf,0xa3,1]).toString('base64'));}};
 env.VIDEO_JOBS={idFromName:id=>id,get(id){if(!actors.has(id)){const values=new Map(),storage={async get(k){return structuredClone(values.get(k));},async put(k,v){values.set(k,structuredClone(v));},async setAlarm(){},async deleteAlarm(){}};actors.set(id,{values,core:new VideoJobCore({storage},env,services)});}return {fetch:(url,options)=>actors.get(id).core.fetch(new Request(url,options))};}};
 async function connect(){await parentTutorManage({env,uid,path:'/parent/tutor/connect',input:{apiKey:geminiTestKey,...consent},fetcher});}
 async function publish(s=scope){const draft=await textbookAdmin(env,globalThis.SciMentraMentorContract,'POST',{scope:s,action:'draft',title:'Approved equation teaching source',text:'An equation expresses equality. Subtract the same value from both sides, then substitute the proposed solution to check it.'});await textbookAdmin(env,globalThis.SciMentraMentorContract,'POST',{scope:s,action:'approve',revision:draft.draft.revision,confirm:true});}
 async function ticket(s=scope){const value=await parentTutorManage({env,uid,path:'/parent/tutor/session',input:{...s,subtopics:[s.subtopic],...consent},fetcher});const request=new Request('https://tutor.test',{headers:{'X-Tutor-Token':value.token}}),session=await tutorIdentity(request,env);return {value,session,run:(path,data,method='POST')=>tutorRun({env,session,path:'/student/tutor/video',input:{path,method,data},fetcher})};}
 async function drain(id){const actor=actors.get(id);for(let i=0;i<80;i++){const job=actor.values.get('job');if(job.status==='ready')return job;if(job.status==='failed')throw Error(job.message);await actor.core.alarm();}throw Error('Video job stalled');}
 return {env,rows,kv,records,actors,calls,counts,fetcher,connect,publish,ticket,drain};
}

test('Learn a Concept video reads every heading, board line and diagram label, with an unanswered self-check',()=>{
 const lesson=conceptLesson(candidate(),scope);
 assert.deepEqual(lesson.stages.map(s=>s.heading),conceptHeadings);assert.equal(lesson.stages.length,9);
 for(const stage of lesson.stages){assert.ok(stage.narration.includes(stage.heading));for(const line of stage.board.split('\n'))assert.ok(stage.narration.includes(line));for(const shape of stage.diagram)if(shape.kind==='label')assert.ok(stage.narration.includes(shape.text));}
 const final=lesson.stages.at(-1);assert.ok(!final.narration.includes('forty-two'));assert.equal(final.diagram.length,0);assert.match(final.narration,/hint/);
 const bad=candidate();bad.stages.at(-1).boardLines=['Answer: x = 7'];assert.throws(()=>conceptLesson(bad,scope),/without its answer/);
});

test('a parent creates a Gemini-only saved video once, with captions disabled and cached playback',async()=>{
 const f=fixture();await f.connect();await f.publish();const t=await f.ticket();
 const first=await t.run('/videos',scope),same=await t.run('/videos',scope);assert.equal(first.id,same.id);assert.equal(f.counts.get('generatedLessons'),1);
 const job=await f.drain(first.id);assert.equal(job.audience,'student');assert.equal(job.uid,studentVideoOwner(uid));assert.equal(job.parentUid,uid);
 assert.equal(job.manifest.captions,false);assert.equal(job.manifest.voice.voice,'Charon');assert.equal(job.manifest.voice.targetWpm,130);
 assert.ok(!JSON.stringify([...f.actors.values()].map(a=>[...a.values])).includes(geminiTestKey));assert.ok(!JSON.stringify([...f.rows]).includes(geminiTestKey));
 const before=f.calls.length;const saved=await t.run('/videos',scope);assert.equal(saved.id,first.id);await t.run('/videos/'+first.id+'/play',{});assert.equal(f.calls.length,before,'Replay never generates another lesson or narration');
 assert.ok(f.calls.every(call=>call.url.startsWith('https://generativelanguage.googleapis.com/')));
 const preparation=f.calls.find(call=>JSON.parse(call.options.body).systemInstruction?.parts?.[0]?.text?.includes('Learn a Concept'));
 assert.ok(preparation);assert.match(JSON.parse(preparation.options.body).systemInstruction.parts[0].text,/same.*line|Every line/);
});

test('saved-video mode blocks old Groq preparation and continuous teaching routes without using another provider',async()=>{
 const f=fixture();await f.connect();const t=await f.ticket(),before=f.calls.length;
 await assert.rejects(parentTutorManage({env:f.env,uid,path:'/parent/tutor/preparation/connect',input:{...consent,apiKey:'gsk_'+'test'.repeat(8)},fetcher:f.fetcher}),e=>e.status===410);
 await assert.rejects(tutorRun({env:f.env,session:t.session,path:'/student/tutor/lesson',input:scope,fetcher:f.fetcher}),e=>e.status===409);
 const metadata=await tutorMetadata(f.env,uid);assert.equal(metadata.preparationProvider,'gemini');assert.equal(metadata.tutorMode,'saved-video');assert.equal(f.calls.length,before);
});

test('a chapter ticket cannot read another chapter video or another parent’s video',async()=>{
 const f=fixture();await f.connect();await f.publish();const t=await f.ticket(),one=await t.run('/videos',scope);await f.drain(one.id);
 const other={...scope,chapter:'Other Chapter',subtopic:'Another Concept'};await f.publish(other);const second=await f.ticket(other),two=await second.run('/videos',other);
 await assert.rejects(t.run('/videos/'+two.id,undefined,'GET'),e=>e.status===403);
 const list=await t.run('/videos',undefined,'GET');assert.deepEqual(list.videos.map(v=>v.id),[one.id]);
 await assert.rejects(tutorRun({env:f.env,session:{...t.session,uid:'different-parent'},path:'/student/tutor/video',input:{path:'/videos/'+one.id,method:'GET'},fetcher:f.fetcher}),e=>e.status===404);
});

test('spoken doubt tokens include the exact saved position and student hint rules, never a parent key',async()=>{
 const f=fixture();await f.connect();await f.publish();const t=await f.ticket(),created=await t.run('/videos',scope),job=await f.drain(created.id);
 const request=new Request('https://tutor.test/student/tutor/video-live-token',{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://scimentra.github.io','X-Tutor-Token':t.value.token},body:JSON.stringify({...scope,videoContext:{id:created.id,seconds:Math.min(1,job.duration)},previousClarification:{question:'Why subtract three?',answer:'Keep both sides equal.'}})});
 const response=await handle(request,{...f.env,ALLOWED_ORIGINS:'https://scimentra.github.io'},{},f.fetcher),result=await response.json();assert.equal(response.status,200);
 assert.ok(!JSON.stringify(result).includes(geminiTestKey));const system=result.setup.systemInstruction.parts[0].text;
 assert.match(system,/Indian English.*120 to 135/);assert.match(system,/Never reveal or confirm/);assert.match(system,/paused at this exact teaching context/);assert.ok(system.includes('Keep both sides equal.'));
 assert.deepEqual(result.setup.tools[0].functionDeclarations.map(t=>t.name),['show_board']);
});

test('student narration corrects an overly fast reading without speeding up a normal reading',async()=>{
 const f=fixture();await f.connect();const text=Array(30).fill('equality').join(' '),capture=async(env,key)=>{assert.equal(key,geminiTestKey);assert.equal(env.studentVideoVoice,true);return {pcm:pcm(10),rate:8000};};
 const normal=await studentVideoSpeech(f.env,uid,text,f.fetcher,undefined,capture);assert.ok(normal.duration>=30/130*60-.02);
 const slow=await studentVideoSpeech(f.env,uid,text,f.fetcher,undefined,async()=>({pcm:pcm(20),rate:8000}));assert.equal(slow.duration,20,'Never accelerate already comfortable narration');
});
