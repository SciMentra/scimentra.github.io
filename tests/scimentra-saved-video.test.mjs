import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import '../scimentra-handwriting-engine.js';
import '../scimentra-math-engine.js';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';
import '../scimentra-chalk-board.js';
import '../scimentra-video-contract.js';
import {VideoJobCore,VideoError,normalizeSpeech,speechQuota} from '../backend/teacher-mentor/video-jobs.mjs';

const V=globalThis.SciMentraVideoContract;
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'};
const lesson={title:'Simple Equations',subtopic:'Simple Equations',stages:[
  {heading:'What an equation means',kind:'concept',board:'x + 5 = 12',narration:'An equation states that two quantities are equal.',diagram:[],actions:[{narration:'An equation states that two quantities are equal.',diagram:[],lines:[0]}]},
  {heading:'Worked example',kind:'worked-example',board:'x + 5 - 5 = 12 - 5\nx = 7',narration:'We subtract five from both sides to preserve equality. Therefore x is seven.',diagram:[],actions:[{narration:'We subtract five from both sides to preserve equality.',diagram:[],lines:[0]},{narration:'Therefore x is seven.',diagram:[],lines:[1]}]}
]};
function encodedPCM(count=24000){const a=new Int16Array(count);for(let i=0;i<count;i++)a[i]=Math.round(Math.sin(i*.05)*1000);return Buffer.from(a.buffer).toString('base64');}
function fixture(services={}){
  const records=new Map(),values=new Map(),assets=new Map();let alarm=null;
  const storage={async get(k){return values.has(k)?structuredClone(values.get(k)):undefined;},async put(k,v){values.set(k,structuredClone(v));},async setAlarm(n){alarm=n;},async deleteAlarm(){alarm=null;}};
  const database={async exec(){},prepare(sql){let args;return {bind(...values){args=values;return this;},async run(){if(sql.startsWith('INSERT INTO mentor_videos')){const keys=['id','uid','scopeKey','scope','title','status','progress','duration','bytes','message','createdAt','updatedAt'];records.set(args[0],Object.fromEntries(keys.map((k,i)=>[k,args[i]])));}return {};},async first(){return null;},async all(){return {results:[]};}};}};
  const env={TEACHER_DB:database,LESSONS:{async put(k,v){assets.set(k,v instanceof Uint8Array?v.slice():v);},async get(k,type){const value=assets.get(k);return value instanceof Uint8Array&&type==='arrayBuffer'?value.buffer.slice(value.byteOffset,value.byteOffset+value.byteLength):value??null;}}};
  const calls=[];
  const handlers={lesson:async()=>structuredClone(lesson),speech:async(e,uid,text)=>{calls.push(text);return normalizeSpeech(encodedPCM(),'audio/pcm;rate=24000');},render:async(job,secret,cb)=>{await cb.progress('rendering',1,1);await cb.chunk(0,Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3]).toString('base64'));await cb.chunk(1,Buffer.from([4,5,6,7,8]).toString('base64'));await cb.progress('saving',1,1);},...services};
  let core=new VideoJobCore({storage},env,handlers);
  const id='a'.repeat(32),uid='teacher-one',job={id,uid,scope,scopeKey:'scope',title:lesson.title,status:'queued',progress:0,teachingRevision:4,createdAt:'2026-12-05T00:00:00Z',updatedAt:'2026-12-05T00:00:00Z'};
  const request=(path,owner=uid,data)=>core.fetch(new Request('https://video.internal'+path,{method:data?'POST':'GET',headers:{'X-Video-Owner':owner,'Content-Type':'application/json'},...(data?{body:JSON.stringify(data)}:{})}));
  return {storage,env,assets,calls,id,uid,job,request,get core(){return core;},restart(){core=new VideoJobCore({storage},env,handlers);},get alarm(){return alarm;}};
}
test('a saved video requires every narration section and retains precise board context',()=>{
  const plan=V.plan(lesson,scope);assert.equal(plan.sections.length,1);assert.equal(plan.sections.map(s=>s.text).join(' '),lesson.stages.map(s=>s.narration).join(' '));
  assert.throws(()=>V.timeline(plan,[2,6]),/Every spoken section/);
  const timeline=V.timeline(plan,[8]),context=V.context(timeline,4);
  assert.equal(timeline.duration,8);assert.equal(context.heading,'Worked example');assert.match(context.board,/x = 7/);assert.equal(context.seconds,4);
  assert.match(context.currentExplanation,/subtract five|seven/);assert.ok(context.currentStep>=1);
  assert.equal(V.progress('voice',2,2),70);assert.equal(V.progress('saving',1,1),99);assert.equal(V.progress('ready'),100);
});
test('irrelevant illustration prompts never reserve half of a mathematics board',()=>{
  const value=structuredClone(lesson);value.stages[0].illustrationPrompt='No illustration needed';
  const clean=V.cleanLesson(value,scope);assert.equal(clean.stages[0].illustrationPrompt,undefined);
  const measure=()=>20;
  assert.deepEqual(globalThis.SciMentraChalkBoard.pages(value.stages[0],measure),globalThis.SciMentraChalkBoard.pages(clean.stages[0],measure));
});
test('speech validation rejects silent, truncated and unsupported media',()=>{
  assert.throws(()=>normalizeSpeech(Buffer.from(new Int16Array(100).buffer).toString('base64')),/silent/);
  assert.throws(()=>normalizeSpeech('AQ=='),/incomplete/);
  assert.throws(()=>normalizeSpeech(encodedPCM(20),'audio/mpeg'),/unsupported/);
  const voice=normalizeSpeech(encodedPCM(24000));assert.equal(voice.duration,1);assert.equal(voice.data.length,48044);
  const again=normalizeSpeech(Buffer.from(voice.data).toString('base64'),'audio/wav');assert.equal(again.duration,1);
});
test('creation persists through a server restart, saves before 100%, and isolates each teacher',async()=>{
  let releaseRender;
  const f=fixture({render:async(job,secret,cb)=>{await cb.chunk(0,Buffer.from([0x1a,0x45,0xdf,0xa3,1,2,3]).toString('base64'));await new Promise(resolve=>{releaseRender=resolve;});await cb.progress('saving',1,1);}});
  assert.equal((await f.request('/create',f.uid,f.job)).status,200);assert.ok(f.alarm);
  await f.core.alarm();assert.equal((await (await f.request('/status')).json()).progress,5);
  await f.core.alarm();f.restart();assert.equal(f.calls.length,1);
  const rendering=f.core.alarm();while(!releaseRender)await new Promise(resolve=>setImmediate(resolve));
  assert.ok((await (await f.request('/status')).json()).progress<100);releaseRender();await rendering;
  const result=await (await f.request('/status')).json();assert.equal(result.status,'ready');assert.equal(result.progress,100);assert.equal(result.bytes,7);
  assert.equal((await f.request('/manifest','another-teacher')).status,404);assert.equal((await f.request('/play','another-teacher',{})).status,404);
  const saved=await (await f.request('/manifest')).json();assert.equal(saved.manifest.duration,1);assert.equal(saved.manifest.lesson.title,lesson.title);
  assert.equal(saved.manifest.teachingRevision,4);assert.equal(saved.currentTeachingRevision,4);assert.equal(saved.manifest.voice.engine,'gemini-live');assert.deepEqual(saved.manifest.voice,saved.currentVoice);
});
test('a dual-use account can render its approved video, and an account suspension stops rendering',async()=>{
  const f=fixture();
  let parentAllowed=1;
  f.env.PARENT_ROLE_CHECKS='1';
  const prepare=f.env.TEACHER_DB.prepare;
  f.env.TEACHER_DB.prepare=sql=>{
    if(sql.includes('mentor_account_roles'))return {bind:()=>({first:async()=>({parent_allowed:parentAllowed,teacher_allowed:0})})};
    return prepare(sql);
  };
  await f.request('/create',f.uid,f.job);
  await f.core.alarm();
  assert.equal((await (await f.request('/status')).json()).status,'voice');
  await f.core.alarm();
  assert.equal(f.calls.length,1);
  parentAllowed=0;
  await f.core.alarm();
  const stopped=await (await f.request('/status')).json();
  assert.equal(stopped.status,'failed');
  assert.match(stopped.message,/no longer authorised/);
});
test('updating a saved teacher voice reuses the reviewed lesson and never mixes legacy narration',async()=>{
  const f=fixture({lesson:async()=>{throw Error('The existing reviewed lesson must be reused.');}});
  await f.request('/create',f.uid,{...f.job,sourceLesson:lesson});await f.core.alarm();
  const legacy=await f.storage.get('job');legacy.status='failed';legacy.voiceProfile={revision:1,engine:'tts'};legacy.durations=[9];await f.storage.put('job',legacy);
  await f.request('/retry',f.uid,{});const restarted=await f.storage.get('job');assert.deepEqual(restarted.durations,[]);assert.equal(restarted.voiceProfile.engine,'gemini-live');
  await f.core.alarm();await f.core.alarm();const saved=await (await f.request('/manifest')).json();assert.equal(saved.manifest.duration,1);assert.equal(saved.manifest.lesson.title,lesson.title);assert.equal(saved.manifest.voice.revision,3);
});
test('a provider quota failure preserves completed sections and retry resumes only the missing narration',async()=>{
  let attempted=0,allow=false;
  const longer={...lesson,stages:lesson.stages.map(({actions,...stage})=>({...stage,narration:'We preserve equality by doing the same operation to both sides. '.repeat(18).trim()}))};
  const f=fixture({lesson:async()=>longer,speech:async()=>{attempted++;if(attempted>1&&!allow)throw Object.assign(Error('Speech quota reached'),{status:429});return normalizeSpeech(encodedPCM());}});
  await f.request('/create',f.uid,f.job);await f.core.alarm();await f.core.alarm();await f.core.alarm();
  let status=await (await f.request('/status')).json();assert.equal(status.status,'failed');assert.ok(status.progress>5&&status.progress<100);
  allow=true;await f.request('/retry',f.uid,{});await f.core.alarm();await f.core.alarm();status=await (await f.request('/status')).json();assert.equal(status.status,'ready');assert.equal(attempted,3);
});
test('speech batching reduces calls across boards without losing any teaching actions',()=>{
  const extended={...lesson,stages:Array.from({length:12},(_,i)=>({...lesson.stages[i%2],heading:'Board '+i}))};
  const plan=V.plan(extended,scope),words=extended.stages.map(s=>s.narration).join(' ');
  assert.equal(plan.sections.map(s=>s.text).join(' '),words);
  assert.ok(plan.sections.length<extended.stages.length/2);
  assert.deepEqual(plan.sections.flatMap(s=>s.parts.map(p=>p.index)),plan.frames.map((_,i)=>i));
  assert.ok(plan.sections.every(s=>s.words<=360));
});
test('retrying an older job retains prepared audio indices and batches only missing narration',()=>{
  const plan=V.plan(lesson,scope);plan.speechBatchRevision=1;plan.sections=plan.frames.map((f,i)=>{const words=f.narration.trim().split(/\s+/).length;return {id:i,text:f.narration,words,parts:[{index:i,words}],stageIndex:f.stageIndex};});
  const first=structuredClone(plan.sections[0]),rebatch=V.batchSpeech(plan,1);
  assert.deepEqual(rebatch.sections[0],first);assert.equal(rebatch.sections.length,2);
  assert.equal(rebatch.sections.map(s=>s.text).join(' '),plan.sections.map(s=>s.text).join(' '));
  assert.equal(V.timeline(rebatch,[2,6]).duration,8);
});
test('speech quota diagnostics distinguish temporary limits from daily or unavailable quota',async()=>{
  const response=(quotaId,value,delay)=>Response.json({error:{message:'Do not expose private provider payload',details:[{'@type':'type.googleapis.com/google.rpc.QuotaFailure',violations:[{quotaId,quotaValue:value}]},...delay?[{'@type':'type.googleapis.com/google.rpc.RetryInfo',retryDelay:delay}]:[]]}},{status:429});
  const minute=await speechQuota(response('GenerateRequestsPerMinutePerProjectPerModel','3','41s'));
  assert.equal(minute.quotaKind,'minute');assert.equal(minute.retryAfter,65000);
  const daily=await speechQuota(response('GenerateRequestsPerDayPerProjectPerModel','10','30s'));
  assert.equal(daily.quotaKind,'daily');assert.equal(daily.retryAfter,undefined);assert.match(daily.message,/today is exhausted/);
  const absent=await speechQuota(response('GenerateRequestsPerMinutePerProjectPerModel','0','30s'));
  assert.equal(absent.quotaKind,'unavailable');assert.equal(absent.retryAfter,undefined);assert.doesNotMatch(absent.message,/private provider/);
});
test('a temporary speech limit schedules a persistent retry after the provider wait',async()=>{
  let fail=true;
  const f=fixture({speech:async()=>{if(fail){const error=new VideoError(429,'Temporary speech limit');error.retryAfter=65000;throw error;}return normalizeSpeech(encodedPCM());}});
  await f.request('/create',f.uid,f.job);await f.core.alarm();const before=Date.now();await f.core.alarm();
  const waiting=await (await f.request('/status')).json();assert.equal(waiting.status,'voice');assert.match(waiting.message,/temporary speech limit/);assert.ok(f.alarm>=before+65000);
  f.restart();fail=false;await f.core.alarm();await f.core.alarm();assert.equal((await (await f.request('/status')).json()).status,'ready');
});
test('cancelling an in-flight voice request aborts it and cannot publish a ready video',async()=>{
  let release,signal;
  const f=fixture({speech:async(e,u,t,fetcher,s)=>{signal=s;await new Promise(resolve=>{release=resolve;});return normalizeSpeech(encodedPCM());}});
  await f.request('/create',f.uid,f.job);await f.core.alarm();const pending=f.core.alarm();while(!release)await new Promise(resolve=>setImmediate(resolve));
  await f.request('/cancel',f.uid,{});assert.equal(signal.aborted,true);release();await pending;
  assert.equal((await (await f.request('/status')).json()).status,'cancelled');assert.equal(f.alarm,null);
});
test('signed video playback supports byte ranges across stored chunks and rejects expired permits',async()=>{
  const f=fixture();await f.request('/create',f.uid,f.job);for(let i=0;i<4;i++)await f.core.alarm();
  const permit=await (await f.request('/play',f.uid,{})).json();
  const response=await f.core.fetch(new Request('https://video.internal/media?token='+permit.token,{headers:{Range:'bytes=5-9'}}));
  assert.equal(response.status,206);assert.equal(response.headers.get('Content-Range'),'bytes 5-9/12');assert.deepEqual([...new Uint8Array(await response.arrayBuffer())],[2,3,4,5,6]);
  assert.equal((await f.core.fetch(new Request('https://video.internal/media?token=wrong'))).status,403);
  const permits=await f.storage.get('permits');permits[0].expires=0;await f.storage.put('permits',permits);
  assert.equal((await f.core.fetch(new Request('https://video.internal/media?token='+permit.token))).status,403);
});
test('the teacher UI uses an inline progress ring and saved video; student preview remains separate',async()=>{
  const ui=await readFile(new URL('../scimentra-saved-videos.js',import.meta.url),'utf8'),entry=await readFile(new URL('../scimentra-teacher-mentor.js',import.meta.url),'utf8');
  assert.match(ui,/role="progressbar"/);assert.match(ui,/data-v="percent"/);assert.match(ui,/<video/);
  assert.match(ui,/bookmark=media.currentTime/);assert.match(ui,/media.currentTime=bookmark/);assert.match(ui,/videoContext:\{id:active.id,seconds:bookmark\}/);assert.match(ui,/live.listen\(manifest.scope\)/);
  assert.match(entry,/SciMentraSavedVideoUI.open/);assert.match(entry,/SciMentraPersonalTutor/);assert.doesNotMatch(ui,/speechSynthesis|MediaRecorder|recording|alert\(/);
});

test('Teacher Mentor uses the verified school only after school sign-in and shows the same names in playback',async()=>{
  const qr=await readFile(new URL('../scimentra-teacher-ai-tools.html',import.meta.url),'utf8');
  const ui=await readFile(new URL('../scimentra-saved-videos.js',import.meta.url),'utf8');
  const schoolExpression=qr.match(/signedInSchoolName: ([^\n]+),/)[1];
  const boardSchoolExpression=ui.match(/const boardSchool=(.*);/)[1];
  const boardTeacherExpression=ui.match(/const boardTeacher=(.*);/)[1];
  const currentSchoolName='Example School';
  for(const [isFreeTeacherAccess,currentUser,expectedSchool] of [
    [true,{uid:'school'},'SciMentra'],
    [false,null,'SciMentra'],
    [false,{uid:'school'},'Example School'],
  ]){
    const signedInSchoolName=runInNewContext(schoolExpression,{isFreeTeacherAccess,currentSchoolName,questionsAuth:{currentUser}});
    const profile={signedInSchoolName,displayName:'Example Teacher Sir'};
    assert.equal(runInNewContext(boardSchoolExpression,{profile}),expectedSchool);
    assert.equal(runInNewContext(boardTeacherExpression,{profile}),'Example Teacher Sir');
  }
  assert.equal(runInNewContext(boardTeacherExpression,{profile:{}}),'');
  assert.equal(ui.split('${boardNames}').length-1,2);
  assert.match(ui,/querySelectorAll\('\[data-v="boardSchool"\]'\)\)node.textContent=boardSchool/);
  assert.match(ui,/querySelectorAll\('\[data-v="boardTeacher"\]'\)\)node.textContent=boardTeacher/);
  assert.match(ui,/video:not\(\[hidden\]\)~\.tm-video-brand-overlay\{display:block\}/);
  assert.match(ui,/data-v="boardTeacher" x="422" y="22" text-anchor="end"/);
});

