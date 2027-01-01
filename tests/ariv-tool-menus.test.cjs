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
    assert.ok(fs.existsSync(path.join(root,"assets/tool-examples",thumb+"-01.webp")));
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
test("spoken categories and live menu require book details",()=>{
  assert.equal(api.categoryFromSpeech("Show me the teacher tools"),"teacher");
  assert.equal(api.categoryFromSpeech("What tools for students?"),"student");
  assert.equal(api.categoryFromSpeech("Workbook and worksheet support"),"worksheet");
  assert.equal(api.categoryFromSpeech("Tell me about Teacher Mentor"),null);
  const {document,window}=parseHTML("<html><head></head><body><section id='teachingCard'></section></body></html>");
  api.installMenu(document,window);
  const box=document.getElementById("sm-ariv-menu");
  box.querySelector('[data-category="teacher"]').onclick();
  assert.equal(box.querySelectorAll(".sm-menu-grid a").length,12);
  assert.ok([...box.querySelectorAll(".sm-menu-grid a")].every(a=>!a.hasAttribute("href")));
  const selects=box.querySelectorAll("select");
  [...selects[0].querySelectorAll("option")].find(o=>o.value==="8th Class").selected=true;
  [...selects[1].querySelectorAll("option")].find(o=>o.value==="Physics IIT & NEET").selected=true;
  const chapter=box.querySelector('input[type="text"]');chapter.value="Units and Dimensions";
  chapter.dispatchEvent(new window.Event("input"));
  assert.ok([...box.querySelectorAll(".sm-menu-grid a")].every(a=>new URL(a.href).searchParams.get("chapter")==="Units and Dimensions"));
  box.querySelector('[data-category="student"]').onclick();
  assert.equal(box.querySelectorAll(".sm-menu-grid a").length,5);
  box.querySelector('[data-category="worksheet"]').onclick();
  assert.equal(box.querySelectorAll(".sm-menu-grid a").length,2);
});
test("existing Ariv and portals retain the shared helper",()=>{
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  assert.match(read("ai-mentor/index.html"),/scimentra-ariv-tools\.js[^"]*" data-mode="menu"/);
  assert.match(read("ai-mentor/caller.js"),/SciMentraArivTools\?\.observe\(c\.inputTranscription\.text\)/);
  for(const p of ["scimentra-teacher-ai-tools.html","scimentra-book-learning-support.html"])
    assert.match(read(p),/scimentra-ariv-tools\.js[^"]*" data-mode="entry"/);
});
