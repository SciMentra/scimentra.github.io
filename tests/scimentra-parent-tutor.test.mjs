import test from 'node:test';
import assert from 'node:assert/strict';
import '../backend/teacher-mentor/worker.mjs';
import '../scimentra-parent-tutor.js';
import {parentTutorManage,tutorIdentity,tutorRun,tutorBody} from '../backend/teacher-mentor/parent-tutor.mjs';
import {geminiTestKey,geminiFetcher} from './helpers/parent-gemini-fixture.mjs';
import {saveParentKey} from '../backend/teacher-mentor/parent-connection.mjs';
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'},uid='parent-one';
const creds={accountId:'a'.repeat(32),apiToken:'test_parent_scoped_token_123456'},consent={guardianConsent:true,costConsent:true};
// A complete class fixture exercises real multi-action payload sizes and depth.
const lesson={title:'Simple Equations',subtopic:scope.subtopic,stages:[
  ['Balance','concept','x + 5 = 12\nLeft side = right side',`An equation states that the quantities on its two sides are equal. The equals sign has a precise meaning: the value on the left matches the value on the right. We can imagine a balanced scale. If we place the same extra mass on both pans, it remains balanced. If we remove the same mass from both pans, it also remains balanced. This helps us understand why we must apply the same operation to both sides of an equation. The letter represents a number whose value we need to find. It is not a label for a different object. In this lesson, we will find unknown numbers, explain every operation and check that each answer makes the original statement true. We will always compare both original sides.`],
  ['Basic worked example 1','worked-example','x + 5 = 12\nx + 5 - 5 = 12 - 5\nx = 7\nCheck: 7 + 5 = 12',`We begin with an unknown number plus five giving twelve. Our aim is to leave the unknown number alone. Addition of five is the operation beside the unknown, so we undo it by subtracting five. We subtract five from each side, preserving the equality. On the left, adding five and subtracting five cancel. On the right, twelve minus five gives seven. Therefore, the unknown number is seven. We check this in the original equation, rather than only in the final line. Replacing the letter with seven gives seven plus five, which is twelve. Both sides agree, so the solution is correct. The subtraction was justified by balance, not by moving a number across the equals sign without an explanation.`],
  ['Basic worked example 2','worked-example','3x = 21\n3x / 3 = 21 / 3\nx = 7\nCheck: 3 times 7 = 21',`Now three times the unknown number equals twenty one. This means three equal groups together have a value of twenty one. To find the value of one group, we divide the total into three equal parts. Algebraically, we divide both sides of the equation by three. On the left, three times the unknown divided by three leaves just the unknown. On the right, twenty one divided by three is seven. The solution is seven. We verify it by putting seven back into the original multiplication statement. Three times seven is twenty one, so the equation is true. Notice that subtracting three would not undo multiplication by three. We choose the inverse operation that matches the operation actually applied to the unknown.`],
  ['Main-level Foundation application','worked-example','2x + 5 = 19\n2x = 14\nx = 7\nCheck: 2 times 7 + 5 = 19',`Two identical notebooks and a pen costing five rupees together cost nineteen rupees. We let the cost of one notebook be the unknown number. Two notebooks cost twice that number, and the pen adds five. This gives the displayed equation. We first remove the pen cost from both sides by subtracting five. Nineteen minus five is fourteen, leaving the cost of two notebooks. We then divide both sides by two because the notebooks have equal costs. One notebook costs seven rupees. To check, two notebooks cost fourteen rupees and the pen adds five, making nineteen rupees. We include the unit in the answer. Each algebraic operation corresponds to a sensible step in the story, which helps us interpret the result correctly.`],
  ['Advanced-level Foundation application','worked-example','3x + 4 = x + 18\n2x + 4 = 18\n2x = 14\nx = 7\nCheck: 25 = 25',`This equation has the unknown on both sides, but the balance principle still works. Three times the unknown plus four equals the unknown plus eighteen. We subtract one unknown from both sides. Three equal groups minus one equal group leaves two groups on the left, while the unknown term disappears from the right. We now have twice the unknown plus four equal to eighteen. Subtracting four from both sides leaves twice the unknown equal to fourteen. Dividing each side by two gives seven. We check both original expressions separately. Three times seven plus four is twenty five. Seven plus eighteen is also twenty five. The equal results confirm our solution. This challenge uses the same operations as the earlier examples, combined in a less direct arrangement. An unknown represents the same value throughout.`],
  ['Why verification matters','concept','Candidate: x = 8\nOriginal: x + 5 = 12\n8 + 5 = 13\n13 is not 12',`A proposed answer is only a candidate until it satisfies the original equation. Suppose we guess that the unknown in the first example is eight. We replace the letter by eight wherever it appears in the original statement. Eight plus five is thirteen, while the right side remains twelve. These values do not match, so eight is not a solution. This is a useful way to detect arithmetic mistakes, including an incorrect subtraction or division. Verification does not require us to repeat the entire solving process. We simply evaluate both original sides using the candidate value and compare their results. If they are equal, the candidate works. If they are different, we revisit the calculation and explain which step needs correction before presenting a final answer.`],
  ['Common mistake and correction','misconception','x + 5 = 12\nWrong: subtract 5 only on the left\nCorrect: x + 5 - 5 = 12 - 5\nx = 7',`A common mistake is to remove the five from the left side but leave twelve unchanged on the right. That would give the wrong value for the unknown. The original equation promised equality between its two sides. Changing only one side generally breaks that equality, just as removing a weight from only one pan changes a balanced scale. The correction is to subtract five from both sides. Another mistake is to treat every equation as an addition problem. If a number multiplies the unknown, division by that same nonzero number is the inverse operation we need. We should name the operation, explain why it is suitable, apply it equally and then simplify carefully. This habit makes the method reliable when a problem has more than one step.`],
  ['Recap','recap','Keep both sides equal\nUse inverse operations\nSimplify carefully\nCheck the original equation',`We have learned that an equation is a statement of equality and that its solution makes the original statement true. We identify what has been done to the unknown, choose a suitable inverse operation and apply it to both sides. With an added constant, we can subtract that constant. With multiplication by a nonzero number, we can divide by that number. More involved examples combine these familiar steps. Word problems also require us to define the unknown and interpret the answer with an appropriate unit. Finally, we substitute the result into the original equation and compare both sides. The important idea is not a rule about changing signs while crossing a symbol. It is preserving equality throughout a clear sequence of justified operations.`]
].map(([heading,kind,board,narration])=>({heading,kind,board,narration,diagram:[],actions:[{narration,diagram:[],lines:board.split('\n').map((_,i)=>i)}]}))};
const selectStages=(data,source=lesson)=>[[0,5],[1,2],[3,4],[6,7]][data.part.index].map(i=>source.stages[i]);
const spoken=text=>String(text).trim().replace(/\s+/g,' ');
function scriptOf(data,source=lesson){return selectStages(data,source).flatMap(stage=>stage.actions.map(a=>a.narration)).join(data.part.index===0?'\n\n':'\n\n[NEXT]\n\n');}
function partOf(data,source=lesson){return {...source,stages:selectStages(data,source).map(stage=>{const {narration,board,...out}=stage,seen=new Set();out.boardLines=board.split('\n');out.actions=[];for(const p of data.paragraphs){const i=stage.actions.findIndex(a=>spoken(a.narration).includes(p.text));if(i<0)continue;const first=!seen.has(i);seen.add(i);out.actions.push({paragraph:p.index,lines:first?stage.actions[i].lines:[],diagram:first?stage.actions[i].diagram:[]});}return out;})};}