test('complimentary QR entry uses a generic title or the restored school session',async()=>{
  const html=await readFile(new URL('../scimentra-teacher-ai-tools.html',import.meta.url),'utf8');
  assert.doesNotMatch(html,/id="free-teacher-profile-gate"/);
  const between=(start,end)=>html.slice(html.indexOf(start),html.indexOf(end,html.indexOf(start)));
  const entry=[
    between('  let selectedRole = "";','   const STUDENT_PROFILE_KEY'),
    between('  function showFreeTeacherTools()','  function openStudentTools()'),
    between('  questionsAuth.onAuthStateChanged(user','   teacherLogoutBtn.addEventListener('),
    between('   teacherLogoutBtn.addEventListener(','  const qs ='),
    between('    function formatTeacherDisplayName()','    function getLessonContext()'),
    '({ displayName: formatTeacherDisplayName, get schoolName() { return currentSchoolName; } })'
  ].join('\n');
  const user={uid:'school-uid'};
  const profileKey='scimentraTeacherProfile_'+user.uid;
  const schoolName='Example School';

  function portal(profile){
    const bindings={};
    const fields=['roleGate','authGate','mainPage','authError','schoolBrandName','modeBadgeText',
      'teacherLogoutBtn','schoolEmail','schoolPassword','schoolLoginBtn','teacherName','teacherTitle',
      'teacherTitleText','teacherRoleBtn','schoolLoginForm'];
    for(const key of fields){
      const field={};
      bindings[key]={style:{},value:'',focus(){},closest:()=>field,addEventListener(event,handler){this[event]=handler;}};
    }
    let listener;
    let loginCalls=0;
    const storage=new Map(profile?[[profileKey,JSON.stringify(profile)]]:[]);
    const auth={
      currentUser:null,
      onAuthStateChanged(handler){listener=handler;},
      async signInWithEmailAndPassword(email,password){
        loginCalls++;
        assert.equal(email,'school@example.test');
        assert.equal(password,'test-password');
        this.currentUser=user;
        listener(user);
        return {user};
      }
    };
    const state=runInNewContext(entry,{
      ...bindings,window:{SCIMENTRA_FREE_ACCESS:{isTeacherChapterFree:()=>true}},
      TEACHER_CONTEXT:{},questionsAuth:auth,document:{body:{setAttribute(){}}},
      questionsDb:{collection:()=>({doc:()=>({get:async()=>({exists:true,data:()=>({active:true,schoolName})})})})},
      localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
      teacherTitleMenu:{querySelectorAll:()=>[]},applyRoleUI(){},rememberToolsSession(){},forgetToolsSession(){},console
    });
    return {
      ...bindings,state,storage,get loginCalls(){return loginCalls;},
      restore(user){auth.currentUser=user;listener(user);}
    };
  }

  const guest=portal();
  const openGuest=guest.teacherRoleBtn.click();
  guest.restore(null);
  await openGuest;
  assert.equal(guest.mainPage.style.display,'block');
  assert.equal(guest.authGate.style.display,'none');
  assert.equal(guest.state.displayName(),'Sir / Madam');
  assert.equal(guest.state.schoolName,'SciMentra Foundation');
  assert.equal(guest.teacherLogoutBtn.textContent,'School Login');
  assert.equal(guest.storage.size,0);
  await guest.teacherLogoutBtn.click();
  assert.equal(guest.authGate.style.display,'flex');
  assert.equal(guest.schoolEmail.required,true);
  guest.teacherName.value='New Teacher';
  guest.teacherTitle.value='Sir';
  guest.schoolEmail.value='school@example.test';
  guest.schoolPassword.value='test-password';
  await guest.schoolLoginForm.submit({preventDefault(){}});
  assert.equal(guest.state.displayName(),'New Teacher Sir');
  assert.equal(guest.state.schoolName,schoolName);
  assert.equal(guest.loginCalls,1);

  const signedIn=portal({name:'Example Teacher',title:'Madam'});
  const openSignedIn=signedIn.teacherRoleBtn.click();
  signedIn.restore(user);
  await openSignedIn;
  assert.equal(signedIn.authGate.style.display,'none');
  assert.equal(signedIn.mainPage.style.display,'block');
  assert.equal(signedIn.state.displayName(),'Example Teacher Madam');
  assert.equal(signedIn.state.schoolName,schoolName);
  assert.equal(signedIn.teacherLogoutBtn.textContent,'Logout');
  assert.equal(signedIn.loginCalls,0);

  const needsProfile=portal();
  const openNeedsProfile=needsProfile.teacherRoleBtn.click();
  needsProfile.restore(user);
  await openNeedsProfile;
  assert.equal(needsProfile.authGate.style.display,'flex');
  assert.equal(needsProfile.schoolEmail.disabled,true);
  assert.equal(needsProfile.schoolPassword.required,false);
  needsProfile.teacherName.value='Example Teacher';
  needsProfile.teacherTitle.value='Sir';
  await needsProfile.schoolLoginForm.submit({preventDefault(){}});
  assert.deepEqual(JSON.parse(needsProfile.storage.get(profileKey)),{name:'Example Teacher',title:'Sir'});
  assert.equal(needsProfile.mainPage.style.display,'block');
  assert.equal(needsProfile.loginCalls,0);
});

