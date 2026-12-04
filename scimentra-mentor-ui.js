/* One Teacher Mentor for the existing QR-selected chapter and subtopics. */
(function(global){
  'use strict';
  let current=null;
  const activation=value=>String(value).toLowerCase().replace(/[\s\p{P}]/gu,'')==='scimentraunlockwisdom';
  function open(context,chosen,topic,profile={}){
    current?.();
    const C=global.SciMentraMentorContract, S=global.SciMentraMentorStorage, G=global.SciMentraGeminiConnection;
    if(!C || !S || !G || !global.SciMentraChalkBoard || !global.SciMentraLiveAudio)throw Error('Refresh this page to load Teacher Mentor.');
    const headings=[...new Set((chosen?.length?chosen:[String(topic || '').trim() || 'Chapter overview']).map(String).filter(Boolean))];
    C.scope({...context,subtopic:headings[0]});
    const overlay=document.createElement('div');overlay.className='tm-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Teacher Mentor');
    overlay.innerHTML=`<section class="tm-panel"><header class="tm-header"><div><strong>Teacher Mentor</strong><p data-tm="greeting"></p></div><button data-tm="close" aria-label="Close Teacher Mentor">Close</button></header><div class="tm-context" data-tm="context"></div>
      <section class="tm-activation" data-tm="gate"><p>Please say the activation phrase shown on the SciMentra page.</p><strong>SciMentra, unlock wisdom!</strong><div class="tm-controls"><input data-tm="phrase" aria-label="Activation phrase" placeholder="Say or enter the activation phrase" autocomplete="off"><button data-tm="unlock">Unlock Teacher Mentor</button><button data-tm="sayphrase">Say activation phrase</button></div><p data-tm="gateStatus" role="status"></p></section>
      <details class="tm-connection" data-tm="connectionDetails"><summary>My Gemini connection</summary><div data-tm="connection"></div></details>
      <div data-tm="workspace" hidden><div class="tm-topic"><span class="tm-topic-label">Choose a subtopic</span><div class="tm-topic-picker" data-tm="topicPicker"><button type="button" class="tm-topic-trigger" data-tm="topic" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Choose a subtopic"><span class="tm-topic-value" data-tm="topicValue">Select a subtopic to begin</span><svg class="tm-chevron" viewBox="0 0 20 20" width="20" height="20"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button><div class="tm-topic-menu" data-tm="topicMenu" hidden><div class="tm-topic-search-wrap"><input class="tm-topic-search" data-tm="topicSearch" type="search" placeholder="Search subtopics" aria-label="Search subtopics"></div><div class="tm-topic-options" data-tm="topicOptions" role="listbox" aria-label="Chapter subtopics"></div><p class="tm-topic-count" data-tm="topicCount"></p></div></div></div>
      <div class="tm-settings"><label>Explanation <select data-tm="language"><option>English</option><option>Telugu</option></select></label><label>Lesson length <select data-tm="duration"><option value="5">5 minutes</option><option value="10">10 minutes</option><option value="15">15 minutes</option></select></label><button data-tm="prepare">Prepare lesson</button><button data-tm="regenerate">Prepare again</button></div>
      <div class="tm-board" data-tm="shell"><svg data-tm="svg" xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="system-ui,sans-serif" role="img" aria-label="Visual teaching board"><g transform="scale(2)"><text class="tm-brand" x="42" y="30">SciMentra · Teacher Mentor</text><text class="tm-heading" x="42" y="74" data-tm="heading"></text><g data-tm="ink"></g><g data-tm="pen" visibility="hidden" pointer-events="none"><g transform="rotate(-36)"><rect y="-3" width="18" height="6" rx="1.5" fill="#fff5da"/></g></g><text class="tm-footer" x="42" y="508" data-tm="count"></text></g></svg><p class="tm-hint" data-tm="hint">Choose a subtopic to prepare its visual lesson.</p><p class="tm-fullcaption" data-tm="fullcaption"></p><div class="tm-fscontrols"><button data-tm="fsplay">Play lesson</button><button data-tm="fspause">Pause</button><button data-tm="exit">Exit full screen</button></div></div>
      <p class="tm-caption" data-tm="caption" aria-live="polite"></p><div class="tm-controls"><button data-tm="play">Play lesson</button><button data-tm="pause">Pause</button><button data-tm="stop">Stop</button><button data-tm="repeat">Explain again</button><button data-tm="example">Another example</button><button data-tm="previous">Previous step</button><button data-tm="next">Next step</button><button data-tm="nexttopic">Next subtopic</button><button data-tm="preview">Show on board</button><button data-tm="full">Full screen</button><button data-tm="resume" hidden>Return to lesson</button></div>
      <section class="tm-question"><label for="tm-question-input">Ask about this subtopic</label><textarea id="tm-question-input" data-tm="question" rows="2" maxlength="1500" placeholder="Ask for an explanation or a worked example"></textarea><div class="tm-controls"><button data-tm="ask">Ask a question</button><button data-tm="microphone">Ask by voice</button></div><p data-tm="heard"></p></section>
      <div class="tm-controls"><button data-tm="image">Generate Biology illustration</button><label data-tm="paidLabel"><input type="checkbox" data-tm="paidConsent">Use my Gemini project's paid image quota for this illustration</label></div>
      <details class="tm-saved"><summary>Saved lessons and downloads</summary><p>Lessons and generated voice are saved on this device for replay. Prepared lesson content can also be reused from SciMentra.</p><div class="tm-controls"><button data-tm="saved">Show saved lessons</button><button data-tm="shared">Browse SciMentra saved lessons</button><button data-tm="download">Download lesson notes</button><button data-tm="record">Record lesson video</button><button data-tm="video" hidden>Download video</button><button data-tm="clearAudio">Clear saved voice on this device</button></div><div data-tm="savedList"></div></details>
      <div class="tm-controls"><button data-tm="usage">Show my usage</button><a data-tm="admin" href="scimentra-mentor-admin.html" target="_blank" rel="noopener" hidden>Academic In-charge settings</a></div><p data-tm="usageText"></p></div><p class="tm-status" data-tm="status" role="status"></p></section>`;
    document.body.appendChild(overlay);
    const q=name=>overlay.querySelector('[data-tm="'+name+'"]'), oldOverflow=document.body.style.overflow,oldFocus=document.activeElement;document.body.style.overflow='hidden';
    let unlocked=false,closed=false,busy=false,playing=false,selected='',lesson=null,frames=[],index=0,epoch=0,ticket=0,scope=null,mainLesson=null,voiceQuestion=false;
    let store=new S.Store(G.uid());
    const board=global.SciMentraChalkBoard.create(q('svg'));
    const status=text=>{if(!closed)q('status').textContent=text;};
    const call=(path,data,method='POST')=>G.call(path,data,profile,method);
    const introduced=new Set();
    const live=new global.SciMentraLiveAudio.LiveAudio({requestToken:value=>call('/live-token',{...value,subtopics:headings}),store,getOwner:()=>G.uid(),
      onTranscript:text=>{if(voiceQuestion){q('caption').textContent+=text;q('fullcaption').textContent=q('caption').textContent;}},
      onInputTranscript:text=>{q('heard').textContent+=' '+text;},onState:status,
      onInterruption:()=>{epoch++;playing=false;board.stop();status('Listening to your question.');update();},
      onBoard:async stage=>{if(closed)return;voiceQuestion=true;q('heading').textContent=stage.heading;q('caption').textContent='';q('hint').hidden=true;board.prepare(stage);board.finish();q('resume').hidden=false;},
      onSelectTopic:number=>{const name=headings[number-1];if(name)select(name);else status('Choose one of the listed subtopics.');},
      onError:error=>{if(!closed && !error.cancelled)status(error.message);},onConversationEnd:()=>{q('microphone').textContent='Ask by voice';status('Use Return to lesson to continue your prepared lesson.');}});
    const recorder=new S.Recorder(q('svg'),live,message=>{status(message);if(!recorder.running && recorder.blob){q('record').textContent='Record lesson video';q('video').hidden=false;}});
    for(const [label,value] of [['School',profile.schoolName],['Class',context.className],['Subject',context.subject],['Chapter',context.chapter]])if(value){const p=document.createElement('p');p.textContent=label+': '+value;q('context').appendChild(p);}
    q('connectionDetails').open=true;
    let connectionStamp=null;
    q('connection').addEventListener('gemini-identity',event=>{
      if(closed || store.owner===event.detail.uid)return;
      ticket++;busy=false;pause(unlocked?'Teacher account changed. Reconnect your Gemini project to continue.':'Please say the activation phrase shown on the SciMentra page.');
      store=new S.Store(event.detail.uid);live.o.store=store;introduced.clear();connectionStamp=null;q('admin').hidden=true;q('savedList').replaceChildren();q('usageText').textContent='';
      if(recorder.running)recorder.stop().then(()=>{recorder.blob=null;q('video').hidden=true;});else recorder.blob=null;q('video').hidden=true;
    });
    q('connection').addEventListener('gemini-connection',async event=>{
      if(closed)return;store=new S.Store(event.detail.uid);live.o.store=store;
      if(!event.detail.connected || (connectionStamp && connectionStamp!==event.detail.updatedAt))pause(unlocked?'Your Gemini connection changed. Play starts a fresh voice session.':'Please say the activation phrase shown on the SciMentra page.');
      connectionStamp=event.detail.updatedAt || null;
      q('connectionDetails').open=!event.detail.connected;
      if(event.detail.connected)try{await call('/admin',null,'GET');if(!closed)q('admin').hidden=false;}catch(_){}
    });
    const unmount=G.mount(q('connection'));
    function currentScope(){return C.scope({...context,subtopic:selected,language:q('language').value,duration:q('duration').value});}
    function compile(value){return value.stages.flatMap(stage=>{
      const count=board.pages(stage),sentences=stage.narration.match(/[^.!?]+[.!?]*/g) || [stage.narration];
      return Array.from({length:count},(_,page)=>({stage,page,narration:count===1?stage.narration:sentences.slice(Math.floor(page*sentences.length/count),Math.floor((page+1)*sentences.length/count)).join(' ').trim() || global.SciMentraMath.narrate(stage.board)}));
    });}
    function update(){
      const ready=unlocked && frames.length>0;
      for(const name of ['play','repeat','previous','next','preview','download','record','example'])q(name).disabled=!ready || busy || (playing && !['record'].includes(name));
      q('play').textContent=playing?'Teaching…':'Play lesson';q('fsplay').disabled=q('play').disabled;
      q('pause').disabled=q('fspause').disabled=!playing;q('stop').disabled=!ready && !playing;
      for(const name of ['prepare','regenerate','ask','microphone'])q(name).disabled=!unlocked || busy || !selected;
      q('previous').disabled=!ready || busy || playing || index===0;q('next').disabled=!ready || busy || playing || index>=frames.length-1;
      q('nexttopic').disabled=busy || headings.indexOf(selected)>=headings.length-1;
      q('image').hidden=q('paidLabel').hidden=!/bio|botany|zoology/i.test(context.subject) || !frames[index]?.stage.illustrationPrompt;
      q('hint').hidden=!!frames.length || busy;overlay.setAttribute('aria-busy',String(busy));
    }
    function showFrame(full=false){
      const frame=frames[index];if(!frame)return;
      q('heading').textContent=frame.stage.heading.length>62?frame.stage.heading.slice(0,59)+'…':frame.stage.heading;q('count').textContent='Step '+(index+1)+' of '+frames.length+' · '+selected;q('caption').textContent=frame.narration;q('fullcaption').textContent=frame.narration;
      board.prepare(frame.stage,frame.page,frame.stage.image);if(full)board.finish();
    }
    function pause(message='Paused. Play resumes from this teaching step.'){
      epoch++;playing=false;live.stop();board.stop();voiceQuestion=false;q('microphone').textContent='Ask by voice';update();status(message);
    }
    async function prepare(force=false,question=''){
      if(!unlocked){q('gateStatus').textContent='Please say the activation phrase shown on the SciMentra page.';return;}
      if(!selected)return;
      pause('');const own=++ticket;busy=true;update();q('hint').hidden=true;status((question?'Preparing and checking a worked explanation…':'Preparing and checking '+selected+'…')+' This may take up to two minutes.');
      const wanted=currentScope();
      try{
        let value;
        if(!force && !question && wanted.language==='English' && wanted.duration===5)value=global.SciMentraPreparedMentor?.prepared(wanted);
        if(!value && !force && !question){const saved=await store.get('lesson:'+C.key(wanted));if(saved && Date.now()-saved.at<30*86400000)value=C.validate(saved.lesson,wanted);}
        if(!value){const path=question?'/question':profile.adminPreview?'/admin/preview':'/lesson';const result=await call(path,{...wanted,...(force?{regenerate:true}:{}),...(question?{question}:{})});value=C.validate(result.lesson,wanted);}
        if(closed || own!==ticket)return;
        if(question){if(!mainLesson)mainLesson={lesson,frames,index,scope};q('resume').hidden=false;}else{mainLesson=null;q('resume').hidden=true;}
        scope=wanted;lesson=value;frames=compile(value);index=0;busy=false;showFrame(true);update();
        if(!question)try{await store.saveLesson(scope,lesson);}catch(_){}
        status('Lesson ready. Play for the natural teacher voice, or use Show on board.');
        return true;
      }catch(error){if(closed || own!==ticket)return false;busy=false;status(error.message);update();return false;}
    }
    async function play(single=false){
      if(!unlocked || busy || playing || !frames.length)return;
      await live.unlock();const own=++epoch;playing=true;voiceQuestion=false;update();
      try{
        if(!introduced.has(C.key(scope))){
          for(const line of [q('greeting').textContent,'Class: '+context.className+'.','Subject: '+context.subject+'.','Chapter: '+context.chapter+'.','Subtopic: '+selected+'.']){
            if(own!==epoch || closed)return;q('caption').textContent=line;q('fullcaption').textContent=line;
            await live.narrate(scope,line,{key:await S.audioKey(scope,line)});
          }
          introduced.add(C.key(scope));
        }
        for(;index<frames.length;index++){
          if(own!==epoch || closed)return;showFrame();update();
          const frame=frames[index],key=await S.audioKey(scope,frame.narration);
          await live.narrate(scope,frame.narration,{key,onStart:()=>{if(own===epoch)board.animate(Math.max(2,frame.narration.split(/\s+/).length*.31));}});
          if(own!==epoch || closed)return;board.finish();
          if(single || index===frames.length-1)break;
          await new Promise(resolve=>setTimeout(resolve,300));
        }
        playing=false;update();status(single?'Explanation complete. Play continues from this step.':'Lesson complete. Replay an explanation, ask a question or choose the next subtopic.');
      }catch(error){if(own!==epoch || closed || error.cancelled)return;playing=false;board.finish();update();status(error.message);}
    }
    function safePlay(single=false){play(single===true).catch(error=>{playing=false;update();status(error.message);});}
    function select(title){selected=title;q('topicValue').textContent=title;q('topic').classList.add('has-selection');q('topic').setAttribute('aria-label','Choose a subtopic: '+title);q('topicMenu').hidden=true;q('topic').setAttribute('aria-expanded','false');for(const b of q('topicOptions').children)b.setAttribute('aria-selected',String(b.value===title));frames=[];lesson=null;index=0;prepare();}
    function filter(){const query=C.norm(q('topicSearch').value);let count=0;for(const b of q('topicOptions').children){b.hidden=!C.norm(b.value).includes(query);if(!b.hidden)count++;}q('topicCount').textContent=count+' of '+headings.length+' subtopics';}
    headings.forEach((title,i)=>{const b=document.createElement('button');b.type='button';b.className='tm-topic-option';b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.value=title;b.textContent=(i+1)+'. '+title;b.onclick=()=>select(title);q('topicOptions').appendChild(b);});filter();
    q('topic').onclick=()=>{q('topicMenu').hidden=!q('topicMenu').hidden;q('topic').setAttribute('aria-expanded',String(!q('topicMenu').hidden));if(!q('topicMenu').hidden){q('topicSearch').value='';filter();q('topicSearch').focus();}};
    q('topicSearch').oninput=filter;
    q('topicMenu').onkeydown=event=>{const options=Array.from(q('topicOptions').children).filter(b=>!b.hidden),at=options.indexOf(document.activeElement);if(event.key==='Escape'){event.stopPropagation();q('topicMenu').hidden=true;q('topic').setAttribute('aria-expanded','false');q('topic').focus();}else if(['ArrowDown','ArrowUp'].includes(event.key)&&options.length){event.preventDefault();options[(at+(event.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();}else if(event.key==='Enter'&&document.activeElement===q('topicSearch')&&options[0]){event.preventDefault();select(options[0].value);}};
    let recognition=null;
    function unlock(value){
      if(!activation(value)){q('gateStatus').textContent='Please say the activation phrase shown on the SciMentra page.';return;}
      if(unlocked)return;unlocked=true;recognition?.stop();q('phrase').value='';q('gate').hidden=true;q('workspace').hidden=false;
      const hour=Number(new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',hour12:false}).format(new Date()));q('greeting').textContent=(hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')+(profile.displayName?', '+profile.displayName:'')+'.';
      status('Choose a subtopic to begin.');update();if(headings.length===1)select(headings[0]);else q('topic').focus();
    }
    q('unlock').onclick=()=>unlock(q('phrase').value);q('phrase').onkeydown=event=>{if(event.key==='Enter')unlock(q('phrase').value);};
    const Recognition=global.SpeechRecognition || global.webkitSpeechRecognition;
    q('sayphrase').hidden=!Recognition;
    q('sayphrase').onclick=()=>{recognition?.stop();recognition=new Recognition();recognition.lang='en-IN';recognition.interimResults=false;recognition.onresult=event=>unlock(event.results[0][0].transcript);recognition.onerror=()=>{q('gateStatus').textContent='Enter the activation phrase to continue.';};recognition.start();q('gateStatus').textContent='Listening for the activation phrase…';};
    q('prepare').onclick=()=>prepare();q('regenerate').onclick=()=>prepare(true);
    q('play').onclick=q('fsplay').onclick=safePlay;q('pause').onclick=q('fspause').onclick=()=>pause();
    q('stop').onclick=()=>{pause('Lesson stopped.');index=0;showFrame(true);update();};q('repeat').onclick=()=>{pause('');safePlay(true);};
    q('preview').onclick=()=>{pause('');showFrame();board.animate(3);q('caption').textContent='';q('fullcaption').textContent='';status('');};
    for(const [name,delta] of [['previous',-1],['next',1]])q(name).onclick=()=>{pause('');index=Math.max(0,Math.min(frames.length-1,index+delta));showFrame(true);update();};
    q('nexttopic').onclick=()=>{const next=headings[headings.indexOf(selected)+1];if(next)select(next);};
    q('example').onclick=async()=>{if(await prepare(false,'Show another different worked example for this selected subtopic. Include the full question and every solution step, from simple to IIT Foundation level where appropriate.'))safePlay();};
    q('ask').onclick=async()=>{const question=q('question').value.trim();if(!question){status('Enter a question about this subtopic.');return;}q('question').value='';if(await prepare(false,question))safePlay();};
    q('resume').onclick=()=>{pause('');if(mainLesson){({lesson,frames,index,scope}=mainLesson);mainLesson=null;}voiceQuestion=false;q('resume').hidden=true;showFrame(true);update();status('Ready to continue the lesson.');};
    q('microphone').onclick=async()=>{
      if(live.microphone){live.stopListening();q('microphone').textContent='Ask by voice';return;}
      pause('');voiceQuestion=true;q('heard').textContent='';q('caption').textContent='';q('resume').hidden=false;
      try{await live.listen(scope || currentScope());q('microphone').textContent='Finish question';}catch(error){status(error.message);q('microphone').textContent='Ask by voice';}
    };
    q('image').onclick=async()=>{if(!q('paidConsent').checked){status('Approve use of your paid image quota before generating this illustration.');return;}busy=true;update();status('Preparing the Biology illustration…');try{const frame=frames[index],stage=lesson.stages.indexOf(frame.stage);const result=await call('/illustration',{...scope,stage,paidConsent:true});frame.stage.image='data:'+result.mimeType+';base64,'+result.data;await store.saveLesson(scope,lesson);showFrame(true);status('Illustration ready.');}catch(error){status(error.message);}finally{busy=false;update();}};
    q('full').onclick=async()=>{try{await q('shell').requestFullscreen();}catch(_){q('shell').classList.add('tm-theater');}};
    q('exit').onclick=()=>{q('shell').classList.remove('tm-theater');if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});};
    function savedRow(item,local){
      const row=document.createElement('div');row.className='tm-saved-row';const label=document.createElement('span');label.textContent=[item.scope?.className,item.scope?.chapter,item.lesson?.title || item.title].filter(Boolean).join(' · ');
      const load=document.createElement('button');load.textContent='Open';load.onclick=async()=>{if(local){pause('');scope=item.scope;selected=scope.subtopic;lesson=item.lesson;frames=compile(lesson);index=0;q('topicValue').textContent=selected;showFrame(true);update();}else{if(C.norm(item.scope?.chapter)!==C.norm(context.chapter)||C.norm(item.scope?.className)!==C.norm(context.className)||!headings.some(h=>C.norm(h)===C.norm(item.scope?.subtopic))){status('Open that chapter through its existing QR code to use this lesson.');return;}q('language').value=item.scope.language;q('duration').value=String(item.scope.duration);select(item.scope.subtopic);}};
      row.append(label,load);if(local){const remove=document.createElement('button');remove.textContent='Remove saved copy';remove.onclick=async()=>{await store.remove(item.id);row.remove();};row.appendChild(remove);}q('savedList').appendChild(row);
    }
    q('saved').onclick=async()=>{q('savedList').replaceChildren();try{const items=(await store.list()).filter(i=>C.norm(i.scope?.chapter)===C.norm(context.chapter)&&C.norm(i.scope?.className)===C.norm(context.className)&&headings.some(h=>C.norm(h)===C.norm(i.scope?.subtopic)));for(const item of items)savedRow(item,true);if(!items.length)q('savedList').textContent='No saved lesson for this chapter yet.';}catch(error){status('Saved lessons could not be read on this device.');}};
    q('shared').onclick=async()=>{q('savedList').replaceChildren();try{const result=await call(profile.adminPreview?'/admin':'/lessons',null,'GET');for(const item of result.lessons)savedRow(item,false);if(!result.lessons.length)q('savedList').textContent='No shared lesson has been saved yet.';}catch(error){status(error.message);}};
    q('download').onclick=()=>{const text=[context.className+' · '+context.subject,context.chapter,lesson.title,...lesson.stages.flatMap(s=>['',s.heading,s.board,'',s.narration])].join('\n');S.download(new Blob([text],{type:'text/plain;charset=utf-8'}),lesson.title.replace(/[^a-z0-9]+/gi,'_')+'_teaching_notes.txt');};
    q('clearAudio').onclick=async()=>{try{for(const item of await store.list('audio'))await store.remove(item.id);status('Saved voice cleared on this device.');}catch(_){status('Saved voice could not be cleared.');}};
    q('record').onclick=async()=>{try{if(recorder.running){await recorder.stop();q('record').textContent='Record lesson video';q('video').hidden=false;}else{await recorder.start();q('record').textContent='Finish recording';q('video').hidden=true;}}catch(error){status(error.message);}};
    q('video').onclick=()=>recorder.save((lesson?.title || 'SciMentra_lesson').replace(/[^a-z0-9]+/gi,'_'));
    q('usage').onclick=async()=>{try{const {counts}=await call('/usage',null,'GET');q('usageText').textContent='Today in SciMentra: '+(counts.generatedLessons || 0)+' lessons prepared, '+(counts.liveSessions || 0)+' voice sessions, '+(counts.savedPlayback || 0)+' saved lessons opened. Counts are approximate. Check Google AI Studio for your remaining project quota.';}catch(error){status(error.message);}};
    function key(event){if(event.key==='Escape'){if(!q('topicMenu').hidden){q('topicMenu').hidden=true;q('topic').setAttribute('aria-expanded','false');return;}if(q('shell').classList.contains('tm-theater'))q('shell').classList.remove('tm-theater');else if(!document.fullscreenElement)close();}if(event.key==='Tab'){const controls=Array.from(overlay.querySelectorAll('button,input,textarea,select,summary,a')).filter(n=>!n.disabled&&n.getClientRects().length),first=controls[0],last=controls[controls.length-1];if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus();}else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus();}}}
    function close(){if(closed)return;closed=true;ticket++;epoch++;recognition?.stop();unmount();board.stop();live.close().catch(()=>{});if(recorder.running)recorder.stop();document.removeEventListener('keydown',key);global.removeEventListener('pagehide',close);document.body.style.overflow=oldOverflow;overlay.remove();oldFocus?.focus();if(current===close)current=null;}
    current=close;q('close').onclick=close;document.addEventListener('keydown',key);global.addEventListener('pagehide',close);status('Please say the activation phrase shown on the SciMentra page.');update();q('phrase').focus();return true;
  }
  global.SciMentraMentorUI=Object.freeze({open,activation});
})(window);
