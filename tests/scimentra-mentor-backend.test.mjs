import {geminiJSON,geminiVoice,geminiTestKey} from './helpers/parent-gemini-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {textbookKey} from '../backend/teacher-mentor/textbook-content.mjs';
import { handle } from '../backend/teacher-mentor/worker.mjs';
const C = globalThis.SciMentraMentorContract;
const savedCount = store => [...store.keys()].filter(k=>k.startsWith('lesson:')).length;
const scope = { className: '6th Class', board: 'IIT & NEET Foundation', subject: 'Math IIT', chapter: 'Introduction to Algebra', subtopic: 'Simple Equations' };
const lesson = { title: 'Simple Equations', subtopic: scope.subtopic, stages: [
  { heading: 'Keep both sides balanced', board: '2x + 5 = 17', narration: 'We do the same operation on both sides.', actions:[{narration:'We do the same operation on both sides.',diagram:[],lines:[0]}], kind: 'concept', diagram: [] },
  { heading: 'Worked solution', board: '2x = 12\nx = 6', narration: 'Subtract five from both sides. Divide both sides by two. We obtain six.', actions:[{narration:'Subtract five from both sides.',diagram:[],lines:[0]},{narration:'Divide both sides by two. We obtain six.',diagram:[],lines:[1]}], kind: 'worked-example', diagram: [] }
] };
const token = (teacher = false, uid = 'test-teacher') => {
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  return encode({ alg: 'RS256', kid: 'test-key' }) + '.' + encode({ sub: teacher ? uid : 'test-school', aud: teacher ? 'teacher-project' : 'test-project', iss: 'https://securetoken.google.com/' + (teacher ? 'teacher-project' : 'test-project'), iat: now - 10, exp: now + 3600, ...(teacher ? {firebase:{sign_in_provider:'google.com'},auth_time:now-10} : {}) }) + '.signature-verified-by-google-mock';
};
const request = (body = scope, auth = true, origin = 'https://scimentra.github.io') => new Request('https://mentor.test/lesson', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Teacher-Token': token(true), ...(auth ? { Authorization: 'Bearer ' + token() } : {}) }, body: JSON.stringify(body) });
async function fixture() {
  const storage = new Map(), calls = [], credentials = new Map();
  const secret = Buffer.alloc(32,42), iv=Buffer.alloc(12,9);
  const key=await crypto.subtle.importKey('raw',secret,'AES-GCM',false,['encrypt']);
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode('test-teacher')},key,new TextEncoder().encode('test-only-placeholder'));
  credentials.set('test-teacher',{iv:iv.toString('base64'),ciphertext:Buffer.from(ciphertext).toString('base64'),updated_at:'2026-12-01'});
  const env = { ALLOWED_ORIGINS: 'https://scimentra.github.io', FIREBASE_PROJECT_ID: 'test-project', GEMINI_API_KEY: 'must-never-use-shared-key', GEMINI_MODEL: 'test-model', TEACHER_FIREBASE_PROJECT_ID:'teacher-project',TEACHER_FIREBASE_API_KEY:'firebase-public-key',TEACHER_KEY_ENCRYPTION:secret.toString('base64'),
    TEACHER_DB:{prepare: sql=>({bind:(uid,...args)=>({first:async()=>credentials.get(uid)||null,run:async()=>{if(sql.startsWith('DELETE'))credentials.delete(uid);else credentials.set(uid,{iv:args[0],ciphertext:args[1],updated_at:args[2]});}})})},
    REQUEST_LIMIT: { limit: async () => ({ success: true }) }, GENERATION_LIMIT: { limit: async () => ({ success: true }) },
    LESSONS: { get: async k => storage.has(k) ? JSON.parse(storage.get(k)) : null, put: async (k, value) => storage.set(k, value) }
  };
  storage.set(await textbookKey(C,scope),JSON.stringify({approved:{revision:"synthetic-source-v1",title:"SciMentra Algebra VI",text:"Solve the textbook example 2x + 5 = 17 by preserving equality on both sides. Check x = 6 in the original equation."}}));
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    if (url.startsWith('https://firestore.googleapis.com/')) return Response.json({ fields: { active: { booleanValue: true }, schoolName: { stringValue: 'Test School' } } });
    if (url.includes('identitytoolkit.googleapis.com')) { const token=JSON.parse(init.body).idToken; const p=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));return Response.json({users:[{localId:p.sub,emailVerified:true,providerUserInfo:[{providerId:'google.com'}]}]}); }
    const output = calls.filter(c => c.url.includes('/interactions')).length === 1 ? { ...lesson, title: 'Unreviewed draft' } : lesson;
    return Response.json({ status: 'completed', steps: [{ type: 'thought', signature: 'not-lesson-content' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(output) }] }] });
  };
  return { env, storage, calls, fetcher, credentials };
}
test('new lessons are reviewed before saving; repeated requests reuse the reviewed lesson', async () => {
  const f = await fixture();
  const first = await handle(request(), f.env, {}, f.fetcher), result = await first.json();
  assert.equal(first.status, 200); assert.equal(result.lesson.title, lesson.title); assert.equal(result.source, 'generated'); assert.equal(savedCount(f.storage), 1);
  const upstream = f.calls.filter(c => c.url.includes('/interactions'));
  assert.equal(upstream.length, 2); assert.equal(upstream[0].init.headers['x-goog-api-key'], 'test-only-placeholder');
  assert.equal(JSON.parse(upstream[0].init.body).store, false);
  assert.doesNotMatch(upstream.map(c => c.init.body).join(''), /test-school|Test School|signature-verified/);
  const replay = await handle(request(), f.env, {}, f.fetcher);
  assert.equal((await replay.json()).source, 'saved'); assert.equal(f.calls.filter(c => c.url.includes('/interactions')).length, 2);
});
test('missing credentials cannot generate or read cached school lessons', async () => {
  const f = await fixture(), response = await handle(request(scope, false), f.env, {}, f.fetcher);
  assert.equal(response.status, 401); assert.equal(f.calls.length, 0); assert.equal(savedCount(f.storage), 0);
});
test('a decoded JWT is not sufficient: rejection by Google prevents generation', async () => {
  const f = await fixture(), urls = [];
  const response = await handle(request(), f.env, {}, async url => { urls.push(url); return new Response('', { status: 401 }); });
  assert.equal(response.status, 401); assert.equal(urls.length, 1); assert.match(urls[0], /firestore.googleapis.com/); assert.equal(savedCount(f.storage), 0);
});
test('inactive schools are denied even when their token is accepted by Google', async () => {
  const f = await fixture();
  const response = await handle(request(), f.env, {}, async () => Response.json({ fields: { active: { booleanValue: false }, schoolName: { stringValue: 'Test School' } } }));
  assert.equal(response.status, 403); assert.equal(savedCount(f.storage), 0);
});
test('failed academic/format review cannot populate the lesson cache', async () => {
  const f = await fixture();
  const fetcher = async (url, init) => /firestore|identitytoolkit/.test(url) ? f.fetcher(url, init) : Response.json({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ ...lesson, subtopic: 'Unselected subtopic' }) }] }] });
  const response = await handle(request(), f.env, {}, fetcher);
  assert.equal(response.status, 502); assert.equal(savedCount(f.storage), 0);
});
test('a reviewed diagram format failure is repaired once before caching', async () => {
  const f=await fixture();let generations=0;
  const bad={...lesson,stages:lesson.stages.map((stage,i)=>i?stage:{...stage,diagram:[{kind:'label',x:355,y:20,text:'Outside board'}]})};
  const response=await handle(request(),f.env,{},async(url,init)=>{
    if(/firestore|identitytoolkit/.test(url))return f.fetcher(url,init);
    generations++;assert.equal(savedCount(f.storage),0);
    if(generations===3)assert.match(JSON.parse(init.body).input,/A diagram label does not fit/);
    return Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text:JSON.stringify(generations<3?bad:lesson)}]}]});
  });
  assert.equal(response.status,200);assert.equal(generations,3);assert.equal(savedCount(f.storage),1);assert.deepEqual((await response.json()).lesson.stages[0].diagram,[]);
});
test('unapproved origins and oversized requests are rejected before model calls', async () => {
  const f = await fixture();
  assert.equal((await handle(request(scope, true, 'https://unapproved.test'), f.env, {}, f.fetcher)).status, 403);
  assert.equal((await handle(request({ ...scope, extra: 'x'.repeat(9000) }), f.env, {}, f.fetcher)).status, 413);
  assert.equal(f.calls.length, 0);
});
test('rate limits and upstream quota failures return actionable errors without leaking provider data', async () => {
  const f = await fixture(); f.env.GENERATION_LIMIT.limit = async () => ({ success: false });
  assert.equal((await handle(request(), f.env, {}, f.fetcher)).status, 429); assert.equal(savedCount(f.storage), 0);
  const g = await fixture();
  const response = await handle(request(), g.env, {}, (url, init) => /firestore|identitytoolkit/.test(url) ? g.fetcher(url, init) : new Response('provider-secret-payload', { status: 429 }));
  assert.equal(response.status, 429); assert.doesNotMatch(await response.text(), /provider-secret-payload|test-only-placeholder/);
});
test('unsafe diagram data, invalid paths and unusable formulas are rejected', () => {
  const dirty = diagram => ({ ...lesson, stages: lesson.stages.map((s, i) => i ? s : { ...s, diagram }) });
  assert.throws(() => C.validate(dirty([{ kind: 'path', d: '<svg onload="alert(1)">' }]), scope));
  assert.throws(() => C.validate(dirty([{ kind: 'path', d: 'M1 2 L3' }]), scope));
  assert.throws(() => C.validate(dirty([{ kind: 'line', x1: 0, y1: 0, x2: 999, y2: 10 }]), scope));
  assert.throws(() => C.validate({ ...lesson, stages: lesson.stages.map((s, i) => i ? s : { ...s, board: '\\frac{1}' }) }, scope));
  assert.notEqual(C.key(scope), C.key({ ...scope, className: '9th Class' }));
});
test('teacher entry has one integrated button; legacy teacher activation and redirect are absent', () => {
  const html = readFileSync(new URL('../scimentra-teacher-ai-tools.html', import.meta.url), 'utf8');
  assert.equal((html.match(/data-tool="teacher-mentor"/g) || []).length, 1);
  assert.doesNotMatch(html, /Start Teacher Mentoring|Live ChatGPT Mentor|buildTeacherMentorPrompt|teacher-mentor-live/);
  const branch = html.slice(html.indexOf('if (tool === "teacher-mentor")'), html.indexOf('const prompt = buildPrompt(tool)'));
  assert.match(branch, /SciMentraTeacherMentor.open/); assert.doesNotMatch(branch, /openChatGPT/);
  assert.equal((html.match(/data-tool="personal-tutor"/g) || []).length,1);
  assert.doesNotMatch(html,/buildPersonalTutorPrompt/);
  const student = html.slice(html.indexOf('if (tool === "personal-tutor")'),html.indexOf('if (tool === "teacher-mentor")'));
  assert.match(student,/SciMentraPersonalTutor.open/);assert.doesNotMatch(student,/openChatGPT|getIdToken/);
});

