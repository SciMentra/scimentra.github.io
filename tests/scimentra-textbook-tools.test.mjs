import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {handle} from '../backend/teacher-mentor/worker.mjs';
import {textbookAdmin,textbookBookAdmin,textbookContext} from '../backend/teacher-mentor/textbook-content.mjs';
const C=globalThis.SciMentraMentorContract;
const scope={className:'9th Class',board:'IIT & NEET Foundation',subject:'Chemistry IIT & NEET',chapter:'Dilute Solutions: Assimilation 1',subtopic:'Solutions and their classification'};
const text='An unsaturated solution can dissolve more solute at the specified temperature. Use mass of solute divided by mass of solution for mass fraction.';
function fixture(){
 const data=new Map();
 return {data,env:{ALLOWED_ORIGINS:'https://scimentra.github.io',PARENT_ROLE_CHECKS:'1',PARENT_KEY_ENCRYPTION:Buffer.alloc(32,1).toString('base64'),TEACHER_KEY_ENCRYPTION:Buffer.alloc(32,2).toString('base64'),TEACHER_FIREBASE_PROJECT_ID:'teacher-project',TEACHER_FIREBASE_API_KEY:'public-test-key',GEMINI_MODEL:'test-model',
  IP_LIMIT:{limit:async()=>({success:true})},REQUEST_LIMIT:{limit:async()=>({success:true})},
  TEACHER_DB:{prepare:()=>({bind:()=>({first:async()=>({parent_allowed:1,teacher_allowed:0})})})},
  LESSONS:{get:async key=>data.has(key)?JSON.parse(data.get(key)):null,put:async(key,value)=>data.set(key,value)}}};
}
async function publish(env,selected=scope,value=text){const saved=await textbookAdmin(env,C,'POST',{scope:selected,action:'draft',title:'SciMentra Chemistry IX · page 12',text:value});await textbookAdmin(env,C,'POST',{scope:selected,action:'approve',revision:saved.draft.revision,confirm:true});return saved;}
const token=uid=>{const now=Math.floor(Date.now()/1000),b=x=>Buffer.from(JSON.stringify(x)).toString('base64url');return b({alg:'RS256',kid:'test'})+'.'+b({sub:uid,aud:'teacher-project',iss:'https://securetoken.google.com/teacher-project',iat:now,exp:now+3600,firebase:{sign_in_provider:'google.com'}})+'.signature';};
const google=async()=>Response.json({users:[{localId:'parent-one',emailVerified:true,providerUserInfo:[{providerId:'google.com'}]}]});
const request=(path,input,headers={})=>new Request('https://mentor.test/textbook/'+path,{method:'POST',headers:{Origin:'https://scimentra.github.io','Content-Type':'application/json',...headers},body:JSON.stringify(input)});

