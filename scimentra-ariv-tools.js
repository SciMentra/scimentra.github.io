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
  const classes = ["6th Class","7th Class","8th Class","9th Class"];
  const subjects = ["Math IIT","Physics IIT & NEET","Chemistry IIT & NEET","Biology NEET"];
  const boardName = "IIT & NEET Foundation";
  const clean = (value,max) => String(value || "").trim().slice(0,max);
  function normalizeScope(input) {
    if(!input || !classes.includes(input.className) || !subjects.includes(input.subject) ||
       input.board !== boardName) return null;
    const chapter=clean(input.chapter,800);
    if(!chapter || /[\u0000-\u001f]/.test(chapter)) return null;
    const source=["tools","worksheet"].includes(input.source)?input.source:"manual";
    return {className:input.className,board:boardName,subject:input.subject,chapter,
      displayChapter:clean(input.displayChapter,500),subtopics:clean(input.subtopics,4000),
      subtopicsFormat:input.subtopicsFormat==="lines"?"lines":"",source};
  }
  function scopeFromLink(value) {
    let url;
    try {url=new URL(String(value || "").trim());} catch(_) {return null;}
    if(url.origin!==base.slice(0,-1) || url.username || url.password) return null;
    const source=url.pathname==="/scimentra-teacher-ai-tools.html"?"tools":
      url.pathname==="/scimentra-book-learning-support.html"?"worksheet":null;
    if(!source) return null;
    const first=(names)=>names.map(k=>url.searchParams.get(k)).find(v=>v&&v.trim())||"";
    // Copy only public chapter scope. Never forward school names, credentials or other URL fields.
    return normalizeScope({className:first(["class","className","c"]),board:first(["board","b"]),
      subject:first(["subject","sub","s"]),chapter:first(["chapter","ch"]),
      displayChapter:first(["displayChapter"]),subtopics:first(["subtopics","subtopic"]),
      subtopicsFormat:first(["subtopicsFormat"]),source});
  }
  function manualScope(className,subject,chapter,subtopics="") {
    chapter=String(chapter||"").trim();
    const displayChapter=chapter;
    // Preserve this known legacy QR key while showing the printed chapter title.
    if(className==="6th Class" && subject==="Math IIT" && chapter==="Introduction to Algebra")
      chapter="Inroduction to Algebra";
    return normalizeScope({className,board:boardName,subject,chapter,displayChapter,
      subtopics,subtopicsFormat:subtopics.trim()?"lines":"",source:"manual"});
  }
  function toolUrl(role,id,input) {
    const scope=normalizeScope(input);
    if(!findTool(role,id) || !scope ||
       (scope.source==="worksheet" && role!=="worksheet") ||
       (scope.source==="tools" && role==="worksheet")) return null;
    const path=role==="worksheet"?"scimentra-book-learning-support.html":"scimentra-teacher-ai-tools.html";
    const entryRole=role==="worksheet"?(id==="worksheet-teacher"?"teacher":"student"):role;
    const url=new URL(path,base);
    const params={class:scope.className,board:scope.board,subject:scope.subject,chapter:scope.chapter,
      displayChapter:scope.displayChapter,subtopics:scope.subtopics,subtopicsFormat:scope.subtopicsFormat,
      arivRole:entryRole,arivTool:id};
    Object.entries(params).forEach(([k,v])=>{if(v) url.searchParams.set(k,v);});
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
      ".sm-menu h2,.sm-menu h3,.sm-menu p{margin:0 0 8px}.sm-menu button,.sm-menu a,.sm-menu input,.sm-menu select,.sm-menu textarea{font:inherit}" +
      ".sm-menu-cats,.sm-menu-grid,.sm-menu-fields{display:grid;gap:10px;margin-top:10px;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}" +
      ".sm-menu button,.sm-menu a{border:1px solid #9fbfbd;border-radius:10px;background:white;color:#164d54;padding:10px;cursor:pointer;text-align:left;font-weight:650;text-decoration:none}" +
      ".sm-menu button[aria-pressed=true],.sm-menu a:hover,.sm-menu button:hover{background:#087d80;color:white}" +
      ".sm-menu-grid a{display:flex;flex-direction:column;gap:7px;overflow:hidden}.sm-menu-grid img{width:100%;height:88px;object-fit:contain;background:#edf5f4;border-radius:6px}" +
      ".sm-menu-context{margin-top:14px;padding:12px;background:#fff;border:1px solid #bdd8d7;border-radius:10px}.sm-menu label{display:grid;gap:5px;font-weight:650}.sm-menu input,.sm-menu select,.sm-menu textarea{width:100%;min-width:0;padding:8px;border:1px solid #91aaa9;border-radius:7px;background:white;color:#173d48}.sm-menu-fields{display:grid;gap:10px;grid-template-columns:repeat(auto-fit,minmax(145px,1fr))}.sm-menu a[aria-disabled=true]{opacity:.75}" +
      ".sm-menu small{display:block;line-height:1.45;color:#46636a;font-weight:400}.sm-menu .sm-close{background:transparent;border:0;padding:4px 0;text-decoration:underline}" +
      ".sm-menu-context{margin-top:14px;padding:12px;background:#fff;border:1px solid #bdd8d7;border-radius:10px}.sm-menu label{display:grid;gap:5px;font-weight:650}" +
      ".sm-menu input,.sm-menu select,.sm-menu textarea{width:100%;min-width:0;padding:8px;border:1px solid #91aaa9;border-radius:7px;background:white;color:#173d48}" +
      ".sm-menu a[aria-disabled=true]{opacity:.75}.sm-menu [hidden]{display:none!important}.sm-menu a:focus-visible,.sm-menu button:focus-visible{outline:3px solid #0a777b;outline-offset:2px}";
    doc.head.append(style);
    const box=el(doc,"section","sm-menu");box.id="sm-ariv-menu";
    box.setAttribute("aria-label","Explore SciMentra tools");
    box.append(el(doc,"h2","","Explore SciMentra tools"));
    const cats=el(doc,"div","sm-menu-cats"), context=el(doc,"div","sm-menu-context"), panel=el(doc,"div","");
    context.hidden=true;panel.hidden=true;panel.setAttribute("aria-live","polite");
    context.append(el(doc,"h3","","Choose your book details"),el(doc,"p","","Open the same chapter tools as the book QR, without scanning it."));
    const fields=el(doc,"div","sm-menu-fields");
    function selectField(label,values) {
      const wrap=el(doc,"label","",label),sel=el(doc,"select");
      const empty=el(doc,"option","","Select "+label.toLowerCase());empty.value="";sel.append(empty);
      values.forEach(v=>{const opt=el(doc,"option","",v);opt.value=v;sel.append(opt);});
      wrap.append(sel);fields.append(wrap);return sel;
    }
    const cls=selectField("Class",classes),sub=selectField("Subject",subjects);
    const chapterLabel=el(doc,"label","","Chapter or worksheet title"),chapter=el(doc,"input");
    chapter.type="text";chapter.maxLength=800;chapter.placeholder="Enter the exact title from the book";
    chapterLabel.append(chapter);fields.append(chapterLabel);context.append(fields);
    const extra=el(doc,"details"),extraTitle=el(doc,"summary","","Optional subheadings or chapter link");
    const subLabel=el(doc,"label","","Subheadings, one per line"),subtopics=el(doc,"textarea");
    subtopics.rows=3;subtopics.maxLength=4000;subLabel.append(subtopics);
    const linkLabel=el(doc,"label","","Or paste an existing SciMentra chapter or worksheet link");
    const link=el(doc,"input");link.type="url";link.placeholder="https://scimentra.github.io/…";link.maxLength=10000;linkLabel.append(link);
    extra.append(extraTitle,subLabel,linkLabel);context.append(extra);
    const message=el(doc,"p","");message.setAttribute("role","status");context.append(message);
    let current=null,lastCategoryAt=0,timer=null,buffer="",lastChunk=0,lastSignature="",links=[];
    function scope() {
      if(link.value.trim()) return scopeFromLink(link.value);
      return manualScope(cls.value,sub.value,chapter.value,subtopics.value);
    }
    function refresh() {
      const chosen=scope();
      let mismatch=false;
      for(const item of links) {
        const href=toolUrl(item.role,item.id,chosen);
        if(href) {item.a.href=href;item.a.removeAttribute("aria-disabled");}
        else {item.a.removeAttribute("href");item.a.setAttribute("aria-disabled","true");}
        if(chosen && !href) mismatch=true;
      }
      message.textContent=link.value.trim()&&!chosen?"Use a valid SciMentra teacher-tool or worksheet link for an IIT & NEET Foundation chapter.":
        mismatch?"For this category, use its matching chapter or worksheet link, or enter book details instead.":
        chosen?"Chapter selected. Choose any tool below.":"Choose the class, subject and exact chapter or worksheet title to enable the links.";
    }
    [cls,sub,chapter,subtopics].forEach(n=>{
      const change=()=>{link.value="";refresh();};n.addEventListener("input",change);n.addEventListener("change",change);
    });
    link.addEventListener("input",refresh);link.addEventListener("change",refresh);
    function show(role,spoken=false) {
      if(role!=="all" && !Object.prototype.hasOwnProperty.call(catalog,role)) return;
      current=role;if(spoken) lastCategoryAt=Date.now();
      cats.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===role)));
      panel.replaceChildren();links=[];panel.hidden=role==="all";context.hidden=role==="all";
      if(role!=="all") {
        panel.append(el(doc,"h3","",titles[role]));
        const grid=el(doc,"div","sm-menu-grid");
        catalog[role].forEach(([id,name,thumb])=>{
          const a=el(doc,"a","");a.target="_blank";a.rel="noopener noreferrer";a.tabIndex=0;
          a.addEventListener("click",event=>{
            if(!a.hasAttribute("href")) {event.preventDefault();context.scrollIntoView?.({block:"center"});message.textContent="Choose the book details above first.";}
          });
          const image=el(doc,"img","");image.src=base+"assets/tool-examples/"+thumb+"-01.webp";image.alt="";image.loading="lazy";
          image.onerror=()=>{image.hidden=true;};
          a.append(image,el(doc,"span","",name),el(doc,"small","","Open live tool for selected chapter"));
          grid.append(a);links.push({role,id,a});
        });
        panel.append(grid);
        const close=el(doc,"button","sm-close","Close tool list");close.type="button";
        close.onclick=()=>{current=null;panel.hidden=true;context.hidden=true;cats.querySelectorAll("button").forEach(b=>b.setAttribute("aria-pressed","false"));};
        panel.append(close);refresh();
      }
      if(spoken) box.scrollIntoView({behavior:"smooth",block:"start"});
    }
    Object.entries(titles).forEach(([role,label])=>{
      const b=el(doc,"button","",label);b.type="button";b.dataset.category=role;b.setAttribute("aria-pressed","false");
      b.onclick=()=>show(role);cats.append(b);
    });
    box.append(cats,context,panel);anchor.before(box);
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
      const note=el(doc,"p","","From Ariv: "+item[1]+" · "+clean(params.get("displayChapter")||params.get("chapter"),500));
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
  return {catalog,titles,classes,subjects,normalizeScope,scopeFromLink,manualScope,findTool,toolUrl,categoryFromSpeech,installEntry,installMenu:setupMenu,
    observe:text=>menuInstance?.observe(text),
    recentCategoryRequest:()=>Boolean(menuInstance?.recent())};
});
