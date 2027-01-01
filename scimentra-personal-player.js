/* Personal Tutor presents a voice classroom with one primary control. */
(function(global){
  'use strict';
  const paths={
    back:'<path d="M19 12H5m7-7-7 7 7 7"/>',
    settings:'<path d="m9 3-1 3-3 1v4l3 1 1 3h4l1-3 3-1V7l-3-1-1-3Z"/><circle cx="11" cy="9" r="2.5"/>',
    play:'<path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    rewind:'<path d="M4 8V3m0 5h5M4.5 8a9 9 0 1 1-.5 7"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="8" font-family="system-ui">10</text>',
    forward:'<path d="M20 8V3m0 5h-5m4.5 0a9 9 0 1 0 .5 7"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="8" font-family="system-ui">10</text>',
    next:'<path d="m6 5 10 7-10 7Z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
    chat:'<path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z"/><path d="M8 8h8m-8 5h5"/>',
    mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
    full:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
    shrink:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
    refresh:'<path d="M20 8V3m0 5h-5m4.5 0a8 8 0 1 0 .4 8"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    previous:'<path d="m18 5-10 7 10 7Z" fill="currentColor" stroke="none"/><path d="M5 5v14"/>',
    example:'<path d="M8 18h8m-7 3h6M8 15a6 6 0 1 1 8 0l-1 2H9Z"/>',
    board:'<path d="M3 3h18v14H3Zm9 14v5m-5 0 5-5 5 5M7 8h10m-10 4h6"/>',
    stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    send:'<path d="m3 3 19 9-19 9 4-9-4-9Zm4 9h15"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>'
  };
  function icon(button,label,shape){
    button.type='button';button.classList.add('tm-icon');button.setAttribute('aria-label',label);button.title=label;
    const key=label+'|'+shape;if(button.dataset.playerIcon===key&&button.querySelector('svg'))return;
    button.dataset.playerIcon=key;button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+paths[shape]+'</svg>';
  }
  function element(tag,className){const node=document.createElement(tag);if(className)node.className=className;return node;}
  function mount(overlay,query,{headings=[]}={}){
    // Keep references while moving nodes. Detached nodes cannot be queried from
    // the overlay until their new parent has been attached.
    const refs=new Map([...overlay.querySelectorAll('[data-tm]')].map(node=>[node.dataset.tm,node]));
    const q=name=>refs.get(name)||query(name);
    const panel=overlay.querySelector('.tm-panel'),header=overlay.querySelector('.tm-header'),title=header.querySelector('strong'),shell=q('shell');
    panel.classList.add('tm-student-panel','tm-classroom');header.className='tm-tutor-header';title.textContent='Personal Tutor';
    title.setAttribute('role','heading');title.setAttribute('aria-level','2');icon(q('close'),'Back to Student AI Learning Tools','back');
    const settings=element('button','tm-tutor-settings-button');icon(settings,'Parent settings','settings');
    header.replaceChildren(q('close'),title,settings);
    const details=q('connectionDetails');details.className='tm-tutor-settings';details.id='tm-parent-settings';details.open=false;details.hidden=false;details.querySelector('summary').hidden=true;
    settings.setAttribute('aria-controls',details.id);settings.setAttribute('aria-expanded','false');
    settings.onclick=()=>{details.open=!details.open;settings.setAttribute('aria-expanded',String(details.open));};
    details.addEventListener('toggle',()=>settings.setAttribute('aria-expanded',String(details.open)));
    const topicPicker=q('topicPicker').closest('.tm-topic');topicPicker.hidden=headings.length===1;details.append(topicPicker);
    const topic=element('h2','tm-tutor-topic');
    const stage=element('div','tm-tutor-stage'),toolbar=element('div','tm-tutor-toolbar'),micStatus=element('span','tm-tutor-mic-status');
    micStatus.setAttribute('role','status');micStatus.setAttribute('aria-label','Microphone status');
    const svg=q('svg'),hint=q('hint'),caption=q('fullcaption');caption.hidden=true;
    stage.append(svg,hint);toolbar.setAttribute('aria-label','Voice classroom controls');toolbar.append(q('play'),micStatus,q('full'));
    shell.className='tm-video-shell tm-student-shell tm-tutor-board';shell.replaceChildren(stage,toolbar);shell.hidden=false;
    const hidden=element('div','tm-tutor-compatibility');hidden.hidden=true;hidden.setAttribute('aria-hidden','true');
    hidden.append(q('workspace'),q('context'),q('greeting'),caption);
    // Old teacher controls remain available to shared controller code but have
    // no visible route into the student classroom, even during a failed start.
    const options=q('saved').closest('details');options.hidden=true;
    const help=element('section'),helpTitle=element('strong'),helpClose=element('button'),helpMessage=element('p'),helpActions=element('div'),helpNotice=element('p'),helpBody=element('div');
    help.hidden=true;helpTitle.textContent='Lesson help';icon(helpClose,'Close lesson help','close');helpActions.append(q('repeat'),q('example'));helpBody.append(helpMessage,helpActions,helpNotice);help.append(helpTitle,helpClose,helpBody);hidden.append(help);
    const rewind=element('button'),forward=element('button'),helpButton=element('button');hidden.append(rewind,forward,helpButton,q('microphone'),q('nexttopic'),q('timeline'));
    helpButton.hidden=true;
    panel.replaceChildren(header,details,topic,shell,q('status'),hidden);
    for(const node of refs.values())if(!panel.contains(node))hidden.append(node);
    const popup=global.SciMentraExplanationPopup.mount(help,{closeButton:helpClose,content:helpBody,onDismiss:()=>helpClose.click()});
    function labeled(button,label,shape){
      icon(button,label,shape);let text=button.querySelector('.tm-tutor-button-label');if(!text){text=element('span','tm-tutor-button-label');button.append(text);}text.textContent=label;
    }
    function update({busy,playing,selected,starting=false,expanded,parentConnected=false,chatListening=false,voicePhase='idle',liveStarted=false}){
      shell.hidden=false;topic.textContent=selected||headings[0]||'Your class';
      if(!liveStarted){hint.hidden=false;hint.textContent='Tap Start class. Speak whenever you have a question.';}
      for(const name of ['prepare','regenerate','cancelPrepare','download','timeline','microphone','nexttopic'])q(name).hidden=true;
      q('play').disabled=busy||(starting&&!playing);labeled(q('play'),playing?'Pause class':starting?'Starting…':liveStarted?'Resume class':'Start class',playing?'pause':'play');
      q('full').disabled=false;icon(q('full'),expanded?'Exit full screen':'Full screen',expanded?'shrink':'full');
      micStatus.textContent=chatListening?(voicePhase==='starting'?'Opening microphone':'Microphone on'):parentConnected?'Microphone ready':'Voice classroom';micStatus.dataset.active=String(chatListening&&voicePhase!=='starting');
      settings.dataset.connected=String(parentConnected);settings.title=parentConnected?'Parent settings · Gemini connected':'Parent settings';settings.setAttribute('aria-expanded',String(details.open));
      q('status').hidden=!q('status').textContent;
    }
    return {options,help,popup,helpButton,helpClose,helpTitle,helpMessage,helpActions,helpNotice,helpBody,rewind,forward,actions:toolbar,update,timeline(){},moveHelp(){},progress(){}};
  }
  const style=document.createElement('style');style.textContent=`
    .tm-overlay .tm-classroom{display:flex;flex-direction:column;gap:14px;width:min(1100px,100%);padding:18px;background:#f0f5f2}
    .tm-classroom [hidden],.tm-tutor-compatibility,.tm-classroom .tm-fullcaption{display:none!important}
    .tm-classroom .tm-tutor-header{display:grid;grid-template-columns:44px 1fr 44px;align-items:center;gap:12px;margin:0}
    .tm-tutor-header>strong{text-align:center;font:700 22px/1.3 system-ui;color:#173f31}
    .tm-classroom .tm-icon{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;border-radius:12px;background:#fff;color:#174e3a;padding:10px;border:1px solid #bdcec4}
    .tm-classroom .tm-icon svg{width:22px;height:22px;flex:none;pointer-events:none}
    .tm-tutor-header .tm-icon{width:44px;border:0;background:#e5eee8}.tm-tutor-settings-button[data-connected=true]{box-shadow:inset 0 -3px #35885e}
    .tm-classroom .tm-tutor-topic{margin:0;font:650 19px/1.4 system-ui;color:#234b38}
    .tm-tutor-settings{padding:0;border:0;margin:0}.tm-tutor-settings[open]{padding:16px;background:#fff;border:1px solid #c6d7cc;border-radius:12px}
    .tm-tutor-settings>summary{display:none!important}.tm-tutor-settings .tm-topic{margin-top:14px}.tm-tutor-settings .tm-topic-label{display:block;font:650 13px system-ui;margin-bottom:7px}
    .tm-tutor-settings .tm-topic-trigger{width:100%;text-align:left}.tm-tutor-settings .tm-topic-menu{max-height:240px;overflow:auto}.tm-tutor-settings .tm-topic-option{display:block;width:100%;text-align:left}
    .tm-tutor-board{position:relative;display:flex;flex-direction:column;min-height:0;overflow:hidden;border:2px solid #d2b75d;border-radius:14px;background:#12382b}
    .tm-tutor-stage{position:relative;aspect-ratio:16/9;min-height:min(48vh,420px)}.tm-tutor-stage>svg{display:block;width:100%;height:100%;position:absolute;inset:0}
    .tm-tutor-stage .tm-hint{position:absolute;inset:45% 16px auto;text-align:center;font:15px/1.5 system-ui;color:#d5e7d9;pointer-events:none}
    .tm-tutor-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:#0d2e22}
    .tm-classroom .tm-tutor-toolbar>[data-tm=play]{min-width:136px;padding:12px 16px;background:#fff9e7;color:#123e2c;font:650 15px system-ui}
    .tm-classroom .tm-tutor-toolbar>[data-tm=full]{background:transparent;color:#e8f2e6;border-color:#63806c}
    .tm-tutor-mic-status{display:flex;align-items:center;gap:7px;color:#c0d4c7;font:12px/1.3 system-ui}.tm-tutor-mic-status::before{content:'';width:7px;height:7px;border-radius:50%;background:#839c8d}.tm-tutor-mic-status[data-active=true]::before{background:#7ce4a5}
    .tm-classroom>.tm-status{margin:0;padding:0;background:none;color:#496554;font:14px/1.5 system-ui}
    .tm-parent-connect{font:14px/1.5 system-ui}.tm-parent-connect p{color:#536d60}.tm-parent-connect label{display:block;margin:10px 0}.tm-parent-connect input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px;font:16px system-ui;border:1px solid #b4c9bd;border-radius:8px}.tm-parent-connect input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#17644f}.tm-parent-connect [data-parent=fields]{max-width:480px}
    .tm-player-expanded .tm-classroom{height:100%;width:100%;padding:0;background:#102d22;gap:0}.tm-player-expanded .tm-tutor-header,.tm-player-expanded .tm-tutor-topic,.tm-player-expanded .tm-tutor-settings,.tm-player-expanded .tm-classroom>.tm-status{display:none}.tm-player-expanded .tm-tutor-board{flex:1;border:0;border-radius:0}.tm-player-expanded .tm-tutor-stage{flex:1;aspect-ratio:auto;min-height:0}
    @media(max-width:600px){.tm-overlay .tm-classroom{padding:12px;gap:12px}.tm-tutor-header>strong{font-size:21px}.tm-classroom .tm-tutor-topic{font-size:18px}.tm-tutor-toolbar{gap:8px;padding:10px}.tm-tutor-mic-status{font-size:11px}.tm-classroom .tm-tutor-toolbar>[data-tm=play]{min-width:120px;padding:11px}.tm-player-expanded .tm-classroom{padding:0;gap:0}}
  `;document.head.appendChild(style);
  global.SciMentraPersonalPlayer=Object.freeze({mount,icon});
})(window);