function fixture(){
  const rows=new Map(),kv=new Map(),counts=new Map(),calls=[];let allowed=true;
  const env={PARENT_TUTOR_ENABLED:'1',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,3).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,4).toString('base64'),
    LESSONS:{async put(k,v){kv.set(k,typeof v==='string'?v:v.slice(0));},async get(k,type){const v=kv.get(k);if(v===undefined)return null;return type==='json'?JSON.parse(v):type==='arrayBuffer'?v.slice(0):v;},async list({prefix}){return {keys:[...kv.keys()].filter(k=>k.startsWith(prefix)).map(name=>({name})),list_complete:true};}},
    TEACHER_DB:{prepare(sql){return {bind(...args){return {async first(){if(sql.includes('mentor_account_roles'))return {parent_allowed:Number(allowed),teacher_allowed:0};if(sql.includes('parent_api_credentials'))return rows.get(args[0])||null;if(sql.includes('mentor_usage')){const event=sql.match(/RETURNING (\w+)/)[1],key=args[0]+event,n=(counts.get(key)||0);if(n>=args[3])return null;counts.set(key,n+1);return {[event]:n+1};}throw Error('Unexpected query '+sql);},async run(){rows.set(args[0],{provider:args[1],iv:args[2],ciphertext:args[3],updated_at:args[4]});}};}};}}
  };
  const fetcher=async(url,init)=>{calls.push({url,init});assert.equal(init.headers.Authorization,'Bearer '+creds.apiToken);assert.match(url,/^https:\/\/api.cloudflare.com\/client\/v4\/accounts\/a{32}\/ai\/run\//);assert.equal(init.redirect,'manual');
    const body=JSON.parse(init.body);if(url.includes('aura-2-en')){assert.equal(body.speaker,'orion');return new Response(new Uint8Array([73,68,51,...new Uint8Array(93)]),{headers:{'Content-Type':'audio/mpeg'}});}if(url.includes('whisper'))return Response.json({result:{text:'Why subtract five?'}});
    const drafting=url.endsWith('/ai/run/@cf/openai/gpt-oss-20b');assert.ok(drafting||url.endsWith('/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast'));assert.equal(body.reasoning_effort,drafting?(JSON.parse(body.messages[1].content).task==='accuracy-review'?'medium':'low'):undefined);assert.equal(body.chat_template_kwargs,undefined);
    const data=JSON.parse(body.messages[1].content),probe=body.max_tokens===128,question=body.max_tokens===1800,review=data.task==='accuracy-review';if(data.task==='narration'||data.task==='narration-repair')return Response.json({result:{response:scriptOf(data)}});return Response.json({success:true,result:{response:JSON.stringify(probe?{ok:true}:question?{answer:'Subtract five from both sides to preserve equality.'}:review?{corrections:[]}:partOf(data))}});
  };
  const manage=(path,input,extra={})=>parentTutorManage({env,uid,path,input,fetcher,...extra});
  async function start(){await saveParentKey(env,uid,'cloudflare-workers-ai-pilot',JSON.stringify(creds));const ticket=await manage('/parent/tutor/session',{...scope,subtopics:[scope.subtopic],...consent});const session=await tutorIdentity(new Request('https://tutor.test',{headers:{'X-Tutor-Token':ticket.token}}),env);const step=(path,input,overrides={})=>tutorRun({env,session,path:'/student/tutor/'+path,input:path==='lesson'?{preparationVersion:4,...input}:input,fetcher,...overrides});const run=async(path,input,overrides={})=>{let preparationId;for(let i=0;i<12;i++){const value=await step(path,{...input,...(i?{regenerate:false,preparationId}:{})},overrides);if(!value.preparing)return value;preparationId=value.preparationId;}throw Error('Preparation did not complete.');};return {ticket,session,run,step};}
  return {env,rows,kv,calls,counts,manage,start,fetcher,set allowed(value){allowed=value;}};
}
test('parent grants a chapter-only teaching session using its existing encrypted connection; no credential reaches the child',async()=>{
  const f=fixture(),s=await f.start();assert.match(s.ticket.token,/^[a-f0-9]{64}$/);assert.doesNotMatch(JSON.stringify(s.ticket),new RegExp(creds.apiToken));assert.equal(f.calls.length,0);
  const saved=await s.run('lesson',scope);assert.equal(saved.lesson.title,lesson.title);assert.equal(f.calls.length,9);await s.run('lesson',scope);assert.equal(f.calls.length,9);
  await assert.rejects(s.run('lesson',{...scope,chapter:'Other chapter'}),e=>e.status===403);assert.equal(f.calls.length,9);
  const list=await s.run('library',{});assert.equal(list.lessons.length,1);assert.equal(list.lessons[0].id,saved.id);
});
test('parent consent, approved roles, token expiration and key revocation are enforced before provider usage',async()=>{
  const f=fixture();await assert.rejects(f.manage('/parent/tutor/connect',creds),/authorise/);assert.equal(f.calls.length,0);
  const {ticket}=await f.start(),request=new Request('https://tutor.test',{headers:{'X-Tutor-Token':ticket.token}});
  f.allowed=false;await assert.rejects(tutorIdentity(request,f.env),e=>e.status===403);f.allowed=true;
  const key=[...f.kv.keys()].find(k=>k.startsWith('tutor-session:')),session=JSON.parse(f.kv.get(key));f.kv.set(key,JSON.stringify({...session,expires:0}));await assert.rejects(tutorIdentity(request,f.env),/expired/);
  f.kv.set(key,JSON.stringify(session));f.rows.delete(uid);await assert.rejects(tutorIdentity(request,f.env),/connection changed/);assert.equal(f.calls.length,0);
});
test('preparation advances only after saved sections, reviews once, and charges one class start',async()=>{
  const f=fixture(),s=await f.start();let preparationId;
  for(let i=0;i<8;i++){const progress=await s.step('lesson',{...scope,preparationId});preparationId=progress.preparationId;assert.equal(progress.preparing,true);assert.equal(progress.completed,i+1);assert.equal(progress.progress,(i+1)*4);assert.ok(![...f.kv.keys()].some(k=>k.startsWith('tutor-lesson:')));}
  const saved=await s.step('lesson',{...scope,preparationId});assert.equal(saved.lesson.stages.length,8);assert.equal(f.calls.length,9);assert.equal(f.counts.get('parent-tutor:'+uid+'generatedLessons'),1);
  await s.run('lesson',scope);assert.equal(f.calls.length,9);
});
test('opening or resuming preparation reports saved progress before making the next provider call',async()=>{
  const f=fixture(),s=await f.start(),start=await s.step('lesson',{...scope,startOnly:true});assert.equal(start.progress,0);assert.equal(f.calls.length,0);
  const first=await s.step('lesson',{...scope,preparationId:start.preparationId});assert.equal(first.progress,4);assert.equal(f.calls.length,1);
  const resume=await s.step('lesson',{...scope,startOnly:true});assert.equal(resume.progress,4);assert.equal(resume.preparationId,start.preparationId);assert.equal(f.calls.length,1);
});
test('a failed section resumes after the last saved section without regenerating earlier teaching',async()=>{
  const f=fixture(),s=await f.start(),seen=[];let fail=true;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){seen.push(data.part.index);assert.ok(!JSON.stringify(data).includes('Student Preview'));if(data.part.index===2&&fail){fail=false;throw Object.assign(new Error('timeout'),{name:'TimeoutError'});}}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),e=>e.status===504);assert.deepEqual(seen,[0,1,2]);
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages.length,8);assert.deepEqual(seen,[0,1,2,2,3]);assert.equal(f.counts.get('parent-tutor:'+uid+'generatedLessons'),1);
});
test('a board retry reuses its saved narration without regenerating the teaching script',async()=>{
  const f=fixture(),s=await f.start();let scripts=0,bad=true;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='narration')scripts++;if(bad&&(data.task==='lesson-part'||data.task==='format-repair')){const plan=partOf(data);plan.stages.pop();return Response.json({result:{response:plan}});}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),/board plan needs correction/);assert.equal(scripts,1);const checkpoint=JSON.parse([...f.kv].find(([key])=>key.startsWith('tutor-draft:'))[1]);assert.ok(checkpoint.pending.length>0);assert.equal(checkpoint.parts.length,0);
  bad=false;const saved=await s.run('lesson',scope,{fetcher});assert.equal(scripts,4);assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);assert.equal(f.counts.get('parent-tutor:'+uid+'generatedLessons'),1);
});
test('the compact board plan cannot replace or shorten the saved teaching script',async()=>{
  const f=fixture(),s=await f.start(),fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){const plan=partOf(data);for(const stage of plan.stages){stage.narration='A short replacement.';for(const action of stage.actions)action.narration='Dropped teaching.';}return Response.json({result:{response:plan}});}return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);assert.doesNotMatch(JSON.stringify(saved),/Dropped teaching|short replacement/);
});
test('uneven, missing or repeated paragraph hints cannot move teaching between examples or omit it',async()=>{
  const f=fixture(),s=await f.start(),fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){const plan=partOf(data);assert.equal(data.stageGroups.length,2);for(const stage of plan.stages){stage.actions=[{paragraph:99,lines:[0],diagram:[]},{paragraph:0,lines:[],diagram:[]},{paragraph:0,lines:[],diagram:[]}];}return Response.json({result:{response:plan}});}assert.notEqual(data.task,'format-repair');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});for(const stage of saved.lesson.stages)assert.equal(stage.narration,lesson.stages.find(source=>source.heading===stage.heading).narration);assert.equal(saved.lesson.stages.filter(stage=>stage.kind==='worked-example').length,4);
});
test('escaped board separators become visible lines while mathematical n commands stay intact',async()=>{
  const f=fixture(),s=await f.start(),source=structuredClone(lesson);source.stages[0].board='x \\neq 0\\nUse x\nx \\ne 1';
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part')return Response.json({result:{response:partOf(data,source)}});assert.notEqual(data.task,'format-repair');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages[0].board,'x \\neq 0\nUse x\nx \\ne 1');assert.deepEqual(saved.lesson.stages[0].actions.flatMap(a=>a.lines).sort(),[0,1,2]);
});
test('a returned schema instead of a completed board plan receives an explicit correction with the compact response schema',async()=>{
  const f=fixture(),s=await f.start();let repaired=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='lesson-part'||data.task==='format-repair'){assert.equal(body.response_format.type,'json_schema');const schema=body.response_format.json_schema;assert.equal(schema.additionalProperties,false);assert.equal(schema.properties.stages.items.properties.actions.items.properties.narration,undefined);if(data.part.index===0&&data.task==='lesson-part')return Response.json({result:{response:schema}});if(data.task==='format-repair'){repaired++;assert.match(data.validationError,/actual board plan with a stages array/);}}return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(repaired,1);assert.equal(saved.lesson.stages.length,8);assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);
});
test('regeneration follows its new preparation rather than returning the old cached class halfway through',async()=>{
  const f=fixture(),s=await f.start(),saved=await s.run('lesson',scope),first=await s.step('lesson',{...scope,regenerate:true});assert.equal(first.completed,1);
  const second=await s.step('lesson',{...scope,preparationId:first.preparationId});assert.equal(second.completed,2);assert.equal(second.preparing,true);
  await assert.rejects(s.step('lesson',{...scope,preparationId:'f'.repeat(64)}),e=>e.status===409);
  const result=await s.run('lesson',{...scope,preparationId:first.preparationId});assert.equal(result.id,saved.id);assert.equal(f.counts.get('parent-tutor:'+uid+'generatedLessons'),2);
});
test('old clients get a refresh instruction and section retries remain subject to the text quota',async()=>{
  const f=fixture(),s=await f.start();await assert.rejects(s.step('lesson',{...scope,preparationVersion:2}),e=>e.status===409&&/Refresh/.test(e.message));assert.equal(f.calls.length,0);
  const first=await s.step('lesson',scope),before=f.calls.length;f.counts.set('parent-tutor:'+uid+'questions',100);
  await assert.rejects(s.step('lesson',{...scope,preparationId:first.preparationId}),e=>e.status===429);assert.equal(f.calls.length,before);
  const checkpoint=JSON.parse([...f.kv].find(([k])=>k.startsWith('tutor-draft:'))[1]);assert.equal(checkpoint.parts.length,0);assert.ok(checkpoint.pending.length>0);
});
test('lesson generation writes narration once and reuses its draft after an accuracy-review timeout',async()=>{
  const f=fixture(),s=await f.start();let drafts=0,reviews=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='accuracy-review'){reviews++;assert.equal(body.reasoning_effort,'medium');assert.equal(data.draft.stages[0].narration,undefined);if(reviews===1)throw Object.assign(new Error('Timed out'),{name:'TimeoutError'});}else{drafts++;assert.equal(body.chat_template_kwargs,undefined);assert.equal(body.stream,true);}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),e=>e.status===504);assert.equal(drafts,8);assert.equal(reviews,1);assert.ok([...f.kv.keys()].some(k=>k.startsWith('tutor-draft:')));
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(drafts,8);assert.equal(reviews,2);assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);
});
test('accuracy review applies validated stage corrections and refuses out-of-range corrections',async()=>{
  const f=fixture(),s=await f.start();let invalid=true;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='accuracy-review'){const {narration,...stage}=lesson.stages[1];return Response.json({success:true,result:{response:JSON.stringify({corrections:[{index:invalid?999:2,stage:{...stage,board:'x = 7\nCheck: 7 + 5 = 12',actions:[{narration:stage.actions[0].narration,lines:[0,1],diagram:[]}]}}]})}});}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),e=>e.status===502);invalid=false;
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages[2].board,'x = 7\nCheck: 7 + 5 = 12');assert.equal(saved.lesson.stages[2].narration,lesson.stages[1].narration);
});
test('long classes accept bounded streamed content across split UTF-8 chunks without storing reasoning text',async()=>{
  const f=fixture(),s=await f.start();
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);const narration=data.task==='narration';assert.equal(body.stream,true);assert.equal(body.response_format?.type,narration?undefined:data.task==='accuracy-review'?'json_object':'json_schema');
    const source=structuredClone(lesson);source.stages[0].heading='Balance — balance';const answer=data.task==='narration'?scriptOf(data,source):JSON.stringify(data.task==='accuracy-review'?{corrections:[]}:partOf(data,source));
    let wire='data: '+JSON.stringify({choices:[{delta:{reasoning_content:'Private reasoning must not be saved.'}}]})+'\n\n';
    for(let i=0;i<answer.length;i+=13)wire+='data: '+JSON.stringify(i%26?{choices:[{delta:{content:answer.slice(i,i+13)}}]}:{response:answer.slice(i,i+13)})+'\n\n';wire+='data: [DONE]\n\n';
    const bytes=new TextEncoder().encode(wire);let at=0;return new Response(new ReadableStream({pull(controller){if(at>=bytes.length){controller.close();return;}controller.enqueue(bytes.slice(at,at+7));at+=7;}}),{headers:{'Content-Type':'text/event-stream; charset=utf-8'}});
  };
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(saved.lesson.stages[0].heading,'Balance — balance');assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);assert.doesNotMatch(JSON.stringify([...f.kv.values()]),/Private reasoning/);
});
test('an invalid diagram coordinate receives one scoped format correction before the accuracy review',async()=>{
  const f=fixture(),s=await f.start(),bad=structuredClone(lesson);bad.stages[0].diagram=[{kind:'line',x1:999,y1:100,x2:200,y2:100,color:'white'}];let drafts=0,repairs=0,reviews=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='format-repair'){repairs++;assert.match(data.validationError,/Invalid diagram coordinate/);assert.equal(data.scope.subtopic,scope.subtopic);assert.match(body.messages[0].content,/ZERO-BASED/);}else if(data.task==='accuracy-review')reviews++;else if(data.task==='lesson-part'){drafts++;return Response.json({result:{response:JSON.stringify(partOf(data,bad))}});}return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.deepEqual(saved.lesson.stages[0].actions.flatMap(a=>a.lines),[0,1]);assert.deepEqual([drafts,repairs,reviews],[4,1,1]);
});
test('complete one-based board numbering is normalised without another model call',async()=>{
  const f=fixture(),s=await f.start(),oneBased=structuredClone(lesson);for(const stage of oneBased.stages)stage.actions[0].lines=stage.board.split('\n').map((_,i)=>i+1);let drafts=0;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){drafts++;return Response.json({result:{response:JSON.stringify(partOf(data,oneBased))}});}assert.ok(['accuracy-review','narration'].includes(data.task));return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(drafts,4);assert.ok(saved.lesson.stages.every(stage=>stage.actions[0].lines[0]===0));
});
test('later explanations can refer back to the same board items without redrawing or dropping spoken teaching',async()=>{
  const f=fixture(),s=await f.start(),source=structuredClone(lesson);source.stages[0].diagram=[{kind:'line',x1:20,y1:100,x2:200,y2:100,color:'white'}];source.stages[0].actions[0].diagram=[0];
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){const plan=partOf(data,source);for(const stage of plan.stages){const lines=stage.boardLines.map((_,i)=>i+1),diagram=stage.diagram.map((_,i)=>i+1);for(const action of stage.actions){action.lines=[...lines];action.diagram=[...diagram];}}return Response.json({result:{response:plan}});}assert.notEqual(data.task,'format-repair');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher}),stage=saved.lesson.stages[0];assert.deepEqual(stage.actions.flatMap(a=>a.lines),[0,1]);assert.deepEqual(stage.actions.flatMap(a=>a.diagram),[0]);assert.equal(stage.narration,lesson.stages[0].narration);assert.equal(stage.actions[1].lines.length,0);
});
test('invalid animation hints are replaced with every actual board item without another provider call or lost speech',async()=>{
  const f=fixture(),s=await f.start(),source=structuredClone(lesson);source.stages[0].diagram=[{kind:'line',x1:20,y1:100,x2:200,y2:100,color:'white'}];
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='lesson-part'){const plan=partOf(data,source);for(const stage of plan.stages)for(const action of stage.actions){action.lines=[99,-1,1.5,'0',0,0];action.diagram=[99,-1,1.5,'0'];}return Response.json({result:{response:plan}});}assert.notEqual(data.task,'format-repair');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});for(let i=0;i<saved.lesson.stages.length;i++){const stage=saved.lesson.stages[i];assert.equal(stage.narration,source.stages.find(original=>original.heading===stage.heading).narration);assert.deepEqual(stage.actions.flatMap(a=>a.lines).sort(),stage.board.split('\n').map((_,index)=>index));assert.deepEqual(stage.actions.flatMap(a=>a.diagram),stage.diagram.map((_,index)=>index));}assert.equal(f.calls.length,5);
});
test('the app owns section labels even when a concept demonstration is labelled as a worked example',async()=>{
  const f=fixture(),s=await f.start();
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='lesson-part'){const plan=partOf(data);assert.deepEqual(body.response_format.json_schema.properties.stages.items.properties.kind.enum,data.part.index===0?['concept']:data.part.index===3?['misconception','recap']:['worked-example']);for(const stage of plan.stages){stage.kind='worked-example';if(data.part.index===1)stage.heading='Advanced Main-level application';}return Response.json({result:{response:plan}});}assert.notEqual(data.task,'format-repair');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.deepEqual(saved.lesson.stages.map(stage=>stage.kind),['concept','concept','worked-example','worked-example','worked-example','worked-example','misconception','recap']);assert.equal(saved.lesson.stages[0].narration,lesson.stages[0].narration);assert.deepEqual(saved.lesson.stages.slice(2,4).map(stage=>stage.heading),['Basic worked example 1','Basic worked example 2']);
});
test('long spoken actions are split without losing explanation or repeating a board target',async()=>{
  const f=fixture(),s=await f.start(),long=structuredClone(lesson),words='We apply the same operation to each side to keep equality. '.repeat(14).trim();long.stages[0].actions[0].narration=words;long.stages[0].narration=words;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);return data.task==='narration'?Response.json({result:{response:scriptOf(data,long)}}):data.task==='lesson-part'?Response.json({result:{response:JSON.stringify(partOf(data,long))}}):f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher}),stage=saved.lesson.stages[0];assert.equal(stage.narration,words);assert.ok(stage.actions.every(a=>a.narration.length<=500));assert.deepEqual(stage.actions.flatMap(a=>a.lines),[0,1]);
});
test('older completed sections and factual review corrections retain the app-owned basic and Foundation levels',async()=>{
  const f=fixture(),s=await f.start();for(let i=0;i<8;i++)await s.step('lesson',scope);
  const [key,value]=[...f.kv].find(([key])=>key.startsWith('tutor-draft:')),job=JSON.parse(value);for(const stage of job.parts[1].stages)stage.heading='Main Advanced Foundation';await f.env.LESSONS.put(key,JSON.stringify(job));
  const before=f.calls.length,fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);assert.equal(data.task,'accuracy-review');const {narration,...stage}=lesson.stages[1];return Response.json({result:{response:{corrections:[{index:2,stage:{...stage,heading:'Advanced application',kind:'recap'}}]}}});};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(f.calls.length,before);assert.equal(saved.lesson.stages[2].heading,'Basic worked example 1');assert.equal(saved.lesson.stages[2].kind,'worked-example');assert.equal(saved.lesson.stages[3].heading,'Basic worked example 2');assert.equal(saved.lesson.stages[4].heading,'Main-level Foundation application');assert.equal(saved.lesson.stages[5].heading,'Advanced-level Foundation application');
});
test('omitted board lines and diagram targets are completed without changing explicit assignments or spoken teaching',async()=>{
  const f=fixture(),s=await f.start(),source=structuredClone(lesson),stage=source.stages[0],sentences=stage.narration.split('. '),first=sentences.slice(0,4).join('. ')+'.',rest=sentences.slice(4).join('. ');
  stage.board='Equation\nx + 5 = 12\nKeep both sides equal';stage.diagram=[{kind:'line',x1:20,y1:100,x2:200,y2:100,color:'white'},{kind:'label',x:20,y:80,text:'Balance',color:'yellow'}];stage.actions=[{narration:first,lines:[1],diagram:[0]},{narration:rest,lines:[],diagram:[]}];
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='narration')return Response.json({result:{response:scriptOf(data,source)}});if(data.task==='lesson-part')return Response.json({result:{response:partOf(data,source)}});assert.equal(data.task,'accuracy-review');return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher}),out=saved.lesson.stages[0];assert.deepEqual(out.actions.flatMap(a=>a.lines).sort(),[0,1,2]);assert.deepEqual(out.actions.flatMap(a=>a.diagram).sort(),[0,1]);assert.equal(out.actions[0].lines.includes(1),true);assert.equal(out.actions[0].diagram.includes(0),true);assert.equal(out.narration,first+' '+rest);
});
test('a failed format correction stops after one retry and never saves an invalid class',async()=>{
  const f=fixture(),s=await f.start(),bad=structuredClone(lesson);bad.stages[0].diagram=[{kind:'line',x1:999,y1:100,x2:200,y2:100,color:'white'}];let attempts=0;
  await assert.rejects(s.run('lesson',scope,{fetcher:async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='narration')return f.fetcher(url,init);attempts++;return Response.json({result:{response:JSON.stringify(partOf(data,bad))}});}}),e=>e.status===502);
  assert.equal(attempts,2);assert.ok(![...f.kv.keys()].some(k=>k.startsWith('tutor-lesson:')));
});
test('an incomplete streamed JSON section gets one bounded repair without losing saved progress',async()=>{
  const f=fixture(),s=await f.start();let repaired=0;
  const fetcher=async(url,init)=>{const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);if(data.task==='lesson-part'&&data.part.index===0)return Response.json({result:{response:'{"title":"Simple Equations","stages":['}});if(data.task==='format-repair'){repaired++;assert.equal(typeof data.candidate,'string');assert.match(data.validationError,/syntactically complete JSON/);assert.equal(body.reasoning_effort,'low');assert.equal(body.stream,true);assert.equal(body.response_format.type,'json_schema');}return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(repaired,1);assert.equal(saved.lesson.stages.length,8);
});
test('connection saves the encrypted parent credential only after text and male voice probes both pass',async()=>{
  const f=fixture(),calls=[],result=await f.manage('/parent/tutor/connect',{apiKey:geminiTestKey,...consent},{fetcher:geminiFetcher(calls)});
  assert.equal(result.connected,true);assert.equal(calls.length,2);assert.equal(f.rows.get(uid).provider,'gemini');
  assert.doesNotMatch(JSON.stringify(f.rows.get(uid)),new RegExp(geminiTestKey));
});
test('legacy saved classes accept native JSON-mode objects for clarification',async()=>{
  const f=fixture(),fetcher=async(url,init)=>{const response=await f.fetcher(url,init);if(!url.includes('/ai/run/@cf/meta/'))return response;const value=await response.json();value.result.response=JSON.parse(value.result.response);return Response.json(value);};
  const s=await f.start(),saved=await s.run('lesson',scope,{fetcher}),reply=await s.run('question',{id:saved.id,question:'Why subtract five?',step:1},{fetcher});
  assert.equal(reply.question,'Why subtract five?');assert.equal(reply.answer,'Subtract five from both sides to preserve equality.');
  await s.run('voice',{id:reply.id,kind:'answer',text:reply.answer});
});
test('short spoken teaching is expanded once before any board plan or finished class is saved',async()=>{
  const f=fixture(),s=await f.start();let repaired=0;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='narration-repair'){repaired++;assert.match(data.validationError,/at least 250/);}if(data.task==='narration'&&data.part.index===0)return Response.json({result:{response:'We keep both sides equal.'}});return f.fetcher(url,init);};
  const saved=await s.run('lesson',scope,{fetcher});assert.equal(repaired,1);assert.equal(saved.lesson.stages.length,8);
  const f2=fixture(),s2=await f2.start();let calls=0;await assert.rejects(s2.run('lesson',scope,{fetcher:async()=>{calls++;return Response.json({result:{response:'A short caption.'}});}}),/needs more detail/);assert.equal(calls,2);assert.ok(![...f2.kv.keys()].some(key=>key.startsWith('tutor-lesson:')));
});
test('worked applications cannot be silently split across the wrong examples when the script omits its boundary',async()=>{
  const f=fixture(),s=await f.start();let attempts=0;
  const fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.part?.index===2&&(data.task==='narration'||data.task==='narration-repair')){attempts++;return Response.json({result:{response:scriptOf(data).replace('[NEXT]','')}});}return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),/separate teaching sections/);assert.equal(attempts,2);const draft=JSON.parse([...f.kv].find(([key])=>key.startsWith('tutor-draft:'))[1]);assert.equal(draft.parts.length,2);assert.ok(![...f.kv.keys()].some(key=>key.startsWith('tutor-lesson:')));
});
test('the accuracy review cannot silently replace a worked solution with a short caption',async()=>{
  const f=fixture(),s=await f.start(),fetcher=async(url,init)=>{const data=JSON.parse(JSON.parse(init.body).messages[1].content);if(data.task==='accuracy-review')return Response.json({result:{response:{corrections:[{index:3,stage:{heading:'Main-level Foundation application',kind:'worked-example',board:'x = 7\nCheck: 19 = 19',diagram:[],actions:[{narration:'The answer is seven.',lines:[0,1],diagram:[]}]}}]}}});return f.fetcher(url,init);};
  await assert.rejects(s.run('lesson',scope,{fetcher}),/needs more detail/);assert.ok(![...f.kv.keys()].some(key=>key.startsWith('tutor-lesson:')));
});
test('the classroom revision does not reuse an earlier saved summary',async()=>{
  const f=fixture(),s=await f.start(),C=globalThis.SciMentraMentorContract,oldId=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('classroom-v4|'+C.key(scope)))).toString('hex');
  await f.env.LESSONS.put('tutor-lesson:'+uid+':'+oldId,JSON.stringify({id:oldId,scope,lesson:{...lesson,title:'Earlier summary'}}));
  const saved=await s.run('lesson',scope);assert.notEqual(saved.id,oldId);assert.equal(saved.lesson.title,lesson.title);assert.equal(f.calls.length,9);
});
test('connection rejects redirects without forwarding credentials and reports safe transport failures without saving the key',async()=>{
  const f=fixture(),calls=[];
  for(const status of [301,302,303,307,308]){
    await assert.rejects(f.manage('/parent/tutor/connect',{apiKey:geminiTestKey,...consent},{fetcher:async(url,init)=>{calls.push(url);assert.equal(init.redirect,'manual');return new Response(null,{status,headers:{Location:'https://untrusted.invalid/collect'}});}}),e=>e.status===502&&/unexpected redirect/.test(e.message));
  }
  assert.equal(calls.length,5);assert.ok(calls.every(url=>url.startsWith('https://generativelanguage.googleapis.com/')));assert.equal(f.rows.size,0);
  await assert.rejects(f.manage('/parent/tutor/connect',{apiKey:geminiTestKey,...consent},{fetcher:async()=>{throw new TypeError('Transport error '+geminiTestKey);}}),e=>e.status===503&&!e.message.includes(geminiTestKey)&&/could not/.test(e.message));
  await assert.rejects(f.manage('/parent/tutor/connect',{apiKey:geminiTestKey,...consent},{fetcher:async()=>{throw Object.assign(new Error('Timeout'),{name:'TimeoutError'});}}),e=>e.status===503&&/time limit/.test(e.message));
  assert.equal(f.rows.size,0);
});
test('questions use the authorised paused lesson and bounded previous clarification; narration and replies use the same cached male voice',async()=>{
  const f=fixture(),s=await f.start(),saved=await s.run('lesson',scope);
  const result=await s.run('question',{id:saved.id,question:'Why subtract five?',step:2,previous:{question:'Which side?',answer:'Both sides.'}});
  const sent=JSON.parse(f.calls.at(-1).init.body).messages[1].content;assert.match(sent,/Why subtract five/);assert.match(sent,/Both sides/);assert.match(sent,/worked example/i);
  await s.run('voice',{id:saved.id,text:lesson.stages[0].narration});await s.run('voice',{id:result.id,kind:'answer',text:result.answer});const before=f.calls.length;
  await s.run('voice',{id:result.id,kind:'answer',text:result.answer});assert.equal(f.calls.length,before);
  await assert.rejects(s.run('voice',{id:saved.id,text:'An arbitrary private message'}),e=>e.status===403);
  await assert.rejects(s.run('question',{id:'f'.repeat(64),question:'Other parent lesson?'}),e=>e.status===404);
});
test('silent or malformed audio is rejected before ASR; a bounded spoken question is transcribed without storing the recording',async()=>{
  const f=fixture(),s=await f.start(),{wav}=globalThis.SciMentraLiveAudio||await import('../scimentra-live-audio.js').then(()=>globalThis.SciMentraLiveAudio);
  const pcm=new Int16Array(16000);for(let i=0;i<pcm.length;i++)pcm[i]=Math.round(Math.sin(i*.1)*9000);
  const bytes=await wav([new Uint8Array(pcm.buffer)],16000).arrayBuffer(),audio=Buffer.from(bytes).toString('base64');
  const before=f.kv.size,result=await s.run('transcribe',{audio});assert.equal(result.text,'Why subtract five?');assert.equal(f.kv.size,before);
  const silent=await wav([new Uint8Array(32000)],16000).arrayBuffer(),count=f.calls.length;
  await assert.rejects(s.run('transcribe',{audio:Buffer.from(silent).toString('base64')}),/No clear speech/);assert.equal(f.calls.length,count);
  const malformed=Buffer.from(bytes).subarray(0,bytes.byteLength-1);malformed.writeUInt32LE(malformed.length-44,40);
  await assert.rejects(s.run('transcribe',{audio:malformed.toString('base64')}),e=>e.status===400);assert.equal(f.calls.length,count);
  assert.deepEqual(await tutorBody(new Request('https://tutor.test',{method:'POST',body:JSON.stringify({audio})})),{audio});
});
test('automatic speech capture waits through short pauses and ends after a natural silence without a Finish button',()=>{
  const {SpeechTurn}=globalThis.SciMentraParentTutor,t=new SpeechTurn(),loud=new Int16Array(512).fill(3000),quiet=new Int16Array(512);
  for(let i=0;i<8;i++)assert.equal(t.push(new Uint8Array(loud.buffer)),false);
  for(let i=0;i<10;i++)assert.equal(t.push(new Uint8Array(quiet.buffer)),false);
  for(let i=0;i<6;i++)assert.equal(t.push(new Uint8Array(loud.buffer)),false);
  let ended=false;for(let i=0;i<29;i++)ended=t.push(new Uint8Array(quiet.buffer));assert.equal(ended,true);assert.equal(t.started,true);t.reset();assert.equal(t.started,false);
});