const connectionRequest = (method, uid, apiKey) => new Request('https://mentor.test/connection', {method,headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true,uid)},...(method==='POST'?{body:JSON.stringify({apiKey})}:{})});
test('teacher keys are encrypted, isolated and removable; no shared fallback', async()=>{
  const f=await fixture(), personal='AIzaTeacherBKeyOnlyForTesting123';
  const a=await handle(connectionRequest('GET','test-teacher'),f.env,{},f.fetcher);
  const b=await handle(connectionRequest('GET','teacher-b'),f.env,{},f.fetcher);
  assert.equal((await a.json()).connected,true);assert.equal((await b.json()).connected,false);
  const saved=await handle(connectionRequest('POST','teacher-b',personal),f.env,{},f.fetcher);
  assert.equal(saved.status,200);assert.equal((await saved.json()).connected,true);
  assert.doesNotMatch(JSON.stringify(f.credentials.get('teacher-b')),new RegExp(personal));
  const req=new Request('https://mentor.test/lesson',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true,'teacher-b')},body:JSON.stringify(scope)});
  assert.equal((await handle(req,f.env,{},f.fetcher)).status,200);
  assert.equal(f.calls.filter(c=>c.url.includes('/interactions')).at(-1).init.headers['x-goog-api-key'],personal);
  await handle(connectionRequest('DELETE','teacher-b'),f.env,{},f.fetcher);
  assert.equal(f.credentials.has('teacher-b'),false);assert.equal(f.credentials.has('test-teacher'),true);
  f.storage.clear();
  const missing=new Request('https://mentor.test/lesson',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true,'teacher-b')},body:JSON.stringify(scope)});
  assert.equal((await handle(missing,f.env,{},f.fetcher)).status,409);
});
test('invalid teacher token cannot access or change stored keys',async()=>{
  const f=await fixture();
  const res=await handle(new Request('https://mentor.test/connection',{headers:{Origin:'https://scimentra.github.io','X-Teacher-Token':token(true)}}),f.env,{},async()=>new Response('',{status:401}));
  assert.equal(res.status,401);assert.equal(f.credentials.size,1);
});
test('a rejected replacement preserves the previously connected key',async()=>{
  const f=await fixture(),before=JSON.stringify(f.credentials.get('test-teacher'));
  const res=await handle(connectionRequest('POST','test-teacher','AIzaBadReplacementKey123456789'),f.env,{},(url,init)=>url.includes('identitytoolkit')?f.fetcher(url,init):new Response('secret upstream error',{status:400}));
  assert.equal(res.status,400);assert.equal(JSON.stringify(f.credentials.get('test-teacher')),before);assert.doesNotMatch(await res.text(),/secret upstream error/);
});

