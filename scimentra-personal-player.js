/* Personal Tutor uses the same player chrome as the saved Teacher Mentor. */
(function(global){
  'use strict';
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
  function mount(overlay,q){
    const panel=overlay.querySelector('.tm-panel'),header=overlay.querySelector('.tm-header'),greeting=q('greeting'),title=header.querySelector('strong'),shell=q('shell');
    panel.classList.add('tm-video-panel','tm-student-panel');header.className='tm-video-header';title.className='tm-video-name';title.setAttribute('role','heading');title.setAttribute('aria-level','2');
    const balance=element('span');balance.setAttribute('aria-hidden','true');header.replaceChildren(q('close'),title,balance);header.after(greeting);greeting.className='tm-video-greeting';icon(q('close'),'Back to Student AI Learning Tools','back');
    q('connectionDetails').className='tm-video-connection';overlay.querySelector('.tm-topic-label').textContent='Subtopic';q('language').closest('.tm-settings').classList.add('tm-student-settings');q('language').closest('label').firstChild.textContent='Explanation language ';q('language').setAttribute('aria-label','Explanation language');q('language').closest('label').querySelector('.sm-trigger').setAttribute('aria-label','Explanation language');
    const card=element('section','tm-video-card'),info=element('div','tm-video-card-info'),cardTitle=element('strong'),note=element('p'),creation=element('div','tm-video-creation');
    const ring=element('div','tm-parent-progress');ring.hidden=true;ring.setAttribute('role','progressbar');ring.setAttribute('aria-label','Class preparation progress');ring.innerHTML='<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="33" fill="none" stroke="#e2ebe4" stroke-width="6"/><circle data-ring cx="40" cy="40" r="33" fill="none" stroke="#45996c" stroke-width="6" stroke-linecap="round" stroke-dasharray="207.35" transform="rotate(-90 40 40)"/></svg><span>0%</span>';
    function progress(value){ring.hidden=value===null;if(value!==null){const n=Math.max(0,Math.min(100,value));ring.querySelector('span').textContent=n+'%';ring.setAttribute('aria-valuenow',String(n));ring.querySelector('[data-ring]').style.strokeDashoffset=207.35*(1-n/100);}}
    info.append(cardTitle,note);card.append(info,ring,creation);shell.before(card);creation.append(q('prepare'),q('regenerate'),q('cancelPrepare'),q('download'));q('prepare').classList.add('tm-create');
    const hidden=element('div');hidden.hidden=true;hidden.setAttribute('aria-hidden','true');
    hidden.append(q('fsplay').parentElement,q('pause'),q('caption'),q('position'),q('clock'),q('seekHelp'));panel.append(hidden);
    const stage=element('div','tm-video-stage'),toolbar=element('div','tm-video-toolbar'),buttons=element('div','tm-video-buttons'),elapsed=element('span'),duration=element('span');
    toolbar.setAttribute('aria-label','Class playback controls');stage.append(q('svg'),q('hint'),q('fullcaption'));q('timeline').className='tm-video-timeline';q('timeline').replaceChildren(elapsed,q('seek'),duration);
    const rewind=element('button'),forward=element('button'),helpButton=element('button');
    icon(rewind,'Back 10 seconds','rewind');icon(forward,'Forward 10 seconds','forward');icon(helpButton,'Lesson help','chat');helpButton.setAttribute('aria-expanded','false');
    buttons.append(rewind,q('play'),forward,q('nexttopic'),helpButton,q('microphone'),q('full'));toolbar.append(q('timeline'),buttons);shell.classList.remove('tm-board');shell.classList.add('tm-video-shell','tm-student-shell');shell.replaceChildren(stage,toolbar);
    const help=element('section','tm-video-question'),helpHeader=element('div','tm-video-question-heading'),helpTitle=element('strong'),helpClose=element('button'),helpMessage=element('p'),helpActions=element('div','tm-student-help-actions'),helpHome=element('div');
    help.hidden=true;help.setAttribute('aria-label','Lesson help');helpTitle.textContent='Lesson help';icon(helpClose,'Close lesson help','close');helpHeader.append(helpTitle,helpClose);
    helpMessage.textContent='Live questions and voice chat are not available yet. Replay the current explanation or open a worked example below.';helpActions.append(q('repeat'),q('example'));const helpBody=element('div','tm-explanation-content'),helpNotice=element('p','tm-popup-state');helpNotice.textContent='Live voice questions need a student-enabled voice connection.';helpBody.append(helpMessage,helpActions,helpNotice);help.append(helpHeader,helpBody);shell.after(help,helpHome);
    const popup=global.SciMentraExplanationPopup.mount(help,{closeButton:helpClose,content:helpBody,onDismiss:()=>helpClose.click()});
    const options=q('saved').closest('details');options.className='tm-video-saved tm-student-options';options.querySelector('summary').textContent='Lesson options';options.querySelector('p').textContent='Move between steps, show the board, or stop the lesson.';
    const secondary=element('div','tm-student-secondary');secondary.append(q('previous'),q('next'),q('preview'),q('stop'),q('resume'));options.append(secondary);
    for(const row of overlay.querySelectorAll('.tm-controls'))row.hidden=true;
    function moveHelp(){if(help.parentElement!==overlay)overlay.append(help);help.classList.remove('tm-video-floating-question');}
    function timeline(at,total,exact){elapsed.textContent=global.SciMentraLessonPlayer.clock(at);duration.textContent=(exact?'':'~')+global.SciMentraLessonPlayer.clock(total);}
    function update({ready,busy,playing,selected,emptyNote,voiceEnabled,expanded,explanation,starting=false,voiceReady=false,chatListening=false,parentConnected=false,liveTeaching=false,liveStarted=false}){
      helpMessage.textContent=explanation||'Choose a subtopic to see its explanation here.';shell.hidden=!ready;card.classList.toggle('is-ready',ready);cardTitle.textContent=selected||'Choose a subtopic';note.textContent=busy?'Preparing your lesson…':ready?(parentConnected?'Saved in the parent account · Male teacher voice':'Prepared lesson · '+(voiceEnabled?'Device voice on':'Visual playback')):selected?emptyNote:'Choose a subtopic to begin.';
      q('prepare').hidden=liveTeaching&&liveStarted;q('prepare').textContent=starting?'Starting live class…':'Start live class';q('prepare').setAttribute('aria-label',q('prepare').textContent);q('download').hidden=!ready;icon(q('download'),'Download lesson notes','download');icon(q('regenerate'),'Prepare lesson again','refresh');
      q('play').disabled=!ready||busy;icon(q('play'),playing?'Pause class':'Play class',playing?'pause':'play');
      rewind.disabled=forward.disabled=helpButton.disabled=!ready||busy;q('full').disabled=!ready||busy;
      icon(q('nexttopic'),'Next subtopic','next');icon(q('full'),expanded?'Exit full screen':'Full screen',expanded?'shrink':'full');
      q('microphone').disabled=!voiceReady||busy;icon(q('microphone'),chatListening?'End voice chat':'Ask by voice',chatListening?'stop':'mic');q('microphone').setAttribute('aria-pressed',String(chatListening));q('microphone').title=voiceReady?'Ask by voice':'Connect the parent AI account to ask by voice';icon(helpButton,voiceReady?'Ask a question':'Lesson help','chat');
      for(const [name,label,shape] of [['repeat','Explain again','refresh'],['example','Go to worked example','example'],['previous','Previous step','previous'],['next','Next step','next'],['preview','Show on board','board'],['stop','Stop class','stop'],['resume','Return to lesson','play']])icon(q(name),label,shape);
      q('repeat').disabled=q('example').disabled=!ready||busy;helpButton.setAttribute('aria-expanded',String(!help.hidden));
      q('timeline').hidden=rewind.hidden=forward.hidden=liveTeaching;
      for(const name of ['previous','next','preview'])q(name).hidden=liveTeaching;
      if(liveTeaching){
        q('resume').hidden=true;
        note.textContent=playing?'Talk naturally. Your tutor will listen and write as you learn.':'Start a conversation about this subtopic.';
        q('regenerate').hidden=!liveStarted;q('download').hidden=!liveStarted;
        icon(q('regenerate'),'Restart live class','refresh');icon(q('play'),playing?'Pause live class':liveStarted?'Resume live class':'Start live class',playing?'pause':'play');
        icon(q('microphone'),chatListening?'Pause microphone':'Start voice teaching',chatListening?'stop':'mic');
        icon(helpButton,'Type an answer or question','chat');
        icon(q('example'),'Ask for another example','example');
      }
      q('status').hidden=!q('status').textContent;moveHelp(expanded);
    }
    return {options,help,popup,helpButton,helpClose,helpTitle,helpMessage,helpActions,helpNotice,helpBody,rewind,forward,update,timeline,moveHelp,progress};
  }
  const style=document.createElement('style');style.textContent=`
    .tm-live-compose{display:flex;align-items:center;gap:8px;padding:0 8px 8px}.tm-live-compose[hidden]{display:none!important}.tm-live-compose textarea{flex:1;min-width:0;margin:0;max-height:96px;resize:vertical}.tm-live-compose button{flex:none}.tm-student-shell .tm-video-timeline[hidden]{display:none!important}
    .tm-parent-progress{position:relative;flex:none;width:70px;height:70px}.tm-parent-progress svg{width:100%;height:100%}.tm-parent-progress>span{position:absolute;inset:0;display:grid;place-items:center;font:700 16px system-ui;color:#17644f}.tm-parent-connect{font:14px/1.5 system-ui}.tm-parent-connect p{color:#536d60}.tm-parent-connect label{display:block;margin:10px 0}.tm-parent-connect input:not([type=checkbox]){display:block;width:100%;margin-top:5px}.tm-parent-connect input[type=checkbox]{width:18px;height:18px;vertical-align:middle;accent-color:#17644f}.tm-parent-connect [data-parent=fields]{max-width:480px}
    .tm-student-panel .tm-video-header{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;align-items:center;gap:8px;margin:0 0 10px;padding:0;background:none;box-shadow:none}.tm-student-panel .tm-video-name{display:block;text-align:center}
    .tm-student-panel .tm-video-greeting,.tm-student-panel .tm-context,.tm-student-panel .tm-context p{text-align:left}.tm-student-panel .tm-video-greeting{margin:0 0 14px;font:14px/1.5 system-ui;color:#536d60}
    .tm-student-panel .tm-topic{margin:0 0 14px}.tm-student-panel .tm-topic-label{font:650 13px system-ui;color:#496452}.tm-student-panel .tm-topic-trigger{min-height:48px;border-radius:10px;padding:12px 14px;font:600 15px/1.4 system-ui;box-shadow:none}
    .tm-student-panel .tm-chevron,.tm-student-panel .sm-chevron{display:none}.tm-student-panel summary{list-style:none}.tm-student-panel summary::marker{content:''}.tm-student-panel summary::-webkit-details-marker,.tm-student-panel .tm-video-connection>summary::after{display:none!important}
    .tm-student-panel .tm-student-settings{margin:0 0 18px}.tm-student-panel .tm-student-settings>label{display:grid;gap:7px;align-items:start;font:650 13px system-ui;color:#496452}.tm-student-settings .sm-picker{width:min(230px,100%)}.tm-student-settings .sm-trigger{width:100%;min-height:48px;border-radius:10px;padding:12px 14px;font:600 15px/1.4 system-ui}.tm-student-panel .tm-student-settings .sm-trigger:disabled{opacity:1;background:#fff;color:#183e33}
    .tm-student-shell,.tm-student-shell.tm-theater{border:3px solid #e4bf4e}.tm-student-shell .tm-hint{top:36%;margin:0}.tm-student-shell .tm-video-toolbar{position:relative}.tm-student-shell .tm-video-timeline{margin:0;border:0;border-radius:0;background:transparent;padding:0}
    .tm-student-panel .tm-video-buttons>[data-tm=play],.tm-student-panel .tm-video-buttons>[data-tm=play]:hover,.tm-student-panel .tm-video-buttons>[data-tm=play]:focus-visible,.tm-student-panel .tm-video-buttons>[data-tm=play]:active{background:#fffaf0!important;color:#0c3021!important;opacity:1}.tm-student-panel .tm-video-buttons>[data-tm=play] svg{color:#0c3021!important}
    .tm-student-shell.tm-theater>.tm-video-toolbar{position:absolute;bottom:0;left:0;right:0;z-index:5;background:linear-gradient(transparent,#081f18f5 20%);transition:opacity .2s,transform .2s}.tm-student-shell.tm-theater:not(.tm-controls-visible)>.tm-video-toolbar{opacity:0;transform:translateY(100%);pointer-events:none}
    .tm-student-shell.tm-theater>.tm-video-stage{height:100%;flex:1}.tm-student-shell.tm-theater .tm-fullcaption{bottom:108px}.tm-student-secondary,.tm-student-help-actions{display:flex;align-items:center;flex-wrap:wrap;gap:10px;margin:12px 0}.tm-student-options>p,.tm-student-panel .tm-video-question>p{font:14px/1.5 system-ui;color:#536d60}
    .tm-student-options>label{display:flex;align-items:center;gap:8px;font:14px/1.5 system-ui;color:#496452}.tm-student-options>label>input{width:18px;height:18px;accent-color:#17644f}.tm-student-panel .tm-student-notice{padding:0;margin:0 0 14px;background:none;color:#63796a;font:12px/1.5 system-ui}
    @media(max-width:600px){.tm-student-panel .tm-video-greeting{font-size:13px}.tm-student-shell.tm-theater .tm-fullcaption{bottom:102px}}
    @media(prefers-reduced-motion:reduce){.tm-student-shell.tm-theater>.tm-video-toolbar{transition:none}}
  `;document.head.appendChild(style);
  global.SciMentraPersonalPlayer=Object.freeze({mount,icon});
})(window);

