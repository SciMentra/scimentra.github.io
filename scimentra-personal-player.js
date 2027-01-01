/* Personal Tutor presents a voice classroom with one primary control. */
(function(global){
  'use strict';
  const playerScript=document.currentScript?.src||'';
  const robotAsset=playerScript?new URL(playerScript.includes('/teacher-mentor-v2/')?'../assets/scimentra-mentor-robot.webp':'assets/scimentra-mentor-robot.webp',playerScript).href:'assets/scimentra-mentor-robot.webp';
  const paths={
    back:'<path d="M19 12H5m7-7-7 7 7 7"/>',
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
    overlay.classList.add('tm-student-overlay');
    panel.classList.add('tm-student-panel','tm-classroom');header.className='tm-tutor-header';title.textContent='Personal Tutor';
    title.setAttribute('role','heading');title.setAttribute('aria-level','2');icon(q('close'),'Back to Student AI Learning Tools','back');
    // Match Ariv's brand treatment, while keeping this a distinct tutor page.
    const brand=element('div','tm-tutor-brand'),brandIcon=element('span','tm-tutor-brand-icon');
    const brandText=element('div','tm-tutor-brand-text'),subtitle=element('span','tm-tutor-brand-subtitle');
    brandIcon.setAttribute('aria-hidden','true');
    const robot=element('img','tm-tutor-brand-robot');robot.src=robotAsset;robot.alt='';brandIcon.append(robot);
    subtitle.textContent='SciMentra IIT & NEET Foundation';brandText.append(title,subtitle);
    brand.append(brandIcon,brandText);header.replaceChildren(brand,q('close'));
    const footer=element('footer','tm-tutor-footer');footer.textContent='Every Step Forward Counts · SciMentra';
    const details=q('connectionDetails');details.className='tm-video-connection tm-parent-connection';details.id='tm-parent-connection';details.open=true;details.hidden=false;details.querySelector('summary').hidden=false;
    let wasConnected=null;
    // Keep the selector in the classroom, not inside the collapsible parent form.
    const topicPicker=q('topicPicker').closest('.tm-topic');topicPicker.hidden=false;
    const topic=element('h2','tm-tutor-topic');
    const stage=element('div','tm-tutor-stage'),toolbar=element('div','tm-tutor-toolbar'),micStatus=element('span','tm-tutor-mic-status');
    const voiceBadge=element('div','tm-tutor-voice-badge'),micOrb=element('span','tm-tutor-mic-orb');
    micOrb.setAttribute('aria-hidden','true');micOrb.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths.mic+'</svg>';
    voiceBadge.append(micOrb,micStatus);
    micStatus.setAttribute('role','status');micStatus.setAttribute('aria-label','Microphone status');
    const svg=q('svg'),hint=q('hint'),caption=q('fullcaption');caption.hidden=true;
    stage.append(svg,hint);toolbar.setAttribute('aria-label','Voice classroom controls');toolbar.append(voiceBadge,q('play'),q('cancelPrepare'),q('full'));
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
    panel.replaceChildren(header,details,topicPicker,topic,shell,q('status'),footer,hidden);
    for(const node of refs.values())if(!panel.contains(node))hidden.append(node);
    const popup=global.SciMentraExplanationPopup.mount(help,{closeButton:helpClose,content:helpBody,onDismiss:()=>helpClose.click()});
    function labeled(button,label,shape){
      icon(button,label,shape);let text=button.querySelector('.tm-tutor-button-label');if(!text){text=element('span','tm-tutor-button-label');button.append(text);}text.textContent=label;
    }
    function update({busy,playing,selected,starting=false,expanded,parentConnected=false,chatListening=false,voicePhase='idle',liveStarted=false}){
      shell.hidden=false;topic.textContent=selected||headings[0]||'Your class';
      if(!liveStarted){hint.hidden=false;hint.textContent='Tap Start class. Speak whenever you have a question.';}
      for(const name of ['prepare','regenerate','download','timeline','microphone','nexttopic'])q(name).hidden=true;
      q('cancelPrepare').hidden=!busy;
      q('play').disabled=busy||(starting&&!playing);labeled(q('play'),playing?'Pause class':starting?'Starting…':liveStarted?'Resume class':'Start class',playing?'pause':'play');
      q('cancelPrepare').textContent='Cancel preparation';q('full').disabled=false;icon(q('full'),expanded?'Exit full screen':'Full screen',expanded?'shrink':'full');
      micStatus.textContent=chatListening?(voicePhase==='starting'?'Opening microphone':'Microphone on'):parentConnected?'Microphone ready':'Voice classroom';micStatus.dataset.active=String(chatListening&&voicePhase!=='starting');voiceBadge.dataset.active=micStatus.dataset.active;
      details.dataset.connected=String(parentConnected);if(wasConnected!==parentConnected){details.open=!parentConnected;wasConnected=parentConnected;}
      q('status').hidden=!q('status').textContent;
    }
    return {options,help,popup,helpButton,helpClose,helpTitle,helpMessage,helpActions,helpNotice,helpBody,rewind,forward,actions:toolbar,update,timeline(){},moveHelp(){},progress(){}};
  }
  const style=document.createElement('style');style.textContent=`
    .tm-overlay .tm-classroom{display:flex;flex-direction:column;gap:14px;width:min(1040px,100%);padding:20px;background:#f2f6f7}
    .tm-overlay.tm-student-overlay{padding:0;background:#f2f6f7}
    .tm-overlay.tm-student-overlay .tm-classroom{width:100%;height:100%;min-height:0;overflow:auto;padding:0;border-radius:0}
    .tm-classroom>.tm-parent-connection,.tm-classroom>.tm-topic,.tm-classroom>.tm-tutor-topic,.tm-classroom>.tm-student-shell,.tm-classroom>.tm-status{width:min(calc(100% - 32px),1000px);margin-inline:auto;flex-shrink:0}
    .tm-classroom [hidden],.tm-tutor-compatibility,.tm-classroom .tm-fullcaption{display:none!important}
    .tm-overlay.tm-student-overlay{background:#f2f6f7}
    /* The hosting page styles every header with a blue gradient. Do not inherit it in the student player. */
    .tm-classroom>.tm-tutor-header{position:relative;display:flex;justify-content:center;align-items:center;gap:12px;margin:0;flex:none;background:#12344b!important;padding:14px 58px!important;border:0!important;border-radius:0!important;box-shadow:none!important;color:#fff!important}
    .tm-tutor-brand{display:flex;align-items:center;gap:12px;min-width:0;text-align:left}
    .tm-tutor-brand-icon{display:grid;place-items:center;flex:none;width:50px;height:50px;border-radius:50%;background:#e4f6ea;overflow:hidden}
    .tm-tutor-brand-icon img{display:block;width:46px;height:46px;object-fit:contain}
    .tm-tutor-brand-text{min-width:0}
    .tm-tutor-brand-text strong{display:block;text-align:left;font:750 24px/1.25 system-ui;color:#fff;letter-spacing:-.4px}
    .tm-tutor-brand-subtitle{display:block;font:650 15px/1.35 system-ui;color:#d1e4e9}
    .tm-classroom>.tm-tutor-footer{margin-top:auto;flex:none;padding:12px 16px;text-align:center;background:#12344b!important;color:#d1e4e9!important;font:600 13px/1.4 system-ui;border:0;border-radius:0;box-shadow:none}
    .tm-classroom .tm-icon{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:44px;border-radius:12px;background:#fff;color:#174e3a;padding:10px;border:1px solid #bdcec4}
    .tm-classroom .tm-icon svg{width:22px;height:22px;flex:none;pointer-events:none}
    .tm-classroom .tm-tutor-header .tm-icon{position:absolute;right:clamp(10px,3vw,32px);top:50%;transform:translateY(-50%);width:42px;min-height:42px;border:1px solid #527184;background:#23495d;color:#fff}
    .tm-classroom .tm-tutor-topic{margin:0 auto;font:650 19px/1.4 system-ui;color:#12344b}
    .tm-parent-connection{border:0;padding:0;background:transparent}.tm-parent-connection>summary{display:flex;align-items:center;gap:7px;min-height:32px;font:600 13px system-ui;color:#3b6651;cursor:pointer}
    .tm-classroom>.tm-topic{margin:0 auto;padding:14px 16px;border:1px solid #dbe6e8;border-radius:16px;background:#fff;box-shadow:0 5px 15px #12344b0a}
    .tm-classroom .tm-topic-label{display:block;font:650 14px system-ui;color:#12344b;margin-bottom:7px}
    .tm-classroom .tm-topic-trigger{width:100%;text-align:left;border-color:#b8dcd3;color:#12344b}
    .tm-classroom .tm-topic-menu{max-height:240px;overflow:auto;border-color:#b8dcd3}
    .tm-classroom .tm-topic-option{display:block;width:100%;text-align:left}
    .tm-classroom .tm-topic-option[aria-selected=true]{background:#e0f2ed;color:#126568}
    .tm-player-expanded .tm-classroom>.tm-topic{display:none}
    .tm-tutor-board{position:relative;display:flex;flex-direction:column;min-height:0;overflow:hidden;border:3px solid #e4bf4e;border-radius:13px;background:#14352a}
    .tm-tutor-stage{position:relative;aspect-ratio:16/9;min-height:min(48vh,420px)}.tm-tutor-stage>svg{display:block;width:100%;height:100%;position:absolute;inset:0}
    .tm-tutor-stage .tm-hint{position:absolute;inset:45% 16px auto;text-align:center;font:15px/1.5 system-ui;color:#d5e7d9;pointer-events:none}
    /* Ariv's calm voice surface: pale card, teal microphone and clear status.
       The chalkboard remains the teaching surface, not a video or chat panel. */
    .tm-tutor-toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px;background:#f6fbf9;border-top:1px solid #b8dcd3}
    .tm-tutor-voice-badge{display:flex;align-items:center;gap:10px;min-width:0}
    .tm-tutor-mic-orb{display:grid;place-items:center;flex:none;width:42px;height:42px;border:1px solid #b8dcd3;border-radius:50%;background:#dcefe9;color:#087b75}
    .tm-tutor-mic-orb svg{width:23px;height:23px}
    .tm-tutor-voice-badge[data-active=true] .tm-tutor-mic-orb{box-shadow:0 0 0 4px #087b751a}
    .tm-classroom .tm-tutor-toolbar>[data-tm=play]{min-width:136px;padding:12px 16px;background:#087b75;color:#fff;border-color:#087b75;border-radius:14px;font:650 15px system-ui}
    .tm-classroom .tm-tutor-toolbar>[data-tm=play]:hover{background:#066963}
    .tm-classroom .tm-tutor-toolbar>[data-tm=full]{background:#fff;color:#126568;border-color:#c9dfdd}
    .tm-tutor-mic-status{color:#12344b;font:600 13px/1.3 system-ui}
    .tm-classroom>.tm-status{margin:0 auto;padding:0;background:none;color:#496554;font:14px/1.5 system-ui}
    .tm-parent-connect{font:14px/1.5 system-ui}.tm-parent-connect p{color:#536d60}.tm-parent-connect label{display:block;margin:10px 0}.tm-parent-connect input:not([type=checkbox]){display:block;width:100%;box-sizing:border-box;margin-top:5px;padding:10px;font:16px system-ui;border:1px solid #b4c9bd;border-radius:8px}.tm-parent-connect input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#17644f}.tm-parent-connect [data-parent=fields]{max-width:480px}
    .tm-player-expanded .tm-classroom{height:100%;width:100%;padding:0;background:#102e24;gap:0}.tm-player-expanded .tm-tutor-header,.tm-player-expanded .tm-tutor-topic,.tm-player-expanded .tm-parent-connection,.tm-player-expanded .tm-classroom>.tm-status,.tm-player-expanded .tm-classroom>.tm-tutor-footer{display:none}.tm-player-expanded .tm-tutor-board{flex:1;width:100%;margin:0;border:0;border-radius:0}.tm-player-expanded .tm-tutor-stage{flex:1;aspect-ratio:auto;min-height:0}
    @media(max-width:600px){.tm-overlay .tm-classroom{padding:12px;gap:12px}.tm-overlay.tm-student-overlay .tm-classroom{padding:0}.tm-tutor-brand-icon{width:38px;height:38px}.tm-tutor-brand-icon img{width:35px;height:35px}.tm-tutor-brand-text strong{font-size:21px}.tm-tutor-brand-subtitle{font-size:12px}.tm-tutor-brand{gap:9px}.tm-classroom .tm-tutor-topic{font-size:18px}.tm-tutor-toolbar{gap:8px;padding:10px}.tm-tutor-mic-status{font-size:12px}.tm-tutor-mic-orb{width:34px;height:34px}.tm-tutor-mic-orb svg{width:19px;height:19px}.tm-classroom .tm-tutor-toolbar>[data-tm=play]{min-width:100px;padding:10px;gap:5px}.tm-classroom .tm-tutor-toolbar>[data-tm=play] svg{width:18px;height:18px}.tm-classroom>.tm-topic{padding:12px}.tm-player-expanded .tm-classroom{padding:0;gap:0}}
  `;document.head.appendChild(style);
  global.SciMentraPersonalPlayer=Object.freeze({mount,icon});
})(window);

