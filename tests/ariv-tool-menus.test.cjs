const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseHTML} = require("linkedom");
const root = path.join(__dirname,"..");
const api = require("../scimentra-ariv-tools.js");
require("../scimentra-free-chapters.js");
const scope=api.manualScope("8th Class","Physics IIT & NEET","Units and Dimensions");
test("all tool links use the selected chapter, not a fixed sample",()=>{
  assert.equal(api.catalog.teacher.length,12);
  assert.equal(api.catalog.student.length,5);
  assert.equal(api.catalog.worksheet.length,2);
  for(const [role,items] of Object.entries(api.catalog)) for(const [id,,thumb] of items) {
    assert.ok(thumb);
    assert.equal(api.toolUrl(role,id),null);
    const u=new URL(api.toolUrl(role,id,scope));
    assert.equal(u.origin,"https://scimentra.github.io");
    assert.equal(u.searchParams.get("class"),"8th Class");
    assert.equal(u.searchParams.get("subject"),"Physics IIT & NEET");
    assert.equal(u.searchParams.get("chapter"),"Units and Dimensions");
    assert.equal(u.searchParams.get("arivTool"),id);
    assert.equal(u.pathname,role==="worksheet"?"/scimentra-book-learning-support.html":"/scimentra-teacher-ai-tools.html");
  }
  assert.equal(api.toolUrl("teacher","unknown",scope),null);
  assert.equal(api.toolUrl("student","board-work",scope),null);
  assert.equal(api.toolUrl("__proto__","anything",scope),null);
});
test("original chapter links preserve exact QR scope, without personal fields",()=>{
  const source="https://scimentra.github.io/scimentra-book-learning-support.html?class=7th+Class&board=IIT+%26+NEET+Foundation&subject=Chemistry+IIT+%26+NEET&chapter=States+of+Matter&displayChapter=States+of+Matter&subtopics=Elements%0ACompounds&subtopicsFormat=lines&school=private";
  const parsed=api.scopeFromLink(source);
  assert.equal(parsed.source,"worksheet");
  const u=new URL(api.toolUrl("worksheet","worksheet-student",parsed));
  assert.equal(u.searchParams.get("subtopics"),"Elements\nCompounds");
  assert.equal(u.searchParams.get("subtopicsFormat"),"lines");
  assert.equal(u.searchParams.has("school"),false);
  assert.equal(api.toolUrl("teacher","board-work",parsed),null);
  assert.equal(api.scopeFromLink(source.replace("scimentra.github.io","example.com")),null);
  assert.equal(api.scopeFromLink("https://scimentra.github.io/other.html"),null);
});
test("legacy sample key remains compatible without forcing a sample",()=>{
  const s=api.manualScope("6th Class","Math IIT","Introduction to Algebra");
  assert.equal(s.chapter,"Inroduction to Algebra");
  assert.ok(global.SCIMENTRA_FREE_ACCESS.isTeacherChapterFree(s));
  assert.equal(api.manualScope("6th Class","Math IIT",""),null);
  assert.equal(api.manualScope("99th Class","Math IIT","Chapter"),null);
});
function menuFixture(fetcher){
 const {document,window}=parseHTML("<html><head></head><body><section id='teachingCard'></section></body></html>");
 window.location={origin:'https://scimentra.github.io'};window.history={state:null,pushState(state){this.state=state;},back(){this.state=null;window.dispatchEvent(new window.Event('popstate'));}};
 let timer;window.setTimeout=fn=>{timer=fn;return 1;};window.clearTimeout=()=>{timer=null;};
 const proto=Object.getPrototypeOf(document.createElement('select'));
 Object.defineProperty(proto,'value',{configurable:true,get(){return [...this.querySelectorAll('option')].find(x=>x.hasAttribute('selected'))?.value||this.querySelector('option')?.value||'';},set(v){for(const option of this.querySelectorAll('option')){option.removeAttribute('selected');if(option.value===v)option.setAttribute('selected','');}}});
 const calls=[];window.fetch=async(url,options)=>{calls.push({url,options});return fetcher?fetcher(url):Response.json({className:'8th Class',board:'IIT & NEET Foundation',subject:'Physics IIT & NEET',chapters:[{chapter:'Units and Dimensions',subtopics:['Units','Dimensions']},{chapter:'Motion (Assimilation 1)',subtopics:['Distance','Speed']}]});};
 const ui=api.installMenu(document,window);return {document,window,ui,calls,box:document.getElementById('sm-ariv-menu'),timeout:()=>timer?.()};
}
test('only a requested category shows one live-page button; no form or embedded preview appears',async()=>{
 const f=menuFixture();assert.equal(f.box.hidden,true);assert.equal(f.box.querySelectorAll('select,input,iframe').length,0);
 assert.equal((await f.ui.open({classNumber:8,subject:'Physics'})).needsCategory,true);assert.equal(f.calls.length,0);assert.equal(f.box.hidden,true);
 assert.equal((await f.ui.open({role:'teacher'})).needsSelection,true);assert.equal(f.calls.length,0);
 const result=await f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});assert.equal(result.displayed,true);assert.equal(result.requiresTap,true);
 const link=f.box.querySelector('a'),url=new URL(link.href);assert.equal(link.textContent,'Open Teacher Tools');assert.equal(link.target,'_blank');assert.match(link.rel,/noopener/);assert.equal(url.searchParams.get('chapter'),'Units and Dimensions');assert.equal(url.searchParams.get('subtopics'),'Units\nDimensions');assert.match(url.searchParams.get('arivReturnWindow'),/^ariv-voice-[a-f0-9]+$/);assert.equal(f.box.querySelectorAll('select,input,iframe').length,0);
 await f.ui.open({role:'student',classNumber:8,subject:'Physics'});assert.equal(new URL(link.href).searchParams.get('arivRole'),'student');await f.ui.open({role:'worksheet',classNumber:8,subject:'Physics'});assert.equal(new URL(link.href).pathname,'/scimentra-book-learning-support.html');assert.equal(f.calls.length,1);
});
test('tools open in the same Ariv screen with a floating return control and browser Back',async()=>{
 const f=menuFixture();let requested=0,views=[];f.window.addEventListener('ariv-tools-requested',()=>requested++);f.window.addEventListener('ariv-tools-view',e=>views.push(e.detail.open));
 await f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});assert.equal(requested,1);assert.equal(f.document.querySelector('iframe'),null);
 f.box.querySelector('a').click();const workspace=f.document.getElementById('sm-ariv-workspace'),frame=workspace.querySelector('iframe'),url=new URL(frame.src);
 assert.equal(workspace.hidden,false);assert.equal(f.ui.visible,true);assert.equal(url.origin,'https://scimentra.github.io');assert.equal(url.searchParams.get('arivEmbedded'),'1');assert.equal(url.searchParams.get('arivParentOrigin'),f.window.location.origin);assert.match(url.searchParams.get('arivChannel'),/^[a-f0-9]{24}$/);assert.deepEqual(views,[true]);
 workspace.querySelector('button').onclick();assert.equal(workspace.hidden,true);assert.equal(f.ui.visible,false);assert.deepEqual(views,[true,false]);assert.equal(frame.src,url.href);
 f.box.querySelector('a').click();assert.equal(frame.src,url.href);f.window.history.back();assert.equal(workspace.hidden,true);
});
test('only the requested tool frame can signal readiness, a launch or a return',async()=>{
 const f=menuFixture();let openings=0;f.window.addEventListener('ariv-tools-opening',()=>openings++);await f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});f.box.querySelector('a').click();
 const workspace=f.document.getElementById('sm-ariv-workspace'),frame=workspace.querySelector('iframe'),channel=new URL(frame.src).searchParams.get('arivChannel'),source={};Object.defineProperty(frame,'contentWindow',{value:source});
 const message=(type,override={})=>{const event=new f.window.Event('message');Object.assign(event,{origin:'https://scimentra.github.io',source,data:{type,channel},...override});f.window.dispatchEvent(event);};
 message('ariv-tools-return',{origin:'https://elsewhere.test'});message('ariv-tools-return',{source:{}});message('ariv-tools-return',{data:{type:'ariv-tools-return',channel:'wrong'}});assert.equal(workspace.hidden,false);
 f.timeout();assert.equal(workspace.querySelector('.sm-ariv-fallback').hidden,false);message('ariv-tools-ready');assert.equal(workspace.querySelector('.sm-ariv-fallback').hidden,true);
 message('ariv-tool-launched');assert.equal(openings,1);assert.equal(workspace.hidden,true);
});
test('the green control is never displayed together with the system call window',async()=>{
 const f=menuFixture();let outside=true;const old=f.window.SciMentraArivCallWindow;f.window.SciMentraArivCallWindow={isFloating:()=>outside};
 try{
  await f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});f.box.querySelector('a').click();const button=f.document.querySelector('.sm-ariv-float');assert.equal(button.hidden,true);
  outside=false;f.window.dispatchEvent(new f.window.CustomEvent('ariv-voice-state',{detail:{connected:true,muted:false}}));assert.equal(button.hidden,false);assert.equal(f.ui.visible,true);
  outside=true;f.window.dispatchEvent(new f.window.CustomEvent('ariv-voice-state',{detail:{connected:true,muted:false}}));assert.equal(button.hidden,true);assert.equal(f.ui.visible,true);
 }finally{f.window.SciMentraArivCallWindow=old;}
});
test('unavailable or unlisted chapters never produce a live-page link',async()=>{
 const f=menuFixture(()=>Response.json({message:'Chapter list unavailable'},{status:503}));const result=await f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});assert.match(result.error,/unavailable/);assert.equal(f.box.querySelector('a').hidden,true);
 const other=menuFixture();assert.match((await other.ui.open({role:'teacher',classNumber:8,subject:'Physics',chapter:'Invented chapter'})).error,/not available/);assert.equal(other.box.querySelector('a').hidden,true);
});
test('a changed request cannot show a stale book',async()=>{
 let release;const f=menuFixture(url=>new URL(url).searchParams.get('subject').startsWith('Physics')?new Promise(r=>{release=r}):Promise.resolve(Response.json({className:'8th Class',subject:'Biology NEET',board:'IIT & NEET Foundation',chapters:[{chapter:'Living World',subtopics:['Cells']}]})));
 const old=f.ui.open({role:'teacher',classNumber:8,subject:'Physics'});await f.ui.open({role:'teacher',classNumber:8,subject:'Biology'});release(Response.json({className:'8th Class',subject:'Physics IIT & NEET',board:'IIT & NEET Foundation',chapters:[{chapter:'Units',subtopics:['Metre']}]}));await old;assert.equal(new URL(f.box.querySelector('a').href).searchParams.get('subject'),'Biology NEET');
});
test("existing Ariv and portals retain the shared helper",()=>{
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  assert.match(read("ai-mentor/index.html"),/scimentra-ariv-tools\.js[^"]*" data-mode="menu"/);
  assert.match(read("ai-mentor/caller.js"),/SciMentraArivTools\?\.observe\(c\.inputTranscription\.text\)/);
  for(const p of ["scimentra-teacher-ai-tools.html","scimentra-book-learning-support.html"])
    assert.match(read(p),/scimentra-ariv-tools\.js[^"]*" data-mode="entry"/);
});

test('browse URLs retain normal role gates and never auto-start a tool',()=>{
 for(const role of ['teacher','student','worksheet']){const u=new URL(api.toolPageUrl(role,scope));assert.equal(u.searchParams.has('arivTool'),false);assert.equal(u.searchParams.get('arivBrowse'),'1');}
 assert.equal(api.toolPageUrl('__proto__',scope),null);
 const {document,window}=parseHTML("<html><body><div id='role-gate'></div><button id='role-teacher-btn'></button><button id='role-student-btn'></button></body></html>");
 window.location={pathname:'/scimentra-book-learning-support.html',search:new URL(api.toolPageUrl('worksheet',scope)).search};window.history={state:null};let roles=0;document.getElementById('role-teacher-btn').click=()=>roles++;
 const previous=global.MutationObserver;global.MutationObserver=class{observe(){}disconnect(){}};try{api.installEntry(document,window);assert.equal(roles,1);}finally{global.MutationObserver=previous;}
});

test('Return to Ariv closes only the tools tab or uses Back in a same-tab browser',()=>{
 const {document,window}=parseHTML("<html><body><div id='role-gate'></div><button id='role-teacher-btn'></button></body></html>");let closes=0,backs=0;const target='ariv-voice-0123456789abcdef';window.location={pathname:'/scimentra-teacher-ai-tools.html',search:new URL(api.toolPageUrl('teacher',scope)).search+'&arivReturnWindow='+target};window.name='';window.close=()=>closes++;window.history={state:null,back:()=>backs++};document.getElementById('role-teacher-btn').click=()=>{};
 const previous=global.MutationObserver;global.MutationObserver=class{observe(){}disconnect(){}};try{api.installEntry(document,window);const button=document.querySelector('#sm-ariv-return button');assert.equal(button.textContent,'Return to Ariv');button.onclick();assert.equal(closes,1);assert.equal(backs,0);window.name=target;button.onclick();assert.equal(backs,1);}finally{global.MutationObserver=previous;}
});
test('embedded portals keep normal role access and send only channel-bound UI messages',()=>{
 const {document,window}=parseHTML("<html><head></head><body><button id='role-teacher-btn'></button></body></html>"),messages=[],opened={location:{},opener:'previous'},channel='0123456789abcdef01234567';
 window.location={pathname:'/scimentra-teacher-ai-tools.html',search:new URL(api.toolPageUrl('teacher',scope)).search+'&arivEmbedded=1&arivParentOrigin=https%3A%2F%2Fscimentra.github.io&arivChannel='+channel};window.history={state:null};window.parent={postMessage:(message,origin)=>messages.push({message,origin})};window.open=()=>opened;let roles=0;document.getElementById('role-teacher-btn').click=()=>roles++;
 const previous=global.MutationObserver;global.MutationObserver=class{observe(){}disconnect(){}};try{
  api.installEntry(document,window);assert.equal(roles,1);assert.equal(api.isEmbedded(),true);assert.equal(document.getElementById('sm-ariv-return'),null);assert.deepEqual(messages[0],{message:{type:'ariv-tools-ready',channel},origin:'https://scimentra.github.io'});
  assert.equal(api.reserveExternal(),opened);assert.equal(opened.opener,null);api.toolLaunched();assert.equal(messages[1].message.type,'ariv-call-window-request');assert.equal(messages[2].message.type,'ariv-tool-launched');assert.deepEqual(Object.keys(messages[2].message).sort(),['channel','type']);window.open=()=>null;assert.equal(api.reserveExternal(),null);
 }finally{global.MutationObserver=previous;}
});