test('student teaching, board plans, review and questions use the uploaded textbook and regenerate after a source change',async()=>{
  const {textbookAdmin}=await import('../backend/teacher-mentor/textbook-content.mjs');
  const f=fixture(),s=await f.start();
  const original=await s.run('lesson',scope);assert.equal(original.source.mode,'general');
  const publish=async text=>{const draft=await textbookAdmin(f.env,globalThis.SciMentraMentorContract,'POST',{scope,title:'SciMentra VI · Algebra',text,action:'draft'});await textbookAdmin(f.env,globalThis.SciMentraMentorContract,'POST',{scope,action:'approve',revision:draft.draft.revision,confirm:true});};
  const text='Book-specific teaching: apply equal operations to both sides, explain the balance model, then check the original equation.';
  await publish(text);const before=f.calls.length,book=await s.run('lesson',scope);
  assert.equal(book.source.mode,'textbook');assert.notEqual(book.id,original.id);assert.equal(f.calls.length-before,9);
  for(const call of f.calls.slice(before))assert.ok(JSON.parse(call.init.body).messages[0].content.includes(text));
  const cached=await s.run('lesson',scope);assert.equal(cached.id,book.id);assert.equal(f.calls.length-before,9);
  const question=await s.run('question',{id:book.id,question:'Why subtract five?',step:1});assert.ok(question.answer);
  assert.ok(JSON.parse(f.calls.at(-1).init.body).messages[0].content.includes(text));
  await publish(text+' Updated textbook edition.');const next=await s.run('lesson',scope);assert.notEqual(next.id,book.id);
});

