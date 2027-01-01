/* SciMentra: accessible, read-only tool navigation from Ariv.
   Opening a tool never grants access or starts an AI request automatically. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root && root.document) {
    root.SciMentraArivTools = api;
    const script = root.document.currentScript;
    const mode = script && script.dataset.mode;
    if (mode === "menu") api.installMenu(root.document, root);
    if (mode === "entry") api.installEntry(root.document, root);
  }
})(typeof window !== "undefined" ? window : null, function () {
  "use strict";
  const base = "https://scimentra.github.io/";
  const catalog = {
    teacher: [
      ["teacher-mentor","Teacher Mentor","teacher-mentor"],
      ["board-work","Board Work Generator","board-work-generator"],
      ["exit-ticket","Exit Ticket Generator","exit-ticket-generator"],
      ["remedial","Remedial Teaching","remedial-teaching"],
      ["teaching-support","Teaching Support","teaching-support"],
      ["mind-map","Mind Map","mind-map"],
      ["flashcards","Flashcards","flashcards"],
      ["slide-deck","Slide Deck","slide-deck"],
      ["infographic","Infographic","infographic"],
      ["interactive-quiz","Interactive Quiz","interactive-quiz"],
      ["visual-revision-sheet","Visual Revision Sheet","visual-revision-sheet"],
      ["educational-gif","Educational GIF","educational-gif"]
    ],
    student: [
      ["personal-tutor","Personal Tutor","personal-tutor"],
      ["learn-concept","Learn a Concept","learn-a-concept"],
      ["quick-revision","Quick Revision","quick-revision"],
      ["practice-me","Practice Me","practice-me"],
      ["chapter-challenge","Chapter Challenge","chapter-challenge"]
    ],
    worksheet: [
      ["worksheet-teacher","Teacher: Explain and Teaching Support","worksheet-support"],
      ["worksheet-student","Student: Get a Hint","worksheet-support"]
    ]
  };
  const titles = {teacher:"Teacher Tools",student:"Student Tools",worksheet:"Workbook & Worksheet Support"};
  function findTool(role,id) {
    return Object.prototype.hasOwnProperty.call(catalog,role) ?
      catalog[role].find(item => item[0] === id) || null : null;
  }
  function toolUrl(role,id) {
    if (!findTool(role,id)) return null;
    const path = role === "worksheet" ? "scimentra-book-learning-support.html" : "scimentra-teacher-ai-tools.html";
    const entryRole = role === "worksheet" ? (id === "worksheet-teacher" ? "teacher" : "student") : role;
    // Exact published sample scope, including the original printed chapter spelling.
    const url = new URL(path,base);
    const params = {class:"6th Class",board:"IIT & NEET Foundation",subject:"Math IIT",
      chapter:"Inroduction to Algebra",displayChapter:"Introduction to Algebra",
      arivRole:entryRole,arivTool:id};
    Object.entries(params).forEach(([k,v]) => url.searchParams.set(k,v));
    return url.href;
  }
  function categoryFromSpeech(value) {
    const s = String(value || "").toLowerCase().replace(/[’']/g,"").replace(/[-_]/g," ").replace(/\s+/g," ");
    const matches = [];
    if (/\bteachers?\s+(?:ai\s+)?tools?\b|\btools?\s+for\s+teachers?\b/.test(s)) matches.push("teacher");
    if (/\bstudents?\s+(?:ai\s+)?tools?\b|\btools?\s+for\s+students?\b/.test(s)) matches.push("student");
    if (/\bwork\s*book(?:s)?\b|\bwork\s*sheet(?:s)?\b|\bbook learning support\b/.test(s)) matches.push("worksheet");
    return matches.length === 1 ? matches[0] : matches.length > 1 ? "all" : null;
  }
  function el(doc,tag,cls,text) {
    const n=doc.createElement(tag);
    if(cls) n.className=cls;
    if(text) n.textContent=text;
    return n;
  }
  function installMenu(doc,win) {
    const anchor=doc.getElementById("teachingCard");
    if(!anchor || doc.getElementById("sm-ariv-menu")) return;
    const style=el(doc,"style");
    style.textContent =
      ".sm-menu{margin:16px 0;padding:16px;border:1px solid #bdd8d7;border-radius:16px;background:#f5fbfa;color:#173d48}" +
      ".sm-menu h2,.sm-menu h3,.sm-menu p{margin:0 0 8px}.sm-menu button,.sm-menu a{font:inherit}" +
      ".sm-menu-cats,.sm-menu-grid{display:grid;gap:10px;margin-top:10px;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}" +
      ".sm-menu button,.sm-menu a{border:1px solid #9fbfbd;border-radius:10px;background:white;color:#164d54;padding:10px;cursor:pointer;text-align:left;font-weight:650;text-decoration:none}" +
      ".sm-menu button[aria-pressed=true],.sm-menu a:hover,.sm-menu button:hover{background:#087d80;color:white}" +
      ".sm-menu-grid a{display:flex;flex-direction:column;gap:7px;overflow:hidden}.sm-menu-grid img{width:100%;height:88px;object-fit:contain;background:#edf5f4;border-radius:6px}" +
      ".sm-menu small{display:block;line-height:1.45;color:#46636a;font-weight:400}.sm-menu .sm-close{background:transparent;border:0;padding:4px 0;text-decoration:underline}" +
      ".sm-menu [hidden]{display:none!important}.sm-menu a:focus-visible,.sm-menu button:focus-visible{outline:3px solid #0a777b;outline-offset:2px}";
    doc.head.append(style);
    const box=el(doc,"section","sm-menu");box.id="sm-ariv-menu";
    box.setAttribute("aria-label","Explore SciMentra tools");
    const title=el(doc,"h2","","Explore SciMentra tools");box.append(title);
    const cats=el(doc,"div","sm-menu-cats"), panel=el(doc,"div","");panel.hidden=true;
    panel.setAttribute("aria-live","polite");
    let current=null,lastCategoryAt=0,timer=null,buffer="",lastChunk=0,lastSignature="";
    function show(role,spoken=false) {
      if(role!=="all" && !Object.prototype.hasOwnProperty.call(catalog,role)) return;
      current=role;
      if(spoken) lastCategoryAt=Date.now();
      cats.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===role)));
      panel.replaceChildren();panel.hidden=role==="all";
      if(role!=="all") {
        panel.append(el(doc,"h3","",titles[role]));
        panel.append(el(doc,"p","","Choose a tool to open the Class 6 Mathematics sample. For your own chapter, use its textbook or worksheet QR."));
        const grid=el(doc,"div","sm-menu-grid");
        catalog[role].forEach(([id,name,thumb])=>{
          const a=el(doc,"a","");a.href=toolUrl(role,id);a.target="_blank";a.rel="noopener noreferrer";
          const image=el(doc,"img","");image.src=base+"assets/tool-examples/"+thumb+"-01.webp";image.alt="";image.loading="lazy";
          image.onerror=()=>{image.hidden=true;};
          a.append(image,el(doc,"span","",name),el(doc,"small","","Open real tool · sample chapter"));
          grid.append(a);
        });
        panel.append(grid);
        const close=el(doc,"button","sm-close","Close tool list");close.type="button";
        close.onclick=()=>{current=null;panel.hidden=true;cats.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed","false"));};
        panel.append(close);
      }
      if(spoken) box.scrollIntoView({behavior:"smooth",block:"start"});
    }
    Object.entries(titles).forEach(([role,label])=>{
      const b=el(doc,"button","",label);b.type="button";b.dataset.category=role;b.setAttribute("aria-pressed","false");
      b.onclick=()=>show(role);cats.append(b);
    });
    box.append(cats,panel);anchor.before(box);
    function observe(chunk) {
      const now=Date.now(),s=String(chunk||"").trim();if(!s) return;
      if(now-lastChunk>1800) {buffer="";lastSignature="";}
      if(s.startsWith(buffer) && buffer) buffer=s;
      else if(!buffer.endsWith(s)) buffer=(buffer+" "+s).trim().slice(-300);
      lastChunk=now;clearTimeout(timer);
      const role=categoryFromSpeech(buffer);
      if(role && role!==lastSignature) timer=setTimeout(()=>{lastSignature=role;show(role,true);},450);
    }
    return {show,observe,get current(){return current;},recent:()=>Date.now()-lastCategoryAt<5000};
  }
  let menuInstance=null;
  function setupMenu(doc,win) {
    if(!menuInstance) menuInstance=installMenu(doc,win);
  }
  function installEntry(doc,win) {
    const params=new URLSearchParams(win.location.search),id=params.get("arivTool"),role=params.get("arivRole");
    const group=id==="worksheet-teacher"||id==="worksheet-student"?"worksheet":role;
    const item=findTool(group,id);
    const worksheet=win.location.pathname.endsWith("/scimentra-book-learning-support.html");
    const portal=win.location.pathname.endsWith("/scimentra-teacher-ai-tools.html");
    if(!item || !["teacher","student"].includes(role) || (group==="worksheet" ? !worksheet : !portal) ||
      (group==="worksheet" && id!=="worksheet-"+role)) return;
    const roleButton=doc.getElementById("role-"+role+"-btn");
    if(!roleButton) return;
    const gate=doc.getElementById("role-gate");
    if(gate) {
      const note=el(doc,"p","","From Ariv: "+item[1]+" · Class 6 Mathematics sample");
      note.style.cssText="font-weight:700;color:#126568;margin:8px 0";
      (gate.querySelector(".auth-card")||gate).prepend(note);
    }
    function focusRequested() {
      if(worksheet) return true;
      const button=Array.from(doc.querySelectorAll("button[data-tool]")).find(b=>b.dataset.tool===id && b.getClientRects().length && !b.disabled);
      if(!button) return false;
      const card=button.closest(".tool-card")||button;
      card.style.outline="3px solid #087d80";card.style.outlineOffset="3px";
      const label=el(doc,"p","","Selected from Ariv. Use the button below to start this tool.");
      label.style.cssText="font-weight:700;color:#126568";
      card.prepend(label);card.scrollIntoView({behavior:"smooth",block:"center"});
      return true;
    }
    const observer=new MutationObserver(()=>{if(focusRequested()) observer.disconnect();});
    if(!worksheet) observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:["style","hidden","disabled","data-tool"]});
    // Use the same role button and authentication flow as the normal portal.
    // Do not repeat a saved history restoration or start any AI operation.
    if(!win.history.state?.scimentraTools) roleButton.click();
    if(!worksheet && focusRequested()) observer.disconnect();
  }
  return {catalog,titles,findTool,toolUrl,categoryFromSpeech,installEntry,installMenu:setupMenu,
    observe:text=>menuInstance?.observe(text),
    recentCategoryRequest:()=>Boolean(menuInstance?.recent())};
});