test('new AQ auth keys reach Gemini and remain encrypted',async()=>{
  const f=await fixture(), personal='AQ.FakeAuthKeyForRegressionTestsOnly1234567890abcdef';
  const saved=await handle(connectionRequest('POST','teacher-aq',personal),f.env,{},f.fetcher);
  assert.equal(saved.status,200);assert.equal((await saved.json()).connected,true);
  assert.equal(f.calls.filter(c=>c.url.includes('/interactions')).at(-1).init.headers['x-goog-api-key'],personal);
  assert.equal(JSON.stringify(f.credentials.get('teacher-aq')).includes(personal),false);
  const invalid=await handle(connectionRequest('POST','teacher-aq','AQ.invalid key with spaces and punctuation!'),f.env,{},f.fetcher);
  assert.equal(invalid.status,400);
});

test('connection diagnostics identify Google auth errors without exposing upstream payload',async()=>{
  const f=await fixture();
  const res=await handle(connectionRequest('POST','test-teacher','AQ.FakeKeyForDiagnosticTest123456789'),f.env,{},(url,init)=>url.includes('identitytoolkit')?f.fetcher(url,init):Response.json({error:{status:'UNAUTHENTICATED',message:'private-provider-data',details:[{reason:'ACCESS_TOKEN_TYPE_UNSUPPORTED'}]}},{status:401}));
  assert.equal(res.status,400);
  const msg=(await res.json()).message;
  assert.match(msg,/Google HTTP 401 \/ ACCESS_TOKEN_TYPE_UNSUPPORTED/);
  assert.doesNotMatch(msg,/private-provider-data|FakeKey/);
});

test('503 retries once on configured fallback using the same key; authentication never falls back',async()=>{
  const {geminiInteraction}=await import('../backend/teacher-mentor/teacher-connection.mjs');
  const env={GEMINI_MODEL:'primary',GEMINI_FALLBACK_MODEL:'backup'};
  const seen=[];
  const fetcher=async(url,init)=>{seen.push({model:JSON.parse(init.body).model,key:init.headers['x-goog-api-key']});return new Response('{}',{status:seen.length===1?503:200});};
  assert.equal((await geminiInteraction(env,fetcher,'fake-test-key',{input:'OK'},10000)).status,200);
  assert.deepEqual(seen,[{model:'primary',key:'fake-test-key'},{model:'backup',key:'fake-test-key'}]);
  let attempts=0;
  assert.equal((await geminiInteraction(env,async()=>{attempts++;return new Response('{}',{status:401});},'fake-test-key',{input:'OK'},10000)).status,401);
  assert.equal(attempts,1);
});

test('metadata-only key check never generates or saves credentials',async()=>{
  const f=await fixture(), before=JSON.stringify([...f.credentials]);
  const key='AQ.FakeKeyForMetadataCheck123456789';
  const req=new Request('https://mentor.test/connection',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true,'teacher-meta')},body:JSON.stringify({apiKey:key,checkOnly:true})});
  const res=await handle(req,f.env,{},(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    assert.match(url,/\/v1beta\/models\/test-model$/);
    assert.equal(init.method,'GET');assert.equal(init.headers['x-goog-api-key'],key);
    return Response.json({name:'models/test-model'});
  });
  assert.equal(res.status,200);assert.equal((await res.json()).checked,true);
  assert.equal(JSON.stringify([...f.credentials]),before);
});

test('Live pilot mints only one short-lived audio token, does not store personal keys',async()=>{
  const f=await fixture(), before=JSON.stringify([...f.credentials]), key='AQ.FakeKeyForLivePilotRegression12345';
  const req=()=>new Request('https://mentor.test/live-pilot-token',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true,'teacher-live')},body:JSON.stringify({apiKey:key})});
  let calls=0;
  const fetcher=async(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    calls++;assert.match(url,/\/v1beta\/auth_tokens$/);assert.equal(init.headers['x-goog-api-key'],key);
    const data=JSON.parse(init.body);assert.equal(data.uses,1);assert.equal(data.bidiGenerateContentSetup.model,'models/gemini-3.8-live');
    assert.deepEqual(data.bidiGenerateContentSetup.generationConfig.responseModalities,['AUDIO']);
    assert.equal(data.bidiGenerateContentSetup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Charon');
    assert.ok(Date.parse(data.expireTime)-Date.now()<=300000);
    return Response.json({name:'auth_tokens/fake-pilot-token'});
  };
  const res=await handle(req(),f.env,{},fetcher);assert.equal(res.status,200);const result=await res.json();
  assert.equal(result.token,'auth_tokens/fake-pilot-token');assert.equal(JSON.stringify(result).includes(key),false);assert.equal(calls,1);
  assert.equal(JSON.stringify([...f.credentials]),before);
  const invalid=new Request('https://mentor.test/live-pilot-token',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json'},body:JSON.stringify({apiKey:key})});
  assert.equal((await handle(invalid,f.env,{},fetcher)).status,401);assert.equal(calls,1);
});

test('alternative GenerateContent test checks actual text without storing key',async()=>{
  const f=await fixture(),before=JSON.stringify([...f.credentials]),key='AQ.FakeKeyForAlternativeProbe123456';
  const req=()=>new Request('https://mentor.test/connection',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true,'teacher-alt')},body:JSON.stringify({apiKey:key,generateContentCheck:true})});
  const run=async(response)=>handle(req(),f.env,{},(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    assert.match(url,/\/v1beta\/models\/test-model:generateContent$/);assert.equal(init.headers['x-goog-api-key'],key);
    assert.equal(JSON.parse(init.body).contents[0].parts[0].text,'Reply with OK only.');
    return response;
  });
  const ok=await run(Response.json({candidates:[{content:{parts:[{text:'OK'}]}}]}));
  assert.equal(ok.status,200);assert.equal((await ok.json()).checked,true);
  const fail=await run(new Response(null,{status:503}));assert.equal(fail.status,503);
  const empty=await run(Response.json({candidates:[]}));assert.equal(empty.status,502);
  assert.equal(JSON.stringify([...f.credentials]),before);
});

