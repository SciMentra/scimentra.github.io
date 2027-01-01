/* Account-owned teaching video player. One toolbar follows the board into full screen. */
(function(global){
  'use strict';
  let current=null;
  const drawings={
    back:'<path d="M19 12H5m7-7-7 7 7 7"/>',
    play:'<path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>',
    pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
    rewind:'<path d="M4 8V3m0 5h5M4.5 8a9 9 0 1 1-.5 7"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="8" font-family="system-ui">10</text>',
    forward:'<path d="M20 8V3m0 5h-5m4.5 0a9 9 0 1 0 .5 7"/><text x="12" y="15.5" text-anchor="middle" fill="currentColor" stroke="none" font-size="8" font-family="system-ui">10</text>',
    next:'<path d="m6 5 10 7-10 7Z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
    chat:'<path d="M20 15a3 3 0 0 1-3 3H9l-5 3V6a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3Z"/><path d="M8 8h8m-8 5h5"/>',
    mic:'<rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/>',
    stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
    full:'<path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>',
    shrink:'<path d="M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5"/>',
    download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
    refresh:'<path d="M20 8V3m0 5h-5m4.5 0a8 8 0 1 0 .4 8"/>',
    send:'<path d="m3 4 19 8-19 8 4-8-4-8Zm4 8h15"/>',
    close:'<path d="m6 6 12 12M6 18 18 6"/>',
    clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
  };
  const icon=name=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'+drawings[name]+'</svg>';
  const iconButton=(name,label,shape,extra='')=>'<button type="button" class="tm-icon" data-v="'+name+'" aria-label="'+label+'" title="'+label+'" '+extra+'>'+icon(shape)+'</button>';

  function open(context,chosen,topic,profile={}){
    const student=profile.role==='student';
    const previous=current?.({reuseHistory:true}),C=global.SciMentraMentorContract,G=global.SciMentraGeminiConnection,D=global.SciMentraSelect,P=global.SciMentraLessonPlayer;
    const headings=[...new Set((chosen?.length?chosen:[topic]).map(x=>String(x||'').trim()).filter(Boolean))];
    if(!headings.length)throw Error('Select a chapter subtopic first.');C.scope({...context,subtopic:headings[0]});
    const overlay=document.createElement('div');overlay.className='tm-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',student?'Personal Tutor':'Teacher Mentor');
    const boardNames=`<svg x="42" y="8" width="422" height="35" overflow="hidden"><text data-v="boardSchool" y="22">SciMentra</text></svg><svg x="496" y="8" width="422" height="35" overflow="hidden"><text data-v="boardTeacher" x="422" y="22" text-anchor="end"></text></svg>`;
    overlay.innerHTML=`<section class="tm-panel tm-video-panel">
      <div class="tm-video-header">${iconButton('back','Back to Teacher Tools','back')}<div class="tm-video-name" role="heading" aria-level="2">Teacher Mentor</div><span aria-hidden="true"></span></div><p class="tm-video-greeting" data-v="greeting"></p>
      <div class="tm-context" data-v="context"></div>
      <details class="tm-video-connection" data-v="connectionDetails"><summary><span class="tm-connection-dot" data-v="connectionDot" aria-hidden="true"></span><span data-v="connectionLabel">Checking Gemini connection…</span></summary><div data-v="connection"></div></details>
      <div class="tm-video-settings"><label>Subtopic<select data-v="topic" aria-label="Choose a subtopic"><option value="">Select a subtopic</option></select></label><label class="tm-video-language">Explanation language<select data-v="language" aria-label="Explanation language"><option>English</option><option>Telugu</option></select></label></div>
      <section class="tm-video-card" data-v="card"><div class="tm-video-card-info"><strong data-v="title">Choose a subtopic</strong><p data-v="note">Select a subtopic to create your class.</p></div>
        <div class="tm-video-ring" data-v="ring" role="progressbar" aria-label="Video creation progress" aria-valuemin="0" aria-valuemax="100" hidden><svg viewBox="0 0 80 80" aria-hidden="true"><circle class="tm-ring-track" cx="40" cy="40" r="33"/><circle class="tm-ring-value" data-v="ringStroke" cx="40" cy="40" r="33"/></svg><span data-v="percent">0%</span></div>
        <div class="tm-video-creation"><button type="button" class="tm-create" data-v="create">Create video</button><button type="button" class="tm-create" data-v="retry" hidden>Retry creation</button><button type="button" data-v="cancel" hidden>Cancel</button><button type="button" class="tm-create" data-v="upgrade" hidden>Update teacher voice</button>${iconButton('recreate','Create video again','refresh','hidden')}${iconButton('download','Download video','download','hidden')}</div>
      </section><p class="tm-status" data-v="status" role="status" hidden></p>
      <div class="tm-video-shell" data-v="shell" hidden>
        <div class="tm-video-stage"><video data-v="video" playsinline preload="metadata" crossorigin="anonymous" hidden></video><svg data-v="board" xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="system-ui,sans-serif" role="img" aria-label="Teacher explanation board"><g transform="scale(2)"><g class="tm-video-board-names">${boardNames}</g><text class="tm-heading" x="42" y="74" data-tm="heading"></text><g data-tm="ink"></g><g data-tm="pen" visibility="hidden"><g transform="rotate(-36)"><rect y="-3" width="18" height="6" rx="1.5" fill="#fff5da"/></g></g><text class="tm-footer" x="42" y="508" data-tm="count"></text></g></svg><svg class="tm-video-brand-overlay" viewBox="0 0 960 540" aria-hidden="true"><rect width="960" height="46" fill="#14352a"/><g class="tm-video-board-names">${boardNames}</g></svg><p class="tm-fullcaption" data-v="caption"></p></div>
        <div class="tm-video-toolbar" aria-label="Class playback controls"><div class="tm-video-timeline"><span data-v="elapsed">0:00</span><input data-v="seek" aria-label="Class playback position" type="range" min="0" max="1" value="0" step="0.1" disabled><span data-v="duration">0:00</span></div>
          <div class="tm-video-buttons">${iconButton('rewind','Back 10 seconds','rewind','disabled')}${iconButton('play','Play video','play','disabled')}${iconButton('forward','Forward 10 seconds','forward','disabled')}${iconButton('next','Next subtopic','next','disabled')}${iconButton('showChat','Ask a question','chat','disabled aria-expanded="false"')}${iconButton('askVoice','Ask by voice','mic','disabled aria-pressed="false"')}${iconButton('full','Full screen','full','disabled')}</div>
        </div>
      </div>
      <section class="tm-video-question" data-v="chat" aria-label="Teacher explanation" hidden><div class="tm-video-question-heading"><strong>Teacher explanation</strong>${iconButton('closeChat','Close question panel','close')}</div><div class="tm-explanation-content" data-v="explanationContent"><div class="tm-video-messages" data-v="messages" aria-live="polite"></div><details class="tm-popup-board" data-v="questionBoard" hidden><summary>Board work</summary></details></div><p class="tm-popup-state" data-v="questionState" role="status"></p><div class="tm-video-compose"><label class="tm-sr-only" for="tm-video-question">Your question</label><textarea id="tm-video-question" data-v="question" rows="2" maxlength="1500" placeholder="Ask about the current explanation or example…"></textarea>${iconButton('popupVoice','Ask by voice','mic','disabled aria-pressed="false"')}${iconButton('send','Send question','send','disabled')}</div></section><div data-v="chatHome"></div>
      <details class="tm-video-saved" data-v="saved"><summary>My saved videos</summary><div class="tm-video-library-actions">${iconButton('refresh','Refresh saved videos','refresh')}</div><div data-v="library"></div></details>
    </section>`;
    document.body.appendChild(overlay);
    const refs=new Map([...overlay.querySelectorAll('[data-v]')].map(node=>[node.dataset.v,node]));
    const q=name=>refs.get(name),media=q('video'),oldFocus=document.activeElement,oldOverflow=document.body.style.overflow;
    document.body.style.overflow='hidden';
    const boardSchool=String(profile.signedInSchoolName||'').trim()||'SciMentra';
    const boardTeacher=String(profile.displayName||'').trim();
    for(const node of overlay.querySelectorAll('[data-v="boardSchool"]'))node.textContent=boardSchool;
    if(student)for(const node of overlay.querySelectorAll('[data-v="boardSchool"]'))node.textContent=String(profile.schoolName||'').trim()||'SciMentra';
    for(const node of overlay.querySelectorAll('[data-v="boardTeacher"]'))node.textContent=boardTeacher;
    for(const name of headings){const option=document.createElement('option');option.value=option.textContent=name;q('topic').appendChild(option);}D.enhance(overlay);
    const studentLayout=student?global.SciMentraPersonalPlayer.mountSavedVideo(overlay,q):null;
    for(const [name,value] of [['School',profile.schoolName],['Class',context.className],['Subject',context.subject],['Chapter',context.chapter]])if(value){const p=document.createElement('p');p.textContent=name+': '+value;q('context').appendChild(p);}
    const hour=Number(new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',hour12:false}).format(new Date()));
    q('greeting').textContent=(hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')+(profile.displayName?', '+profile.displayName:'')+'.';
    let closed=false,selected='',active=null,manifest=null,permit=null,library=[],poll=null,epoch=0,loading=false,asking=false,bookmark=0,answerBubble=null,voiceBubble=null,owner=student?'parent':G.uid(),navigation,questionSerial=0,lastClarification=null,parentTutor=null;
    let statusKind='',pollFailures=0,libraryRequest=null,libraryUpdated=0,micStarting=false,scrubbing=false,resumeAfterSeek=false,controlsTimer=null,voiceUpdate=false,connectionEpoch=0;
    const call=(path,data,method='POST')=>student?parentTutor.videoCall(path,data,method):G.call(path,data,profile,method);
    const scope=()=>C.scope({...context,subtopic:selected,language:q('language').value,duration:'complete'});
    const full=()=>fullscreen.active;
    function revealControls(){clearTimeout(controlsTimer);q('shell').classList.remove('tm-video-controls-hidden');q('shell').classList.add('tm-controls-visible');if(full()&&!media.paused&&!asking&&!scrubbing&&!micStarting&&!live.microphone&&q('chat').hidden)controlsTimer=setTimeout(()=>{if(closed||media.paused||asking||scrubbing||live.microphone||q('shell').querySelector(':focus-visible'))return;q('shell').classList.add('tm-video-controls-hidden');q('shell').classList.remove('tm-controls-visible');},2800);}
    function status(text,kind='info'){if(closed)return;statusKind=kind;q('status').textContent=text||'';q('status').hidden=!text;q('status').dataset.kind=kind;}
    function recovered(){if(statusKind==='network')status('');pollFailures=0;}
    function failure(error,background=false){
      if(error.cancelled||closed)return;
      if(error.network||error.retryable){status(error.offline?'Your device is offline. Progress will update when you reconnect.':background?'Progress updates are temporarily unavailable. Your progress is saved. Retrying updates…':error.message,'network');}
      else status(error.message||'Teacher Mentor could not complete this request.','error');
    }
    function setIcon(name,label,shape){const button=q(name);if(button.getAttribute('aria-label')!==label){button.setAttribute('aria-label',label);button.title=label;button.innerHTML=icon(shape);}}
    const board=global.SciMentraChalkBoard.create(q('board'));
    const questionSVG=q('board').cloneNode(true);questionSVG.removeAttribute('data-v');questionSVG.removeAttribute('hidden');questionSVG.setAttribute('aria-label','Clarification board');q('questionBoard').append(questionSVG);
    const clarificationBoard=global.SciMentraChalkBoard.create(questionSVG);
    if(student){questionSVG.classList.add('tm-student-clarification');questionSVG.setAttribute('hidden','');q('shell').querySelector('.tm-tutor-stage').append(questionSVG);}
    const explanation=global.SciMentraExplanationPopup.mount(q('chat'),{closeButton:q('closeChat'),content:q('explanationContent'),onDismiss:()=>dismissQuestion()});
    const live=new global.SciMentraLiveAudio.LiveAudio({
      requestToken:value=>call('/live-token',{...value,subtopics:headings,...(active&&manifest?{videoContext:{id:active.id,seconds:bookmark}}:{}),...(lastClarification?.id===active?.id?{previousClarification:{question:lastClarification.question,answer:lastClarification.answer}}:{})}),getOwner:()=>student?'parent:'+connectionEpoch:G.uid(),
      onTranscript:text=>{if(!asking||closed)return;if(!answerBubble)answerBubble=message('Explanation','');answerBubble.textContent+=text;q('questionState').textContent='Explaining…';},
      onInputStart:()=>{if(!asking||closed)return;if(voiceBubble?.textContent||answerBubble?.textContent){rememberClarification();clearQuestion();}if(!voiceBubble)voiceBubble=message('Your question','');if(!answerBubble)answerBubble=message('Explanation','');q('questionState').textContent='Listening…';},
      onInputTranscript:text=>{if(!asking||closed)return;if(!voiceBubble)voiceBubble=message('Your question','');voiceBubble.textContent+=text;},
      onBoard:async stage=>{if(!asking||closed)return;clarificationBoard.prepare(stage);clarificationBoard.finish();questionSVG.querySelector('[data-tm=heading]').textContent=stage.heading;questionSVG.querySelector('[data-tm=count]').textContent=manifest.scope.subtopic;if(student){media.hidden=true;q('board').setAttribute('hidden','');questionSVG.removeAttribute('hidden');}else{q('questionBoard').hidden=false;q('questionBoard').open=true;}controls();},
      onSelectTopic:number=>{if(headings[number-1]){q('topic').value=headings[number-1];select();}},
      onMicrophoneChange:()=>{micStarting=false;controls();},onState:text=>{if(asking&&!closed)q('questionState').textContent=text;},onError:error=>{if(!closed&&asking&&!error.cancelled){haltVoice();q('questionState').textContent=error.message;if(student)status(error.message,'error');controls();}},
      onConversationEnd:()=>{if(closed||!asking)return;rememberClarification();q('questionState').textContent=live.microphone?'Listening for your next question. Close to return to your class.':'Ask another question, or close to return to your class.';controls();},
      onInterruption:()=>{if(asking)q('questionState').textContent='Listening to your next question…';}
    });
    const fullscreen=global.SciMentraExplanationPopup.createFullscreen({root:overlay,shell:q('shell'),nativeFullscreen:!student,onChange:()=>{if(!closed){restoreChat();revealControls();}}});
    function rememberClarification(){if(active&&voiceBubble?.textContent&&answerBubble?.textContent)lastClarification={id:active.id,question:voiceBubble.textContent.slice(0,1500),answer:answerBubble.textContent.slice(0,6000)};}
    function message(who,text){const row=document.createElement('p'),name=document.createElement('strong'),body=document.createElement('span');name.textContent=who;body.textContent=text;body.className='tm-transcript-text';body.dataset.placeholder=who==='Your question'?'Your spoken question will appear here…':'Your explanation will appear here…';row.append(name,body);q('messages').appendChild(row);return body;}
    function clearQuestion(){questionSerial++;answerBubble=null;voiceBubble=null;q('messages').replaceChildren();q('explanationContent').scrollTop=0;q('questionState').textContent='';q('questionBoard').hidden=true;if(student)questionSVG.setAttribute('hidden','');clarificationBoard.clear();}
    function dismissQuestion(){questionSerial++;haltVoice();asking=false;explanation.hide();if(manifest){media.currentTime=bookmark;if(student){questionSVG.setAttribute('hidden','');media.hidden=false;q('board').setAttribute('hidden','');}}controls();status('');}
    function timeline(){
      const duration=Number.isFinite(media.duration)?media.duration:manifest?.duration||0,at=Math.max(0,media.currentTime||0);
      q('elapsed').textContent=P.clock(at);q('duration').textContent=P.clock(duration);q('seek').max=String(duration||1);
      if(!scrubbing)q('seek').value=String(at);q('seek').style.setProperty('--played',(duration?Math.min(100,at/duration*100):0)+'%');
    }
    function controls(){
      if(closed)return;
      const ready=!!manifest&&active?.status==='ready',working=active&&!['ready','failed','cancelled'].includes(active.status),failed=active&&['failed','cancelled'].includes(active.status);
      q('card').classList.toggle('is-ready',active?.status==='ready');q('create').hidden=!!failed||!!working||active?.status==='ready';q('create').disabled=loading||!selected||working;
      q('recreate').hidden=active?.status!=='ready'||voiceUpdate;q('recreate').disabled=loading;q('upgrade').hidden=!ready||!voiceUpdate;q('upgrade').disabled=loading;
      for(const name of ['play','rewind','forward','showChat','send','askVoice','popupVoice','full'])q(name).disabled=!ready||loading;
      q('askVoice').setAttribute('aria-busy',String(micStarting));q('askVoice').setAttribute('aria-pressed',String(!!live.microphone));
      setIcon('askVoice',live.microphone||micStarting?'End voice chat':'Ask by voice',live.microphone||micStarting?'stop':'mic');setIcon('popupVoice',live.microphone||micStarting?'End voice chat':'Ask by voice',live.microphone||micStarting?'stop':'mic');q('popupVoice').setAttribute('aria-pressed',String(!!live.microphone));q('popupVoice').setAttribute('aria-busy',String(micStarting));
      setIcon('play',asking?'Resume video':!media.paused?'Pause video':media.currentTime>0&&!media.ended?'Resume video':'Play video',!asking&&!media.paused?'pause':'play');
      setIcon('full',full()?'Exit full screen':'Full screen',full()?'shrink':'full');
      if(student){q('showChat').removeAttribute('aria-expanded');q('showChat').setAttribute('aria-pressed',String(asking));setIcon('showChat',asking?'Close question':'Ask a question','chat');}else q('showChat').setAttribute('aria-expanded',String(!q('chat').hidden));
      q('next').disabled=!ready||loading||headings.indexOf(selected)>=headings.length-1;
      q('next').title=q('next').disabled?'No next selected subtopic':'Next: '+headings[headings.indexOf(selected)+1];
      q('download').hidden=!ready;q('download').disabled=loading;q('retry').hidden=!failed;q('retry').disabled=loading;q('cancel').hidden=!working;q('cancel').disabled=loading;
      q('shell').hidden=!ready;q('seek').disabled=!ready||loading;
      const showProgress=active&&active.status!=='ready';q('ring').hidden=!showProgress;
      if(showProgress){const n=Math.max(0,Math.min(99,active.progress||0));q('percent').textContent=n+'%';q('ring').setAttribute('aria-valuenow',String(n));q('ringStroke').style.strokeDashoffset=String(207.35*(1-n/100));}
      q('title').textContent=active?.title||selected||'Choose a subtopic';
      q('note').textContent=working?(active.message||'Creating your video…'):active?.status==='ready'?(voiceUpdate?'Saved in your account · Slower teacher voice available':'Saved in your account'):active?.message||'Create the complete class, then play it here.';
      q('language').disabled=loading||working;q('topic').disabled=loading;D.sync(overlay);timeline();revealControls();
      if(student){q('play').disabled=loading||!!working||!selected;studentLayout.update({ready,working,failed,playing:!media.paused,asking,selected});}
    }
    function haltVoice(){live.stop();micStarting=false;q('caption').textContent='';}
    function reset(){epoch++;clearTimeout(poll);poll=null;loading=false;media.pause();media.removeAttribute('src');media.load();haltVoice();asking=false;manifest=null;permit=null;active=null;voiceUpdate=false;pollFailures=0;q('board').removeAttribute('hidden');media.hidden=true;board.clear();lastClarification=null;clearQuestion();explanation.hide();restoreChat();status('');controls();}
    function matches(row){return C.key(row.scope)===C.key(scope());}
    async function select(){
      selected=q('topic').value;reset();if(!selected)return;const own=epoch;controls();
      try{await refreshLibrary();if(closed||own!==epoch)return;const row=library.find(matches);if(row)await openJob(row);}catch(error){if(own===epoch)failure(error);}
    }
    function mediaURL(secret,download=false){return G.videoURL(active.id,secret,download);}
    async function openJob(row){
      const own=epoch;active=row;recovered();controls();
      if(row.status==='ready'){
        loading=true;controls();
        try{
          const [saved,permission]=await Promise.all([call('/videos/'+row.id+'/manifest',null,'GET'),call('/videos/'+row.id+'/play',{})]);
          if(closed||own!==epoch||active?.id!==row.id)return;C.validate(saved.manifest.lesson,saved.manifest.scope);manifest=saved.manifest;voiceUpdate=!student&&!!saved.currentVoice&&manifest.voice?.revision!==saved.currentVoice.revision;permit=permission;media.defaultPlaybackRate=voiceUpdate ? .85 : 1;media.playbackRate=media.defaultPlaybackRate;media.preservesPitch=true;media.src=mediaURL(permission.token);const first=manifest.lesson.stages[0];board.prepare(first);board.finish();q('board').querySelector('[data-tm=heading]').textContent=first.heading;q('board').querySelector('[data-tm=count]').textContent=manifest.scope.subtopic;media.hidden=true;q('board').removeAttribute('hidden');status('');
        }finally{if(!closed&&own===epoch){loading=false;controls();}}
      }else if(!['failed','cancelled'].includes(row.status))schedulePoll(row.id,own);
    }
    function schedulePoll(id,own,delay=5000){
      clearTimeout(poll);poll=setTimeout(async()=>{
        if(closed||own!==epoch||active?.id!==id)return;
        try{const row=await call('/videos/'+id,null,'GET');if(closed||own!==epoch)return;active=row;recovered();const at=library.findIndex(x=>x.id===id);if(at>=0)library[at]=row;renderLibrary();controls();if(row.status==='ready')await openJob(row);else if(!['failed','cancelled'].includes(row.status))schedulePoll(id,own);}
        catch(error){if(!closed&&own===epoch){failure(error,true);if(![401,403,404].includes(error.status)){pollFailures++;schedulePoll(id,own,Math.min(30000,5000*2**Math.min(pollFailures,3)));}}}
      },delay);
    }
    async function create(){
      if(closed||!selected||loading)return;const regenerate=active?.status==='ready',own=++epoch;loading=true;controls();
      try{
        if(student&&!parentTutor.ready&&!await parentTutor.authorize())return;
        if(closed||own!==epoch)return;
        clearTimeout(poll);media.pause();haltVoice();manifest=null;permit=null;asking=false;q('chat').hidden=true;controls();status('');
        const row=await call('/videos',{...scope(),regenerate,requestId:crypto.randomUUID(),...(voiceUpdate&&active?.id?{reuseVideo:active.id}:{})});if(closed||own!==epoch)return;active=row;library=[row,...library.filter(x=>x.id!==row.id)];renderLibrary();await openJob(row);
      }catch(error){if(!closed&&own===epoch)failure(error);}finally{if(!closed&&own===epoch){loading=false;controls();}}
    }
    async function play(){
      if(student&&!manifest){if(active&&['failed','cancelled'].includes(active.status))return jobAction('retry');return create();}
      if(!manifest||!permit)return;
      if(asking){dismissQuestion();}
      else if(!media.paused){media.pause();return;}
      try{
        haltVoice();q('board').setAttribute('hidden','');media.hidden=false;
        if(Date.now()>permit.expires-60000){
          permit=await call('/videos/'+active.id+'/play',{});const at=media.currentTime;media.src=mediaURL(permit.token);
          await new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('The saved video is taking too long to load. Try play again.')),20000);const finish=error=>{clearTimeout(timer);media.removeEventListener('loadedmetadata',loaded);media.removeEventListener('error',failed);error?reject(error):resolve();};const loaded=()=>finish(),failed=()=>finish(Error('The saved video could not load. Open it again from My saved videos.'));media.addEventListener('loadedmetadata',loaded,{once:true});media.addEventListener('error',failed,{once:true});});media.currentTime=at;
        }
        await media.play();status('');controls();
      }catch(error){failure(error);}
    }
    function beginQuestion(kind='voice'){
      if(!manifest)return false;if(!asking)bookmark=media.currentTime;media.pause();haltVoice();clearQuestion();asking=true;q('question').value='';if(!student)explanation.show();controls();return true;
    }
    async function ask(text){
      text=text.trim();if(!text||!beginQuestion('text'))return;const own=questionSerial;voiceBubble=message('Your question',text);answerBubble=message('Explanation','');q('questionState').textContent='Preparing your explanation…';
      try{await live.ask(manifest.scope,text);}catch(error){if(own===questionSerial&&asking&&!closed&&!error.cancelled)q('questionState').textContent=error.message;}
    }
    async function microphone(){
      if(live.microphone||micStarting){haltVoice();q('questionState').textContent='Voice chat ended. Your explanation stays here.';controls();return;}
      if(!beginQuestion('voice'))return;const own=questionSerial;voiceBubble=message('Your question','');answerBubble=message('Explanation','');micStarting=true;q('questionState').textContent='Opening microphone…';controls();
      try{await live.listen(manifest.scope);}catch(error){if(own!==questionSerial||closed||!asking)return;haltVoice();q('questionState').textContent=error.name==='NotFoundError'?(student?'No microphone was found. Connect a microphone and try again.':'No microphone was found. Type your question below or connect a microphone.'):error.name==='NotAllowedError'?(student?'Microphone access was not allowed. Enable it for SciMentra and tap the microphone to retry.':'Microphone access was not allowed. Enable it for SciMentra or type your question below.'):error.message;if(student)status(q('questionState').textContent,'error');}finally{if(own===questionSerial&&!closed){micStarting=false;controls();}}
    }
    function openChat(){if(!beginQuestion('text'))return;q('questionState').textContent='Ask about the explanation at your paused position.';q('question').focus();}
    function restoreChat(){if(q('chat').parentElement!==overlay)overlay.append(q('chat'));q('chat').classList.remove('tm-video-floating-question');controls();}
    function seek(seconds){if(!manifest)return;if(asking)dismissQuestion();media.currentTime=Math.max(0,Math.min(media.duration||manifest.duration,seconds));controls();}
    function renderLibrary(){
      if(student&&!parentTutor?.ready){q('library').textContent='Connect the parent’s Gemini account above to see saved videos for this chapter.';return;}
      q('library').replaceChildren();if(!library.length){q('library').textContent='No videos saved in this account yet.';return;}
      for(const row of library){
        const div=document.createElement('div');div.className='tm-video-saved-row';const text=document.createElement('div'),title=document.createElement('strong'),detail=document.createElement('p');title.textContent=row.title;detail.textContent=[row.scope.className,row.scope.chapter,row.status==='ready'?P.clock(row.duration):row.status==='failed'?row.message:(row.progress||0)+'%'].filter(Boolean).join(' · ');text.append(title,detail);
        const button=document.createElement('button');button.type='button';button.className='tm-icon';button.setAttribute('aria-label',(row.status==='ready'?'Open video: ':'View progress: ')+row.title);button.title=button.getAttribute('aria-label');button.innerHTML=icon(row.status==='ready'?'play':'clock');
        button.onclick=async()=>{try{if(['className','board','subject','chapter'].some(k=>C.norm(row.scope[k])!==C.norm(context[k]))||!headings.includes(row.scope.subtopic)){open(row.scope,[row.scope.subtopic],row.scope.subtopic,profile);return;}q('topic').value=row.scope.subtopic;q('language').value=row.scope.language;selected=row.scope.subtopic;reset();await openJob(row);}catch(error){failure(error);}};div.append(text,button);q('library').appendChild(div);
      }
    }
    async function refreshLibrary(force=false){
      if(student&&!parentTutor?.ready){library=[];renderLibrary();return;}
      if(!force&&libraryUpdated&&Date.now()-libraryUpdated<10000)return;
      if(libraryRequest)return libraryRequest;
      const uid=student?'parent':G.uid(),connection=connectionEpoch;const request=(async()=>{const result=await call('/videos',null,'GET');if(closed||connection!==connectionEpoch||student&&!parentTutor.ready||!student&&uid!==G.uid())return;library=result.videos||[];libraryUpdated=Date.now();recovered();renderLibrary();})();libraryRequest=request;
      try{await request;}finally{if(libraryRequest===request)libraryRequest=null;}
    }
    async function jobAction(action){if(!active||loading)return;const own=epoch,id=active.id;loading=true;controls();try{const row=await call('/videos/'+id+'/'+action,{});if(closed||own!==epoch)return;active=row;status('');controls();if(action==='cancel')clearTimeout(poll);else schedulePoll(id,own,1000);}catch(error){if(own===epoch)failure(error);}finally{if(!closed&&own===epoch){loading=false;controls();}}}
    function reconnect(){if(closed||document.visibilityState==='hidden')return;if(active&&!['ready','failed','cancelled'].includes(active.status))schedulePoll(active.id,epoch,100);else refreshLibrary(true).catch(error=>failure(error));}

    q('topic').onchange=select;q('language').onchange=()=>{if(selected)select();};q('create').onclick=q('recreate').onclick=q('upgrade').onclick=create;q('play').onclick=play;
    q('rewind').onclick=()=>seek(media.currentTime-10);q('forward').onclick=()=>seek(media.currentTime+10);
    q('next').onclick=()=>{const next=headings[headings.indexOf(selected)+1];if(next){q('topic').value=next;select();}};
    q('seek').onpointerdown=()=>{scrubbing=true;resumeAfterSeek=!media.paused&&!asking;media.pause();};q('seek').oninput=()=>seek(Number(q('seek').value));
    const finishSeek=()=>{if(!scrubbing)return;scrubbing=false;if(resumeAfterSeek)play();timeline();};q('seek').onchange=finishSeek;q('seek').onpointerup=finishSeek;q('seek').onpointercancel=finishSeek;
    q('send').onclick=()=>{const text=q('question').value;q('question').value='';ask(text);};q('question').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();q('send').click();}};
    q('askVoice').onclick=q('popupVoice').onclick=microphone;q('showChat').onclick=student?()=>asking?dismissQuestion():microphone():openChat;q('closeChat').onclick=dismissQuestion;
    q('download').onclick=async()=>{try{const permission=await call('/videos/'+active.id+'/play',{}),a=document.createElement('a');a.href=mediaURL(permission.token,true);a.download=active.title.replace(/[^a-z0-9]+/gi,'_')+'.webm';a.referrerPolicy='no-referrer';a.click();}catch(error){failure(error);}};
    q('retry').onclick=()=>jobAction('retry');q('cancel').onclick=()=>jobAction('cancel');q('refresh').onclick=()=>refreshLibrary(true).catch(error=>failure(error));q('saved').ontoggle=()=>{if(q('saved').open)refreshLibrary().catch(error=>failure(error));};
    media.onplay=()=>{if(asking)media.pause();controls();};media.onpause=controls;media.onended=controls;media.ontimeupdate=timeline;media.onloadedmetadata=timeline;media.onerror=()=>{if(media.getAttribute('src'))status('The saved video could not load. Open it again from My saved videos.','error');};
    q('full').onclick=()=>fullscreen.toggle();q('shell').addEventListener('pointerdown',revealControls);q('shell').addEventListener('pointermove',event=>{if(event.pointerType==='mouse')revealControls();});q('shell').addEventListener('focusin',revealControls);
    q('connection').addEventListener('gemini-identity',event=>{if(closed)return;if(owner!==event.detail.uid){owner=event.detail.uid;libraryRequest=null;libraryUpdated=0;reset();library=[];renderLibrary();}if(owner&&owner!=='local')refreshLibrary().then(()=>{if(selected&&!active){const row=library.find(matches);if(row)openJob(row).catch(error=>failure(error));}}).catch(error=>failure(error));else{q('connectionLabel').textContent='Connect Gemini';q('connectionDot').dataset.connected='false';}});
    q('connection').addEventListener('gemini-connection',event=>{if(closed)return;q('connectionDetails').open=!event.detail.connected;q('connectionLabel').textContent=event.detail.connected?'Gemini connected':'Connect Gemini';q('connectionDot').dataset.connected=String(event.detail.connected);});
    let unmount;
    if(student){
      parentTutor=global.SciMentraParentTutor.mount({overlay,q,live,context,headings,connectionOnly:true,onPause:()=>media.pause(),onChange:ready=>{if(closed)return;connectionEpoch++;libraryRequest=null;libraryUpdated=0;if(!ready){library=[];renderLibrary();reset();}else{const own=epoch;refreshLibrary(true).then(()=>{if(!closed&&own===epoch&&selected&&!active){const row=library.find(matches);if(row)openJob(row).catch(error=>failure(error));}}).catch(error=>{if(!closed&&own===epoch)failure(error);});}}});
      unmount=()=>parentTutor.destroy();
    }else unmount=G.mount(q('connection'),profile);
    function close({fromBack=false,reuseHistory=false}={}){if(closed)return;closed=true;epoch++;clearTimeout(poll);clearTimeout(controlsTimer);media.pause();media.removeAttribute('src');media.load();live.close().catch(()=>{});unmount();explanation.destroy();clarificationBoard.stop();board.stop();D.dispose(overlay);fullscreen.destroy();document.removeEventListener('keydown',keyboard);document.removeEventListener('visibilitychange',reconnect);global.removeEventListener('online',reconnect);global.removeEventListener('pagehide',pagehide);document.body.style.overflow=oldOverflow;overlay.remove();oldFocus?.focus();if(current===close)current=null;return {history:navigation?.release({fromBack,reuse:reuseHistory})};}
    function keyboard(event){if(student&&asking&&event.key==='Escape'){event.preventDefault();dismissQuestion();return;}if(explanation.visible)return;if(full())revealControls();if(event.key==='Escape'&&!document.fullscreenElement){if(full()){fullscreen.exit();restoreChat();}else close();}if(event.key==='Tab'){const root=full()?q('shell'):overlay,nodes=[...root.querySelectorAll('button,textarea,input,[tabindex="0"],summary')].filter(e=>!e.disabled&&e.getClientRects().length),first=nodes[0],last=nodes.at(-1);if(event.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))){event.preventDefault();last?.focus();}else if(!event.shiftKey&&(document.activeElement===last||!root.contains(document.activeElement))){event.preventDefault();first?.focus();}}}
    function pagehide(){close({fromBack:true});}
    navigation=new P.ModalHistory(global,()=>{if(explanation.visible||student&&asking){dismissQuestion();navigation.rearm();}else if(full()){fullscreen.exit();restoreChat();navigation.rearm();}else close({fromBack:true});},previous?.history);current=close;q('back').onclick=()=>close();document.addEventListener('keydown',keyboard);document.addEventListener('visibilitychange',reconnect);global.addEventListener('online',reconnect);global.addEventListener('pagehide',pagehide);
    controls();if(topic&&headings.includes(topic)||student&&headings.length===1){q('topic').value=topic||headings[0];select();}else q('back').focus();return true;
  }
  const style=document.createElement('style');style.textContent=`
  .tm-video-panel,.tm-video-panel *{box-sizing:border-box}
  .tm-video-panel{width:min(1040px,100%);padding:20px;background:#f4f7f5;color:#183e33;text-align:left}
  .tm-video-panel .tm-video-header{display:flex;align-items:center;gap:12px;margin:0 0 16px;padding:0;background:none;border:0;border-radius:0;box-shadow:none;text-align:left}
  .tm-video-name{font:750 22px/1.25 system-ui;color:#173f32}.tm-video-header p{margin:4px 0 0;font:14px/1.45 system-ui;color:#536d60}
  .tm-video-panel .tm-context{margin:0 0 14px}.tm-video-panel .tm-context p{margin:3px 0;font:13px/1.5 system-ui;color:#506c5e;overflow-wrap:anywhere}
  .tm-video-panel button{margin:0;box-shadow:none;text-transform:none;letter-spacing:normal;float:none;line-height:1.2}
  .tm-video-panel .tm-icon{display:inline-flex;flex:none;align-items:center;justify-content:center;width:42px;height:42px;min-height:42px;min-width:0;padding:10px;border:1px solid #cbd9d1;border-radius:50%;background:#fff;color:#205b44;cursor:pointer}
  .tm-video-panel .tm-icon svg{display:block;width:21px;height:21px;flex:none;pointer-events:none}.tm-video-panel button:disabled{opacity:.35;cursor:default}.tm-video-panel .tm-icon:hover:not(:disabled){background:#e5f0e9}
  .tm-video-panel .tm-video-header>.tm-icon{border:0;background:#e5eee8;width:42px;height:42px}
  .tm-video-connection{margin:0 0 18px;border:0;padding:0;background:transparent}.tm-video-connection>summary{display:flex;align-items:center;gap:7px;width:fit-content;min-height:32px;list-style:none;font:600 13px system-ui;color:#3b6651;cursor:pointer}.tm-video-connection>summary::-webkit-details-marker{display:none}.tm-video-connection>summary::after{content:'⌄';margin-left:5px;color:#64816e}.tm-connection-dot{width:7px;height:7px;border-radius:50%;background:#b89d59}.tm-connection-dot[data-connected=true]{background:#248459}.tm-connection-dot[data-connected=false]{background:#a9b7ae}.tm-video-connection .tm-gemini{margin:8px 0 0}
  .tm-video-settings{display:grid;gap:14px;margin:0 0 18px;width:100%}.tm-video-settings>label{display:grid;gap:7px;width:100%;min-width:0;font:650 13px system-ui;color:#496452}.tm-video-settings .sm-picker{display:block;width:100%;min-width:0}.tm-video-settings .sm-trigger{width:100%;min-height:48px;border-radius:10px;padding:12px 14px;font:600 15px/1.4 system-ui}.tm-video-settings .sm-trigger>span:first-child{white-space:normal;overflow-wrap:anywhere}.tm-video-settings .tm-video-language{width:min(230px,100%)}
  .tm-video-card{display:flex;align-items:center;gap:14px;flex-wrap:wrap;background:#fff;border:1px solid #d2dfd6;border-radius:14px;padding:16px;margin:0 0 14px}.tm-video-card-info{flex:1;min-width:140px}.tm-video-card-info strong{display:block;font:700 18px/1.4 system-ui;overflow-wrap:anywhere}.tm-video-card-info p{margin:5px 0 0;font:14px/1.5 system-ui;color:#63796a}.tm-video-creation{display:flex;align-items:center;gap:8px;width:100%}.tm-video-panel .tm-video-creation>button:not(.tm-icon){font:650 14px system-ui;min-height:44px;border-radius:10px;padding:11px 16px}.tm-video-panel .tm-create{background:#17644f;color:#fff;border-color:#17644f}.tm-video-card.is-ready .tm-video-creation{width:auto;margin-left:auto}
  .tm-video-ring{position:relative;flex:none;width:64px;height:64px}.tm-video-ring svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}.tm-video-ring circle{fill:none;stroke-width:6}.tm-ring-track{stroke:#e5ede7}.tm-ring-value{stroke:#23805b;stroke-linecap:round;stroke-dasharray:207.35;stroke-dashoffset:207.35;transition:stroke-dashoffset .25s}.tm-video-ring>span{position:absolute;inset:0;display:grid;place-items:center;font:700 15px system-ui;color:#174e3a}
  .tm-video-panel .tm-status{margin:0 0 14px;padding:10px 12px;min-height:0;border-radius:9px;background:#e5eee8;color:#41614e;font:13px/1.5 system-ui;overflow-wrap:anywhere}.tm-video-panel .tm-status[data-kind=network]{background:#f7eedb;color:#765c27}.tm-video-panel .tm-status[data-kind=error]{background:#f8e9e4;color:#834331}
  .tm-video-shell{position:relative;margin:0;background:#102e24;border:1px solid #b2c7b8;border-radius:13px;overflow:hidden;color:#fff}.tm-video-stage{position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;background:#14352a}.tm-video-stage>video,.tm-video-stage>svg{display:block;width:100%;height:100%;object-fit:contain}.tm-video-stage>.tm-fullcaption{display:block;position:absolute;bottom:10px;left:50%;transform:translateX(-50%);width:max-content;max-width:90%;margin:0;padding:4px 9px;background:#071b16ed;border-radius:4px;color:#fff;font:500 clamp(12px,1.5vw,20px)/1.4 system-ui;text-align:center;pointer-events:none}.tm-video-stage>.tm-fullcaption:empty{display:none}
  .tm-video-toolbar{padding:8px 10px 10px;background:#102e24}.tm-video-timeline{display:flex;align-items:center;gap:10px;font:500 11px system-ui;font-variant-numeric:tabular-nums;color:#c8dfd0}.tm-video-timeline>span{min-width:33px}.tm-video-timeline>span:last-child{text-align:right}.tm-video-panel .tm-video-timeline input{display:block;flex:1;min-width:0;width:100%;height:26px;appearance:none;-webkit-appearance:none;margin:0;padding:0;border:0;border-radius:0;background:transparent;cursor:pointer;accent-color:#ace0be;touch-action:none}.tm-video-timeline input::-webkit-slider-runnable-track{height:4px;border-radius:9px;background:linear-gradient(to right,#a6e1b9 var(--played),#ffffff35 var(--played))}.tm-video-timeline input::-webkit-slider-thumb{-webkit-appearance:none;width:13px;height:13px;margin-top:-4.5px;border:0;border-radius:50%;background:#c2efcc}.tm-video-timeline input::-moz-range-track{height:4px;background:#ffffff35}.tm-video-timeline input::-moz-range-progress{height:4px;background:#a6e1b9}.tm-video-timeline input::-moz-range-thumb{width:13px;height:13px;border:0;border-radius:50%;background:#c2efcc}
  .tm-video-buttons{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:center;justify-items:center;gap:4px;max-width:440px;margin:3px auto 0}.tm-video-panel .tm-video-buttons>.tm-icon{width:40px;height:40px;min-height:40px;padding:10px;border:0;background:transparent;color:#e2f1e8}.tm-video-panel .tm-video-buttons>.tm-icon:hover:not(:disabled),.tm-video-panel .tm-video-buttons>.tm-icon[aria-expanded=true]{background:#ffffff20}.tm-video-panel .tm-video-buttons>[data-v=play]{background:#d2ecd9;color:#133b29}.tm-video-panel .tm-video-buttons>[data-v=askVoice][aria-pressed=true]{color:#fff;background:#ae433b}
  .tm-video-question{margin:14px 0 0;padding:14px;background:#eaf1ec;border:1px solid #c5d8ca;border-radius:13px;color:#183e33}.tm-video-question-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;font:650 15px system-ui}.tm-video-panel .tm-video-question-heading>.tm-icon{width:32px;height:32px;min-height:32px;padding:7px;border:0;background:transparent}.tm-video-messages{max-height:230px;overflow:auto;overflow-wrap:anywhere}.tm-video-messages:empty{display:none}.tm-video-messages p{padding:10px 12px;margin:8px 0;background:white;border-radius:9px;font:14px/1.55 system-ui;white-space:pre-wrap}.tm-video-compose{display:flex;align-items:flex-end;gap:8px;margin-top:10px}.tm-video-panel .tm-video-compose textarea{display:block;flex:1;min-width:0;width:100%;margin:0;padding:11px;border:1px solid #bdcfc2;border-radius:10px;background:#fff;color:#183e33;font:16px/1.45 system-ui;resize:vertical}.tm-video-panel .tm-video-compose>[data-v=send]{background:#17644f;color:#fff;border-color:#17644f}.tm-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
  .tm-video-saved{margin:18px 0 0;padding:13px 14px;border:1px solid #d2dfd6;border-radius:12px;background:#fff}.tm-video-saved>summary{font:650 14px/1.7 system-ui;min-height:28px;color:#315f47;cursor:pointer}.tm-video-library-actions{display:flex;justify-content:flex-end;margin:6px 0}.tm-video-saved-row{display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #e2eae4}.tm-video-saved-row>div{flex:1;min-width:0}.tm-video-saved-row strong{font:650 14px/1.4 system-ui;overflow-wrap:anywhere}.tm-video-saved-row p{margin:4px 0 0;color:#6b8173;font:12px/1.5 system-ui;overflow-wrap:anywhere}
  .tm-video-board-names{font:600 16px system-ui,sans-serif;fill:#b9dbc6}
  .tm-video-stage>.tm-video-brand-overlay{display:none;position:absolute;inset:0;pointer-events:none}
  .tm-video-stage>video:not([hidden])~.tm-video-brand-overlay{display:block}
  .tm-video-shell:fullscreen,.tm-video-shell.tm-theater{display:flex;flex-direction:column;justify-content:center;width:100%;height:100%;background:#0a2119;border:0;border-radius:0}.tm-video-shell.tm-theater{position:fixed;inset:0;z-index:100001}.tm-video-shell:fullscreen>.tm-video-stage,.tm-video-shell.tm-theater>.tm-video-stage{flex:1;min-height:0;aspect-ratio:auto}.tm-video-shell:fullscreen>.tm-video-toolbar,.tm-video-shell.tm-theater>.tm-video-toolbar{flex:none;width:100%;padding:6px max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom));background:#0a2119}.tm-video-shell:fullscreen .tm-video-buttons,.tm-video-shell.tm-theater .tm-video-buttons{max-width:440px}.tm-video-floating-question{position:absolute;right:14px;bottom:105px;width:min(420px,calc(100% - 28px));max-height:60%;overflow:auto;margin:0;z-index:8;box-shadow:0 5px 25px #0004}
  @media(max-width:600px){.tm-video-panel{padding:14px 12px;border-radius:0;scrollbar-gutter:auto}.tm-video-panel .tm-video-header{gap:10px;margin-bottom:14px}.tm-video-name{font-size:20px}.tm-video-header p{font-size:12px}.tm-video-panel .tm-context p{font-size:12px}.tm-video-settings{gap:12px;margin-bottom:14px}.tm-video-card{padding:14px;gap:10px}.tm-video-card-info strong{font-size:17px}.tm-video-card-info p{font-size:13px}.tm-video-toolbar{padding:6px 6px 8px}.tm-video-buttons{gap:2px}.tm-video-panel .tm-video-buttons>.tm-icon{width:38px;height:40px;min-height:40px;padding:9px}.tm-video-floating-question{bottom:99px}.tm-video-stage>.tm-fullcaption{font-size:12px;bottom:6px}}

  .tm-video-panel .tm-video-header{display:grid;grid-template-columns:42px minmax(0,1fr) 42px;gap:8px;margin-bottom:10px}.tm-video-header .tm-video-name{text-align:center}
  .tm-video-panel .tm-video-greeting{margin:0 0 14px;text-align:left;font:14px/1.5 system-ui;color:#536d60}.tm-video-panel .tm-context,.tm-video-panel .tm-context p{text-align:left}
  .tm-video-panel .sm-chevron,.tm-video-connection>summary::after{display:none!important}.tm-video-panel .tm-video-saved>summary{list-style:none}.tm-video-panel summary::-webkit-details-marker{display:none}.tm-video-panel summary::marker{content:''}
  .tm-video-panel .tm-video-buttons>button[data-v=play],.tm-video-panel .tm-video-buttons>button[data-v=play]:hover,.tm-video-panel .tm-video-buttons>button[data-v=play]:focus-visible,.tm-video-panel .tm-video-buttons>button[data-v=play]:active{background:#fffaf0!important;color:#0c3021!important;opacity:1}
  .tm-video-panel .tm-video-buttons>button[data-v=play] svg{color:#0c3021!important;opacity:1}
  .tm-video-panel .tm-video-buttons>button[data-v=askVoice][aria-busy=true]{background:#775e2b;color:white;animation:tm-mic-pulse 1s ease-in-out infinite}
  .tm-video-shell,.tm-video-shell:fullscreen,.tm-video-shell.tm-theater{border:3px solid #e4bf4e}.tm-video-creation{flex-wrap:wrap}
  .tm-video-shell.tm-theater>.tm-video-toolbar{position:absolute;left:0;right:0;bottom:0;z-index:5;background:linear-gradient(transparent,#081f18f5 20%);transition:opacity .2s,transform .2s}.tm-video-shell.tm-theater>.tm-video-stage{height:100%;flex:1}
  .tm-video-shell.tm-theater.tm-video-controls-hidden>.tm-video-toolbar{opacity:0;transform:translateY(100%);pointer-events:none}
  @keyframes tm-mic-pulse{50%{opacity:.6}}
  @media(max-width:600px){.tm-video-panel .tm-video-greeting{font-size:13px}.tm-video-header .tm-video-name{font-size:20px}}
  @media(prefers-reduced-motion:reduce){.tm-ring-value,.tm-video-shell.tm-theater>.tm-video-toolbar{transition:none}.tm-video-panel .tm-video-buttons>button[data-v=askVoice][aria-busy=true]{animation:none}}

  `;
  document.head.appendChild(style);global.SciMentraSavedVideoUI=Object.freeze({open});
})(window);

