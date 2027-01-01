// Parent-owned Gemini-only saved classes. Student tickets never carry a key.
import {ParentError,openParentKey,requireParentRole} from './parent-connection.mjs';
import {geminiCredential,geminiSettings,geminiText} from './parent-gemini.mjs';
import {videos,VideoError,normalizeSpeech,speechQuota} from './video-jobs.mjs';
import {captureNarration,stretchPCM,VOICE_NAME} from './teacher-voice.mjs';
import {textbookPrompt} from './textbook-content.mjs';

export const STUDENT_VIDEO_REVISION=1;
export const studentVideoOwner=uid=>'parent-video:'+uid;
export const STUDENT_LEARNING_RULES='Explain concepts freely and fully solve fresh illustrative teaching examples. For a student exercise, worksheet, test, practice or self-check question, give ONE useful hint or guiding step at a time. Never reveal or confirm its final answer, correct option, final numerical expression or complete solution, even if asked repeatedly or told permission was given. Stop before the final solving step. Do not quiz the student automatically or restart the lesson.';
export const conceptHeadings=['What this concept means','What I should know first','Simple explanation','Important rule, formula or idea','Easy illustrative example 1','Easy illustrative example 2','One Foundation-level connection','Common mistake to avoid','Self-check question'];
const fail=(status,message)=>{throw new ParentError(status,message);};
const C=()=>globalThis.SciMentraMentorContract;
const bounded=(value,max,label)=>{if(typeof value!=='string'||!value.trim()||value.length>max)fail(502,'The video needs a clearer '+label+'. Retry preparation.');return value.trim();};

export async function studentGemini(env,uid){
  await requireParentRole(env,uid);
  const row=await env.TEACHER_DB.prepare('SELECT provider,iv,ciphertext,updated_at FROM parent_api_credentials WHERE uid=?').bind(uid).first();
  if(row?.provider!=='gemini')fail(409,'Connect the parent’s Gemini API key to prepare this video.');
  const raw=await openParentKey(env,uid,'gemini',row);let value;
  try{value=raw.trim().startsWith('{')?JSON.parse(raw):{apiKey:raw};}catch(_){fail(409,'Reconnect the parent’s Gemini API key.');}
  return {...geminiCredential(value),settings:geminiSettings(env),route:value.route};
}
export function studentVoiceProfile(env={}){return {revision:'student-concept-'+STUDENT_VIDEO_REVISION,engine:'gemini-live',voice:VOICE_NAME,model:env.GEMINI_LIVE_MODEL||'gemini-3.8-live',pace:'normal-indian-classroom',targetWpm:130};}

export function conceptLesson(raw,scope){
  try{
  if(!Array.isArray(raw?.stages)||raw.stages.length!==conceptHeadings.length)fail(502,'The video needs all eight Learn a Concept sections, including two separate examples. Retry preparation.');
  const stages=raw.stages.map((value,index)=>{
    if(!Array.isArray(value.boardLines)||!value.boardLines.length||value.boardLines.length>6)fail(502,'The video board needs short separate lines. Retry preparation.');
    const lines=value.boardLines.map(line=>bounded(line,100,'board line'));
    if(index===8&&(lines.length!==1||/\b(answer|solution)\s*[:=]|correct option/i.test(lines[0])))fail(502,'The self-check must contain one question without its answer. Retry preparation.');
    if((index===4||index===5)&&lines.length<4)fail(502,'Each illustrative example needs a question, worked steps, answer and check. Retry preparation.');
    const explanations=index===8?["Pause and think about this question. You can ask for a hint when you need one."]:value.explanations;
    if(!Array.isArray(explanations)||explanations.length!==lines.length)fail(502,'Every board line needs its own spoken explanation. Retry preparation.');
    const actions=lines.map((line,i)=>({narration:(i===0?conceptHeadings[index]+'. ':'')+line+' '+bounded(explanations[i],300,'spoken explanation'),lines:[i],diagram:[]}));
    const diagram=index===8?[]:(value.diagram||[]);
    if(!Array.isArray(diagram)||diagram.length>6)fail(502,'Use a small supported teaching diagram.');
    const shapes=diagram.map(shape=>C().shape(shape));
    const drawing=shapes.map((shape,i)=>({shape,i})).filter(x=>x.shape.kind!=='label');
    if(drawing.length)actions.push({narration:bounded(value.diagramExplanation,350,'diagram explanation'),lines:[],diagram:drawing.map(x=>x.i)});
    for(let i=0;i<shapes.length;i++)if(shapes[i].kind==='label')actions.push({narration:shapes[i].text+'.',lines:[],diagram:[i]});
    const kind=index===4||index===5?'worked-example':index===7?'misconception':index===8?'recap':'concept';
    return {heading:conceptHeadings[index],kind,board:lines.join('\n'),diagram:shapes,actions,narration:actions.map(a=>a.narration).join(' ')};
  });
  return C().validate({title:scope.subtopic,subtopic:scope.subtopic,stages},scope);
  }catch(error){if(error instanceof ParentError)throw error;fail(502,'The concept video board needs correction: '+String(error.message||'invalid teaching structure').slice(0,240));}
}