test('Flash-Lite diagnostic uses fixed model and never stores the key',async()=>{
  const f=await fixture(),before=JSON.stringify([...f.credentials]),key='AQ.FakeKeyForFlashLiteProbe123456';
  const req=new Request('https://mentor.test/connection',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true,'teacher-lite')},body:JSON.stringify({apiKey:key,generateContentCheck:true,flashLiteCheck:true,model:'untrusted-model'})});
  const result=await handle(req,f.env,{},(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    assert.match(url,/\/v1beta\/models\/gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(init.headers['x-goog-api-key'],key);
    return Response.json({candidates:[{content:{parts:[{text:'OK'}]}}]});
  });
  assert.equal(result.status,200);
  const body=await result.json();assert.equal(body.checked,true);assert.match(body.message,/gemini-3\.5-flash-lite/);
  assert.equal(JSON.stringify([...f.credentials]),before);
});

test('connection reaches Flash-Lite before its deadline and saves only the working route',async t=>{
  t.mock.timers.enable({apis:['Date']});
  const f=await fixture();
  f.env.GEMINI_MODEL='gemini-3.8-flash';f.env.GEMINI_FALLBACK_MODEL='gemini-3.6-flash';
  f.env.GEMINI_EXTRA_MODELS='gemini-3.5-flash-lite';f.env.GEMINI_API_ROUTE='generateContent';
  const key='AQ.PrivateRouteTestKey123456789abcdef';
  const attempts=[];
  const fetcher=async(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    const model=/\/models\/([^:]+):generateContent$/.exec(url)?.[1];
    const {generationConfig}=JSON.parse(init.body);
    assert.equal(init.headers['x-goog-api-key'],key);
    assert.equal(f.credentials.has('teacher-route'),false);
    attempts.push([model,generationConfig.thinkingConfig.thinkingLevel]);
    if(model!=='gemini-3.5-flash-lite'){
      t.mock.timers.tick(15000);
      if(model==='gemini-3.8-flash')return new Response(null,{status:503});
      throw new DOMException('probe timed out','TimeoutError');
    }
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'OK'}]}}]});
  };
  const result=await handle(connectionRequest('POST','teacher-route',key),f.env,{},fetcher);
  assert.equal(result.status,200);assert.equal((await result.json()).api,'generateContent');
  assert.deepEqual(attempts,[['gemini-3.8-flash','low'],['gemini-3.6-flash','minimal'],['gemini-3.5-flash-lite','minimal']]);
  const {readTeacherConnection}=await import('../backend/teacher-mentor/teacher-connection.mjs');
  const stored=await readTeacherConnection('teacher-route',f.env);
  assert.equal(stored.apiKey,key);assert.deepEqual(stored.route,{model:'gemini-3.5-flash-lite',api:'generateContent'});assert.doesNotMatch(JSON.stringify(f.credentials.get('teacher-route')),/PrivateRouteTestKey/);
});
test('real GenerateContent draft and review use the same validated lesson contract',async()=>{
  const f=await fixture();f.env.GEMINI_MODEL='gemini-3.5-flash-lite';f.env.GEMINI_API_ROUTE='generateContent';let generations=0;
  const fetcher=(url,init)=>/identitytoolkit|firestore/.test(url)?f.fetcher(url,init):(generations++,Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(lesson)}]}}]}));
  const res=await handle(request(),f.env,{},fetcher);assert.equal(res.status,200);assert.equal(generations,2);assert.equal(savedCount(f.storage),1);
});
test('live token enforces school and teacher access and never returns the permanent key',async()=>{
  const f=await fixture();let tokenRequest;
  const req=new Request('https://mentor.test/live-token',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true)},body:JSON.stringify({...scope,subtopics:['Simple Equations','Expressions']})});
  const response=await handle(req,f.env,{},(url,init)=>{if(/identitytoolkit|firestore/.test(url))return f.fetcher(url,init);tokenRequest=JSON.parse(init.body);return Response.json({name:'auth_tokens/temporary-only'});});
  assert.equal(response.status,200);const result=await response.json();assert.equal(result.token,'auth_tokens/temporary-only');assert.equal(tokenRequest.uses,1);assert.equal(tokenRequest.bidiGenerateContentSetup.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName,'Charon');assert.equal(tokenRequest.bidiGenerateContentSetup.tools[0].functionDeclarations[0].behavior,'BLOCKING');assert.doesNotMatch(JSON.stringify(result),/test-only-placeholder/);
});
test('clarification waits for the full voice question and keeps bounded follow-up context separate from the latest question',async()=>{
  const f=await fixture(),previous={question:'Why do we subtract five?',answer:'We undo the addition while preserving equality.'};let setup;
  const headers={Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true)};
  const call=body=>handle(new Request('https://mentor.test/live-token',{method:'POST',headers,body:JSON.stringify({...scope,...body})}),f.env,{},(url,init)=>{if(/identitytoolkit|firestore/.test(url))return f.fetcher(url,init);setup=JSON.parse(init.body).bidiGenerateContentSetup;return Response.json({name:'auth_tokens/clarification'});});
  assert.equal((await call({previousClarification:previous})).status,200);assert.equal(setup.realtimeInputConfig.automaticActivityDetection.disabled,false);assert.equal(setup.realtimeInputConfig.automaticActivityDetection.silenceDurationMs,800);assert.deepEqual(setup.inputAudioTranscription,{});assert.deepEqual(setup.outputAudioTranscription,{});
  const instruction=setup.systemInstruction.parts[0].text;assert.match(instruction,/latest complete question first/);assert.match(instruction,/previous completed clarification/);assert.match(instruction,/not permission to navigate away/);assert.match(instruction,/Why do we subtract five/);assert.match(instruction,/instead of guessing/);
  assert.equal((await call({previousClarification:{question:'x',answer:'x'.repeat(6001)}})).status,400);
  assert.equal((await call({videoContext:{id:'a'.repeat(32),seconds:'not-a-position'}})).status,400);
});
test('non-admins cannot use owner preview or change teaching settings',async()=>{
  const f=await fixture();f.env.MENTOR_ADMIN_EMAILS='owner@example.com';
  const req=new Request('https://mentor.test/lesson',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true),'X-Mentor-Preview':'1'},body:JSON.stringify(scope)});
  assert.equal((await handle(req,f.env,{},f.fetcher)).status,403);assert.equal(savedCount(f.storage),0);
  const admin=new Request('https://mentor.test/admin',{headers:{Origin:'https://scimentra.github.io','X-Teacher-Token':token(true)}});assert.equal((await handle(admin,f.env,{},f.fetcher)).status,403);
});
test('admin identity comes from Google and unsupported paid model choices are rejected',async()=>{
  const f=await fixture();f.env.MENTOR_ADMIN_EMAILS='owner@example.com';
  const fetcher=(url,init)=>url.includes('identitytoolkit')?Response.json({users:[{localId:'test-teacher',email:'owner@example.com',emailVerified:true,providerUserInfo:[{providerId:'google.com'}]}]}):f.fetcher(url,init);
  const req=new Request('https://mentor.test/admin',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Teacher-Token':token(true)},body:JSON.stringify({settings:{model:'unapproved-paid-model',prompt:''}})});
  assert.equal((await handle(req,f.env,{},fetcher)).status,400);assert.equal(f.storage.has('mentor:settings:v2'),false);
});
test('Biology image generation stays disabled without explicit settings and paid-image consent',async()=>{
  const f=await fixture();const req=new Request('https://mentor.test/illustration',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true)},body:JSON.stringify({...scope,subject:'Biology',stage:0,paidConsent:true})});
  assert.equal((await handle(req,f.env,{},f.fetcher)).status,409);assert.equal(f.calls.filter(c=>c.url.includes(':generateContent')).length,0);
});
test('follow-up explanations do not overwrite a saved chapter lesson',async()=>{
  const f=await fixture();await handle(request(),f.env,{},f.fetcher);const before=[...f.storage].find(([key])=>key.startsWith('lesson:'))[1];
  const req=new Request('https://mentor.test/question',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true)},body:JSON.stringify({...scope,question:'Show another worked example.'})});
  assert.equal((await handle(req,f.env,{},f.fetcher)).status,200);assert.equal([...f.storage].find(([key])=>key.startsWith('lesson:'))[1],before);
});
test('200 simulated teacher accounts can reuse a saved lesson behind one school IP',async()=>{
  const f=await fixture();await handle(request(),f.env,{},f.fetcher);const generationCalls=f.calls.filter(c=>c.url.includes('/interactions')).length;
  const counts=new Map();f.env.REQUEST_LIMIT.limit=async({key})=>{const count=(counts.get(key)||0)+1;counts.set(key,count);return {success:count<=20};};f.env.IP_LIMIT={limit:async()=>({success:true})};
  const responses=await Promise.all(Array.from({length:200},(_,i)=>handle(new Request('https://mentor.test/lesson',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',Authorization:'Bearer '+token(),'X-Teacher-Token':token(true,'teacher-'+i)},body:JSON.stringify(scope)}),f.env,{},f.fetcher)));
  assert.ok(responses.every(r=>r.status===200));assert.equal(f.calls.filter(c=>c.url.includes('/interactions')).length,generationCalls);assert.equal(counts.size,200);
});

test('parent ownership status is independent of teacher identity and credentials',async()=>{
  const env={ALLOWED_ORIGINS:'https://scimentra.github.io'};
  const noProvider=()=>{throw Error('Parent status must not contact a provider');};
  const headers={Origin:'https://scimentra.github.io','Content-Type':'application/json'};
  const r=await handle(new Request('https://mentor.test/parent/connection-status',{headers}),env,{},noProvider);
  assert.equal(r.status,200);assert.equal((await r.json()).ownership,'parent');
  const disabled=await handle(new Request('https://mentor.test/parent/connection',{method:'POST',headers,body:JSON.stringify({apiKey:'test-not-a-real-key'})}),env,{},noProvider);
  assert.equal(disabled.status,503);assert.doesNotMatch(await disabled.text(),/test-not-a-real-key/);
  const lesson=await handle(new Request('https://mentor.test/student/lesson',{method:'POST',headers,body:'{}'}),env,{},noProvider);assert.equal(lesson.status,503);
  const denied=await handle(new Request('https://mentor.test/parent/connection-status',{headers:{Origin:'https://not-allowed.test'}}),env,{},noProvider);assert.equal(denied.status,403);
});

test('parent reuses Firebase and D1; ciphertext remains owner and provider bound',async()=>{
  const P=await import('../backend/teacher-mentor/parent-connection.mjs');
  const secret=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))));
  const env={TEACHER_FIREBASE_PROJECT_ID:'teacher-project',TEACHER_FIREBASE_API_KEY:'public-test-config',FIREBASE_PROJECT_ID:'school-project',TEACHER_DB:{},PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:secret};
  assert.equal(P.parentStatus(env).authReady,true);assert.equal(P.parentStatus(env).ready,false);
  assert.equal(P.parentConfig(env).projectId,'teacher-project');assert.equal(P.vaultReady({...env,PARENT_ROLE_CHECKS:'0'}),false);
  assert.equal(P.vaultReady({...env,TEACHER_KEY_ENCRYPTION:secret}),false);
  const sealed=await P.sealParentKey(env,'parent-1','approved-test-provider','private-test-value');
  assert.doesNotMatch(JSON.stringify(sealed),/private-test-value/);
  assert.equal(await P.openParentKey(env,'parent-1','approved-test-provider',sealed),'private-test-value');
  await assert.rejects(P.openParentKey(env,'parent-2','approved-test-provider',sealed));
  await assert.rejects(P.openParentKey(env,'parent-1','different-provider',sealed));
  const jwt=(project,authTime=Date.now()/1000)=>[btoa(JSON.stringify({alg:'RS256',kid:'test'})),btoa(JSON.stringify({sub:'parent-1',aud:project,iss:'https://securetoken.google.com/'+project,exp:Date.now()/1000+3600,iat:Date.now()/1000,auth_time:authTime,firebase:{sign_in_provider:'google.com'}})),'signature'].join('.');
  const requestFor=t=>new Request('https://mentor.test/parent/connection',{headers:{'X-Parent-Token':t}});
  const google=async()=>Response.json({users:[{localId:'parent-1',emailVerified:true,providerUserInfo:[{providerId:'google.com'}]}]});
  assert.equal(await P.parentIdentity(requestFor(jwt('teacher-project')),env,google),'parent-1');
  await assert.rejects(P.parentIdentity(requestFor(jwt('school-project')),env,google),/parent account/);
  await assert.rejects(P.parentIdentity(requestFor(jwt('teacher-project',1)),env,google,true),/Sign in again/);
  await assert.rejects(P.parentIdentity(requestFor(jwt('teacher-project')),env,async()=>new Response('',{status:401})),/expired/);
});