test('all-tool lookup uses only published exact selected sections and marks missing sections for general content',async()=>{
 const {env}=fixture();
 const draft=await textbookAdmin(env,C,'POST',{scope,action:'draft',title:'Unpublished',text});
 assert.equal((await textbookContext(env,C,{...scope,subtopics:[scope.subtopic]})).mode,'general');
 await textbookAdmin(env,C,'POST',{scope,action:'approve',revision:draft.draft.revision,confirm:true});
 const value=await textbookContext(env,C,{...scope,subtopics:[scope.subtopic,'Henry’s law']});
 assert.equal(value.mode,'mixed');assert.equal(value.references.length,1);assert.equal(value.references[0].text,text);assert.deepEqual(value.missing,['Henry’s law']);
 const foreign=await textbookContext(env,C,{...scope,className:'8th Class',subtopics:[scope.subtopic]});assert.equal(foreign.mode,'general');
 await assert.rejects(textbookContext(env,C,{...scope,subtopics:[null]}),{status:400});
 await assert.rejects(textbookContext({...env,LESSONS:{get:async()=>{throw Error('Storage unavailable');}}},C,scope),/Storage unavailable/);
});
test('whole-chapter tools discover published book sections; an individual correction still takes precedence',async()=>{
 const {env}=fixture(),{subtopic,...book}=scope;
 const entries=[scope,{...scope,subtopic:'Henry’s law'}].map(s=>({scope:s,title:'Chapter source',text,verified:true}));
 const draft=await textbookBookAdmin(env,C,'POST',{scope:book,action:'draft',title:'Chemistry IX',entries});
 await textbookBookAdmin(env,C,'POST',{scope:book,action:'approve',revision:draft.draft.revision,confirm:true});
 const chapter=await textbookContext(env,C,{...book,subtopics:[]});assert.equal(chapter.references.length,2);assert.equal(chapter.mode,'textbook');
 await publish(env,scope,text+' This is the reviewed correction.');
 const corrected=await textbookContext(env,C,{...book,subtopics:[scope.subtopic]});assert.match(corrected.references[0].text,/reviewed correction/);
});
test('availability never exposes source text; reading sources requires a verified account and never accepts a parent as a teacher',async()=>{
 const {env}=fixture();await publish(env);
 const available=await handle(request('availability',{...scope,subtopics:[scope.subtopic]}),env,{},google);
 assert.equal(available.status,200);const metadata=await available.json();assert.equal(metadata.mode,'textbook');assert.doesNotMatch(JSON.stringify(metadata),/unsaturated|mass fraction/);
 const unsigned=await handle(request('context',scope),env,{},google);assert.equal(unsigned.status,401);assert.doesNotMatch(await unsigned.text(),/unsaturated/);
 const signed=await handle(request('context',scope,{'X-Parent-Token':token('parent-one')}),env,{},google);
 assert.equal(signed.status,200);assert.equal((await signed.json()).references[0].text,text);
 const invalid=await handle(request('context',scope,{'X-Parent-Token':token('other-account')}),env,{},google);assert.equal(invalid.status,403);
 const crossRole=await handle(request('context',scope,{'X-Teacher-Token':token('parent-one')}),env,{},google);assert.equal(crossRole.status,403);
 const broken=await handle(request('availability',scope),{...env,LESSONS:{get:async()=>{throw Error('Private storage diagnostic');}}},{},google);
 assert.equal(broken.status,503);assert.doesNotMatch(await broken.text(),/Private storage diagnostic/);
});
function browser(fetcher,extra={}){
 const reader={currentUser:{getIdToken:async()=> 'reader-google-token'},onAuthStateChanged(callback){queueMicrotask(()=>callback(this.currentUser));return ()=>{};}};
 const sandbox={URL,URLSearchParams,AbortSignal,fetch:fetcher,location:{search:''},
  firebase:{apps:[{name:'scimentraTextbookReader',auth:()=>reader}],auth:{Auth:{Persistence:{SESSION:'session'}}}},
  SciMentraMentorConfig:{endpoint:'https://mentor.test/',teacherFirebase:{projectId:'reader-project'}},...extra};
 runInNewContext(readFileSync(new URL('../scimentra-textbook-tools.js',import.meta.url),'utf8'),sandbox);return sandbox;
}
test('external tools retain their role rules and receive actual textbook content through the existing teacher identity',async()=>{
 const calls=[],source={mode:'textbook',missing:[],references:[{scope,title:'Book page 12',text}]};
 const b=browser(async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('availability')?{mode:'textbook'}:source);},{SciMentraGeminiConnection:{token:async()=> 'teacher-token'}});
 const value=await b.SciMentraTextbookTools.prepare('Give only ONE hint. Never reveal the answer.',{context:scope,subtopics:[scope.subtopic],role:'teacher'});
 assert.match(value,/Give only ONE hint/);assert.match(value,/PRIMARY academic source/);assert.match(value,/Preserve the requested format, selected subtopics, role and answer restrictions/);assert.ok(value.includes(text));assert.doesNotMatch(value,/teacher-token/);
 assert.equal(calls[1].options.headers['X-Teacher-Token'],'teacher-token');assert.equal(calls[0].options.cache,'no-store');
});
test('a student uses the parent chapter ticket; a connected textbook account permits general fallback for a missing source',async()=>{
 const saved={token:'parent-chapter-ticket',expires:Date.now()+60000,scope,subtopics:[scope.subtopic]},calls=[];
 const sessionStorage={length:1,key:()=> 'scimentra-parent-tutor:chapter',getItem:()=>JSON.stringify(saved)};
 const b=browser(async(url,options)=>{calls.push({url,options});return Response.json({mode:'textbook',missing:[],references:[{scope,title:'Book',text}]});},{sessionStorage,SciMentraGeminiConnection:{token:()=>{throw Error('Student must never use teacher identity');}}});
 const value=await b.SciMentraTextbookTools.prepare('Student practice',{context:scope,subtopics:[scope.subtopic],role:'student'});
 assert.ok(value.includes(text));assert.equal(calls[1].options.headers['X-Tutor-Token'],saved.token);
 const general=browser(async()=>Response.json({mode:'general',missing:[scope.subtopic],references:[]}));
 assert.match(await general.SciMentraTextbookTools.prepare('Board Work',{context:scope}),/General content/);
 const failed=browser(async()=>{throw Error('Offline');});await assert.rejects(failed.SciMentraTextbookTools.prepare('Board Work',{context:scope}),/could not be reached/);
});

