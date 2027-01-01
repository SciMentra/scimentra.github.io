import {approvedTextbook} from './textbook-content.mjs';
import {readTeacherConnection} from './teacher-connection.mjs';
import {accountRoles,canUseTeacherAsParent} from './parent-connection.mjs';
import {captureNarration,classroomPCM,voiceProfile,TeacherVoiceError} from './teacher-voice.mjs';
import {TEACHER_TEACHING_REVISION} from './teacher-board.mjs';

const V=()=>globalThis.SciMentraVideoContract;
const C=()=>globalThis.SciMentraMentorContract;
const encoder=new TextEncoder();
export class VideoError extends Error{constructor(status,message){super(message);this.status=status;}}
export async function speechQuota(response){
  let payload;try{payload=await response.json();}catch(_){payload={};}
  const error=payload?.error||{},details=Array.isArray(error.details)?error.details:[],violations=details.flatMap(d=>d.violations||[]);
  const names=violations.map(v=>String(v.quotaId||v.quotaMetric||'')).join(' '),message=String(error.message||'');
  const zero=violations.some(v=>v.quotaValue==='0'||v.quotaValue===0)||/limit:\s*0\b/i.test(message);
  const daily=/per.?day|daily/i.test(names+' '+message),minute=/per.?minute/i.test(names+' '+message);
  const info=details.find(d=>String(d['@type']).endsWith('RetryInfo'));
  const delay=Number.parseFloat(info?.retryDelay||''),raw=response.headers.get('Retry-After'),header=raw&&!Number.isFinite(Number(raw))?(Date.parse(raw)-Date.now())/1000:Number(raw);
  const retryAfter=Math.ceil(Math.max(Number.isFinite(delay)?delay:0,Number.isFinite(header)?header:0)*1000);
  const reason=zero?'Your Gemini project has no speech quota available. Check this project’s speech limits in Google AI Studio.':daily?'Your Gemini speech allowance for today is exhausted. Retry after the quota resets in Google AI Studio.':minute||retryAfter?'Gemini temporarily limited speech requests. Your completed narration is saved.':'Your Gemini speech quota was exceeded. Check this project’s speech limits in Google AI Studio.';
  const failure=new VideoError(429,reason);failure.quotaKind=zero?'unavailable':daily?'daily':minute?'minute':'unknown';
  if(!zero&&!daily&&(minute||retryAfter))failure.retryAfter=Math.max(65000,retryAfter+2000);
  return failure;
}
const fail=(status,message)=>{throw new VideoError(status,message);};
const idOK=id=>/^[a-f0-9]{32}$/.test(id);
const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',typeof value==='string'?encoder.encode(value):value)),b=>b.toString(16).padStart(2,'0')).join('');
const safeJSON=value=>new Response(JSON.stringify(value),{headers:{'Content-Type':'application/json'}});
const key=(id,name)=>'teacher-video:v1:'+id+':'+name;
const object=(env,id)=>env.VIDEO_JOBS.get(env.VIDEO_JOBS.idFromName(id));
const setup=new WeakMap();
async function db(env){
  const database=env.TEACHER_DB;if(!database?.exec)fail(503,'Account video storage is unavailable.');
  if(!setup.has(database))setup.set(database,database.exec('CREATE TABLE IF NOT EXISTS mentor_videos (id TEXT PRIMARY KEY, uid TEXT NOT NULL, scopeKey TEXT NOT NULL, scope TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL, progress INTEGER NOT NULL DEFAULT 0, duration REAL, bytes INTEGER, message TEXT, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL); CREATE INDEX IF NOT EXISTS mentor_videos_owner ON mentor_videos(uid,createdAt);'));
  await setup.get(database);return database;
}
export function videoStatus(job){return {id:job.id,scope:job.scope,title:job.title,status:job.status,progress:job.status==='ready'?100:Math.min(99,job.progress||0),duration:job.duration||null,bytes:job.bytes||null,message:job.message||'',createdAt:job.createdAt,updatedAt:job.updatedAt};}
async function index(env,job){
  const database=await db(env);await database.prepare('INSERT INTO mentor_videos(id,uid,scopeKey,scope,title,status,progress,duration,bytes,message,createdAt,updatedAt) VALUES(?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,progress=excluded.progress,duration=excluded.duration,bytes=excluded.bytes,message=excluded.message,updatedAt=excluded.updatedAt').bind(job.id,job.uid,job.scopeKey,JSON.stringify(job.scope),job.title,job.status,job.progress||0,job.duration||null,job.bytes||null,job.message||'',job.createdAt,job.updatedAt).run();
}
async function rpc(env,id,path,uid,data){
  const response=await object(env,id).fetch('https://video.internal'+path,{method:data?'POST':'GET',headers:{'Content-Type':'application/json','X-Video-Owner':uid},...(data?{body:JSON.stringify(data)}:{})});
  const value=await response.json();if(!response.ok)fail(response.status,value.message||'Video request failed.');return value;
}
export async function videos(env,uid,path,method,input,authorizeGeneration,options={}){
  if(!env.VIDEO_JOBS||!env.VIDEO_BROWSER)fail(503,'Saved video creation is not configured yet.');
  const database=await db(env);
  if(path==='/videos'&&method==='GET'){
    const rows=(await database.prepare('SELECT * FROM mentor_videos WHERE uid=? ORDER BY createdAt DESC LIMIT 50').bind(uid).all()).results||[];
    const result=rows.map(row=>videoStatus({...row,scope:JSON.parse(row.scope)}));
    return {videos:options.authorizeRead?result.filter(row=>{try{options.authorizeRead(row.scope);return true;}catch(_){return false;}}):result};
  }
  if(path==='/videos'&&method==='POST'){
    const scope=C().scope(input);
    await authorizeGeneration?.(scope);
    const reference=await approvedTextbook(env,C(),scope),sourceRevision=reference?.revision||null;
    if(options.requireReference&&!reference)fail(409,'The approved textbook section is missing. Ask the Academic In-charge to check this subtopic’s mapping.');
    const scopeKey=await hash(C().key(scope)+'|video:'+V().revision+(options.audience==='student'?'|student-concept:1':'|teacher-board:'+TEACHER_TEACHING_REVISION)+(sourceRevision?'|source:'+sourceRevision:''));
    const existing=await database.prepare('SELECT * FROM mentor_videos WHERE uid=? AND scopeKey=? AND status NOT IN (\'failed\',\'cancelled\') ORDER BY createdAt DESC LIMIT 1').bind(uid,scopeKey).first();
    if(existing&&input.regenerate!==true)return await rpc(env,existing.id,'/status',uid);
    const pending=await database.prepare('SELECT id FROM mentor_videos WHERE uid=? AND status IN (\'queued\',\'lesson\',\'voice\',\'rendering\',\'saving\') LIMIT 1').bind(uid).first();
    if(pending)fail(409,'A video is already being created in your account. Open My saved videos to view it.');
    if(options.audience!=='student')await readTeacherConnection(uid,env);
    else if(typeof options.parentUid!=='string'||uid!=='parent-video:'+options.parentUid)fail(403,'Invalid parent video owner.');
    await options.beforeCreate?.();
    const requestId=input.regenerate===true?String(input.requestId||crypto.randomUUID()):'initial';
    if(requestId.length>80)fail(400,'The video request is invalid.');
    const id=(await hash(uid+'|'+scopeKey+'|'+requestId)).slice(0,32),now=new Date().toISOString();
    const job={id,uid,scope,scopeKey,title:scope.subtopic,status:'queued',progress:0,createdAt:now,updatedAt:now,retries:0,sourceRevision,textbookReference:reference};
    if(options.audience==='student')Object.assign(job,{audience:'student',parentUid:options.parentUid});
    else job.teachingRevision=TEACHER_TEACHING_REVISION;
    if(input.reuseVideo){if(!idOK(input.reuseVideo))fail(400,'The source video is invalid.');const saved=await rpc(env,input.reuseVideo,'/manifest',uid);if(C().key(saved.manifest.scope)!==C().key(scope))fail(400,'The source video belongs to a different subtopic.');if((saved.manifest.sourceRevision||null)===sourceRevision&&(options.audience==='student'||saved.manifest.teachingRevision===TEACHER_TEACHING_REVISION))job.sourceLesson=saved.manifest.lesson;}
    return await rpc(env,id,'/create',uid,job);
  }
  const match=/^\/videos\/([a-f0-9]{32})(?:\/(retry|cancel|play|manifest))?$/.exec(path);
  if(!match)fail(404,'Video not found.');
  const [,id,action]=match;
  if(!idOK(id))fail(404,'Video not found.');
  if(method!==(action&&action!=='manifest'?'POST':'GET'))fail(405,'Unsupported video request.');
  if(options.authorizeRead){const saved=await rpc(env,id,'/status',uid);options.authorizeRead(saved.scope);if(!action)return saved;}
  if(action==='retry'&&authorizeGeneration){
    const saved=await rpc(env,id,'/status',uid);
    await authorizeGeneration(saved.scope);
  }
  return await rpc(env,id,'/'+(action||'status'),uid,input||undefined);
}
function from64(value){const raw=atob(value),bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);return bytes;}
function wav(pcm,rate){
  const out=new Uint8Array(44+pcm.length),v=new DataView(out.buffer),text=(i,s)=>{for(let j=0;j<s.length;j++)out[i+j]=s.charCodeAt(j);};
  text(0,'RIFF');v.setUint32(4,36+pcm.length,true);text(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,pcm.length,true);out.set(pcm,44);return out;
}
export function normalizeSpeech(encoded,mime='audio/pcm;rate=24000'){
  let audio=encoded instanceof Uint8Array?encoded:from64(encoded),pcm=audio,rate=Number(/rate=(\d+)/.exec(mime)?.[1]||24000);
  if(audio.length>12000000)fail(502,'A voice section is too large.');
  if(audio.length>=44&&String.fromCharCode(...audio.subarray(0,4))==='RIFF'){
    const view=new DataView(audio.buffer,audio.byteOffset,audio.byteLength);let found=false;
    for(let at=12;at+8<=audio.length;){const type=String.fromCharCode(...audio.subarray(at,at+4)),length=view.getUint32(at+4,true);if(at+8+length>audio.length)fail(502,'The generated voice is incomplete.');if(type==='fmt '){if(length<16||view.getUint16(at+8,true)!==1||view.getUint16(at+10,true)!==1||view.getUint16(at+22,true)!==16)fail(502,'The voice service returned an unsupported format.');rate=view.getUint32(at+12,true);}if(type==='data'){pcm=audio.subarray(at+8,at+8+length);found=true;break;}at+=8+length+(length%2);}
    if(!found)fail(502,'The generated voice is incomplete.');
  }else if(!/^audio\/(pcm|l16)(?:;|$)/i.test(mime))fail(502,'The voice service returned an unsupported format.');
  if(!pcm.length||pcm.length%2||rate<8000||rate>48000)fail(502,'The generated voice is incomplete.');
  const samples=new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength);let sound=false;for(let at=0;at<pcm.length;at+=2)if(Math.abs(samples.getInt16(at,true))>8){sound=true;break;}
  if(!sound)fail(502,'The generated voice was silent. Retry this video.');
  return {data:wav(pcm,rate),duration:pcm.length/(2*rate),rate};
}
export async function speech(env,uid,text,fetcher=fetch,signal){
  const connection=await readTeacherConnection(uid,env);
  try{
    const captured=await captureNarration(env,connection.apiKey,text,{fetcher,signal,quotaError:speechQuota});
    const raw=normalizeSpeech(captured.pcm,'audio/pcm;rate='+captured.rate);
    const pcm=classroomPCM(raw.data.subarray(44),raw.rate,text.trim().split(/\s+/).length);
    return {data:wav(pcm,raw.rate),duration:pcm.length/(2*raw.rate),rate:raw.rate};
  }catch(error){if(error instanceof TeacherVoiceError)throw Object.assign(new VideoError(error.status,error.message),{retryAfter:error.retryAfter});throw error;}
}
export class VideoJobCore{
  constructor(state,env,services){this.state=state;this.env=env;this.services=services;this.running=false;}
  profile(job){return this.services.voiceProfile?.(job,this.env)||voiceProfile(this.env);}
  plan(job,lesson){const plan=V().plan(lesson,job.scope);return job.audience==='student'?{...plan,audience:'student',captions:false}:{...plan,teachingRevision:job.teachingRevision||null};}
  async checkpoint(job,patch={}){
    const latest=await this.state.storage.get('job');if(latest?.status==='cancelled')fail(409,'Video creation was cancelled.');
    Object.assign(job,patch,{updatedAt:new Date().toISOString()});await this.state.storage.put('job',job);await index(this.env,job);
  }
  async fetch(request){
    try{
      const path=new URL(request.url).pathname,owner=request.headers.get('X-Video-Owner'),job=await this.state.storage.get('job');
      if(path==='/create'&&request.method==='POST'){
        if(job){if(job.uid!==owner)fail(404,'Video not found.');await index(this.env,job);if(!['ready','failed','cancelled'].includes(job.status))await this.state.storage.setAlarm(Date.now()+100);return safeJSON(videoStatus(job));}
        const next=await request.json();if(next.uid!==owner||!idOK(next.id))fail(403,'Video owner is invalid.');await this.checkpoint(next);await this.state.storage.setAlarm(Date.now()+100);return safeJSON(videoStatus(next));
      }
      if(!job)fail(404,'Video not found.');
      if(path==='/media'||path.startsWith('/audio/'))return await this.media(request,job,path);
      if(job.uid!==owner)fail(404,'Video not found.');
      if(path==='/status')return safeJSON(videoStatus(job));
      if(path==='/manifest'){if(job.status!=='ready')fail(409,'The video is not ready.');return safeJSON({manifest:job.manifest,currentVoice:this.profile(job),...(job.audience==='student'?{}:{currentTeachingRevision:TEACHER_TEACHING_REVISION}),...videoStatus(job)});}
      if(path==='/cancel'&&request.method==='POST'){if(job.status==='ready')fail(409,'This video is already ready.');this.controller?.abort();job.status='cancelled';job.message='Video creation cancelled.';await this.state.storage.put('job',job);await index(this.env,job);await this.state.storage.deleteAlarm();return safeJSON(videoStatus(job));}
      if(path==='/retry'&&request.method==='POST'){if(!['failed','cancelled'].includes(job.status))return safeJSON(videoStatus(job));if(job.plan&&job.voiceProfile?.revision!==this.profile(job).revision){job.plan=this.plan(job,job.plan.lesson);job.durations=[];job.progress=5;job.voiceProfile=this.profile(job);}job.status=job.plan?(job.durations?.length===job.plan.sections.length?'rendering':'voice'):'queued';job.message='';job.retries=0;await this.state.storage.put('job',job);await index(this.env,job);await this.state.storage.setAlarm(Date.now()+100);return safeJSON(videoStatus(job));}
      if(path==='/play'&&request.method==='POST'){
        if(job.status!=='ready')fail(409,'The video is not ready.');const secret=token(),expires=Date.now()+2*3600000;
        const permits=(await this.state.storage.get('permits')||[]).filter(p=>p.expires>Date.now()).slice(-7);permits.push({hash:await hash(secret),expires,kind:'play'});await this.state.storage.put('permits',permits);
        return safeJSON({token:secret,expires,mimeType:'video/webm',duration:job.duration});
      }
      fail(404,'Video request not found.');
    }catch(error){return new Response(JSON.stringify({message:error instanceof VideoError?error.message:'Video service is unavailable.'}),{status:error.status||503,headers:{'Content-Type':'application/json'}});}
  }
  async media(request,job,path){
    const url=new URL(request.url),secret=url.searchParams.get('token')||'',digest=await hash(secret);
    const permits=await this.state.storage.get('permits')||[];
    const render=path.startsWith('/audio/')&&job.renderPermit?.hash===digest&&job.renderPermit.expires>Date.now();
    if(!render&&!permits.some(p=>p.hash===digest&&p.expires>Date.now()))fail(403,'This video link expired. Open the saved video again.');
    if(path.startsWith('/audio/')){
      const i=Number(path.slice(7));if(!Number.isInteger(i)||i<0||i>=job.plan.sections.length)fail(404,'Voice section not found.');
      const data=await this.env.LESSONS.get(key(job.id,'audio:'+i),'arrayBuffer');if(!data)fail(404,'Voice section not found.');return new Response(data,{headers:{'Content-Type':'audio/wav'}});
    }
    if(job.status!=='ready'||!job.chunks?.length)fail(409,'The video is not ready.');
    const total=job.bytes,range=request.headers.get('Range');let start=0,end=total-1;
    if(range){const match=/^bytes=(\d*)-(\d*)$/.exec(range);if(!match||(!match[1]&&!match[2]))return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});if(match[1]){start=Number(match[1]);end=match[2]?Math.min(end,Number(match[2])):end;}else start=Math.max(0,total-Number(match[2]));if(start>=total||start>end)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+total}});}
    const headers={'Content-Type':'video/webm','Accept-Ranges':'bytes','Content-Length':String(end-start+1),'Cache-Control':'private, max-age=600',...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+total}:{})};
    if(url.searchParams.get('download')==='1')headers['Content-Disposition']='attachment; filename="'+job.title.replace(/[^a-z0-9]+/gi,'_').slice(0,100)+'.webm"';
    if(request.method==='HEAD')return new Response(null,{status:range?206:200,headers});
    let offset=0;const selected=[];for(const chunk of job.chunks){const last=offset+chunk.bytes-1;if(last>=start&&offset<=end)selected.push({...chunk,from:Math.max(0,start-offset),to:Math.min(chunk.bytes,end-offset+1)});offset+=chunk.bytes;}
    const assets=this.env.LESSONS,id=job.id;let i=0;
    return new Response(new ReadableStream({async pull(controller){try{if(i===selected.length){controller.close();return;}const chunk=selected[i++],data=await assets.get(key(id,'media:'+chunk.id),'arrayBuffer');if(!data)throw Error('Saved video data is unavailable.');controller.enqueue(new Uint8Array(data).subarray(chunk.from,chunk.to));}catch(error){controller.error(error);}}}),{status:range?206:200,headers});
  }
  async alarm(){
    if(this.running)return;this.running=true;this.controller=new AbortController();const job=await this.state.storage.get('job');
    try{
      if(!job)return;if(['ready','failed','cancelled'].includes(job.status)){await index(this.env,job);return;}
      if(job.plan&&job.voiceProfile?.revision!==this.profile(job).revision){job.plan=this.plan(job,job.plan.lesson);job.durations=[];job.progress=5;job.voiceProfile=this.profile(job);await this.checkpoint(job);}
      const account=job.audience==='student'?job.parentUid:job.uid,roles=await accountRoles(this.env,account);
      if(job.audience==='student'&&(!account||job.uid!=='parent-video:'+account))fail(403,'The parent video owner is invalid.');
      if(roles&&(job.audience==='student'?!await canUseTeacherAsParent(this.env,account,roles):roles.teacher_allowed!==1&&!(await canUseTeacherAsParent(this.env,account,roles)))){
        fail(403,'This account is no longer authorised for Teacher Mentor.');
      }
      if(!job.plan){
        await this.checkpoint(job,{status:'lesson'});const lesson=job.sourceLesson||await this.services.lesson(job.scope,account,this.env,this.controller.signal,job.textbookReference||null,job);const plan=this.plan(job,lesson);await this.checkpoint(job,{plan,durations:[],voiceProfile:this.profile(job),textbookReference:null,status:'voice',progress:5});
      }else if(job.durations.length<job.plan.sections.length){
        const at=job.durations.length,section=job.plan.sections[at];job.voiceStartedAt=Date.now();const audio=await (this.services.speech||speech)({...this.env,voiceLanguage:job.scope.language},account,section.text,undefined,this.controller.signal,job);
        await this.env.LESSONS.put(key(job.id,'audio:'+at),audio.data);job.durations.push(audio.duration);await this.checkpoint(job,{status:'voice',progress:V().progress('voice',job.durations.length,job.plan.sections.length),retries:0,message:''});
      }else{
        job.manifest={...V().timeline(job.plan,job.durations),voice:job.voiceProfile||voiceProfile(this.env),sourceRevision:job.sourceRevision||null};await this.checkpoint(job,{status:'rendering',progress:70,duration:job.manifest.duration});
        const secret=token();job.renderPermit={hash:await hash(secret),expires:Date.now()+15*60000};await this.state.storage.put('job',job);
        const chunks=[];
        await this.services.render(job,secret,{
          signal:this.controller.signal,
          progress:async(phase,done,total)=>{const percent=V().progress(phase,done,total);if(percent>job.progress)await this.checkpoint(job,{status:phase,progress:percent});},
          chunk:async(i,encoded)=>{const data=from64(encoded);if(data.length>2*1024*1024||i!==chunks.length)fail(502,'Video upload is invalid.');if(i===0&&(data.length<4||new DataView(data.buffer).getUint32(0)!==0x1a45dfa3))fail(502,'The rendered video is invalid.');await this.env.LESSONS.put(key(job.id,'media:'+i),data);chunks.push({id:i,bytes:data.length});if(chunks.reduce((n,c)=>n+c.bytes,0)>128*1024*1024)fail(413,'The video exceeds the saved video size limit.');}
        },this.env);
        if(!chunks.length)fail(502,'Video rendering produced no file.');
        await this.checkpoint(job,{chunks,bytes:chunks.reduce((n,c)=>n+c.bytes,0),status:'ready',progress:100,message:'',renderPermit:null});
        return;
      }
      await this.state.storage.setAlarm(Math.max(Date.now()+250,job.status==='voice'&&job.durations.length<job.plan.sections.length?(job.voiceStartedAt||0)+1000:0));
    }catch(error){
      const latest=await this.state.storage.get('job');if(latest?.status==='cancelled')return;
      if(error.status===429&&error.retryAfter&&(job.retries||0)<2){await this.checkpoint(job,{retries:(job.retries||0)+1,message:'Waiting for Gemini’s temporary speech limit. Your progress is saved.'});await this.state.storage.setAlarm(Date.now()+error.retryAfter);return;}
      const transient=[408,500,502,503,504].includes(error.status)||error.name==='TimeoutError';
      if(transient&&(job.retries||0)<2){await this.checkpoint(job,{retries:(job.retries||0)+1,message:''});await this.state.storage.setAlarm(Date.now()+10000*job.retries);}
      else await this.checkpoint(job,{status:'failed',message:error instanceof VideoError?error.message:'Video creation could not finish. Retry to continue from saved progress.'});
    }finally{this.running=false;this.controller=null;}
  }
}

export async function publicVideoMedia(request,env,origin){
  const url=new URL(request.url),match=/^\/videos\/([a-f0-9]{32})\/(media|audio\/\d+)$/.exec(url.pathname);
  if(!match||!env.VIDEO_JOBS||!['GET','HEAD'].includes(request.method))fail(404,'Video not found.');
  const response=await object(env,match[1]).fetch('https://video.internal/'+match[2]+url.search,{method:request.method,headers:request.headers});
  const headers=new Headers(response.headers);headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Expose-Headers','Accept-Ranges, Content-Length, Content-Range');headers.set('Referrer-Policy','no-referrer');headers.set('Vary','Origin');
  return new Response(response.body,{status:response.status,headers});
}

