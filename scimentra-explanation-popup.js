/* Shared, closable speech-bubble presentation for one clarification at a time. */
(function(global){
  'use strict';
  function mount(panel,{closeButton,onDismiss,content}){
    panel.classList.add('tm-explanation-popup');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');
    const bubble=document.createElement('div');bubble.className='tm-explanation-bubble';bubble.append(...panel.childNodes);panel.append(bubble);
    if(bubble.querySelector('.tm-video-compose'))panel.classList.add('tm-conversation-popup');
    if(content)content.classList.add('tm-explanation-content');
    let previousFocus=null,destroyed=false,siblings=[];
    const focusable=()=>[...panel.querySelectorAll('button,textarea,input,a,[tabindex="0"]')].filter(n=>!n.disabled&&n.getClientRects().length);
    function restore(){for(const [node,inert,aria] of siblings){node.inert=inert;if(aria===null)node.removeAttribute('aria-hidden');else node.setAttribute('aria-hidden',aria);}siblings=[];}
    function show({focus=true}={}){if(destroyed)return;if(panel.hidden){previousFocus=document.activeElement;siblings=[...panel.parentElement.children].filter(n=>n!==panel).map(n=>[n,n.inert,n.getAttribute('aria-hidden')]);for(const [node] of siblings){node.inert=true;node.setAttribute('aria-hidden','true');}}panel.hidden=false;if(focus)closeButton.focus();}
    function hide(){panel.hidden=true;restore();if(previousFocus?.isConnected)previousFocus.focus();previousFocus=null;}
    function key(event){if(panel.hidden||destroyed)return;if(event.key==='Escape'){event.preventDefault();event.stopImmediatePropagation();onDismiss();}else if(event.key==='Tab'){const nodes=focusable(),first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&(document.activeElement===first||!panel.contains(document.activeElement))){event.preventDefault();last?.focus();}else if(!event.shiftKey&&(document.activeElement===last||!panel.contains(document.activeElement))){event.preventDefault();first?.focus();}}}
    document.addEventListener('keydown',key,true);
    return {show,hide,get visible(){return !panel.hidden;},destroy(){destroyed=true;document.removeEventListener('keydown',key,true);panel.hidden=true;restore();}};
  }
  // Expand the whole lesson overlay so the question board stays with the
  // player. Student boards use page expansion to avoid native browser notices.
  function createFullscreen({root,shell,onChange=()=>{},nativeFullscreen=true}){
    const doc=root.ownerDocument,orientation=global.screen?.orientation;
    let expanded=false,native=false,destroyed=false,serial=0;
    function paint(value){expanded=value;if(root.dataset)root.dataset.playerFullscreen=value?(doc.fullscreenElement===root?'native':'expanded'):'inline';root.classList.toggle('tm-player-expanded',value);shell.classList.toggle('tm-theater',value);onChange({expanded:value,native:doc.fullscreenElement===root});}
    function unlock(){try{orientation?.unlock();}catch(_){}}
    function changed(){if(doc.fullscreenElement===root){native=true;paint(true);}else if(native){native=false;serial++;unlock();paint(false);}}
    doc.addEventListener('fullscreenchange',changed);
    async function enter(){
      if(destroyed||expanded)return;const own=++serial;paint(true);
      try{
        if(!nativeFullscreen||!root.requestFullscreen)return;
        await root.requestFullscreen({navigationUI:'hide'});
        if(destroyed||own!==serial){if(doc.fullscreenElement===root)await doc.exitFullscreen().catch(()=>{});return;}
        native=doc.fullscreenElement===root;
        if(native&&orientation?.lock)try{await orientation.lock('landscape');if(destroyed||own!==serial)unlock();}catch(_){}
      }catch(_){/* Keep the usable expanded player when native fullscreen is unavailable. */}
      if(!destroyed&&own===serial)paint(expanded);
    }
    function exit(){serial++;native=false;unlock();paint(false);if(doc.fullscreenElement===root)return doc.exitFullscreen().catch(()=>{});return Promise.resolve();}
    return {get active(){return expanded;},enter,exit,toggle(){return expanded?exit():enter();},destroy(){destroyed=true;doc.removeEventListener('fullscreenchange',changed);return exit();}};
  }
  const style=document.createElement('style');style.textContent=`
    .tm-overlay .tm-explanation-popup{position:fixed!important;inset:0!important;z-index:100020;display:grid;place-items:center;width:100%!important;height:100%;max-height:none!important;margin:0!important;padding:max(24px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(56px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));border:0!important;border-radius:0!important;background:#071b166b!important;overflow:auto;color:#183e33;box-sizing:border-box}
    .tm-explanation-bubble{position:relative;display:flex;flex-direction:column;gap:12px;min-height:0;width:min(740px,100%);max-height:calc(100dvh - max(24px,env(safe-area-inset-top)) - max(56px,env(safe-area-inset-bottom)));padding:22px;border:7px solid #5ba879;border-radius:46px 42px 40px 48px / 42px 50px 42px 54px;background:#fff;box-shadow:0 16px 55px #071b1640;box-sizing:border-box;text-align:left}
    /* The white overlap joins the curled tail to the outline without a seam. */
    .tm-explanation-bubble::after{content:'';position:absolute;bottom:-46px;right:30px;width:112px;height:62px;pointer-events:none;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 112 62'%3E%3Cpath d='M14 9H63V19.5C69 30 82 41 102 49C63 59 30 47 14 19.5Z' fill='white'/%3E%3Cpath d='M14 19.5C30 47 63 59 102 49C82 41 69 30 63 19.5' fill='none' stroke='%235ba879' stroke-width='7' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") center/100% 100% no-repeat}
    .tm-overlay .tm-explanation-popup .tm-icon{display:inline-flex;flex:0 0 42px;align-items:center;justify-content:center;width:42px;height:42px;min-height:42px;margin:0;padding:10px;border:1px solid #cbd9d1;border-radius:50%;background:#fff;color:#205b44;box-shadow:none}.tm-overlay .tm-explanation-popup .tm-icon svg{display:block;flex:none;width:21px;height:21px;pointer-events:none}.tm-overlay .tm-explanation-popup .tm-video-question-heading>.tm-icon{flex-basis:36px;width:36px;height:36px;min-height:36px;padding:8px;border:0;background:#edf5ef}.tm-overlay .tm-explanation-popup .tm-video-compose textarea{display:block;flex:1;min-width:0;width:100%;margin:0;padding:11px;border:1px solid #bdcfc2;border-radius:10px;background:#fff;color:#183e33;font:16px/1.45 system-ui}
    .tm-explanation-popup .tm-video-question-heading{flex:none;gap:12px;padding-bottom:10px;border-bottom:1px solid #e0e9df}.tm-explanation-popup .tm-video-question-heading>strong{font:700 18px/1.3 system-ui;color:#174e3a}
    .tm-explanation-content{flex:1 1 auto;min-height:0;overflow:auto;overscroll-behavior:contain;font:16px/1.6 system-ui;color:#244f3b;overflow-wrap:anywhere;white-space:normal}.tm-explanation-popup .tm-video-messages{max-height:none;overflow:visible;margin:0}.tm-explanation-popup .tm-video-messages p{margin:0 0 12px;padding:10px 12px;font:16px/1.65 system-ui;white-space:pre-wrap}.tm-explanation-popup .tm-video-messages p:first-child{background:#edf5ef}.tm-explanation-popup .tm-video-messages p:last-child{background:transparent;padding-inline:0;margin-bottom:0}.tm-explanation-popup .tm-video-messages p strong{display:block;margin-bottom:4px;font:650 13px/1.4 system-ui;color:#557561}.tm-transcript-text:empty::before{content:attr(data-placeholder);color:#6b8173}
    .tm-explanation-popup .tm-video-compose{flex:none;margin:0;padding-top:10px;border-top:1px solid #e0e9df}.tm-explanation-popup .tm-video-compose textarea{max-height:110px;resize:none}.tm-explanation-popup .tm-popup-state{margin:0;font:13px/1.5 system-ui;color:#587663}.tm-popup-board{margin-top:12px;border-top:1px solid #dce7dd;padding-top:8px}.tm-popup-board>summary{font:650 14px/1.5 system-ui;cursor:pointer}.tm-popup-board>svg{display:block;width:100%;height:auto;aspect-ratio:16/9;background:#14352a;border:2px solid #e4bf4e;border-radius:10px;margin-top:8px}
    .tm-explanation-popup .tm-student-help-actions{margin:0}.tm-explanation-popup .tm-explanation-content>p{margin-top:0}.tm-explanation-popup .tm-icon[aria-pressed=true]{background:#ae433b;color:white}
    @media(max-width:600px){.tm-explanation-bubble{padding:18px 16px;gap:10px;border-width:6px;border-radius:40px 44px 38px 46px / 38px 42px 38px 46px}.tm-explanation-bubble::after{bottom:-41px;right:20px;width:100px;height:55.36px}.tm-explanation-popup .tm-video-messages p{font-size:15px;line-height:1.6}.tm-explanation-popup .tm-video-question-heading>strong{font-size:17px}.tm-explanation-popup .tm-video-compose{gap:6px}.tm-explanation-popup .tm-video-compose>.tm-icon{width:38px;height:38px;min-height:38px;padding:9px}}
    .tm-conversation-popup .tm-explanation-bubble{height:min(680px,calc(100dvh - max(24px,env(safe-area-inset-top)) - max(56px,env(safe-area-inset-bottom))))}
    .tm-overlay .tm-explanation-popup .tm-video-compose textarea{box-sizing:border-box;height:46px;min-height:46px;max-height:90px;padding:10px;resize:none}
    .tm-player-expanded{padding:0!important;display:block!important;width:100%!important;height:100%!important;overflow:hidden!important;background:#0a2119!important}.tm-player-expanded::backdrop{background:#0a2119}.tm-player-expanded>.tm-panel{overflow:visible!important;max-height:none!important}
    @media(max-height:500px){.tm-overlay .tm-explanation-popup{padding:max(8px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(34px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}.tm-explanation-bubble{width:min(900px,100%);max-height:calc(100dvh - max(8px,env(safe-area-inset-top)) - max(34px,env(safe-area-inset-bottom)));padding:10px 14px;gap:6px;border-width:5px;border-radius:28px}.tm-conversation-popup .tm-explanation-bubble{height:calc(100dvh - max(8px,env(safe-area-inset-top)) - max(34px,env(safe-area-inset-bottom)))}.tm-explanation-bubble::after{bottom:-32px;right:24px;width:80px;height:44.29px}.tm-explanation-popup .tm-video-question-heading{padding-bottom:4px}.tm-explanation-popup .tm-video-question-heading>strong{font-size:16px}.tm-overlay .tm-explanation-popup .tm-video-question-heading>.tm-icon{width:32px;height:32px;min-height:32px;flex-basis:32px}.tm-explanation-popup .tm-video-messages p{font-size:15px;line-height:1.45;margin-bottom:8px;padding:6px 10px}.tm-explanation-popup .tm-video-compose{padding-top:5px;gap:6px}.tm-overlay .tm-explanation-popup .tm-video-compose textarea{height:40px;min-height:40px;padding:8px;font-size:15px}.tm-overlay .tm-explanation-popup .tm-video-compose>.tm-icon{width:38px;height:38px;min-height:38px;flex-basis:38px;padding:9px}.tm-explanation-popup .tm-popup-state{font-size:12px;line-height:1.3}.tm-explanation-content{font-size:15px;line-height:1.45}}
  `;document.head.appendChild(style);
  global.SciMentraExplanationPopup=Object.freeze({mount,createFullscreen});
})(window);