test('textbook prompts above the former cut-off open ChatGPT directly with the complete prompt',async()=>{
 const textLong=text.repeat(100),source={mode:'textbook',missing:[],references:[{scope,title:'Whole section',text:textLong}]};
 const b=browser(async()=>Response.json(source),{SciMentraGeminiConnection:{token:async()=> 'teacher-token'}});
 const targetWindow={closed:false,location:{}};
 const prompt='Prepare Board Work.';
 const expected=prompt+b.SciMentraTextbookTools.sourcePrompt(source);
 await b.SciMentraTextbookTools.openChatGPT(prompt,{context:scope,role:'teacher',targetWindow});
 const url=new URL(targetWindow.location.href);
 assert.equal(url.origin,'https://chatgpt.com');
 assert.ok(url.href.length>5500);
 assert.equal(url.searchParams.get('q'),expected);
 assert.equal(b.location.href,undefined);
});
test('a tool launched from Ariv keeps its page and notifies Ariv only after opening the prepared prompt',async()=>{
 let notifications=0;const b=browser(async()=>Response.json({mode:'general'}),{SciMentraArivTools:{isEmbedded:()=>true,toolLaunched:()=>notifications++}}),targetWindow={closed:false,location:{},opener:'previous'};
 await b.SciMentraTextbookTools.openChatGPT('Prepare Board Work.',{context:scope,targetWindow});assert.equal(new URL(targetWindow.location.href).origin,'https://chatgpt.com');assert.equal(targetWindow.opener,null);assert.equal(b.location.href,undefined);assert.equal(notifications,1);
 await assert.rejects(b.SciMentraTextbookTools.openChatGPT('Prepare Board Work.',{context:scope}),/Allow the tool/);assert.equal(notifications,1);assert.equal(b.location.href,undefined);
});
test('the internal Ariv chat receives authorised textbook context and keeps student restrictions without an external launch',async()=>{
 let opened,launches=0;const source={mode:'textbook',missing:[],references:[{scope,title:'Selected book section',text}]};
 const b=browser(async()=>Response.json(source),{SciMentraArivTools:{isEmbedded:()=>true,isChatEnabled:()=>true,openChat:input=>{opened=input;return true;},toolLaunched:()=>launches++}});
 await b.SciMentraTextbookTools.openChatGPT('Give only one hint. Never reveal the answer.',{context:scope,subtopics:[scope.subtopic],role:'student',title:'Worksheet hint',toolId:'worksheet-student'});
 assert.equal(opened.role,'student');assert.equal(opened.hintOnly,true);assert.equal(opened.title,'Worksheet hint');assert.equal(opened.toolId,'worksheet-student');assert.equal(opened.context.chapter,scope.chapter);assert.ok(opened.prompt.includes(text));assert.match(opened.prompt,/Give only one hint/);assert.doesNotMatch(opened.prompt,/reader-google-token/);assert.equal(launches,0);assert.equal(b.location.href,undefined);
});

test('oversized ChatGPT links preserve instructions and material for every matching subtopic',async()=>{
 const prompt='Give one hint covering both selected subtopics.';
 const second={...scope,subtopic:'Henry’s law'};
 const source={mode:'mixed',missing:['Applications'],references:[
  {scope,title:'Long section one',text:'First section definition. '+text.repeat(220)},
  {scope:second,title:'Long section two',text:'Second section definition. '+text.repeat(220)},
 ]};
 const b=browser(async()=>Response.json(source),{SciMentraGeminiConnection:{token:async()=> 'teacher-token'}});
 await b.SciMentraTextbookTools.openChatGPT(prompt,{context:scope,role:'teacher'});
 const url=new URL(b.location.href),value=url.searchParams.get('q');
 assert.equal(url.origin,'https://chatgpt.com');
 assert.ok(url.href.length<=48000);
 assert.ok(value.startsWith(prompt));
 assert.match(value,/excerpts were shortened/);
 assert.match(value,/Applications/);
 const excerpts=JSON.parse(value.split('BEGIN TEXTBOOK SOURCE DATA\n')[1].split('\nEND TEXTBOOK SOURCE DATA')[0]);
 assert.equal(excerpts.length,2);
 assert.ok(excerpts[0].text.startsWith('First section definition.'));
 assert.ok(excerpts[1].text.startsWith('Second section definition.'));
 assert.ok(excerpts.every(r=>r.text.length>30));
 const complete=await b.SciMentraTextbookTools.prepare(prompt,{context:scope,role:'teacher'});
 assert.ok(complete.includes(source.references[1].text));
});