test('shared Firebase role grants separate parent-only, dual-role and legacy teacher accounts',async()=>{
  const f=await fixture(), roles=new Map([['parent-only',{parent_allowed:1,teacher_allowed:0}],['dual',{parent_allowed:1,teacher_allowed:1}],['disabled',{parent_allowed:0,teacher_allowed:0}]]);
  const old=f.env.TEACHER_DB;
  f.env.TEACHER_DB={prepare:sql=>sql.includes('mentor_account_roles')?{bind:uid=>({first:async()=>roles.get(uid)||null})}:sql.includes('parent_api_credentials')?{bind:uid=>({first:async()=>null})}:old.prepare(sql)};
  f.env.PARENT_ROLE_CHECKS='1';f.env.IP_LIMIT={limit:async()=>({success:true})};f.env.PARENT_KEY_ENCRYPTION=Buffer.alloc(32,11).toString('base64');
  const headers={Origin:'https://scimentra.github.io'};
  const req=(uid,method='GET')=>new Request('https://mentor.test/parent/connection',{method,headers:{...headers,'X-Parent-Token':token(true,uid)}});
  const teacherReq=uid=>new Request('https://mentor.test/connection',{headers:{...headers,'X-Teacher-Token':token(true,uid)}});
  for(const uid of ['parent-only','dual']){const result=await handle(req(uid),f.env,{},f.fetcher);assert.equal(result.status,200);assert.equal((await result.json()).vaultReady,true);}
  for(const uid of ['disabled','unregistered']){const result=await handle(req(uid),f.env,{},f.fetcher);assert.equal(result.status,200);assert.equal((await result.json()).approvalRequired,false);}
  assert.equal((await handle(teacherReq('disabled'),f.env,{},f.fetcher)).status,403);
  for(const uid of ['parent-only','dual','test-teacher'])assert.equal((await handle(teacherReq(uid),f.env,{},f.fetcher)).status,200);
  const crossHeader=new Request('https://mentor.test/parent/connection',{headers:{...headers,'X-Teacher-Token':token(true,'dual')}});
  assert.equal((await handle(crossHeader,f.env,{},f.fetcher)).status,401);
  f.env.PARENT_ROLE_CHECKS='0';
  assert.equal((await (await handle(req('dual'),f.env,{},f.fetcher)).json()).approvalRequired,false);
  assert.equal((await handle(teacherReq('test-teacher'),f.env,{},f.fetcher)).status,200);
});

