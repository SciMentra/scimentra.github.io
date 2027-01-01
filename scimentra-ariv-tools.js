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
    const style=el(doc,'style');style.textContent='.sm-menu{margin:16px 0;padding:16px;border:1px solid #bdd8d7;border-radius:16px;background:#f5fbfa;color:#173d48;text-align:left}.sm-menu h2,.sm-menu p{margin:0 0 10px}.sm-menu-fields,.sm-menu-cats{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.sm-menu label{display:grid;gap:5px;flex:1;min-width:140px;font-weight:650}.sm-menu select{font:inherit;width:100%;min-height:46px;background:white;border:1px solid #91aaa9;border-radius:9px;padding:8px;color:#173d48}.sm-menu button,.sm-menu a{font:inherit;min-height:44px;padding:10px 12px;border:1px solid #9fbfbd;border-radius:10px;background:white;color:#164d54;text-decoration:none;cursor:pointer}.sm-menu button[aria-pressed=true]{background:#087d80;color:white}.sm-menu iframe{display:block;width:100%;height:78vh;min-height:480px;max-height:1000px;border:1px solid #bdd8d7;border-radius:10px;background:white}.sm-menu .sm-live-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:12px 0}.sm-menu [hidden]{display:none!important}.sm-menu :focus-visible{outline:3px solid #0a777b;outline-offset:2px}';doc.head.append(style);
    const box=el(doc,'section','sm-menu');box.id='sm-ariv-menu';box.setAttribute('aria-label','Explore SciMentra tools');
    box.append(el(doc,'h2','','Explore SciMentra tools'));
    const fields=el(doc,'div','sm-menu-fields'),cats=el(doc,'div','sm-menu-cats'),panel=el(doc,'div');
    function selectField(label,values){const wrap=el(doc,'label','',label),sel=el(doc,'select');sel.setAttribute('aria-label',label);const empty=el(doc,'option','','Select '+label.toLowerCase());empty.value='';sel.append(empty);for(const value of values){const opt=el(doc,'option','',value);opt.value=value;sel.append(opt);}wrap.append(sel);fields.append(wrap);return sel;}
    const cls=selectField('Class',classes),sub=selectField('Subject',subjects),chapter=selectField('Chapter',[]);chapter.parentNode.hidden=true;
    const message=el(doc,'p','','Choose a class and subject to explore the live tools.');message.setAttribute('role','status');message.setAttribute('aria-live','polite');
    const head=el(doc,'div','sm-live-head'),heading=el(doc,'strong'),full=el(doc,'a','','Open full page');full.target='_blank';full.rel='noopener noreferrer';head.append(heading,full);
    const frame=el(doc,'iframe');frame.title='SciMentra live tools';frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('allow','microphone; fullscreen');panel.append(head,frame);panel.hidden=true;
    const retry=el(doc,'button','','Retry chapter list');retry.type='button';retry.hidden=true;
    let current=null,rows=[],version=0,lastCategoryAt=0,buffer='',timer,lastChunk=0;
    const catalogCache=new Map();
    function chosen(){const row=rows.find(r=>r.chapter===chapter.value);return row?manualScope(cls.value,sub.value,row.chapter,row.subtopics.join('\n')):null;}
    function paint(){const scope=chosen();if(!scope||!current){panel.hidden=true;return;}const role=current==='all'?'teacher':current,url=toolPageUrl(role,scope);if(!url){panel.hidden=true;return;}heading.textContent=titles[role];full.href=url;if(frame.getAttribute('src')!==url)frame.src=url;panel.hidden=false;message.textContent='Click any tool’s button below and try it yourself. You can change the chapter above.';}
    async function refresh(request={}){
      const own=++version;retry.hidden=true;panel.hidden=true;chapter.parentNode.hidden=true;rows=[];
      if(!cls.value||!sub.value){frame.removeAttribute('src');message.textContent=!cls.value&&!sub.value?'Which class and subject would you like?':!cls.value?'Which class would you like: 6, 7, 8 or 9?':'Which subject would you like: Maths, Physics, Chemistry or Biology?';return {needsSelection:true};}
      message.textContent='Opening the live tools for '+cls.value+' · '+sub.value+'…';
      try{
        const key=cls.value+'|'+sub.value;let data=catalogCache.get(key);
        if(!data){const url=new URL('/tool-catalog','https://scimentra-teacher-mentor.messiahsastry20.workers.dev');url.searchParams.set('className',cls.value);url.searchParams.set('subject',sub.value);const response=await win.fetch(url.href,{credentials:'omit'});data=await response.json();if(!response.ok)throw Error(data.message||'The chapter list could not load.');if(data.className!==cls.value||data.subject!==sub.value||data.board!==boardName||!Array.isArray(data.chapters))throw Error('The chapter list did not match this book.');catalogCache.set(key,data);}
        if(own!==version)return {cancelled:true};
        rows=data.chapters.filter(r=>typeof r.chapter==='string'&&r.chapter.trim()&&r.chapter.length<=800&&Array.isArray(r.subtopics)&&r.subtopics.length&&r.subtopics.every(t=>typeof t==='string'&&t.trim()&&t.length<=240));
        if(!rows.length)throw Error('This book’s chapter list is not available yet. Please try again later.');
        chapter.replaceChildren();for(const row of rows){const option=el(doc,'option','',row.chapter==='Inroduction to Algebra'?'Introduction to Algebra':row.chapter);option.value=row.chapter;chapter.append(option);}
        if(request.chapter){const norm=x=>x.toLowerCase().replace(/[^a-z0-9]/g,'');const row=rows.find(r=>norm(r.chapter)===norm(request.chapter));if(!row)throw Error('That chapter is not in this book’s available list. Choose a chapter on screen.');chapter.value=row.chapter;}else chapter.value=rows[0].chapter;
        chapter.parentNode.hidden=false;paint();return {displayed:true,className:cls.value,subject:sub.value,chapter:chapter.value,role:current||'all',url:full.href};
      }catch(error){if(own!==version)return {cancelled:true};message.textContent=error.message||'The live tools could not load. Please retry.';retry.hidden=false;frame.removeAttribute('src');return {error:message.textContent};}
    }
    function show(role,spoken=false){if(role!=='all'&&!Object.prototype.hasOwnProperty.call(titles,role))return Promise.resolve({error:'Choose Teacher Tools, Student Tools or Worksheet Support.'});current=role;if(spoken){lastCategoryAt=Date.now();box.scrollIntoView?.({behavior:'smooth',block:'start'});}for(const b of cats.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.category===(role==='all'?'teacher':role)));return rows.length?(paint(),Promise.resolve({displayed:true,className:cls.value,subject:sub.value,chapter:chapter.value,role:current,url:full.href})):refresh();}
    async function open(input={}){clearTimeout(timer);const selected=selection(input);if(selected.className)cls.value=selected.className;if(selected.subject)sub.value=selected.subject;current=['teacher','student','worksheet'].includes(input.role)?input.role:'all';lastCategoryAt=Date.now();for(const b of cats.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.category===(current==='all'?'teacher':current)));box.scrollIntoView?.({behavior:'smooth',block:'start'});return refresh(input);}
    for(const [role,title] of Object.entries(titles)){const b=el(doc,'button','',title);b.type='button';b.dataset.category=role;b.setAttribute('aria-pressed','false');b.onclick=()=>show(role);cats.append(b);}
    for(const sel of [cls,sub])sel.addEventListener('change',()=>{current=current||'all';refresh();});chapter.addEventListener('change',paint);retry.onclick=()=>refresh();
    box.append(fields,cats,message,retry,panel);anchor.before(box);
    function observe(chunk){const now=Date.now(),text=String(chunk||'').trim();if(!text)return;if(now-lastChunk>1800)buffer='';buffer=text.startsWith(buffer)&&buffer?text:buffer.endsWith(text)?buffer:(buffer+' '+text).trim().slice(-400);lastChunk=now;clearTimeout(timer);const role=categoryFromSpeech(buffer);if(role&&!current)timer=setTimeout(()=>show(role,true),450);}
    return {show,open,observe,get current(){return current;},recent:()=>Date.now()-lastCategoryAt<5000};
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