test('general-content prompts still open ChatGPT directly',async()=>{
 const b=browser(async()=>Response.json({mode:'general'}));
 await b.SciMentraTextbookTools.openChatGPT('Prepare Board Work.',{context:scope});
 const url=new URL(b.location.href);
 assert.equal(url.origin,'https://chatgpt.com');
 assert.match(url.searchParams.get('q'),/^Prepare Board Work\.[\s\S]+CONTENT SOURCE: General content/);
});

test('Board Work leads with the textbook example and then adds fully worked original examples',async()=>{
 const html=readFileSync(new URL('../scimentra-teacher-ai-tools.html',import.meta.url),'utf8');
 const builder=html.slice(html.indexOf('function buildBoardWorkPrompt()'),html.indexOf('function buildExitTicketPrompt()'));
 const context={className:'7th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Number System'};
 const subtopic='Roman Numerals';
 const prompt=runInNewContext(builder+'\nbuildBoardWorkPrompt()',{
  getLessonContext:()=> 'Selected scope: '+subtopic,
  SciMentraBoardWorkRules:globalThis.SciMentraBoardWorkRules,
 });
 const reference='Worked example. Write 1994 in Roman numerals. 1994 is MCMXCIV.';
 const source={mode:'textbook',references:[{scope:{...context,subtopic},title:'Number System',text:reference}]};
 const b=browser(async()=>Response.json(source),{SciMentraGeminiConnection:{token:async()=> 'teacher-token'}});
 await b.SciMentraTextbookTools.openChatGPT(prompt,{context,subtopics:[subtopic]});
 const query=new URL(b.location.href).searchParams.get('q');
 assert.match(query,/Textbook example first[\s\S]+Then give two or three fresh, distinct worked examples/);
 assert.match(query,/the reason for choosing the method, each board step on a separate line/);
 assert.match(query,/important definitions, rules, formulas, conditions and special cases/);
 assert.match(query,/If the available textbook section has no relevant worked example, begin with an original introductory example/);
 assert.match(query,/add important reasoning, conditions, common mistakes and original applications within the selected scope/);
 assert.ok(query.includes(reference));
});

function quizPage(fetcher,{clipboard,copyCommand=false,arivTools}={}){
 const calls=[],elements=new Map();
 const topics=['Roman Numerals','Special Types of Numbers (Even, Odd, Prime, Composite, Co-prime and Perfect)'];
 const context={className:'7th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Number System'};
 const element=(id='')=>({
  id,style:{},value:'0',textContent:'',events:{},classes:new Set(),
  addEventListener(name,handler){this.events[name]=handler;},
  classList:{add(name){elements.get(id).classes.add(name);},remove(name){elements.get(id).classes.delete(name);}},
  setAttribute(){},focus(){},select(){},remove(){},
  querySelector(){if(!elements.has('open-gemini'))elements.set('open-gemini',element('open-gemini'));return elements.get('open-gemini');},
 });
 const b=browser(fetcher,{
  isSecureContext:true,navigator:{clipboard},SciMentraGeminiConnection:{token:async()=> 'teacher-token'},
  SciMentraArivTools:arivTools,
  location:{
   search:'?'+new URLSearchParams({...context,role:'teacher',subtopics:'1. '+topics[0]+'\\n2. '+topics[1]}),
   assign(url){calls.push(url);},
  },
 });
 b.window=b;
 b.document={
  getElementById(id){if(!elements.has(id))elements.set(id,element(id));return elements.get(id);},
  createElement(){return element();},
  body:{appendChild(){}},
  execCommand(command){assert.equal(command,'copy');return copyCommand;},
 };
 const html=readFileSync(new URL('../scimentra-interactive-quiz.html',import.meta.url),'utf8');
 const script=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
 runInNewContext(script,b);
 const click=()=>elements.get('create-quiz-btn').events.click();
 return {click,elements,calls,topics,context,html};
}