test('parents connect directly, including pending registrations, while teacher access and suspensions remain separate',async t=>{
  const {DatabaseSync}=await import('node:sqlite'),db=new DatabaseSync(':memory:');t.after(()=>db.close());
  db.exec(readFileSync(new URL('../backend/teacher-mentor/schema.sql',import.meta.url),'utf8'));
  db.exec(readFileSync(new URL('../backend/teacher-mentor/parent-schema.sql',import.meta.url),'utf8'));
  const f=await fixture();
  f.env.PARENT_ROLE_CHECKS='1';f.env.PARENT_TUTOR_ENABLED='1';f.env.IP_LIMIT={limit:async()=>({success:true})};f.env.PARENT_KEY_ENCRYPTION=Buffer.alloc(32,11).toString('base64');
  f.env.TEACHER_DB={
    exec:async sql=>{db.exec(sql);},
    prepare:sql=>({bind:(...args)=>({sql,args,first:async()=>db.prepare(sql).get(...args)||null,run:async()=>db.prepare(sql).run(...args)})}),
    batch:async statements=>{db.exec('BEGIN');try{const result=statements.map(s=>db.prepare(s.sql).run(...s.args));db.exec('COMMIT');return result;}catch(e){db.exec('ROLLBACK');throw e;}}
  };
  for(const [uid,parent,teacher] of [['blocked',0,0],['dual',0,1],['approved',1,0],['pending',0,0]])db.prepare('INSERT INTO mentor_account_roles VALUES(?,?,?)').run(uid,parent,teacher);
  db.prepare('INSERT INTO parent_self_registrations VALUES(?,?,?)').run('pending','parent-preview-v1','2026-12-16');
  const saved=f.credentials.get('test-teacher');db.prepare('INSERT INTO teacher_gemini VALUES(?,?,?,?)').run('test-teacher',saved.iv,saved.ciphertext,saved.updated_at);
  const role=uid=>{const r=db.prepare('SELECT parent_allowed,teacher_allowed FROM mentor_account_roles WHERE uid=?').get(uid);return r?{...r}:null;};
  const headers={Origin:'https://scimentra.github.io','Content-Type':'application/json'},providerCalls=[];
  const fetcher=async(url,init)=>{
    if(url.includes('identitytoolkit'))return f.fetcher(url,init);
    providerCalls.push({url,init});assert.match(url,/^https:\/\/generativelanguage.googleapis.com\//);
    return JSON.parse(init.body).response_format?.type==='audio'?geminiVoice():geminiJSON({ok:true});
  };
  const req=(uid,path='/parent/connection',data)=>new Request('https://mentor.test'+path,{method:data?'POST':'GET',headers:{...headers,'X-Parent-Token':token(true,uid)},...(data?{body:JSON.stringify(data)}:{})});
  const status=async uid=>{const r=await handle(req(uid),f.env,{},fetcher);assert.equal(r.status,200);return r.json();};
  const teacherReq=(uid,{schoolToken,path='/connection',data}={})=>new Request('https://mentor.test'+path,{
    method:data?'POST':'GET',
    headers:{...headers,'X-Teacher-Token':token(true,uid),...(schoolToken?{Authorization:'Bearer '+schoolToken}:{})},
    ...(data?{body:JSON.stringify(data)}:{})
  });
  const schoolToken=token();
  assert.equal((await handle(teacherReq('pending',{schoolToken}),f.env,{},f.fetcher)).status,200);
  assert.equal((await handle(teacherReq('approved',{schoolToken}),f.env,{},f.fetcher)).status,200);
  assert.equal((await handle(teacherReq('blocked',{schoolToken}),f.env,{},f.fetcher)).status,403);
  const registration={guardianDeclaration:true,consentVersion:'parent-preview-v1'};
  const setup={apiKey:geminiTestKey,guardianConsent:true,costConsent:true};
  for(const uid of ['new-parent','pending','test-teacher','dual']){
    const state=await status(uid);assert.equal(state.tutorAvailable,true);assert.equal(state.approvalRequired,false);
  }
  assert.equal(role('new-parent'),null);assert.equal(role('test-teacher'),null);
  assert.equal((await handle(req('new-parent','/parent/register',{...registration,guardianDeclaration:false}),f.env,{},fetcher)).status,400);
  assert.equal((await handle(req('new-parent','/parent/register',{...registration,teacher_allowed:1}),f.env,{},fetcher)).status,400);
  assert.equal((await handle(req('no-consent','/parent/tutor/connect',{...setup,guardianConsent:false}),f.env,{},fetcher)).status,400);
  assert.equal(role('no-consent'),null);assert.equal(providerCalls.length,0);
  const unsigned=new Request('https://mentor.test/parent/tutor/connect',{method:'POST',headers,body:JSON.stringify(setup)});
  assert.equal((await handle(unsigned,f.env,{},fetcher)).status,401);assert.equal(providerCalls.length,0);
  for(const uid of ['new-parent','pending','test-teacher','dual']){
    // No /parent/register request and no administrator action precedes connection.
    const response=await handle(req(uid,'/parent/tutor/connect',setup),f.env,{},fetcher);
    assert.equal(response.status,200);assert.equal((await response.json()).connected,true);
    assert.deepEqual(role(uid),{parent_allowed:1,teacher_allowed:['test-teacher','dual'].includes(uid)?1:0});
    assert.equal(db.prepare('SELECT consent_version FROM parent_self_registrations WHERE uid=?').get(uid).consent_version,'parent-tutor-v1');
    const state=await status(uid);assert.equal(state.tutorConnected,true);assert.equal(state.approvalRequired,false);
    assert.doesNotMatch(JSON.stringify(state),new RegExp(setup.apiKey));
    assert.doesNotMatch(db.prepare('SELECT ciphertext FROM parent_api_credentials WHERE uid=?').get(uid).ciphertext,new RegExp(setup.apiKey));
  }
  assert.equal(providerCalls.length,8);
  assert.equal(db.prepare('SELECT registered_at FROM parent_self_registrations WHERE uid=?').get('pending').registered_at,'2026-12-16');
  const session=await handle(req('new-parent','/parent/tutor/session',{...scope,language:'English',subtopics:[scope.subtopic],guardianConsent:true,costConsent:true}),f.env,{},fetcher);
  assert.equal(session.status,200);assert.match((await session.json()).token,/^[a-f0-9]{64}$/);
  const beforeSchool=await handle(teacherReq('new-parent',{path:'/lesson',data:scope}),f.env,{},f.fetcher);
  assert.equal(beforeSchool.status,401);
  assert.match((await beforeSchool.json()).message,/approved school account/);
  assert.equal((await handle(teacherReq('test-teacher'),f.env,{},f.fetcher)).status,200);
  const inactiveSchool=(url,init)=>url.includes('firestore.googleapis.com')
    ?Response.json({fields:{active:{booleanValue:false}}}):f.fetcher(url,init);
  assert.equal((await handle(teacherReq('new-parent',{schoolToken,path:'/lesson',data:scope}),f.env,{},inactiveSchool)).status,403);
  assert.equal((await handle(teacherReq('new-parent',{schoolToken:token(true,'new-parent'),path:'/lesson',data:scope}),f.env,{},f.fetcher)).status,401);
  const parentAsTeacher=new Request('https://mentor.test/connection',{
    headers:{...headers,'X-Parent-Token':token(true,'new-parent'),Authorization:'Bearer '+schoolToken}
  });
  assert.equal((await handle(parentAsTeacher,f.env,{},f.fetcher)).status,401);
  assert.equal((await handle(teacherReq('new-parent',{schoolToken,path:'/admin'}),f.env,{},f.fetcher)).status,403);

  const connectTeacher=await handle(teacherReq('new-parent',{data:{apiKey:'test-gemini-key-for-teacher'}}),f.env,{},f.fetcher);
  assert.equal(connectTeacher.status,200);
  assert.equal((await connectTeacher.json()).connected,true);
  const teacherConnection=await handle(teacherReq('new-parent'),f.env,{},f.fetcher);
  assert.equal(teacherConnection.status,200);
  assert.equal((await teacherConnection.json()).connected,true);
  assert.equal((await status('new-parent')).tutorConnected,true);
  f.calls.length=0;
  const dualLesson=await handle(teacherReq('new-parent',{schoolToken,path:'/lesson',data:scope}),f.env,{},f.fetcher);
  assert.equal(dualLesson.status,200);
  assert.equal(f.calls.filter(call=>call.url.includes('firestore.googleapis.com')).length,1);

  const sample={...scope,className:'8th Class',chapter:'Exponents & Powers; Square Roots & Cube Roots',subtopic:'Laws of Exponents'};
  f.storage.set(await textbookKey(C,sample),JSON.stringify({approved:{revision:'synthetic-exponents-v1',title:'SciMentra Exponents VIII',text:'The product of powers with the same base is obtained by adding the exponents.'}}));
  const jobs=new Map(),videoRequests=[];
  f.env.VIDEO_BROWSER={};
  f.env.VIDEO_JOBS={idFromName:id=>id,get:id=>({async fetch(url,init){
    const path=new URL(url).pathname;
    videoRequests.push(path);
    if(path==='/create')jobs.set(id,JSON.parse(init.body));
    const job=jobs.get(id);
    return job?Response.json(job):Response.json({message:'Video not found.'},{status:404});
  }})};
  const blockedVideo=await handle(teacherReq('new-parent',{path:'/videos',data:scope}),f.env,{},f.fetcher);
  assert.equal(blockedVideo.status,401);
  assert.deepEqual(videoRequests,[]);
  f.calls.length=0;
  const sampleVideo=await handle(teacherReq('new-parent',{path:'/videos',data:sample}),f.env,{},f.fetcher);
  assert.equal(sampleVideo.status,200);
  const job=await sampleVideo.json();
  assert.equal(job.scope.chapter,sample.chapter);
  assert.ok(f.calls.every(call=>!call.url.includes('firestore.googleapis.com')));
  assert.equal((await handle(teacherReq('blocked',{path:'/videos',data:sample}),f.env,{},f.fetcher)).status,403);
  const paidId='b'.repeat(32);
  jobs.set(paidId,{scope});
  assert.equal((await handle(teacherReq('new-parent',{path:'/videos/'+paidId+'/retry',data:{}}),f.env,{},f.fetcher)).status,401);
  assert.equal(videoRequests.includes('/retry'),false);
  for(let i=0;i<2;i++)assert.equal((await handle(req('new-parent','/parent/register',registration),f.env,{},fetcher)).status,200);
  assert.deepEqual(role('new-parent'),{parent_allowed:1,teacher_allowed:0});
  assert.equal((await handle(req('blocked','/parent/register',registration),f.env,{},fetcher)).status,403);
  assert.equal((await handle(req('blocked','/parent/tutor/connect',setup),f.env,{},fetcher)).status,403);
  db.prepare('UPDATE mentor_account_roles SET parent_allowed=0 WHERE uid=?').run('pending');
  assert.equal((await status('pending')).tutorAvailable,false);
  assert.equal((await handle(req('pending','/parent/tutor/connect',setup),f.env,{},fetcher)).status,403);
  assert.equal((await handle(teacherReq('pending',{schoolToken}),f.env,{},f.fetcher)).status,403);
  assert.equal(providerCalls.length,8);
});

test('complimentary Teacher Mentor scope matches the published sample chapters',()=>{
  const sample=globalThis.SCIMENTRA_FREE_ACCESS.isComplimentaryMentorScope;
  const physics={...scope,subject:'Physics IIT & NEET',chapter:'Units and Measurements',subtopic:'Physical Quantity and its Types'};
  assert.equal(sample(physics),true);
  assert.equal(sample({...physics,chapter:'Units and Measurements: Assimilation 1'}),true);
  assert.equal(sample({...physics,chapter:'Units and Measurements: Assimilation 2'}),false);
  assert.equal(sample({...physics,subtopic:'Dimensional Analysis'}),false);
  assert.equal(sample({...physics,board:'Another Board'}),false);
  assert.equal(sample({...physics,subject:'Biology NEET'}),false);
  assert.equal(sample({...physics,subject:'Chemistry IIT & NEET',chapter:'Nature of Chemistry: Assimilation 1'}),true);
});

test('teacher lesson generation and review explicitly require grade-specific Foundation teaching and solved Main and Advanced applications',async()=>{
 const f=await fixture();
 const first=await handle(request(),f.env,{},f.fetcher);
 assert.equal(first.status,200);assert.equal((await first.json()).teachingRevision,4);
 const upstream=f.calls.filter(c=>c.url.includes('/interactions')).map(c=>JSON.parse(c.init.body));
 assert.equal(upstream.length,2);
 for(const payload of upstream){
   assert.match(payload.system_instruction,/Textbook example first[\s\S]+two or three fresh, distinct worked examples/i);
   assert.match(payload.system_instruction,/solved Main-level application/i);
   assert.match(payload.system_instruction,/solved Advanced-level application/i);
   assert.match(payload.system_instruction,/class and the selected subtopic/i);
   assert.match(payload.system_instruction,/coefficient/i);
 }
 assert.match(upstream[1].input,/Identify and add missing class-appropriate concepts/i);
 const id=[...f.storage.keys()].find(k=>k.startsWith('lesson:'));
 const saved=JSON.parse(f.storage.get(id));delete saved.teachingRevision;f.storage.set(id,JSON.stringify(saved));
 const refreshed=await handle(request(),f.env,{},f.fetcher);
 assert.equal(refreshed.status,200);assert.equal((await refreshed.json()).source,'generated');
 assert.equal(f.calls.filter(c=>c.url.includes('/interactions')).length,4);
});

test('compact Gemini generation reconstructs stage narration from synchronized actions',async()=>{
  const f=await fixture();f.env.GEMINI_MODEL='gemini-3.5-flash-lite';f.env.GEMINI_API_ROUTE='generateContent';let count=0;
  const compact={...lesson,stages:lesson.stages.map(({narration,...stage})=>stage)};
  const response=await handle(request(),f.env,{},(url,init)=>{
    if(/identitytoolkit|firestore/.test(url))return f.fetcher(url,init);
    count++;const payload=JSON.parse(init.body),stage=payload.generationConfig.responseJsonSchema.properties.stages.items;
    assert.ok(!stage.properties.narration);assert.ok(stage.required.includes('actions'));
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(compact)}]}}]});
  });
  assert.equal(response.status,200);const result=await response.json();assert.equal(count,2);
  assert.match(result.lesson.stages[0].narration,/2x plus 5 equals 17/);assert.match(result.lesson.stages[0].narration,/We do the same operation on both sides/);
});
test('timed out structured generation switches route instead of immediately repeating the same request',async()=>{
  const {generateText}=await import('../backend/teacher-mentor/gemini-api.mjs');
  const seen=[];
  const result=await generateText({GEMINI_MODEL:'gemini-3.5-flash-lite',GEMINI_FALLBACK_MODEL:'gemini-3.8-flash'},async(url,init)=>{
    seen.push(url);
    if(seen.length===1)throw new DOMException('test timeout','TimeoutError');
    return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'{}'}]}}]});
  },'test-key',{input:'test',schema:{type:'object'}},{model:'gemini-3.5-flash-lite',api:'generateContent'},120000);
  assert.equal(seen.length,2);assert.match(seen[1],/gemini-3.8-flash:generateContent/);assert.equal(result.text,'{}');
});

