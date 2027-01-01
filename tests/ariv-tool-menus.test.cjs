const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {parseHTML} = require("linkedom");
const root = path.join(__dirname, "..");
const api = require("../scimentra-ariv-tools.js");
require("../scimentra-free-chapters.js");
test("catalogue matches 12 teacher and 5 student tools plus worksheet roles", () => {
  assert.equal(api.catalog.teacher.length,12);
  assert.equal(api.catalog.student.length,5);
  assert.equal(api.catalog.worksheet.length,2);
  for (const [role,items] of Object.entries(api.catalog)) for (const [id,,thumb] of items) {
    assert.ok(fs.existsSync(path.join(root,"assets/tool-examples",thumb+"-01.webp")),id);
    const u=new URL(api.toolUrl(role,id));
    assert.equal(u.origin,"https://scimentra.github.io");
    assert.equal(u.searchParams.get("arivTool"),id);
    assert.equal(u.pathname,role==="worksheet"?"/scimentra-book-learning-support.html":"/scimentra-teacher-ai-tools.html");
    assert.ok(global.SCIMENTRA_FREE_ACCESS.isTeacherChapterFree({
      className:u.searchParams.get("class"),board:u.searchParams.get("board"),
      subject:u.searchParams.get("subject"),chapter:u.searchParams.get("chapter")
    },u));
  }
  assert.equal(api.toolUrl("teacher","unknown"),null);
  assert.equal(api.toolUrl("student","board-work"),null);
  assert.equal(api.toolUrl("__proto__","anything"),null);
});
test("spoken categories do not mistake individual tools for a category", () => {
  assert.equal(api.categoryFromSpeech("Show me the teacher tools"),"teacher");
  assert.equal(api.categoryFromSpeech("What tools for students?"),"student");
  assert.equal(api.categoryFromSpeech("Workbook and worksheet support"),"worksheet");
  assert.equal(api.categoryFromSpeech("Teacher tools and student tools"),"all");
  assert.equal(api.categoryFromSpeech("Tell me about Teacher Mentor"),null);
});
test("category buttons render actual entry links, not just enlarged pictures", () => {
  const {document,window}=parseHTML("<html><head></head><body><section id='teachingCard'></section></body></html>");
  api.installMenu(document,window);
  const box=document.getElementById("sm-ariv-menu");
  assert.ok(box);
  const button=box.querySelector('[data-category="teacher"]');
  button.onclick();
  const links=[...box.querySelectorAll(".sm-menu-grid a")];
  assert.equal(links.length,12);
  assert.ok(links.every(a=>new URL(a.href).pathname.endsWith("/scimentra-teacher-ai-tools.html")));
  box.querySelector('[data-category="student"]').onclick();
  assert.equal(box.querySelectorAll(".sm-menu-grid a").length,5);
  box.querySelector('[data-category="worksheet"]').onclick();
  assert.equal(box.querySelectorAll(".sm-menu-grid a").length,2);
});
test("Ariv and both existing portals load the navigation helper", () => {
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  assert.match(read("ai-mentor/index.html"),/scimentra-ariv-tools\.js[^"]*" data-mode="menu"/);
  assert.match(read("ai-mentor/caller.js"),/SciMentraArivTools\?\.observe\(c\.inputTranscription\.text\)/);
  for (const p of ["scimentra-teacher-ai-tools.html","scimentra-book-learning-support.html"])
    assert.match(read(p),/scimentra-ariv-tools\.js[^"]*" data-mode="entry"/);
});
