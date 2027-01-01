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
 const proto=Object.getPrototypeOf(document.createElement('select'));
 Object.defineProperty(proto,'value',{configurable:true,get(){return [...this.querySelectorAll('option')].find(x=>x.hasAttribute('selected'))?.value||this.querySelector('option')?.value||'';},set(v){for(const option of this.querySelectorAll('option')){option.removeAttribute('selected');if(option.value===v)option.setAttribute('selected','');}}});
 const calls=[];window.fetch=async(url,options)=>{calls.push({url,options});return fetcher?fetcher(url):Response.json({className:'8th Class',board:'IIT & NEET Foundation',subject:'Physics IIT & NEET',chapters:[{chapter:'Units and Dimensions',subtopics:['Units','Dimensions']},{chapter:'Motion (Assimilation 1)',subtopics:['Distance','Speed']}]});};
 const ui=api.installMenu(document,window);return {document,window,ui,calls,box:document.getElementById('sm-ariv-menu')};
}
test('class and subject open actual live tools with exact published chapter settings',async()=>{
 assert.equal(api.categoryFromSpeech('Show me the teacher tools'),'teacher');assert.equal(api.categoryFromSpeech('What tools do you have?'),'all');
 const f=menuFixture(),result=await f.ui.open({classNumber:8,subject:'Physics'});
 assert.equal(result.displayed,true);assert.equal(f.calls.length,1);assert.equal(f.calls[0].options.credentials,'omit');
 const frame=f.box.querySelector('iframe'),url=new URL(frame.src);assert.equal(url.pathname,'/scimentra-teacher-ai-tools.html');assert.equal(url.searchParams.get('class'),'8th Class');assert.equal(url.searchParams.get('subject'),'Physics IIT & NEET');assert.equal(url.searchParams.get('chapter'),'Units and Dimensions');assert.equal(url.searchParams.get('subtopics'),'Units\nDimensions');assert.equal(url.searchParams.get('arivBrowse'),'1');assert.equal(url.searchParams.get('arivRole'),'teacher');
 assert.match(f.box.textContent,/Click any tool’s button below and try it yourself/);assert.equal(f.box.querySelectorAll('img').length,0);assert.equal(f.box.querySelectorAll('input[type=text]').length,0);
 await f.ui.show('student');assert.equal(new URL(frame.src).searchParams.get('arivRole'),'student');
 await f.ui.show('worksheet');assert.equal(new URL(frame.src).pathname,'/scimentra-book-learning-support.html');assert.equal(f.calls.length,1);
 const chapter=f.box.querySelector('[aria-label=Chapter]');chapter.value='Motion (Assimilation 1)';chapter.dispatchEvent(new f.window.Event('change'));assert.equal(new URL(frame.src).searchParams.get('chapter'),'Motion (Assimilation 1)');assert.equal(new URL(frame.src).searchParams.get('subtopics'),'Distance\nSpeed');
});
test('unknown class or subject waits for that selection without a random example or API call',async()=>{
 const f=menuFixture();let result=await f.ui.open({});assert.equal(result.needsSelection,true);assert.equal(f.calls.length,0);assert.match(f.box.textContent,/Which class and subject/);
 result=await f.ui.open({classNumber:8});assert.equal(result.needsSelection,true);assert.match(f.box.textContent,/Which subject/);assert.equal(f.calls.length,0);
});
test('chapter lookup failures show retry and cannot open an invented chapter',async()=>{
 const f=menuFixture(()=>Response.json({message:'Chapter list unavailable'},{status:503}));const result=await f.ui.open({classNumber:8,subject:'Physics'});assert.match(result.error,/unavailable/);assert.equal(f.box.querySelector('iframe').hasAttribute('src'),false);
});
test('a changed book ignores an older chapter lookup arriving later',async()=>{
 let release;const f=menuFixture(url=>new URL(url).searchParams.get('subject').startsWith('Physics')?new Promise(r=>{release=r}):Promise.resolve(Response.json({className:'8th Class',subject:'Biology NEET',board:'IIT & NEET Foundation',chapters:[{chapter:'Living World',subtopics:['Cells']}]})));
 const old=f.ui.open({classNumber:8,subject:'Physics'});await f.ui.open({classNumber:8,subject:'Biology'});release(Response.json({className:'8th Class',subject:'Physics IIT & NEET',board:'IIT & NEET Foundation',chapters:[{chapter:'Units',subtopics:['Metre']}]}));await old;assert.equal(new URL(f.box.querySelector('iframe').src).searchParams.get('subject'),'Biology NEET');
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