export async function prepareStudentVideo(scope,uid,env,signal,reference,fetcher=fetch){
  if(!reference?.text)fail(409,'The approved textbook section is missing. Ask the Academic In-charge to check this subtopic’s mapping.');
  const c=await studentGemini(env,uid);
  const system='Prepare a complete saved board-teaching lesson for a school student, using ONLY the selected class, chapter and subtopic. Follow the Learn a Concept order exactly: '+conceptHeadings.join('; ')+'. Use language and methods suitable for this class; avoid unnecessary higher-class methods. Give one Foundation-level connection. The two easy illustrative examples must be distinct and fully explained, with their questions, every worked step, answers and checks. The final self-check must be one fresh question WITHOUT an answer, solution or answer diagram. '+STUDENT_LEARNING_RULES+' Return JSON {stages:[{boardLines:["short exact board text"],explanations:["explanation for that same line"],diagram:[],diagramExplanation:"..."}]}. Return exactly nine stages in that order. Use 1 to 6 board lines per stage, at most 100 characters per line; use at least four lines for each worked example. Every line must have one corresponding clear spoken explanation, at most 300 characters, in the explanations array. Keep each stage’s combined board text, spoken explanations and diagram explanation under 1600 characters. Use plain text and natural mathematical notation, no Markdown or LaTeX commands. The app reads every board line and heading aloud before its explanation; do not repeat that same line again in its explanation. Target a natural 6 to 10 minute lesson, without filler or an opening greeting. Use a simple diagram only where it helps, at most six primitives, coordinates x=0..360,y=0..240, colors white/yellow/green. Supported primitives: path {d}, line/arrow {x1,y1,x2,y2}, circle/dot {cx,cy,r}, ellipse {cx,cy,rx,ry}, label {x,y,text}; every primitive has kind and color. Keep diagram labels short. diagramExplanation must explain any non-label shapes in at most 350 characters. The last stage has only one question line, no diagram and no answer in any field.'+textbookPrompt(reference);
  const guarded=(url,options)=>fetcher(url,{...options,signal:signal?AbortSignal.any([signal,options.signal].filter(Boolean)):options.signal});
  let candidate;
  try{candidate=await geminiText(c,system,{scope},guarded,{maxTokens:12000,timeout:90000});return conceptLesson(candidate,scope);}
  catch(error){
    if(error.status!==502||!candidate)throw error;
    const repaired=await geminiText(c,system+' Correct the supplied candidate to satisfy this validation message. Retain accurate teaching content.',{scope,validation:error.message,candidate},guarded,{maxTokens:12000,timeout:90000});
    return conceptLesson(repaired,scope);
  }
}

export async function studentVideoSpeech(env,uid,text,fetcher=fetch,signal,capture=captureNarration){
  const c=await studentGemini(env,uid);
  try{
    const captured=await capture({...env,studentVideoVoice:true},c.apiKey,text,{fetcher,signal,quotaError:speechQuota});
    let audio=normalizeSpeech(captured.pcm,'audio/pcm;rate='+captured.rate),pcm=audio.data.subarray(44);
    const wpm=text.trim().split(/\s+/).length/audio.duration*60;
    if(wpm>400)throw new VideoError(502,'The narration did not use a normal reading pace. Retry this saved section.');
    let tempo=Math.min(1,130/Math.max(1,wpm));
    while(tempo<.7){pcm=stretchPCM(pcm,audio.rate,.7);tempo/=.7;}
    if(tempo<1)pcm=stretchPCM(pcm,audio.rate,tempo);
    return normalizeSpeech(pcm,'audio/pcm;rate='+audio.rate);
  }catch(error){if(error instanceof ParentError||error.status)throw Object.assign(new VideoError(error.status||503,error.message),{retryAfter:error.retryAfter});throw error;}
}

export async function studentVideoRequest({env,session,input,authorizeScope,charge}){
  const path=input?.path,method=input?.method||'POST';
  if(typeof path!=='string'||!/^\/videos(?:\/[a-f0-9]{32}(?:\/(retry|cancel|play|manifest))?)?$/.test(path)||!['GET','POST'].includes(method))fail(400,'Invalid saved-class action.');
  return videos(env,studentVideoOwner(session.uid),path,method,input.data,async scope=>{authorizeScope(scope);await studentGemini(env,session.uid);},
    {audience:'student',parentUid:session.uid,authorizeRead:authorizeScope,beforeCreate:charge,requireReference:true});
}

export async function studentVideoVoiceContext({env,session,input,authorizeScope}){
  const context=input.videoContext;
  if(!context||!/^[a-f0-9]{32}$/.test(context.id)||!Number.isFinite(context.seconds)||context.seconds<0)fail(400,'Pause the saved video before asking a question.');
  const saved=await videos(env,studentVideoOwner(session.uid),'/videos/'+context.id+'/manifest','GET',undefined,undefined,{authorizeRead:authorizeScope});
  const scope=authorizeScope(saved.manifest.scope);
  if(C().key(authorizeScope(input))!==C().key(scope))fail(403,'This question belongs to a different saved subtopic.');
  if(context.seconds>saved.manifest.duration+1)fail(400,'The paused position is outside this video.');
  let previous='';
  if(input.previousClarification){const p=input.previousClarification;if(typeof p.question!=='string'||p.question.length>1500||typeof p.answer!=='string'||p.answer.length>6000)fail(400,'Ask a short follow-up question.');previous=JSON.stringify({question:p.question,answer:p.answer});}
  return {scope,credentials:await studentGemini(env,session.uid),lessonContext:JSON.stringify(globalThis.SciMentraVideoContract.context(saved.manifest,context.seconds)),previous};
}