test('teacher live clarification receives the matching uploaded textbook reference',async()=>{
 const f=await fixture(),{textbookAdmin}=await import('../backend/teacher-mentor/textbook-content.mjs');
 const selected={...scope,subtopic:'Simple Equations'},text='Uploaded textbook: use a balance model and verify the unknown in the original equation.';
 const draft=await textbookAdmin(f.env,C,'POST',{scope:selected,title:'SciMentra VI Algebra',text,action:'draft'});await textbookAdmin(f.env,C,'POST',{scope:selected,action:'approve',revision:draft.draft.revision,confirm:true});
 const req=new Request('https://mentor.test/live-token',{method:'POST',headers:request().headers,body:JSON.stringify(selected)});
 const response=await handle(req,f.env,{},async(url,init)=>url.includes('/auth_tokens')?Response.json({name:'auth_tokens/test'}):f.fetcher(url,init));
 assert.equal(response.status,200);assert.ok((await response.json()).setup.systemInstruction.parts[0].text.includes(text));
});



test('Teacher Mentor does not prepare a generic lesson when its approved textbook mapping is missing',async()=>{
 const f=await fixture();f.storage.delete(await textbookKey(C,scope));
 const response=await handle(request(),f.env,{},f.fetcher);
 assert.equal(response.status,409);assert.match((await response.json()).message,/approved SciMentra textbook section is missing/);
 assert.equal(f.calls.filter(c=>/interactions|generateContent/.test(c.url)).length,0);assert.equal(savedCount(f.storage),0);
});
test('Teacher Mentor supplies the same uploaded source to draft and review and saves its revision',async()=>{
 const f=await fixture(),response=await handle(request(),f.env,{},f.fetcher);assert.equal(response.status,200);
 for(const call of f.calls.filter(c=>c.url.includes('/interactions'))){const payload=JSON.parse(call.init.body);assert.match(payload.input,/textbook example 2x \+ 5 = 17/);assert.match(payload.system_instruction,/Textbook example first/);assert.match(payload.system_instruction,/Count it among the two or three fresh examples/);}
 const cached=JSON.parse([...f.storage].find(([key])=>key.startsWith('lesson:'))[1]);assert.equal(cached.sourceRevision,'synthetic-source-v1');assert.equal(cached.teachingRevision,4);
});
