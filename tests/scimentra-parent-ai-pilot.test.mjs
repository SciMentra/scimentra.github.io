import test from 'node:test';
import assert from 'node:assert/strict';
import '../backend/teacher-mentor/worker.mjs';
import {pilotAllowed,pilotScope,runPilot} from '../backend/teacher-mentor/parent-ai-pilot.mjs';
import {openParentKey} from '../backend/teacher-mentor/parent-connection.mjs';
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations'};
const adult={adultOnly:true,costConsent:true},uid='adult-1',accountId='a'.repeat(32),apiToken='scoped_test_token_not_real_12345';
const lesson={title:'Simple Equations',subtopic:scope.subtopic,stages:[
 {heading:'Balance',board:'x + 2 = 5',narration:'Add and subtract equally on both sides.',kind:'concept',diagram:[],actions:[{narration:'Add and subtract equally on both sides.',diagram:[],lines:[0]}]},
 {heading:'Worked example',board:'x = 3',narration:'Subtract two from both sides.',kind:'worked-example',diagram:[],actions:[{narration:'Subtract two from both sides.',diagram:[],lines:[0]}]}
]};
function fixture(){
 const rows=new Map(),counts=new Map(),kv=new Map(),calls=[];
 const env={PARENT_AI_ADULT_PILOT:'1',PARENT_AI_PILOT_UID:uid,PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),LESSONS:{put:async(k,v)=>kv.set(k,v),get:async k=>kv.has(k)?JSON.parse(kv.get(k)):null},
 TEACHER_DB:{prepare:sql=>({bind:(...args)=>({first:async()=>{
 if(sql.includes('mentor_account_roles'))return {parent_allowed:1,teacher_allowed:0};
 if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;
 if(sql.includes('mentor_usage')){const key=args[0]+sql.match(/RETURNING (\w+)/)[1],count=counts.get(key)||0;if(count>=args[3])return null;counts.set(key,count+1);return {count:count+1};}throw Error('Unexpected query');
 },run:async()=>{if(sql.includes('parent_api_credentials'))rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3]});else throw Error('Unexpected write');}})})}};
 const fetcher=async(url,init)=>{calls.push({url,init});assert.ok(url.startsWith('https://api.cloudflare.com/client/v4/accounts/'+accountId+'/ai/run/'));assert.equal(init.headers.Authorization,'Bearer '+apiToken);assert.equal(init.redirect,'manual');
 if(url.includes('aura-2-en'))return new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'audio/mpeg'}});
 const data=JSON.parse(init.body),probe=data.max_tokens===128;
 return Response.json({success:true,result:{response:JSON.stringify(probe?{ok:true}:lesson)}});
 };
 return {env,rows,counts,kv,calls,fetcher,run:(path,input,overrides={})=>runPilot({path,env,uid,input,fetcher,...overrides})};
}
test('adult provider pilot is off by default, scoped to the approved adult, and requires opt-in',async()=>{
 const f=fixture();assert.equal(pilotAllowed(f.env,uid),true);assert.equal(pilotAllowed(f.env,'other'),false);assert.equal(pilotAllowed({...f.env,PARENT_AI_ADULT_PILOT:'0'},uid),false);
 await assert.rejects(f.run('/parent/pilot/connect',{accountId,apiToken}),/Confirm adult-only/);
 await assert.rejects(f.run('/parent/pilot/connect',{...adult,accountId,apiToken},{uid:'other'}),/not enabled/);
 assert.throws(()=>pilotScope({...scope,chapter:'Private student name'}),/sample topics/);
 assert.equal(f.calls.length,0);
});
test('parent-owned pilot verifies both services before storing an encrypted credential',async()=>{
 const f=fixture();const result=await f.run('/parent/pilot/connect',{...adult,accountId,apiToken});
 assert.equal(result.connected,true);assert.equal(f.calls.length,2);assert.doesNotMatch(JSON.stringify(f.rows.get(uid)),new RegExp(apiToken));
 const stored=JSON.parse(await openParentKey(f.env,uid,f.rows.get(uid).provider,f.rows.get(uid)));
 assert.deepEqual(stored,{accountId,apiToken});
});
test('pilot rejects unvalidated speech, uses only public sample scope and charges bounded owner usage',async()=>{
 const f=fixture();await f.run('/parent/pilot/connect',{...adult,accountId,apiToken});
 const generated=await f.run('/parent/pilot/lesson',{...adult,...scope,studentName:'private-name',school:'private-school'});
 assert.equal(generated.lesson.title,lesson.title);assert.doesNotMatch(f.calls.map(c=>c.init.body).join(''),/private-name|private-school|adult-1/);
 const before=f.calls.length;
 await assert.rejects(f.run('/parent/pilot/voice',{...adult,id:generated.id,text:'private name'}),/validated/);
 assert.equal(f.calls.length,before);
 const spoken=await f.run('/parent/pilot/voice',{...adult,id:generated.id,text:'Subtract two from both sides.'});assert.equal(spoken.audio.byteLength,3);
 f.counts.set('parent-pilot:'+uid+'liveSessions',180);
 await assert.rejects(f.run('/parent/pilot/voice',{...adult,id:generated.id,text:'Subtract two from both sides.'}),/daily request limit/);
});
test('a rejected replacement does not overwrite the saved credential',async()=>{
 const f=fixture();await f.run('/parent/pilot/connect',{...adult,accountId,apiToken});const before=f.rows.get(uid);
 await assert.rejects(f.run('/parent/pilot/connect',{...adult,accountId,apiToken},{fetcher:async()=>new Response('secret upstream details',{status:403})}),/HTTP 403/);
 assert.deepEqual(f.rows.get(uid),before);
});
