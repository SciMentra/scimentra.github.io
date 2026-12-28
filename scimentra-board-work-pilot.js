/* SciMentra Board Work pilot: only a local workspace; no credentials or model requests. */
(function(global){
  "use strict";
  let current=null;
  function node(tag, cls, value){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    if(value!==undefined)el.textContent=String(value);
    return el;
  }
  function button(text,cls){
    const el=node("button",cls,text);el.type="button";return el;
  }
  function installStyle(){
    if(document.getElementById("sc-board-work-pilot-style"))return;
    const s=node("style");s.id="sc-board-work-pilot-style";
    s.textContent=`
      .scbw-dialog{box-sizing:border-box;width:min(1080px,calc(100vw - 28px));max-height:calc(100dvh - 28px);padding:0;margin:auto;overflow:auto;border:1px solid #d8e6e6;border-radius:21px;background:#f3f8f8;color:#142e43;box-shadow:0 20px 70px #071d3140;font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif;color-scheme:light}
      .scbw-dialog *{box-sizing:border-box}.scbw-dialog [hidden]{display:none!important}.scbw-dialog::backdrop{background:#071d31b8;backdrop-filter:blur(3px)}.scbw-dialog h1,.scbw-dialog h2,.scbw-dialog p{margin:0}.scbw-dialog button{font:inherit;cursor:pointer;letter-spacing:normal;text-transform:none;min-height:44px}
      .scbw-header{background:#fff;padding:15px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;border-bottom:1px solid #d9e5e6}.scbw-brand{font-size:24px;font-weight:800;letter-spacing:-.8px;color:#142e43;line-height:1.1}.scbw-brand span{color:#086b64}.scbw-brand small{display:block;font-size:10px;letter-spacing:1.1px;font-weight:700;color:#526979;margin:5px 0 0}.scbw-header .scbw-close{border:0;background:#eef5f4;border-radius:10px;min-width:44px;color:#142e43;font-size:27px}.scbw-shell{padding:20px}.scbw-eyebrow{font-size:12px;font-weight:800;letter-spacing:1px;color:#086b64;text-transform:uppercase}.scbw-intro h1{font-size:28px;line-height:1.2;margin:3px 0 8px}.scbw-intro p{color:#526979}.scbw-columns{display:grid;grid-template-columns:minmax(235px,300px) minmax(0,1fr);gap:16px;margin-top:18px}.scbw-card{min-width:0;border:1px solid #d9e5e6;border-radius:15px;padding:18px;background:white}.scbw-card h2{font-size:18px;margin-bottom:12px}.scbw-context{border-radius:10px;padding:13px;background:#edf7f5;margin-bottom:14px;overflow-wrap:anywhere}.scbw-context small{display:block;font-size:12px;text-transform:uppercase;font-weight:750;color:#526979}.scbw-context strong,.scbw-context span{display:block;color:#142e43;margin:3px 0}.scbw-context ul{margin:8px 0 0;padding-left:18px}.scbw-context li{margin:3px 0}
      .scbw-notice{background:#fff7e9;border:1px solid #ecd9bf;color:#745019;border-radius:10px;padding:12px;font-size:13px;margin:12px 0}.scbw-note{color:#526979;font-size:13px;margin:8px 0!important}.scbw-action{border:0;display:inline-flex;justify-content:center;align-items:center;padding:11px 14px;border-radius:10px;font-weight:700!important;color:white;background:#086b64;text-align:center;min-width:0}.scbw-action:hover{background:#07544e}.scbw-action:disabled{opacity:.6;cursor:wait}.scbw-action.secondary{border:1px solid #a5c9c4;background:#fff;color:#086b64}.scbw-wide{width:100%;margin-top:8px}.scbw-status{min-height:20px;overflow-wrap:anywhere;color:#086b64;font-size:13px;margin-top:10px!important}.scbw-status.error{color:#b42318}
      .scbw-answer{display:block;width:100%;min-height:300px;resize:vertical;border:1px solid #b6cbcb;border-radius:11px;background:#fff;color:#142e43;padding:13px;font:15px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif;white-space:pre-wrap}.scbw-result{white-space:pre-wrap;overflow-wrap:anywhere;display:none;background:#fff;border:1px solid #d9e5e6;border-radius:11px;padding:17px;font:15px/1.65 system-ui,-apple-system,"Segoe UI",sans-serif}.scbw-result.visible{display:block}.scbw-controls{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.scbw-controls button:disabled{opacity:.5;cursor:not-allowed}.scbw-dialog button:focus-visible,.scbw-dialog textarea:focus-visible{outline:3px solid #d8a942;outline-offset:2px}
      @media(max-width:700px){.scbw-dialog{width:calc(100vw - 16px);max-height:calc(100dvh - 16px)}.scbw-header,.scbw-shell{padding:15px}.scbw-columns{grid-template-columns:1fr}.scbw-card{padding:15px}.scbw-intro h1{font-size:24px}.scbw-answer{min-height:240px}}
      @media print{body.scbw-printing>*:not(.scbw-dialog){display:none!important}body.scbw-printing .scbw-dialog{position:static;display:block;width:100%;max-height:none;border:0;box-shadow:none;overflow:visible;padding:0;margin:0;background:white}body.scbw-printing .scbw-dialog::backdrop{display:none}body.scbw-printing .scbw-header,body.scbw-printing .scbw-intro,body.scbw-printing .scbw-sidebar,body.scbw-printing .scbw-controls,body.scbw-printing .scbw-answer,body.scbw-printing .scbw-note,body.scbw-printing .scbw-status{display:none!important}body.scbw-printing .scbw-columns{display:block}body.scbw-printing .scbw-shell,body.scbw-printing .scbw-card{padding:0;border:0}body.scbw-printing .scbw-result{display:block!important;border:0;padding:0;font-size:12pt}}
    `;document.head.append(s);
  }
  function open({context={},subtopics=[],topic="",displayName="",launch}={}){
    if(typeof launch!=="function")throw Error("Board Work could not load. Refresh and try again.");
    if(current&&current.open){current.focus();return;}
    installStyle();
    const d=node("dialog","scbw-dialog");d.setAttribute("aria-labelledby","scbw-title");current=d;
    const header=node("div","scbw-header"),brand=node("div","scbw-brand","Sci");
    brand.append(node("span","","Mentra"),node("small","","IIT & NEET FOUNDATION"));
    const close=button("×","scbw-close");close.setAttribute("aria-label","Close Board Work");header.append(brand,close);
    const shell=node("div","scbw-shell"),intro=node("div","scbw-intro"),title=node("h1","","AI Board Work");title.id="scbw-title";
    intro.append(node("p","scbw-eyebrow","Teacher AI Tools · Board Work pilot"),title,node("p","",displayName?"Welcome, "+displayName+". Your selected lesson is ready.":"Your selected lesson is ready."));
    const columns=node("div","scbw-columns"),sidebar=node("aside","scbw-card scbw-sidebar"),work=node("section","scbw-card");
    const details=node("div","scbw-context");
    details.append(node("small","","Selected textbook"),node("strong","",[context.className,context.subject].filter(Boolean).join(" · ")),node("span","",context.chapter||"Chapter"));
    if(subtopics.length){const list=node("ul");subtopics.forEach(t=>list.append(node("li","",t)));details.append(list);}else if(topic){details.append(node("span","",topic));}else details.append(node("span","","Whole chapter"));
    const note=node("div","scbw-notice","Your personal ChatGPT account opens in a separate tab. Direct generation inside SciMentra is not connected yet.");
    const external=button("Open ChatGPT in a new tab","scbw-action scbw-wide"),legacy=button("Open ChatGPT as before","scbw-action secondary scbw-wide"),status=node("p","scbw-status");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
    sidebar.append(node("h2","","Lesson details"),details,node("h2","","Your AI account"),note,external,legacy,status);
    const input=node("textarea","scbw-answer");input.placeholder="After ChatGPT prepares your board work, copy the answer and paste it here.";input.setAttribute("aria-label","Paste your ChatGPT board work");
    const result=node("div","scbw-result");result.setAttribute("aria-label","Board work preview");
    const show=button("View board work","scbw-action"),edit=button("Edit pasted answer","scbw-action secondary"),copy=button("Copy","scbw-action secondary"),print=button("Print / Save PDF","scbw-action secondary");
    const controls=node("div","scbw-controls");controls.append(show,edit,copy,print);edit.hidden=true;
    const outputStatus=node("p","scbw-status");outputStatus.setAttribute("role","status");
    work.append(node("h2","","Your teaching workspace"),node("p","scbw-note","Use your own ChatGPT account and bring the response back here manually. SciMentra does not read your chat history."),input,result,controls,outputStatus);
    columns.append(sidebar,work);shell.append(intro,columns);d.append(header,shell);document.body.append(d);
    function setStatus(message,error=false){status.textContent=message;status.classList.toggle("error",error);}
    function updateControls(){const ready=Boolean(input.value.trim());show.disabled=!ready;copy.disabled=!ready;print.disabled=!ready;}
    function render(){if(!input.value.trim())return;result.textContent=input.value;result.classList.add("visible");input.hidden=true;show.hidden=true;edit.hidden=false;updateControls();}
    input.addEventListener("input",updateControls);show.addEventListener("click",render);
    edit.addEventListener("click",()=>{result.classList.remove("visible");input.hidden=false;show.hidden=false;edit.hidden=true;input.focus();});
    copy.addEventListener("click",async()=>{try{await global.navigator.clipboard.writeText(input.value);outputStatus.textContent="Board work copied.";}catch(_){outputStatus.textContent="Clipboard unavailable. Select and copy the board work manually.";}});
    print.addEventListener("click",()=>{render();const cleanup=()=>document.body.classList.remove("scbw-printing");document.body.classList.add("scbw-printing");global.addEventListener("afterprint",cleanup,{once:true});try{global.print();}finally{cleanup();}});
    let opening=false;
    async function go(newTab){
      if(opening)return;let target=null;
      if(newTab){
        target=global.open("about:blank","_blank");
        if(!target){setStatus("Pop-up blocked. Use Open ChatGPT as before.",true);return;}
        try{target.opener=null;}catch(_){}
      }
      opening=true;external.disabled=true;legacy.disabled=true;setStatus("Preparing your selected textbook and Board Work prompt…");
      try{await launch(target);if(target)setStatus("ChatGPT opened. Return to this tab and paste the answer when ready.");}
      catch(error){try{target?.close();}catch(_){}if(!error?.cancelled)setStatus(error?.message||"Could not open ChatGPT. Please try again.",true);else setStatus("Textbook connection cancelled.");}
      finally{opening=false;external.disabled=false;legacy.disabled=false;}
    }
    external.addEventListener("click",()=>go(true));legacy.addEventListener("click",()=>go(false));
    close.addEventListener("click",()=>d.close());
    d.addEventListener("close",()=>{document.body.classList.remove("scbw-printing");d.remove();if(current===d)current=null;});
    updateControls();
    try{d.showModal();}catch(error){d.remove();current=null;throw error;}
  }
  global.SciMentraBoardWorkPilot=Object.freeze({open});
})(window);