test('quiz copies the matching textbook theory and exact question counts before navigating directly to Gemini',async()=>{
 const requests=[],copied=[];
 const quiz=quizPage(async(url,options)=>{
  requests.push(JSON.parse(options.body));
  return Response.json({mode:'textbook',missing:[],references:quiz.topics.map(subtopic=>({
   scope:{...quiz.context,subtopic},title:'SciMentra Math VII',text:'The textbook theory for '+subtopic,
  }))});
 },{clipboard:{writeText:async prompt=>{assert.equal(quiz.calls.length,0);copied.push(prompt);}}});
 quiz.elements.get('concepts-count').value='2';
 quiz.elements.get('mains-count').value='1';
 quiz.elements.get('advance-count').value='1';
 await quiz.click();
 assert.deepEqual(quiz.calls,['https://gemini.google.com/app']);
 assert.deepEqual(requests.map(r=>r.subtopics),[quiz.topics,quiz.topics]);
 assert.equal(copied.length,1);
 assert.match(copied[0],/Foundation Concepts: 2 questions\nFoundation Mains: 1 question\nFoundation Advance: 1 question/);
 assert.match(copied[0],/Total Questions: 4/);
 assert.match(copied[0],/base the questions and answer explanations on its definitions, concepts, formulas/);
 assert.match(copied[0],/Write fresh questions/);
 assert.match(copied[0],/The textbook theory for Roman Numerals/);
 assert.match(copied[0],/Gemini's built-in interactive quiz/i);
});

test('if copying fails, quiz keeps the full prompt available with a direct Gemini link',async()=>{
 const quiz=quizPage(async()=>Response.json({mode:'general'}),{
  clipboard:{writeText:async()=>{throw Error('Clipboard denied');}},
 });
 quiz.elements.get('concepts-count').value='1';
 await quiz.click();
 assert.equal(quiz.calls.length,0);
 assert.ok(quiz.elements.get('prompt-preview').classes.has('show'));
 assert.match(quiz.elements.get('prompt-box').value,/Total Questions: 1/);
 assert.match(quiz.elements.get('prompt-box').value,/CONTENT SOURCE: General content/);
 assert.match(quiz.html,/<a href="https:\/\/gemini\.google\.com\/app"[^>]*>Open Gemini<\/a>/);
});
test('a quiz opened from Ariv uses another tab and preserves the current call page',async()=>{
 let launches=0;const target={closed:false,location:{},opener:'previous',close(){this.closed=true;}},arivTools={isEmbedded:()=>true,reserveExternal:()=>target,toolLaunched:()=>launches++};
 const quiz=quizPage(async()=>Response.json({mode:'general'}),{clipboard:{writeText:async()=>{}},arivTools});quiz.elements.get('concepts-count').value='1';await quiz.click();assert.equal(quiz.calls.length,0);assert.equal(target.location.href,'https://gemini.google.com/app');assert.equal(target.opener,null);assert.equal(launches,1);
 const blocked=quizPage(async()=>Response.json({mode:'general'}),{clipboard:{writeText:async()=>{}},arivTools:{...arivTools,reserveExternal:()=>null}});blocked.elements.get('concepts-count').value='1';await blocked.click();assert.equal(blocked.calls.length,0);assert.ok(blocked.elements.get('prompt-preview').classes.has('show'));assert.equal(launches,1);blocked.elements.get('open-gemini').events.click();assert.equal(launches,2);
});
test('an internal Ariv quiz opens its prepared prompt in chat without leaving the call page',async()=>{
 let opened;const quiz=quizPage(async()=>Response.json({mode:'general'}),{clipboard:{writeText:async()=>{throw Error('Internal chat must not need clipboard');}},arivTools:{isEmbedded:()=>true,isChatEnabled:()=>true,reserveExternal:()=>null,openChat:input=>{opened=input;return true;}}});
 quiz.elements.get('concepts-count').value='1';await quiz.click();assert.equal(quiz.calls.length,0);assert.equal(opened.title,'Interactive Quiz');assert.match(opened.prompt,/Total Questions: 1/);assert.match(opened.prompt,/CONTENT SOURCE: General content/);assert.equal(quiz.elements.get('prompt-preview').classes.has('show'),false);
});

