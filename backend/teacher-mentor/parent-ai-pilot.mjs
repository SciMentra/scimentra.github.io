// Adult-only provider evaluation. No student-facing access or arbitrary user text.
// Provider eligibility for actual minors is a separate release decision.
import '../../scimentra-lesson-player.js';
import {approvedTextbook,textbookPrompt} from './textbook-content.mjs';
import {ParentError,vaultReady,requireParentRole,saveParentKey,openParentKey} from './parent-connection.mjs';
const reject=(status,message)=>{throw new ParentError(status,message);};
const PROVIDER='cloudflare-workers-ai-pilot';
const TEXT_MODEL='@cf/qwen/qwen3.8-27b',VOICE_MODEL='@cf/deepgram/aura-2-en';
const C=()=>globalThis.SciMentraMentorContract;
const P=()=>globalThis.SciMentraLessonPlayer;
const scopes=[
  ['Introduction to Algebra','Simple Equations','Math IIT'],
  ['Exponents and Powers','Multiplication of powers','Math IIT'],
  ['Basic Geometrical Ideas','Curves and Closed Figures','Math IIT'],
  ['Basic Geometrical Ideas','Points, Lines, Line Segments and Rays','Math IIT']
].map(([chapter,subtopic,subject])=>({className:'6th Class',board:'IIT & NEET Foundation',subject,chapter,subtopic,language:'English',duration:'complete'}));
export function pilotAllowed(env,uid){
  return env.PARENT_AI_ADULT_PILOT==='1'&&typeof uid==='string'&&uid.length>0&&uid===env.PARENT_AI_PILOT_UID&&vaultReady(env)&&!!env.LESSONS;
}
export function pilotScope(input){
  let requested;try{requested=C().scope(input);}catch(_){reject(400,'Select a valid pilot lesson.');}
  if(C().norm(requested.chapter)==='inroduction to algebra')requested.chapter='Introduction to Algebra';
  const found=scopes.find(s=>C().key(s)===C().key(requested));
  if(!found)reject(400,'This adult pilot currently supports the listed Class 6 sample topics only.');
  return found;
}
function credentials(input){
  const accountId=typeof input?.accountId==='string'?input.accountId.trim():'',apiToken=typeof input?.apiToken==='string'?input.apiToken.trim():'';
  if(!/^[a-f0-9]{32}$/i.test(accountId)||!/^[A-Za-z0-9_-]{20,512}$/.test(apiToken))reject(400,'Enter the account ID and a scoped Workers AI API token.');
  return {accountId,apiToken};
}
function url(c,model){return 'https://api.cloudflare.com/client/v4/accounts/'+c.accountId+'/ai/run/'+model;}
async function invoke(c,model,payload,fetcher){
  const response=await fetcher(url(c,model),{method:'POST',headers:{Authorization:'Bearer '+c.apiToken,'Content-Type':'application/json'},body:JSON.stringify(payload),redirect:'manual',signal:AbortSignal.timeout(60000)});
  if(response.status>=300&&response.status<400)reject(502,'Workers AI returned an unexpected redirect. Please retry later.');
  if(!response.ok)reject(response.status===429?429:response.status>=500?503:400,'Workers AI request failed (HTTP '+response.status+'). Check your own account access and quota.');
  return response;
}
async function text(c,prompt,fetcher,max_tokens=6000){
  const r=await invoke(c,TEXT_MODEL,{messages:[{role:'system',content:'Return only the requested JSON. No Markdown, links, personal information, or unrelated content.'},{role:'user',content:prompt}],max_tokens,temperature:.2,stream:false},fetcher);
  const raw=await r.text();if(raw.length>220000)reject(502,'The lesson response was too large.');
  let parsed;try{parsed=JSON.parse(raw);}catch(_){reject(502,'Invalid Workers AI response.');}
  if(parsed.success===false)reject(502,'Workers AI did not complete this request.');
  const output=parsed.result?.response??parsed.result?.choices?.[0]?.message?.content??parsed.choices?.[0]?.message?.content;
  if(typeof output!=='string')reject(502,'Workers AI returned no text.');
  try{return JSON.parse(output.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,''));}catch(_){reject(502,'Workers AI returned invalid lesson JSON.');}
}
async function audio(c,words,fetcher){
  const r=await invoke(c,VOICE_MODEL,{text:words,speaker:'orion',encoding:'mp3'},fetcher);
  const type=r.headers.get('Content-Type')||'';
  if(!/^audio\/(mpeg|mp3)(?:;|$)/i.test(type))reject(502,'Workers AI returned an unexpected voice format.');
  const bytes=await r.arrayBuffer();if(!bytes.byteLength||bytes.byteLength>2000000)reject(502,'The voice response was invalid.');
  return bytes;
}
// Atomic per-account daily request ceilings; no unlimited fallback or shared provider credentials.
async function reserve(env,uid,event,cap){
  if(!['generatedLessons','liveSessions','questions'].includes(event))reject(500,'Invalid usage category.');
  const day=new Date().toISOString().slice(0,10);
  const row=await env.TEACHER_DB.prepare('INSERT INTO mentor_usage(uid,day,'+event+',updatedAt) VALUES(?,?,1,?) ON CONFLICT(uid,day) DO UPDATE SET '+event+'='+event+'+1,updatedAt=excluded.updatedAt WHERE '+event+' < ? RETURNING '+event).bind('parent-pilot:'+uid,day,new Date().toISOString(),cap).first();
  if(!row)reject(429,'Your adult pilot daily request limit is reached.');
}
async function readConnection(env,uid){
  const row=await env.TEACHER_DB.prepare('SELECT provider,iv,ciphertext FROM parent_api_credentials WHERE uid=?').bind(uid).first();
  if(row?.provider!==PROVIDER)reject(409,'Connect your own Workers AI project first.');
  let c;try{c=JSON.parse(await openParentKey(env,uid,PROVIDER,row));}catch(_){reject(503,'Reconnect your own Workers AI project.');}
  return credentials(c);
}
const guidance='Teach a student at the selected class level in simple English, but this is a synthetic adult-only evaluation. Give accurate explanations, fresh illustrative worked examples with full reasoning, never solve an assigned exercise or disclose a test answer. Stay within the exact supplied subtopic. Use short board stages, concise board lines, diagram primitives in the 360 x 240 rectangle and natural narration. Each stage MUST contain actions with zero-based diagram and lines indices, every visual target exactly once. Action narration joined by a space must equal the stage narration. No personal information, external links, image prompts, Markdown or HTML. Use 4 to 16 stages, including worked examples and recap. JSON schema: ';
function validate(raw,scope){
  let result;try{result=C().validate(raw,scope);}catch(_){reject(502,'Generated teaching format did not pass validation.');}
  if(result.stages.some(s=>!s.actions?.length||s.image||s.illustrationPrompt))reject(502,'Generated lesson lacks the required synchronized teaching actions.');
  return result;
}
export async function runPilot({path,env,uid,input,fetcher}){
  if(!pilotAllowed(env,uid))reject(503,'Adult provider pilot is not enabled for this account.');
  await requireParentRole(env,uid);
  if(input?.adultOnly!==true||input?.costConsent!==true)reject(400,'Confirm adult-only testing and use of your own account quota.');
  if(path==='/parent/pilot/connect'){
    const c=credentials(input);
    await reserve(env,uid,'questions',5);
    const result=await text(c,'Return exactly {"ok":true}.',fetcher,128);
    if(result?.ok!==true)reject(502,'Text model test did not return the expected result.');
    await audio(c,'This is a short adult test of the teaching voice.',fetcher);
    await saveParentKey(env,uid,PROVIDER,JSON.stringify(c));
    return {connected:true,provider:PROVIDER};
  }
  if(path==='/parent/pilot/lesson'){
    const scope=pilotScope(input),mode=input?.mode||'lesson';
    if(!['lesson','simpler','another-example'].includes(mode))reject(400,'Unsupported pilot explanation request.');
    const c=await readConnection(env,uid);
    await reserve(env,uid,'generatedLessons',4);
    const reference=await approvedTextbook(env,C(),scope);
    const prompt=guidance+textbookPrompt(reference)+JSON.stringify(C().schema)+'\nMode: '+mode+'\nScope: '+JSON.stringify(scope);
    const draft=validate(await text(c,prompt,fetcher),scope);
    const reviewed=validate(await text(c,prompt+'\nReview every definition, calculation, visual label, answer and narration target. Correct all errors in this draft and return the whole JSON:\n'+JSON.stringify(draft),fetcher),scope);
    const id=crypto.randomUUID();
    const cues=[...new Set(reviewed.stages.flatMap(s=>s.actions.flatMap(a=>P().captionCues(a.narration).map(c=>c.text))))];
    await env.LESSONS.put('parent-pilot:'+uid+':'+id,JSON.stringify({cues}),{expirationTtl:3600});
    return {lesson:reviewed,id,source:'adult-pilot'};
  }
  if(path==='/parent/pilot/voice'){
    const id=input?.id,words=input?.text;
    if(typeof id!=='string'||!/^[a-f0-9-]{36}$/i.test(id)||typeof words!=='string'||words.length>120)reject(400,'Invalid voice cue.');
    const cached=await env.LESSONS.get('parent-pilot:'+uid+':'+id,'json');
    if(!cached?.cues?.includes(words))reject(403,'Only a validated pilot lesson cue can be spoken.');
    const c=await readConnection(env,uid);await reserve(env,uid,'liveSessions',180);
    const bytes=await audio(c,words,fetcher);
    return {audio:bytes};
  }
  reject(404,'Unknown pilot route.');
}