test('parent chapter tickets read only their authorised textbook scope',async()=>{
 const {handle}=await import('../backend/teacher-mentor/worker.mjs'),{textbookAdmin}=await import('../backend/teacher-mentor/textbook-content.mjs');
 const f=fixture(),s=await f.start();f.env.ALLOWED_ORIGINS='https://scimentra.github.io';f.env.IP_LIMIT=f.env.REQUEST_LIMIT={limit:async()=>({success:true})};
 const text='Reviewed Algebra source. Balance equations by applying the same operation to both sides.';
 const draft=await textbookAdmin(f.env,globalThis.SciMentraMentorContract,'POST',{scope,title:'Textbook',text,action:'draft'});await textbookAdmin(f.env,globalThis.SciMentraMentorContract,'POST',{scope,action:'approve',revision:draft.draft.revision,confirm:true});
 const read=input=>handle(new Request('https://mentor.test/textbook/context',{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json','X-Tutor-Token':s.ticket.token},body:JSON.stringify(input)}),f.env);
 const own=await read(scope);assert.equal(own.status,200);assert.equal((await own.json()).references[0].text,text);
 assert.equal((await read({...scope,chapter:'Unrelated chapter'})).status,403);
 assert.equal((await read({...scope,subtopic:'Unselected subtopic'})).status,403);
});

test('spoken interaction keeps questions and voice receipts scoped to the parent lesson',async()=>{
  const f=fixture(),s=await f.start(),lesson=await s.run('lesson',scope),seen=[];
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body),data=JSON.parse(body.messages[1].content);seen.push(data);
    if(body.max_tokens===1400)return Response.json({result:{response:{question:'What is four plus three?',expected:'Seven',hint:'Count three more after four.',explanation:'Four plus three is seven.',boardQuestion:['4 + 3 = ?'],hintLines:['4, 5, 6, 7'],solutionLines:['4 + 3 = 7']}}});
    if(body.max_tokens===1200){
      const intent=({'eight':'incorrect','seven':'correct','I do not understand':'not_understood','Why add three?':'doubt'})[data.heard];
      return Response.json({result:{response:{intent,speech:'Adding means putting groups together.',lines:['4 + 3 = 7']}}});
    }
    return f.fetcher(url,init);
  };
  const prompt=await s.run('interaction',{id:lesson.id,action:'prompt',mode:'warmup',stage:0,round:0},{fetcher});
  assert.deepEqual(prompt.lines,['4 + 3 = ?']);assert.ok(!JSON.stringify(prompt).includes('Seven'));assert.match(prompt.questionId,/^[a-f0-9]{64}$/);
  const reply=(heard,attempt=0)=>s.run('interaction',{id:lesson.id,action:'reply',mode:'warmup',stage:0,questionId:prompt.questionId,heard,attempt},{fetcher});
  const hint=await reply('eight');assert.equal(hint.action,'retry');assert.match(hint.speech,/hint/i);
  const correct=await reply('seven',1);assert.equal(correct.action,'continue');assert.deepEqual(correct.lines,['4 + 3 = 7']);
  const reveal=await reply('eight',1);assert.equal(reveal.action,'continue');assert.match(reveal.speech,/seven/);
  const doubt=await reply('I do not understand');assert.equal(doubt.action,'repeat');
  const interruption=await s.run('interaction',{id:lesson.id,action:'reply',mode:'interrupt',stage:0,heard:'Why add three?'},{fetcher});
  assert.equal(interruption.action,'resume');assert.deepEqual(interruption.lines,['4 + 3 = 7']);
  const greeting=await s.run('interaction',{id:lesson.id,action:'greeting',stage:0,name:'Ravi Kumar',period:'evening'},{fetcher});
  assert.match(greeting.speech,/Good evening, Ravi Kumar/);
  assert.equal((await f.env.LESSONS.get('tutor-answer:'+uid+':'+greeting.voiceId,'json')).ephemeral,undefined);
  await assert.rejects(s.run('voice',{kind:'answer',id:correct.voiceId,text:'Different speech'},{fetcher}),e=>e.status===403);
  await assert.rejects(s.run('interaction',{id:lesson.id,action:'reply',mode:'warmup',stage:1,questionId:prompt.questionId,heard:'seven'},{fetcher}),e=>e.status===404);
  assert.ok(seen.some(x=>x.mode==='interrupt'));
});

test('interaction rejects an unapproved lesson and malformed board output before voice is issued',async()=>{
  const f=fixture(),s=await f.start(),lesson=await s.run('lesson',scope);
  await assert.rejects(s.run('interaction',{id:'f'.repeat(64),action:'greeting',stage:0}),e=>e.status===404);
  const fetcher=async()=>Response.json({result:{response:{question:'What is four plus three?',expected:'Seven',hint:'Count on.',explanation:'Seven.',boardQuestion:['<script>alert(1)</script>'],hintLines:[],solutionLines:[]}}});
  // Board data is text, never HTML; malformed data types are rejected.
  const bad=async()=>Response.json({result:{response:{question:'Question?',expected:'Answer',hint:'Hint',explanation:'Explanation',boardQuestion:[{}],hintLines:[],solutionLines:[]}}});
  await assert.rejects(s.run('interaction',{id:lesson.id,action:'prompt',mode:'check',stage:0},{fetcher:bad}),e=>e.status===502);
});

test('narration and board repairs each get a separate durable checkpoint and HTTP step',async()=>{
  const f=fixture(),s=await f.start(),tasks=[];let lastCheckpoint=-1,preparationId;
  const fetcher=async(url,init)=>{
    const data=JSON.parse(JSON.parse(init.body).messages[1].content);tasks.push(data.task);
    if(data.part?.index===0&&data.task==='narration')return Response.json({result:{response:'Too short.'}});
    if(data.part?.index===0&&data.task==='lesson-part')return Response.json({result:{response:'{"stages":['}});
    return f.fetcher(url,init);
  };
  let finished;
  for(let i=0;i<24;i++){
    const before=tasks.length;
    const result=await s.step('lesson',{...scope,preparationId},{fetcher});
    assert.ok(tasks.length-before<=1,'at most one provider generation per HTTP step');
    if(!result.preparing){finished=result;break;}
    assert.ok(result.checkpoint>lastCheckpoint);lastCheckpoint=result.checkpoint;preparationId=result.preparationId;
  }
  assert.ok(finished);assert.deepEqual(tasks.slice(0,4),['narration','narration-repair','lesson-part','format-repair']);
});

test('a lost final response recovers the completed preparation, not an older saved class',async()=>{
  const f=fixture(),s=await f.start(),first=await s.step('lesson',{...scope,startOnly:true});
  const saved=await s.run('lesson',{...scope,preparationId:first.preparationId});
  const before=f.calls.length,restored=await s.step('lesson',{...scope,preparationId:first.preparationId,startOnly:true});
  assert.equal(restored.id,saved.id);assert.equal(restored.preparationId,first.preparationId);assert.equal(f.calls.length,before);
  const fresh=await s.step('lesson',{...scope,regenerate:true,startOnly:true});
  assert.notEqual(fresh.preparationId,first.preparationId);
  const progress=await s.step('lesson',{...scope,preparationId:fresh.preparationId,startOnly:true});
  assert.equal(progress.preparing,true);assert.equal(progress.preparationId,fresh.preparationId);
});


test('prepared classroom questions are reused without another text-model call',async()=>{
  const f=fixture(),s=await f.start(),lesson=await s.run('lesson',scope);
  let generated=0;
  const fetcher=async(url,init)=>{
    const body=JSON.parse(init.body);
    if(body.max_tokens===1400){
      generated++;
      return Response.json({result:{response:{question:'What is four plus three?',expected:'Seven',
        hint:'Count three more after four.',explanation:'Four plus three is seven.',
        boardQuestion:['4 + 3 = ?'],hintLines:['4, 5, 6, 7'],solutionLines:['4 + 3 = 7']}}});
    }
    return f.fetcher(url,init);
  };
  const input={id:lesson.id,action:'prompt',mode:'warmup',stage:0,round:0};
  const first=await s.run('interaction',input,{fetcher});
  const again=await s.run('interaction',input,{fetcher});
  assert.equal(generated,1);
  assert.equal(first.questionId,again.questionId);
  assert.deepEqual(first.lines,again.lines);
  assert.equal(first.speech,again.speech);
  assert.notEqual(first.voiceId,again.voiceId,'each receipt remains independently scoped');
  const another=await s.run('interaction',{...input,round:1,previousId:first.questionId},{fetcher});
  assert.equal(generated,2);
  assert.notEqual(another.questionId,first.questionId);
});
