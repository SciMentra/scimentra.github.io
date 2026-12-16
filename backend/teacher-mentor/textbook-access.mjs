import {TextbookError,textbookContext} from './textbook-content.mjs';
import {parentIdentity,requireParentRole} from './parent-connection.mjs';
import {teacherIdentity} from './teacher-connection.mjs';
import {tutorIdentity} from './parent-tutor.mjs';
const fail=(status,message)=>{throw new TextbookError(status,message);};
const norm=s=>String(s).normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
export async function textbookAccess({request,env,C,input,fetcher,authorizeSchool,availability=false}){
  if(!env.LESSONS||!env.IP_LIMIT||!env.REQUEST_LIMIT)fail(503,'The textbook service is temporarily unavailable.');
  const ip=request.headers.get('CF-Connecting-IP')||'unknown';
  if(!(await env.IP_LIMIT.limit({key:'textbook-ip:'+ip})).success)fail(429,'Please wait before checking the textbook again.');
  let uid,session;
  if(!availability){
    if(request.headers.has('X-Tutor-Token')){session=await tutorIdentity(request,env);uid=session.uid;}
    else if(request.headers.has('X-Teacher-Token'))uid=await teacherIdentity(request,env,fetcher);
    else if(request.headers.has('X-Parent-Token')){uid=await parentIdentity(request,env,fetcher);await requireParentRole(env,uid);}
    else if(request.headers.has('Authorization'))uid=await authorizeSchool(request,env,fetcher);
    else fail(401,'Sign in with a teacher or parent account to use the uploaded textbook.');
    if(!(await env.REQUEST_LIMIT.limit({key:'textbook:'+uid})).success)fail(429,'Please wait before checking the textbook again.');
  }
  if(session){
    if(['className','board','subject','chapter'].some(k=>norm(input?.[k])!==norm(session.scope[k])))fail(403,'This textbook chapter was not authorised by the parent.');
    const requested=input?.subtopics?.length?input.subtopics:input?.subtopic?[input.subtopic]:session.subtopics;
    if(!Array.isArray(requested)||requested.some(s=>!session.subtopics.some(t=>norm(t)===norm(s))))fail(403,'This textbook subtopic was not authorised by the parent.');
    input={...input,subtopics:requested};
  }
  const context=await textbookContext(env,C,input);
  // Availability reveals only source labels and revisions, never source text.
  return availability?{...context,references:context.references.map(({text,...r})=>r)}:context;
}
