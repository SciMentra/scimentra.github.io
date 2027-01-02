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
    return matches.length === 1 ? matches[0] : matches.length > 1 || /\b(?:ai\s+)?tools?\b/.test(s) ? "all" : null;
  }
  function el(doc,tag,cls,text) {
    const n=doc.createElement(tag);
    if(cls) n.className=cls;
    if(text) n.textContent=text;
    return n;
  }
  function selection(input={}) {
    const n=Number(input.classNumber||String(input.className||'').match(/[6-9]/)?.[0]);
    const subject=({math:'Math IIT',maths:'Math IIT',mathematics:'Math IIT','math iit':'Math IIT',physics:'Physics IIT & NEET','physics iit & neet':'Physics IIT & NEET',chemistry:'Chemistry IIT & NEET','chemistry iit & neet':'Chemistry IIT & NEET',bio:'Biology NEET',biology:'Biology NEET','biology neet':'Biology NEET'})[String(input.subject||'').trim().toLowerCase()];
    return {className:classes.includes(n+'th Class')?n+'th Class':'',subject:subjects.includes(subject)?subject:''};
  }
  function toolPageUrl(role,input) {
    const scope=normalizeScope(input);if(!scope||!Object.prototype.hasOwnProperty.call(titles,role))return null;
    const url=new URL(role==='worksheet'?'scimentra-book-learning-support.html':'scimentra-teacher-ai-tools.html',base);
    const params={class:scope.className,board:scope.board,subject:scope.subject,chapter:scope.chapter,displayChapter:scope.displayChapter,subtopics:scope.subtopics,subtopicsFormat:scope.subtopicsFormat,arivRole:role==='student'?'student':'teacher',arivBrowse:'1'};
    for(const [key,value] of Object.entries(params))if(value)url.searchParams.set(key,value);
    return url.href;
  }
  function installMenu(doc,win) {
    const anchor=doc.getElementById('teachingCard');if(!anchor||doc.getElementById('sm-ariv-menu'))return;
    const style=el(doc,'style');style.textContent='.sm-menu{margin:14px 0;text-align:center}.sm-menu[hidden]{display:none!important}.sm-menu a{display:inline-flex;align-items:center;justify-content:center;min-height:48px;padding:12px 20px;background:#087b75;border:0;border-radius:12px;color:white;font:inherit;font-weight:700;text-decoration:none}.sm-menu [role=status]{margin:8px 0}.sm-menu a:focus-visible{outline:3px solid #143d57;outline-offset:3px}';doc.head.append(style);
    const box=el(doc,'section','sm-menu');box.id='sm-ariv-menu';box.hidden=true;box.setAttribute('aria-label','Requested SciMentra tools');
    const message=el(doc,'p');message.setAttribute('role','status');const link=el(doc,'a');link.target='_blank';link.rel='noopener noreferrer';link.hidden=true;box.append(message,link);anchor.before(box);
    let current=null,version=0,lastCategoryAt=0;const catalogCache=new Map();
    function parentName(){if(!/^ariv-voice-[a-f0-9]{16,64}$/.test(win.name||'')){const bytes=new Uint8Array(12);win.crypto.getRandomValues(bytes);win.name='ariv-voice-'+Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');}return win.name;}
    async function open(input={}){
      const own=++version,selected=selection(input),role=input.role;
      if(!Object.prototype.hasOwnProperty.call(titles,role))return {needsCategory:true,error:'Ask whether the caller wants Teacher Tools, Student Tools or Workbook/Worksheet Support first.'};
      if(!selected.className||!selected.subject)return {needsSelection:true,error:'Ask only for the missing class or subject.'};
      current=role;lastCategoryAt=Date.now();box.hidden=false;link.hidden=true;message.textContent='Opening '+titles[role]+'…';
      try{
        const key=selected.className+'|'+selected.subject;let data=catalogCache.get(key);
        if(!data){const endpoint=new URL('/tool-catalog','https://scimentra-teacher-mentor.messiahsastry20.workers.dev');endpoint.searchParams.set('className',selected.className);endpoint.searchParams.set('subject',selected.subject);const response=await win.fetch(endpoint.href,{credentials:'omit'});data=await response.json();if(!response.ok)throw Error(data.message||'The chapter list could not load.');if(data.className!==selected.className||data.subject!==selected.subject||data.board!==boardName||!Array.isArray(data.chapters))throw Error('The chapter list did not match this book.');catalogCache.set(key,data);}
        if(own!==version)return {cancelled:true};
        const rows=data.chapters.filter(r=>typeof r.chapter==='string'&&r.chapter.trim()&&Array.isArray(r.subtopics)&&r.subtopics.length&&r.subtopics.every(t=>typeof t==='string'&&t.trim()&&t.length<=240));
        const norm=x=>String(x).toLowerCase().replace(/inroduction/g,'introduction').replace(/[^a-z0-9]/g,'');const row=input.chapter?rows.find(r=>norm(r.chapter)===norm(input.chapter)):rows[0];if(!row)throw Error('The requested chapter is not available for this book. Ask the caller to choose an available chapter.');
        const scope=manualScope(selected.className,selected.subject,row.chapter,row.subtopics.join('\n')),url=new URL(toolPageUrl(role,scope));url.searchParams.set('arivReturnWindow',parentName());
        link.href=url.href;link.textContent='Open '+titles[role];link.hidden=false;message.textContent='';box.scrollIntoView?.({behavior:'smooth',block:'center'});return {displayed:true,requiresTap:true,role,className:selected.className,subject:selected.subject,chapter:row.chapter,message:'The live '+titles[role]+' button is ready. Ask the caller to tap it. Return to Ariv on the tool page returns to this conversation.'};
      }catch(error){if(own!==version)return {cancelled:true};message.textContent=error.message||'The tools page could not open. Please ask Ariv to try again.';return {error:message.textContent};}
    }
    link.addEventListener('click',()=>{win.dispatchEvent(new win.CustomEvent('ariv-tools-opening'));});
    return {open,show:role=>open({role}),observe(){},get current(){return current;},recent:()=>Date.now()-lastCategoryAt<5000};
  }
  let menuInstance=null,menuDocument=null;
  function setupMenu(doc,win) {
    if(!menuInstance||menuDocument!==doc){menuInstance=installMenu(doc,win);menuDocument=doc;}
    return menuInstance;
  }
  function installEntry(doc,win) {
    const params=new URLSearchParams(win.location.search),id=params.get("arivTool"),role=params.get("arivRole");
    const group=(params.get("arivBrowse")==="1"&&win.location.pathname.endsWith("/scimentra-book-learning-support.html"))||id==="worksheet-teacher"||id==="worksheet-student"?"worksheet":role;
    const browsing=params.get("arivBrowse")==="1";
    const item=findTool(group,id);
    const worksheet=win.location.pathname.endsWith("/scimentra-book-learning-support.html");
    const portal=win.location.pathname.endsWith("/scimentra-teacher-ai-tools.html");
    if((!item&&!browsing) || !["teacher","student"].includes(role) || (group==="worksheet" ? !worksheet : !portal) ||
      (group==="worksheet" && !browsing && id!=="worksheet-"+role)) return;
    const returnWindow=params.get('arivReturnWindow');
    if(/^ariv-voice-[a-f0-9]{16,64}$/.test(returnWindow||'')&&!doc.getElementById('sm-ariv-return')){
      const bar=el(doc,'div');bar.id='sm-ariv-return';bar.style.cssText='position:sticky;top:0;z-index:100000;padding:10px;background:#12344b;text-align:left';
      const back=el(doc,'button','','Return to Ariv');back.type='button';back.style.cssText='font:inherit;font-weight:700;min-height:44px;border:1px solid #c7d9dc;border-radius:10px;background:white;color:#12344b;padding:10px 16px';
      back.onclick=()=>{if(win.name===returnWindow){win.history.back();return;}win.close();};bar.append(back);doc.body.prepend(bar);
    }
    const roleButton=doc.getElementById("role-"+role+"-btn");
    if(!roleButton) return;
    const gate=doc.getElementById("role-gate");
    if(gate) {
      const note=el(doc,"p","","From Ariv: "+(item?item[1]:"Live "+(worksheet?"Worksheet Support":titles[role]))+" · "+clean(params.get("displayChapter")||params.get("chapter"),500));
      note.style.cssText="font-weight:700;color:#126568;margin:8px 0";
      (gate.querySelector(".auth-card")||gate).prepend(note);
    }
    function focusRequested() {
      if(worksheet||browsing) return true;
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
    if(!worksheet&&!browsing) observer.observe(doc.body,{subtree:true,childList:true,attributes:true,attributeFilter:["style","hidden","disabled","data-tool"]});
    // Use the same role button and authentication flow as the normal portal.
    // Do not repeat a saved history restoration or start any AI operation.
    if(!win.history.state?.scimentraTools) roleButton.click();
    if(!worksheet && focusRequested()) observer.disconnect();
  }
  return {catalog,titles,classes,subjects,selection,toolPageUrl,normalizeScope,scopeFromLink,manualScope,findTool,toolUrl,categoryFromSpeech,installEntry,installMenu:setupMenu,
    open:input=>menuInstance?.open(input)||Promise.resolve({error:"The live tools panel is unavailable."}),
    isBrowsing:()=>Boolean(menuInstance?.current),
    observe:text=>menuInstance?.observe(text),
    recentCategoryRequest:()=>Boolean(menuInstance?.recent())};
});
