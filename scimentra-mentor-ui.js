/* Prepared Personal Tutor and legacy mentoring for the QR-selected chapter. */
(function(global){
  'use strict';
  let current=null;
  function open(context,chosen,topic,profile={}){
    const student=profile.role==='student',toolName=student?'Personal Tutor':'Teacher Mentor';
    const reusedHistory=current?.({reuseHistory:true});
    const C=global.SciMentraMentorContract, S=global.SciMentraMentorStorage, G=global.SciMentraGeminiConnection;
    if(!C || !S || !G || !global.SciMentraChalkBoard || !global.SciMentraLiveAudio || !global.SciMentraLessonPlayer || !global.SciMentraSelect || (student&&!global.SciMentraPersonalPlayer))throw Error('Refresh this page to load '+toolName+'.');
    const headings=[...new Set((chosen?.length?chosen:[String(topic || '').trim() || 'Chapter overview']).map(String).filter(Boolean))];
    C.scope({...context,subtopic:headings[0]});
    const overlay=document.createElement('div');overlay.className='tm-overlay';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label',toolName);
    overlay.innerHTML=`<section class="tm-panel"><header class="tm-header"><div><strong>${toolName}</strong><p data-tm="greeting"></p></div><button data-tm="close" aria-label="Close ${toolName}">Close</button></header><div class="tm-context" data-tm="context"></div>
      <details class="tm-connection" data-tm="connectionDetails"><summary>My Gemini connection</summary><div data-tm="connection"></div></details>
      <div data-tm="workspace"><div class="tm-topic"><span class="tm-topic-label">Choose a subtopic</span><div class="tm-topic-picker" data-tm="topicPicker"><button type="button" class="tm-topic-trigger" data-tm="topic" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label="Choose a subtopic"><span class="tm-topic-value" data-tm="topicValue">Select a subtopic to begin</span><svg class="tm-chevron" viewBox="0 0 20 20" width="20" height="20"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg></button><div class="tm-topic-menu" data-tm="topicMenu" hidden><div class="tm-topic-search-wrap"><input class="tm-topic-search" data-tm="topicSearch" type="search" placeholder="Search subtopics" aria-label="Search subtopics"></div><div class="tm-topic-options" data-tm="topicOptions" role="listbox" aria-label="Chapter subtopics"></div><p class="tm-topic-count" data-tm="topicCount"></p></div></div></div>
      <div class="tm-settings"><label>Explanation <select data-tm="language" aria-label="Explanation"><option>English</option><option>Telugu</option></select></label><button data-tm="prepare">Prepare lesson</button><button data-tm="regenerate">Prepare again</button><button data-tm="cancelPrepare" hidden>Cancel preparation</button></div>
      <div class="tm-board" data-tm="shell"><svg data-tm="svg" xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1920 1080" font-family="system-ui,sans-serif" role="img" aria-label="Visual teaching board"><g transform="scale(2)"><text class="tm-brand" x="42" y="30">SciMentra · ${toolName}</text><text class="tm-heading" x="42" y="74" data-tm="heading"></text><g data-tm="ink"></g><g data-tm="pen" visibility="hidden" pointer-events="none"><g transform="rotate(-36)"><rect y="-3" width="18" height="6" rx="1.5" fill="#fff5da"/></g></g><text class="tm-footer" x="42" y="508" data-tm="count"></text></g></svg><p class="tm-hint" data-tm="hint">Choose a subtopic to prepare its visual lesson.</p><p class="tm-fullcaption" data-tm="fullcaption"></p><div class="tm-fscontrols"><button data-tm="fsplay" aria-label="Play class" title="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l12-7z" fill="currentColor"/></svg></button><button data-tm="fspause" aria-label="Pause class" title="Pause"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14M16 5v14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button><button data-tm="exit" aria-label="Exit full screen" title="Exit full screen"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h6V3m12 6h-6V3M3 15h6v6m12-6h-6v6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div></div>
      <div class="tm-timeline" data-tm="timeline"><div class="tm-timeline-labels"><span data-tm="position">Class playback</span><span data-tm="clock">0:00</span></div><input type="range" data-tm="seek" aria-label="Class playback position" min="0" max="1" step="0.1" value="0" disabled><small data-tm="seekHelp">Drag to move backward or forward through the class.</small></div>
      <p class="tm-caption" data-tm="caption" aria-live="polite"></p><div class="tm-controls"><button data-tm="play">Play class</button><button data-tm="pause">Pause</button><button data-tm="stop">Stop</button><button data-tm="repeat">Explain again</button><button data-tm="example">Another example</button><button data-tm="previous">Previous step</button><button data-tm="next">Next step</button><button data-tm="nexttopic">Next subtopic</button><button data-tm="preview">Show on board</button><button data-tm="full">Full screen</button><button data-tm="resume" hidden>Return to lesson</button></div>
      <section class="tm-question"><label for="tm-question-input">Ask about this subtopic</label><textarea id="tm-question-input" data-tm="question" rows="2" maxlength="1500" placeholder="Ask for an explanation or a worked example"></textarea><div class="tm-controls"><button data-tm="ask">Ask a question</button><button data-tm="microphone">Ask by voice</button></div><p data-tm="heard"></p></section>
      <div class="tm-controls"><button data-tm="image">Generate Biology illustration</button><label data-tm="paidLabel"><input type="checkbox" data-tm="paidConsent">Use my Gemini project's paid image quota for this illustration</label></div>
      <details class="tm-saved"><summary>Saved lessons and downloads</summary><p>Lessons and generated voice are saved on this device for replay. Prepared lesson content can also be reused from SciMentra.</p><div class="tm-controls"><button data-tm="saved">Show saved lessons</button><button data-tm="shared">Browse SciMentra saved lessons</button><button data-tm="download">Download lesson notes</button><button data-tm="record">Record lesson video</button><button data-tm="video" hidden>Download video</button><button data-tm="clearAudio">Clear saved voice on this device</button></div><div data-tm="savedList"></div></details>
      <div class="tm-controls"><button data-tm="usage">Show my usage</button><a data-tm="admin" href="scimentra-mentor-admin.html" target="_blank" rel="noopener" hidden>Academic In-charge settings</a></div><p data-tm="usageText"></p></div><p class="tm-status" data-tm="status" role="status"></p></section>`;
    document.body.appendChild(overlay);
    const P=global.SciMentraLessonPlayer,D=global.SciMentraSelect;
    const q=name=>overlay.querySelector('[data-tm="'+name+'"]');
    const oldOverflow=document.body.style.overflow,oldFocus=document.activeElement;
    document.body.style.overflow='hidden';D.enhance(overlay);
    q('close').textContent='← Back';q('close').setAttribute('aria-label',student?'Back to Student AI Learning Tools':profile.adminPreview?'Back to lesson check':'Back to Teacher Tools');
    const studentPlayer=student?global.SciMentraPersonalPlayer.mount(overlay,q):null;
    let closed=false,busy=false,playing=false,selected='',lesson=null,frames=[],index=0,seconds=0,epoch=0,ticket=0,scope=null,mainLesson=null,voiceQuestion=false;
    let timeline=new P.Timeline(),scrubbing=false,resumeAfterSeek=false,navigation=null,emptyNote='Choose a subtopic to prepare its class.';
    let preparation=null;
    function endPreparation(){if(!preparation)return;clearInterval(preparation.timer);preparation.controller.abort();preparation=null;}
    const shell=q('shell');let controlsTimer=0;
    function revealControls(){if(closed)return;shell.classList.add('tm-controls-visible');clearTimeout(controlsTimer);controlsTimer=setTimeout(()=>{if(!closed&&!scrubbing&&playing&&(!studentPlayer||studentPlayer.help.hidden)&&!shell.querySelector('.tm-fscontrols :focus-visible, .tm-timeline :focus-visible, .tm-video-toolbar :focus-visible'))shell.classList.remove('tm-controls-visible');},2800);}
    for(const event of ['pointermove','pointerdown','touchstart','focusin','keydown'])shell.addEventListener(event,revealControls,{passive:true});
    let store=new S.Store(student?'student-preview-local':G.uid());
    const board=global.SciMentraChalkBoard.create(q('svg'));
    const status=message=>{if(!closed){q('status').textContent=message;if(student)q('status').hidden=!message;}};
    const call=(path,data,method='POST',signal)=>{if(student)throw Error('Live student AI is not enabled. A student-eligible service must be configured.');return G.call(path,data,profile,method,signal);};
    const pilot={active:false,available:false,connected:false,id:null,api:null};
    const introduced=new Set();
    const teacherBuffers=new Map();let teacherBufferBytes=0,audioPrep=false;
    function clearTeacherBuffers(){teacherBuffers.clear();teacherBufferBytes=0;}
    const live=student?new P.AdultPilotVoice():new global.SciMentraLiveAudio.LiveAudio({
      requestToken:value=>call('/live-token',{...value,subtopics:headings}),store,getOwner:()=>G.uid(),
      onTranscript:text=>{if(voiceQuestion){q('caption').textContent+=text;q('fullcaption').textContent=P.captionCues(q('caption').textContent).slice(-1)[0]?.text || '';}},
      onInputTranscript:text=>{q('heard').textContent+=' '+text;},onState:status,
      onInterruption:()=>{epoch++;playing=false;audioPrep=false;board.stop();status('Listening to your question.');update();},
      onBoard:async stage=>{if(closed)return;voiceQuestion=true;q('heading').textContent=stage.heading;setCaption('');q('hint').hidden=true;preparedStage=null;board.prepare(stage);board.finish();q('resume').hidden=false;update();},
      onSelectTopic:number=>{const name=headings[number-1];if(name)select(name);else status('Choose one of the listed subtopics.');},
      onError:error=>{if(!closed && !error.cancelled)status(error.message);},
      onConversationEnd:()=>{q('microphone').textContent='Ask by voice';status('Use Return to lesson to continue your class.');}
    });
    const recorder=new S.Recorder(q('svg'),live,message=>{status(message);if(!closed && !recorder.running && recorder.blob){q('record').textContent='Record class video';q('video').hidden=false;}});
    for(const [label,value] of [['School',profile.schoolName],['Class',context.className],['Subject',context.subject],['Chapter',context.chapter]])if(value){const p=document.createElement('p');p.textContent=label+': '+value;q('context').appendChild(p);}
    q('connectionDetails').open=true;
    let connectionStamp=null,identitySeen=false;
    q('connection').addEventListener('gemini-identity',event=>{
      if(closed||student)return;const initial=!identitySeen;identitySeen=true;if(store.owner===event.detail.uid)return;
      ticket++;endPreparation();busy=false;pause(initial?'Choose a subtopic to begin.':'Teacher account changed. Connect your Gemini project to continue.');
      store=new S.Store(event.detail.uid);live.o.store=store;introduced.clear();clearTeacherBuffers();connectionStamp=null;q('admin').hidden=true;q('savedList').replaceChildren();q('usageText').textContent='';
      if(recorder.running)recorder.stop().then(()=>{recorder.blob=null;q('video').hidden=true;});else recorder.blob=null;q('video').hidden=true;
      if(initial && selected)prepare();
    });
    q('connection').addEventListener('gemini-connection',async event=>{
      if(closed||student)return;store=new S.Store(event.detail.uid);live.o.store=store;
      if(connectionStamp && (!event.detail.connected || connectionStamp!==event.detail.updatedAt)){pause('Your Gemini connection changed. Play starts a fresh voice session.');clearTeacherBuffers();}
      connectionStamp=event.detail.updatedAt || null;q('connectionDetails').open=!event.detail.connected;
      if(event.detail.connected)try{await call('/admin',null,'GET');if(!closed)q('admin').hidden=false;}catch(_){}
    });
    let parentUnmount=()=>{};
    const unmount=student?()=>parentUnmount():G.mount(q('connection'));
    if(student){
      const details=q('connectionDetails');details.hidden=false;details.open=false;
      const summary=details.querySelector('summary');summary.textContent='Parent API Connection · Not connected';
      const parentPanel=document.createElement('section');parentPanel.className='tm-gemini';parentPanel.setAttribute('aria-label','Parent-owned API connection');
      const owner=document.createElement('strong');owner.textContent='Connect Parent AI';
      const description=document.createElement('p');description.textContent='Sign in with your Google account to manage your connection.';
      const parentState=document.createElement('p');parentState.setAttribute('role','status');parentState.textContent='Student AI provider setup is pending.';
      const privacy=document.createElement('p');privacy.textContent='Your API key is encrypted on the server.';privacy.hidden=true;
      const controls=document.createElement('div');controls.className='tm-gemini-controls';
      const button=(title)=>{const b=document.createElement('button');b.type='button';b.textContent=title;b.hidden=true;controls.append(b);return b;};
      const signIn=button('Sign in with Google'),signOut=button('Sign out'),change=button('Change Key'),revoke=button('Disconnect');
      const registerBox=document.createElement('section');registerBox.hidden=true;registerBox.setAttribute('aria-label','Register parent account');
      const registerLabel=document.createElement('label'),registerCheck=document.createElement('input');registerCheck.type='checkbox';
      registerLabel.append(registerCheck,document.createTextNode(' I confirm that I am a parent or legal guardian registering for Personal Tutor.'));
      const registerButton=document.createElement('button');registerButton.type='button';registerButton.textContent='Register Parent Account';registerButton.disabled=true;
      registerCheck.onchange=()=>{registerButton.disabled=!registerCheck.checked;};registerBox.append(registerLabel,registerButton);
      const pilotBox=document.createElement('section');pilotBox.hidden=true;pilotBox.setAttribute('aria-label','Adult-only AI provider evaluation');
      const pilotTitle=document.createElement('strong');pilotTitle.textContent='Connect Workers AI';
      const pilotInfo=document.createElement('p');pilotInfo.textContent='Approved administrator test only. Not available to students.';
      const consent=(text)=>{const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';label.append(check,document.createTextNode(' '+text));pilotBox.append(label);return check;};
      pilotBox.append(pilotTitle,pilotInfo);
      const consentCheck=consent('I confirm I will test this myself as an adult and accept any API usage charges on my account.');
      let changing=false;
      const getKey=document.createElement('a');getKey.href='https://developers.cloudflare.com/workers-ai/get-started/rest-api/';getKey.target='_blank';getKey.rel='noopener noreferrer';getKey.textContent='Get API Key';
      const fields=document.createElement('div');fields.hidden=true;
      const input=(name,kind)=>{const label=document.createElement('label'),field=document.createElement('input');field.type=kind;field.autocomplete='off';field.spellcheck=false;field.autocapitalize='off';label.append(document.createTextNode(name),field);fields.append(label);return field;};
      fields.append(getKey);
      const account=input('Account ID','text'),tokenField=input('API Key (Workers AI token)','password');account.placeholder='Paste Account ID';tokenField.placeholder='Paste API key';account.maxLength=32;tokenField.maxLength=512;
      const testSave=document.createElement('button');testSave.type='button';testSave.textContent='Test Connection & Save';fields.append(testSave);
      const startPilot=document.createElement('button');startPilot.type='button';startPilot.textContent='Continue';startPilot.hidden=true;
      const simpler=document.createElement('button');simpler.type='button';simpler.textContent='Explain more simply';simpler.hidden=true;simpler.onclick=async()=>{if(pilot.active&&await prepare(true,'','simpler'))safePlay({skipIntro:true});};q('example').after(simpler);
      const stopPilot=document.createElement('button');stopPilot.type='button';stopPilot.textContent='End test';stopPilot.hidden=true;
      pilotBox.append(fields,startPilot,stopPilot);
      function resetPilot(message){
        const wasActive=pilot.active;pilot.active=false;pilot.id=null;live.setRemote(null);consentCheck.checked=false;changing=false;tokenField.value='';account.value='';startPilot.hidden=true;stopPilot.hidden=true;fields.hidden=true;simpler.hidden=true;
        notice.textContent='Prepared lessons · Live questions are not available yet.';q('regenerate').hidden=true;label.hidden=false;q('example').textContent='Go to worked example';
        if(wasActive){ticket++;pause(message||'Adult test ended.');lesson=null;frames=[];scope=null;index=0;seconds=0;busy=false;timeline=new P.Timeline();clearBoard();update();}
      }
      function renderPilot(){pilotBox.hidden=!pilot.available;const permitted=pilot.available&&consentCheck.checked;fields.hidden=!pilot.available||(pilot.connected&&!changing)||pilot.active;testSave.disabled=!permitted;startPilot.hidden=!pilot.available||!pilot.connected||pilot.active||changing;startPilot.disabled=!permitted;stopPilot.hidden=!pilot.active;simpler.hidden=!pilot.active;change.hidden=!pilot.available||!pilot.connected||changing;}
      consentCheck.onchange=()=>{if(pilot.active&&!consentCheck.checked)resetPilot('Test ended.');renderPilot();};
      change.onclick=()=>{resetPilot('Connection settings opened.');changing=true;details.open=true;renderPilot();};
      startPilot.onclick=()=>{if(!pilot.available||!pilot.connected||!consentCheck.checked)return;pilot.active=true;notice.textContent='ADULT-ONLY TEST · Not for student use. Requests use your own Workers AI quota.';q('regenerate').hidden=false;label.hidden=true;q('example').textContent='Another example';details.open=false;renderPilot();if(selected)prepare(true);};
      stopPilot.onclick=()=>{resetPilot('Adult test ended.');renderPilot();};
      parentPanel.append(owner,description,parentState,privacy,controls,registerBox,pilotBox);q('connection').replaceChildren(parentPanel);
      let parentAuth=null,unsubscribeParent=()=>{},parentVersion=0;
      parentUnmount=()=>{parentVersion++;unsubscribeParent();tokenField.value='';if(parentAuth)parentAuth.signOut().catch(()=>{});};
      const configuredParentEndpoint=global.SciMentraMentorConfig?.endpoint;
      if(configuredParentEndpoint)try{
        const endpoint=new URL(configuredParentEndpoint);
        if(endpoint.protocol==='https:'&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash&&endpoint.pathname==='/'){
          async function parentRequest(method='GET',path='/parent/connection',payload,signal){
            if(!parentAuth?.currentUser)throw Error('Sign in with the parent account.');
            const response=await fetch(endpoint.origin+path,{method,credentials:'omit',cache:'no-store',headers:{'X-Parent-Token':await parentAuth.currentUser.getIdToken(true),...(payload?{'Content-Type':'application/json'}:{})},...(payload?{body:JSON.stringify(payload)}:{}),signal:signal||AbortSignal.timeout(path.endsWith('/lesson')?140000:130000)});
            if(response.ok&&path.endsWith('/voice'))return response.arrayBuffer();
            const data=await response.json();if(!response.ok)throw Error(data.message||'Parent connection unavailable.');return data;
          }
          pilot.api=(path,data,signal)=>{if(!pilot.available||!consentCheck.checked)throw Error('Adult test consent is required.');return parentRequest('POST',path,{...data,adultOnly:true,costConsent:true},signal);};
          async function manage(fn){signIn.disabled=signOut.disabled=revoke.disabled=change.disabled=true;try{await fn();}catch(e){if(!closed)parentState.textContent=e.message||'Parent connection unavailable.';}finally{if(!closed)signIn.disabled=signOut.disabled=revoke.disabled=change.disabled=false;}}
          async function refreshParent(user){
            const own=++parentVersion;if(closed)return;
            signIn.hidden=!!user;signOut.hidden=!user;revoke.hidden=true;registerBox.hidden=true;registerCheck.checked=false;registerButton.disabled=true;
            description.hidden=!!user;
            summary.textContent='Parent API Connection · Not connected';
            if(!user){pilot.available=pilot.connected=false;privacy.hidden=true;resetPilot();renderPilot();parentState.textContent='Sign in to register your parent account.';return;}
            try{const data=await parentRequest();if(closed||own!==parentVersion)return;
              summary.textContent=data.adultPilotConnected?'Parent API Connection · Connected (test)':data.registered?'Parent API Connection · Registered':'Parent API Connection · Signed in';
              parentState.textContent=data.adultPilotConnected?'Connected.':data.adultPilotAvailable?'Get your API key and paste it below.':data.registered?'Parent account registered. Prepared lessons are available. Live AI is not enabled yet.':data.registrationAvailable?'Complete your one-time parent registration.':data.existingTeacherConnection?'This account is connected to Teacher Mentor. Use a separate parent account or request dual-role access.':'Parent registration is not available for this account.';
              registerBox.hidden=data.registrationAvailable!==true;
              if(data.registered&&!data.adultPilotAvailable)details.open=false;
              pilot.available=data.adultPilotAvailable===true;pilot.connected=data.adultPilotConnected===true;if(!pilot.available||!pilot.connected&&pilot.active)resetPilot();privacy.hidden=!pilot.available;renderPilot();
              revoke.hidden=!data.connected;if(data.connected&&data.ready)details.open=false;
            }catch(e){if(!closed&&own===parentVersion)parentState.textContent=e.message;}
          }
          fetch(endpoint.origin+'/parent/connection-status',{method:'GET',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8000)})
            .then(r=>r.ok?r.json():null).then(async result=>{
              if(closed||!result||result.ownership!=='parent')return;
              parentState.textContent=result.message||'Student AI provider setup is pending.';
              const config=global.SciMentraMentorConfig?.teacherFirebase,sharedProject=result.firebase?.projectId;
              if(!result.authReady||!config?.projectId||config.projectId!==sharedProject||!global.firebase)return;
              const app=global.firebase.apps.find(a=>a.name==='scimentraParent')||global.firebase.initializeApp(config,'scimentraParent');
              if(app.options.projectId!==config.projectId)throw Error('Parent authentication configuration changed. Refresh the page.');
              parentAuth=app.auth();await parentAuth.setPersistence(global.firebase.auth.Auth.Persistence.NONE);
              if(closed)return;
              const provider=()=>{const p=new global.firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
              signIn.onclick=()=>manage(async()=>{await parentAuth.signInWithPopup(provider());if(closed)await parentAuth.signOut();});
              signOut.onclick=()=>manage(async()=>{resetPilot();await parentAuth.signOut();});
              registerButton.onclick=()=>manage(async()=>{
                if(registerBox.hidden||!registerCheck.checked||!parentAuth.currentUser)return;
                registerButton.disabled=true;const uid=parentAuth.currentUser.uid;
                try{
                  const tokenInfo=await parentAuth.currentUser.getIdTokenResult();
                  if(!tokenInfo.authTime||Date.now()-Date.parse(tokenInfo.authTime)>240000)await parentAuth.currentUser.reauthenticateWithPopup(provider());
                  if(closed||parentAuth.currentUser?.uid!==uid||!registerCheck.checked)return;
                  await parentRequest('POST','/parent/register',{guardianDeclaration:true,consentVersion:'parent-preview-v1'});
                  if(!closed&&parentAuth.currentUser?.uid===uid)await refreshParent(parentAuth.currentUser);
                }finally{if(!closed)registerButton.disabled=!registerCheck.checked||registerBox.hidden;}
              });
              testSave.onclick=()=>manage(async()=>{if(!pilot.available||!consentCheck.checked||!parentAuth.currentUser)return;const accountId=account.value.trim(),apiToken=tokenField.value.trim();if(!accountId||!apiToken)throw Error('Enter Account ID and API Key.');tokenField.value='';testSave.disabled=true;parentState.textContent='Testing connection…';try{await parentAuth.currentUser.reauthenticateWithPopup(provider());await pilot.api('/parent/pilot/connect',{accountId,apiToken,adultOnly:true,costConsent:true});changing=false;account.value='';await refreshParent(parentAuth.currentUser);if(pilot.connected&&consentCheck.checked){parentState.textContent='Connected.';startPilot.click();}}finally{renderPilot();}});
              revoke.onclick=()=>manage(async()=>{if(!parentAuth.currentUser)return;resetPilot();await parentAuth.currentUser.reauthenticateWithPopup(provider());await parentRequest('DELETE');await refreshParent(parentAuth.currentUser);});
              unsubscribeParent=parentAuth.onAuthStateChanged(refreshParent,e=>{if(!closed)parentState.textContent=e.message;});
            }).catch(()=>{if(!closed)parentState.textContent='Parent connection is not available yet.';});
        }
      }catch(_){};
      const notice=document.createElement('p');notice.className='tm-status tm-student-notice';notice.textContent='Prepared lessons · Live questions are not available yet.';
      q('workspace').prepend(notice);
      const label=document.createElement('label'),toggle=document.createElement('input');toggle.type='checkbox';label.append(toggle,document.createTextNode(' Device voice'));q('language').closest('.tm-settings').append(label);toggle.onchange=()=>{pause('');live.enabled=toggle.checked;if(selected)showFrame(false);update();};
      studentPlayer.options.append(label);q('language').value='English';q('language').closest('label').hidden=false;q('regenerate').hidden=true;
      q('question').closest('section').hidden=true;q('shared').hidden=true;q('record').hidden=true;q('video').hidden=true;q('clearAudio').hidden=true;q('usage').hidden=true;q('usageText').hidden=true;q('image').hidden=true;q('paidLabel').hidden=true;q('admin').hidden=true;
      q('example').textContent='Go to worked example';q('download').textContent='Download lesson notes';
      q('saved').hidden=true;q('savedList').hidden=true;
    }
    function currentScope(){return C.scope({...context,subtopic:selected,language:q('language').value,duration:'complete'});}
    let preparedStage=null,preparedPage=-1,preparedImage=null;
    function compile(value){
      let step=0;
      return value.stages.flatMap(stage=>{
        const count=board.pages(stage),first=step;step+=count;
        return (student?P.teachingFrames(stage,count):P.teacherFrames(stage,count)).map(frame=>({...frame,step:first+frame.page}));
      });
    }
    function stepTotal(){return (frames.at(-1)?.step??-1)+1;}
    function stepStart(at){return Math.max(0,frames.findIndex(f=>f.step===at));}
    function renderFrame(frame,elapsed,duration){
      const progress=P.frameProgress(frame,elapsed,duration);
      if(frame.legacy)board.paint(progress);else board.paintTargets(frame.completed,frame.targets,progress);
    }
    function setCaption(text){if(q('caption').textContent!==text)q('caption').textContent=text;if(q('fullcaption').textContent!==text)q('fullcaption').textContent=text;}
    function syncPosition(){
      const at=timeline.position(index,seconds),total=timeline.total;
      q('seek').max=String(total || 1);if(!scrubbing)q('seek').value=String(at);
      q('seek').style.setProperty('--played',String(total?Math.min(100,at/total*100):0)+'%');
      q('position').textContent=frames.length?'Step '+(frames[index].step+1)+' of '+stepTotal():'Class playback';
      q('clock').textContent=P.clock(at)+(total?' / '+(timeline.exact?'':'~')+P.clock(total):'');
      q('seek').setAttribute('aria-valuetext',frames.length?'Step '+(frames[index].step+1)+' of '+stepTotal()+', '+P.clock(at):'No class prepared');
      q('seekHelp').textContent='Drag to move backward or forward'+(timeline.exact?'.':student?'. The total updates as the voice plays.':'. The total updates as teacher voice is prepared.');
      studentPlayer?.timeline(at,total,timeline.exact);
    }
    function update(){
      if(closed)return;const ready=frames.length>0;
      for(const name of ['play','repeat','preview','download','record','example'])q(name).disabled=!ready || busy || (playing && name!=='record' && !(name==='preview'&&audioPrep));
      q('play').textContent=audioPrep?'Preparing voice…':playing?'Teaching…':seconds>0?'Resume class':'Play class';q('fsplay').disabled=q('play').disabled;q('fsplay').hidden=playing;q('fspause').hidden=!playing;if(!playing)revealControls();
      q('pause').disabled=q('fspause').disabled=!playing;q('stop').disabled=!ready && !playing;
      for(const name of ['prepare','regenerate','ask','microphone'])q(name).disabled=busy || !selected;
      q('previous').disabled=!ready||busy||(frames[index]?.step===0&&index===0&&seconds===0);q('next').disabled=!ready||busy||frames[index]?.step>=stepTotal()-1;
      q('nexttopic').disabled=busy || !selected || headings.indexOf(selected)>=headings.length-1;
      q('cancelPrepare').hidden=!preparation;q('language').disabled=busy||student;D.sync(overlay);
      q('image').hidden=q('paidLabel').hidden=student||!/bio|botany|zoology/i.test(context.subject) || !frames[index]?.stage.illustrationPrompt;
      q('hint').hidden=(ready&&!audioPrep) || voiceQuestion;q('hint').textContent=emptyNote;
      q('shell').classList.toggle('tm-buffering',audioPrep);
      q('seek').disabled=!ready || busy || voiceQuestion;
      overlay.setAttribute('aria-busy',String(busy));syncPosition();
      studentPlayer?.update({ready,busy,playing,selected,emptyNote,voiceEnabled:pilot.active||live.enabled,expanded:shell.classList.contains('tm-theater')});
    }
    function clearBoard(){preparedStage=null;board.clear();q('heading').textContent=selected.length>62?selected.slice(0,59)+'…':selected;q('count').textContent='';q('caption').textContent='';q('fullcaption').textContent='';}
    function showFrame(full=false){
      const frame=frames[index];if(!frame)return;
      q('heading').textContent=frame.stage.heading.length>62?frame.stage.heading.slice(0,59)+'…':frame.stage.heading;q('count').textContent='Step '+(frame.step+1)+' of '+stepTotal()+' · '+selected;
      if(preparedStage!==frame.stage||preparedPage!==frame.page||preparedImage!==frame.stage.image){board.prepare(frame.stage,frame.page,frame.stage.image);preparedStage=frame.stage;preparedPage=frame.page;preparedImage=frame.stage.image;}
      setCaption(playing&&seconds===0?'':frame.narration);
      if(full)board.finish();else renderFrame(frame,seconds,timeline.durations[index]||1);syncPosition();
    }
    function pause(message='Paused. Play continues from this position.'){
      epoch++;playing=false;audioPrep=false;live.stop();board.stop();voiceQuestion=false;q('microphone').textContent='Ask by voice';update();status(message);
    }
    function snapshot(){return {lesson,frames,index,seconds,scope,timeline};}
    function load(value,wanted){clearTeacherBuffers();scope=wanted;lesson=value;frames=compile(value);index=0;seconds=0;timeline=new P.Timeline(frames);busy=false;showFrame(false);update();}
    async function prepare(force=false,question='',pilotMode='lesson'){
      if(!selected)return false;
      if(studentPlayer)studentPlayer.popup.hide();
      endPreparation();const previous=lesson?snapshot():null;pause('');const own=++ticket;
      if(question && !mainLesson && previous)mainLesson=previous;else if(!question)mainLesson=null;
      q('resume').hidden=!mainLesson;frames=[];lesson=null;index=0;seconds=0;timeline=new P.Timeline();busy=true;clearBoard();
      emptyNote=question?'Preparing your worked explanation…':'Preparing the class for '+selected+'…';update();status(emptyNote);
      const wanted=currentScope();
      if(!student){const controller=new AbortController(),started=Date.now();const tick=()=>{if(closed||own!==ticket||!busy)return;const elapsed=Math.floor((Date.now()-started)/1000);emptyNote='Preparing '+selected+'…\nElapsed: '+P.clock(elapsed)+' · Awaiting Gemini response';q('hint').textContent=emptyNote;status('Preparing and reviewing the lesson. Elapsed: '+P.clock(elapsed)+'. You can cancel preparation.');};preparation={controller,timer:setInterval(tick,1000)};tick();update();}
      try{
        let value;if(student&&pilot.active){const result=await pilot.api('/parent/pilot/lesson',{...wanted,mode:pilotMode});if(closed||own!==ticket||!pilot.active)return false;value=C.validate(result.lesson,wanted);pilot.id=result.id;live.setRemote((words,signal)=>pilot.api('/parent/pilot/voice',{id:pilot.id,text:words},signal));}
        else if(student&&!force && !question && wanted.language==='English')value=global.SciMentraPreparedScience?.patternLesson(wanted)||global.SciMentraPreparedMentor?.prepared(wanted);
        if(!student && !value && !force && !question){try{const saved=await store.get('lesson:'+C.key(wanted));if(saved?.teachingRevision===3 && Date.now()-saved.at<30*86400000)value=C.validate(saved.lesson,wanted);}catch(_){}}
        if(closed || own!==ticket)return false;
        if(student&&!value)throw Error('A prepared lesson is not available for this subtopic yet. Live student lesson generation is not configured.');
        if(!value){const path=question?'/question':profile.adminPreview?'/admin/preview':'/lesson';const result=await call(path,{...wanted,...(force?{regenerate:true}:{}),...(question?{question}:{})},'POST',preparation?.controller.signal);value=C.validate(result.lesson,wanted);}
        if(closed || own!==ticket)return false;
        endPreparation();load(value,wanted);
        if(!student&&!question)store.saveLesson(scope,lesson,3).catch(()=>{});
        if(own!==ticket || closed)return false;status(student?'':'Lesson ready. Press Play class. Teaching starts with the first voice section while the rest prepares in the background.');return true;
      }catch(error){if(closed || own!==ticket)return false;endPreparation();busy=false;emptyNote=student&&!pilot.active?'This subtopic does not have a prepared lesson yet. Choose another subtopic.':String(error.message||'Lesson preparation failed.').slice(0,220);update();status(error.message);return false;}
    }
    async function playTeacher(own,{single,skipIntro,singleStep}){
      const alive=()=>!closed&&own===epoch;
      const startIndex=index,startSeconds=seconds;
      const introKey=C.key(scope);
      const addIntro=!skipIntro&&!introduced.has(introKey);
      const sections=P.teacherSections(frames),firstSection=sections.findIndex(s=>s.parts.some(p=>p.index===startIndex));
      const greeting=addIntro?[{text:[q('greeting').textContent,'Class: '+context.className+'.','Subject: '+context.subject+'.','Chapter: '+context.chapter+'.','Subtopic: '+selected+'.'].join(' '),intro:true,offset:0}]:[];
      const requested=[...greeting,...sections.slice(Math.max(0,firstSection)).filter(s=>!single||s.step===singleStep).map(s=>({...s,offset:0}))];
      audioPrep=true;update();setCaption('');
      let completed=0,started=false,waitingSince=Date.now(),activeFrame=-2;
      const progressNote=()=>{if(!alive()||!audioPrep)return;const message=(started?'Preparing the next spoken explanation':'Preparing the first spoken explanation')+' · '+P.clock((Date.now()-waitingSince)/1000)+' elapsed';q('hint').hidden=false;q('hint').textContent=message;status(message+' · '+completed+' of '+requested.length+' voice sections ready.');};
      const progressTimer=setInterval(progressNote,1000);progressNote();
      try{await live.playProgressive(requested,{
        prepare:async entry=>{
          const key=await S.audioKey(scope,'cue-v1|'+entry.text);if(!alive())throw Object.assign(Error('Voice session cancelled.'),{cancelled:true});
          let buffer=teacherBuffers.get(key);
          if(!buffer){
            buffer=await live.prepareCue(scope,entry.text,key);if(!alive())throw Object.assign(Error('Voice session cancelled.'),{cancelled:true});
            const bytes=buffer.length*buffer.numberOfChannels*4;
            for(const [oldKey,oldBuffer] of teacherBuffers){if(teacherBufferBytes+bytes<=64*1024*1024)break;teacherBuffers.delete(oldKey);teacherBufferBytes-=oldBuffer.length*oldBuffer.numberOfChannels*4;}
            if(bytes<=64*1024*1024){teacherBuffers.set(key,buffer);teacherBufferBytes+=bytes;}
          }
          entry.captions=P.captionCues(entry.text);
          if(!entry.intro){
            entry.timings=P.sectionTiming(entry,buffer.duration);
            for(const timing of entry.timings)timeline.measure(timing.index,timing.duration);
            const resume=entry.timings.find(t=>t.index===startIndex);if(resume)entry.offset=resume.start+Math.min(startSeconds,resume.duration);
          }
          return buffer;
        },
        onPrepared:()=>{if(!alive())return;completed++;syncPosition();progressNote();},
        onRetry:()=>{if(alive())status('Reconnecting the teacher voice. Prepared sections are kept.');},
        onBuffering:waiting=>{if(!alive())return;audioPrep=waiting;if(waiting){waitingSince=Date.now();setCaption('');}update();if(waiting)progressNote();else status('Teaching · upcoming voice prepares in the background.');},
        onProgress:(entry,progress)=>{
          if(!alive())return;if(progress.audible){started=true;if(addIntro)introduced.add(introKey);}
          if(entry.intro){setCaption(progress.audible?P.captionAt(entry.captions,progress.seconds,progress.duration):'');return;}
          const timing=entry.timings.find(t=>progress.seconds<t.end)||entry.timings.at(-1);
          if(activeFrame!==timing.index){index=timing.index;seconds=Math.max(0,progress.seconds-timing.start);activeFrame=index;showFrame(false);}
          seconds=Math.min(timing.duration,Math.max(0,progress.seconds-timing.start));renderFrame(frames[index],seconds,timing.duration);setCaption(progress.audible?P.captionAt(entry.captions,progress.seconds,progress.duration):'');syncPosition();
        }
      });}finally{clearInterval(progressTimer);}
      if(!alive())return false;
      audioPrep=false;
      if(addIntro)introduced.add(introKey);
      setCaption('');syncPosition();return true;
    }
    async function play({single=false,skipIntro=false}={}){
      if(busy || playing || !frames.length)return;
      if(index===frames.length-1 && seconds>=timeline.durations[index]){index=0;seconds=0;}
      if(studentPlayer)studentPlayer.popup.hide();
      const singleStep=frames[index].step;
      const own=++epoch;playing=true;voiceQuestion=false;update();revealControls();
      try{
        await live.unlock();if(own!==epoch || closed)return;
        if(!student){
          if(!await playTeacher(own,{single,skipIntro,singleStep}))return;
          playing=false;audioPrep=false;update();status(single?'Explanation complete. Play continues from this position.':'Class complete. Replay any part, ask a question or choose the next subtopic.');return;
        }
        // The greeting and class details are already visible above the player.
        // Start the first teaching cue immediately so the timeline starts too.
        introduced.add(C.key(scope));
        while(index<frames.length){
          if(own!==epoch || closed)return;showFrame();update();
          const active=index,frame=frames[active];
          if(frame.narration){
            const key=student?undefined:await S.audioKey(scope,'cue-v1|'+frame.narration);if(own!==epoch||closed)return;
            const result=await live.narrate(scope,frame.narration,{key,buffered:true,offsetSeconds:seconds,expectedDuration:timeline.durations[active],onProgress:progress=>{
              if(own!==epoch||closed||active!==index)return;
              seconds=progress.seconds;if(progress.known)timeline.measure(active,progress.duration);
              renderFrame(frame,seconds,progress.duration);setCaption(progress.audible?frame.narration:'');syncPosition();
            }});
            if(own!==epoch||closed)return;timeline.measure(active,result.duration);seconds=result.duration;
          }else{timeline.measure(active,.001);seconds=.001;}
          renderFrame(frame,1,1);setCaption('');syncPosition();
          if(index===frames.length-1||(single&&frames[index+1].step!==singleStep))break;
          index++;seconds=0;
        }
        playing=false;update();status(single?'Explanation complete. Play continues from this position.':student?'Lesson complete. Replay any part or choose the next subtopic.':'Class complete. Replay any part, ask a question or choose the next subtopic.');
      }catch(error){if(own!==epoch || closed || error.cancelled)return;playing=false;audioPrep=false;board.stop();live.stop();update();q('hint').hidden=false;q('hint').textContent=String(error.message||'Voice preparation failed.').slice(0,220);status(error.message);}
    }
    const safePlay=options=>play(options).catch(error=>{playing=false;audioPrep=false;update();status(error.message);});
    function markTopic(title){selected=title;q('topicValue').textContent=title;q('topic').classList.add('has-selection');q('topic').setAttribute('aria-label','Choose a subtopic: '+title);q('topicMenu').hidden=true;q('topic').setAttribute('aria-expanded','false');for(const b of q('topicOptions').children)b.setAttribute('aria-selected',String(b.value===title));}
    function select(title){markTopic(title);prepare();}
    function filter(){const query=C.norm(q('topicSearch').value);let count=0;for(const b of q('topicOptions').children){b.hidden=!C.norm(b.value).includes(query);if(!b.hidden)count++;}q('topicCount').textContent=count+' of '+headings.length+' subtopics';}
    headings.forEach((title,i)=>{const b=document.createElement('button');b.type='button';b.className='tm-topic-option';b.setAttribute('role','option');b.setAttribute('aria-selected','false');b.value=title;b.textContent=(i+1)+'. '+title;b.onclick=()=>select(title);q('topicOptions').appendChild(b);});filter();
    function hideTopics(){q('topicMenu').hidden=true;q('topic').setAttribute('aria-expanded','false');}
    q('topic').onclick=()=>{D.closeAll();q('topicMenu').hidden=!q('topicMenu').hidden;q('topic').setAttribute('aria-expanded',String(!q('topicMenu').hidden));if(!q('topicMenu').hidden){q('topicSearch').value='';filter();q('topicSearch').focus();}};
    q('topicSearch').oninput=filter;
    q('topicMenu').onkeydown=event=>{const options=Array.from(q('topicOptions').children).filter(b=>!b.hidden),at=options.indexOf(document.activeElement);if(event.key==='Escape'){event.stopPropagation();hideTopics();q('topic').focus();}else if(['ArrowDown','ArrowUp'].includes(event.key)&&options.length){event.preventDefault();options[(at+(event.key==='ArrowDown'?1:-1)+options.length)%options.length].focus();}else if(event.key==='Enter'&&document.activeElement===q('topicSearch')&&options[0]){event.preventDefault();select(options[0].value);}};
    q('language').onchange=()=>{if(selected)prepare();};
    q('cancelPrepare').onclick=()=>{ticket++;endPreparation();busy=false;emptyNote='Preparation cancelled. Select Prepare lesson to try again.';update();status(emptyNote);};
    q('prepare').onclick=()=>prepare();q('regenerate').onclick=()=>prepare(true);
    q('play').onclick=q('fsplay').onclick=()=>safePlay();q('pause').onclick=q('fspause').onclick=()=>pause();
    if(student){
      q('play').onclick=()=>{if(playing)pause();else{if(voiceQuestion||mainLesson)q('resume').click();safePlay();}};
      const skip=delta=>{if(!frames.length||busy)return;const at=Math.max(0,Math.min(timeline.total,timeline.position(index,seconds)+delta)),resume=playing;pause('');introduced.add(C.key(scope));const target=timeline.locate(at);index=target.index;seconds=target.seconds;showFrame(false);update();revealControls();if(resume&&at<timeline.total-.01)safePlay({skipIntro:true});};
      studentPlayer.rewind.onclick=()=>skip(-10);studentPlayer.forward.onclick=()=>skip(10);
      studentPlayer.helpButton.onclick=()=>{pause('');studentPlayer.popup.show();studentPlayer.moveHelp();update();revealControls();};
      studentPlayer.helpClose.onclick=()=>{studentPlayer.popup.hide();update();studentPlayer.helpButton.focus();};
    }
    q('stop').onclick=()=>{pause('Class stopped.');index=0;seconds=0;showFrame(false);setCaption('');update();};
    q('repeat').onclick=()=>{pause('');index=stepStart(frames[index].step);seconds=0;safePlay({single:true,skipIntro:true});};
    q('preview').onclick=()=>{pause('');showFrame();board.animate(3);q('caption').textContent='';q('fullcaption').textContent='';status('');};
    for(const [name,delta] of [['previous',-1],['next',1]])q(name).onclick=()=>{const resume=playing;pause('');index=stepStart(Math.max(0,Math.min(stepTotal()-1,frames[index].step+delta)));seconds=0;showFrame(false);update();if(resume)safePlay({skipIntro:true});};
    function beginSeek(){if(scrubbing || !frames.length || busy)return;resumeAfterSeek=playing;scrubbing=true;pause('');introduced.add(C.key(scope));}
    q('seek').onpointerdown=beginSeek;
    q('seek').oninput=()=>{const target=Number(q('seek').value);beginSeek();const at=timeline.locate(target);index=at.index;seconds=at.seconds;showFrame(false);update();};
    q('seek').onchange=()=>{if(!scrubbing)return;scrubbing=false;update();revealControls();if(resumeAfterSeek&&(!student||timeline.position(index,seconds)<timeline.total-.01))safePlay({skipIntro:true});else status('Position selected. Press Play class to continue.');};
    q('seek').onpointercancel=()=>{if(!scrubbing)return;scrubbing=false;syncPosition();revealControls();if(resumeAfterSeek)safePlay({skipIntro:true});};
    q('nexttopic').onclick=()=>{const next=headings[headings.indexOf(selected)+1];if(next)select(next);};
    q('example').onclick=async()=>{if(student&&pilot.active){if(await prepare(true,'','another-example'))safePlay({skipIntro:true});return;}if(student){const examples=frames.map((f,i)=>({f,i})).filter(({f,i})=>f.stage.kind==='worked-example'&&(i===0||frames[i-1].stage!==f.stage));if(!examples.length){status('No worked example is available for this prepared lesson.');return;}const next=examples.find(({i})=>i>index)||examples[0];pause('');index=next.i;seconds=0;showFrame(false);safePlay({skipIntro:true});return;}if(await prepare(false,'Explain another different worked example in full. State the question, show every solution step on the board, explain why each step is valid and check the answer.'))safePlay({skipIntro:true});};
    q('ask').onclick=async()=>{const question=q('question').value.trim();if(!question){status('Enter a question about this subtopic.');return;}q('question').value='';if(await prepare(false,question))safePlay({skipIntro:true});};
    q('resume').onclick=()=>{pause('');if(mainLesson){({lesson,frames,index,seconds,scope,timeline}=mainLesson);mainLesson=null;}voiceQuestion=false;q('resume').hidden=true;preparedStage=null;showFrame(false);update();status('Ready to continue the class.');};
    q('microphone').onclick=async()=>{if(student){status('Voice questions are not available yet. Use Lesson help to replay an explanation or open a worked example.');return;}if(live.microphone){live.stopListening();q('microphone').textContent='Ask by voice';return;}pause('');voiceQuestion=true;q('heard').textContent='';q('caption').textContent='';q('resume').hidden=false;update();try{await live.listen(scope || currentScope());q('microphone').textContent='Finish question';}catch(error){status(error.message);q('microphone').textContent='Ask by voice';}};
    q('image').onclick=async()=>{if(!q('paidConsent').checked){status('Approve use of your paid image quota before generating this illustration.');return;}busy=true;update();status('Preparing the Biology illustration…');try{const frame=frames[index],stage=lesson.stages.indexOf(frame.stage);const result=await call('/illustration',{...scope,stage,paidConsent:true});frame.stage.image='data:'+result.mimeType+';base64,'+result.data;await store.saveLesson(scope,lesson);showFrame(true);status('Illustration ready.');}catch(error){status(error.message);}finally{busy=false;update();}};
    function restoreTimeline(){if(studentPlayer){studentPlayer.moveHelp(shell.classList.contains('tm-theater'));return;}if(!document.fullscreenElement && !q('shell').classList.contains('tm-theater'))q('shell').after(q('timeline'));}
    function exitFull(){q('shell').classList.remove('tm-theater');if(document.fullscreenElement===q('shell'))document.exitFullscreen().catch(()=>{});restoreTimeline();if(student){update();revealControls();}}
    q('full').onclick=async()=>{D.closeAll();hideTopics();if(student){shell.classList.toggle('tm-theater');studentPlayer.moveHelp(shell.classList.contains('tm-theater'));update();revealControls();return;}q('shell').appendChild(q('timeline'));revealControls();try{await q('shell').requestFullscreen();}catch(_){q('shell').classList.add('tm-theater');}};
    q('exit').onclick=exitFull;document.addEventListener('fullscreenchange',restoreTimeline);
    function matchesContext(item){return ['className','board','subject','chapter'].every(k=>C.norm(item.scope?.[k])===C.norm(context[k])) && headings.some(h=>C.norm(h)===C.norm(item.scope?.subtopic));}
    function savedRow(item,local){const row=document.createElement('div');row.className='tm-saved-row';const label=document.createElement('span');label.textContent=[item.scope?.className,item.scope?.chapter,item.lesson?.title || item.title].filter(Boolean).join(' · ');const open=document.createElement('button');open.textContent='Open';open.onclick=()=>{if(!matchesContext(item)){status('Open that chapter through its QR code to use this class.');return;}q('language').value=item.scope.language;D.sync(overlay);if(local&&item.teachingRevision===3){ticket++;pause('');markTopic(item.scope.subtopic);mainLesson=null;q('resume').hidden=true;load(C.validate(item.lesson,item.scope),item.scope);status('Saved class ready.');}else select(item.scope.subtopic);};row.append(label,open);if(local){const remove=document.createElement('button');remove.textContent='Remove saved copy';remove.onclick=async()=>{await store.remove(item.id);row.remove();};row.appendChild(remove);}q('savedList').appendChild(row);}
    q('saved').onclick=async()=>{q('savedList').replaceChildren();try{const items=(await store.list()).filter(matchesContext);for(const item of items)savedRow(item,true);if(!items.length)q('savedList').textContent='No saved class for this chapter yet.';}catch(_){status('Saved classes could not be read on this device.');}};
    q('shared').onclick=async()=>{q('savedList').replaceChildren();try{const result=await call(profile.adminPreview?'/admin':'/lessons',null,'GET');for(const item of result.lessons)savedRow(item,false);if(!result.lessons.length)q('savedList').textContent='No shared class has been saved yet.';}catch(error){status(error.message);}};
    q('download').onclick=()=>{const text=[context.className+' · '+context.subject,context.chapter,lesson.title,...lesson.stages.flatMap(s=>['',s.heading,s.board,'',s.narration])].join('\n');S.download(new Blob([text],{type:'text/plain;charset=utf-8'}),lesson.title.replace(/[^a-z0-9]+/gi,'_')+'_teaching_notes.txt');};
    q('clearAudio').onclick=async()=>{try{live.cueCache.clear();for(const item of await store.list('audio'))await store.remove(item.id);status('Saved voice cleared on this device.');}catch(_){status('Saved voice could not be cleared.');}};
    q('record').textContent='Record class video';q('record').onclick=async()=>{try{if(recorder.running){await recorder.stop();q('record').textContent='Record class video';q('video').hidden=false;}else{await recorder.start();q('record').textContent='Finish recording';q('video').hidden=true;}}catch(error){status(error.message);}};
    q('video').onclick=()=>recorder.save((lesson?.title || 'SciMentra_class').replace(/[^a-z0-9]+/gi,'_'));
    q('usage').onclick=async()=>{try{const {counts}=await call('/usage',null,'GET');q('usageText').textContent='Today in SciMentra: '+(counts.generatedLessons || 0)+' classes prepared, '+(counts.liveSessions || 0)+' voice sessions, '+(counts.savedPlayback || 0)+' saved classes opened. Check Google AI Studio for your remaining project quota.';}catch(error){status(error.message);}};
    const outside=e=>{if(!q('topicPicker').contains(e.target))hideTopics();};document.addEventListener('pointerdown',outside);
    function key(event){if(studentPlayer?.popup.visible)return;if(event.key==='Escape'){if(!q('topicMenu').hidden){event.stopPropagation();hideTopics();return;}if(q('shell').classList.contains('tm-theater'))exitFull();else if(!document.fullscreenElement)close();}if(event.key==='Tab'){const root=student&&shell.classList.contains('tm-theater')?shell:overlay,controls=Array.from(root.querySelectorAll('button,input,textarea,select,summary,a')).filter(n=>!n.disabled&&n.getClientRects().length),first=controls[0],last=controls[controls.length-1];if(event.shiftKey&&(document.activeElement===first||!root.contains(document.activeElement))){event.preventDefault();last?.focus();}else if(!event.shiftKey&&(document.activeElement===last||!root.contains(document.activeElement))){event.preventDefault();first?.focus();}}}
    function close({fromBack=false,reuseHistory=false}={}){if(closed)return;closed=true;clearTimeout(controlsTimer);ticket++;endPreparation();epoch++;unmount();studentPlayer?.popup.destroy();board.stop();live.close().catch(()=>{});if(recorder.running)recorder.stop();exitFull();D.dispose(overlay);document.removeEventListener('keydown',key);document.removeEventListener('pointerdown',outside);document.removeEventListener('fullscreenchange',restoreTimeline);global.removeEventListener('pagehide',pageHide);document.body.style.overflow=oldOverflow;overlay.remove();oldFocus?.focus();if(current===close)current=null;return {history:navigation?.release({fromBack,reuse:reuseHistory})};}
    function pageHide(){close({fromBack:true});}
    navigation=new P.ModalHistory(global,()=>{if(studentPlayer?.popup.visible){studentPlayer.popup.hide();update();navigation.rearm();}else if(q('shell').classList.contains('tm-theater')){exitFull();navigation.rearm();}else close({fromBack:true});},reusedHistory?.history);
    const hour=Number(new Intl.DateTimeFormat('en-IN',{timeZone:'Asia/Kolkata',hour:'numeric',hour12:false}).format(new Date()));q('greeting').textContent=(hour<12?'Good morning':hour<17?'Good afternoon':'Good evening')+(profile.displayName?', '+profile.displayName:'')+'.';
    current=close;q('close').onclick=()=>close();document.addEventListener('keydown',key);global.addEventListener('pagehide',pageHide);status(student?'':'Choose a subtopic to begin the class.');update();q('topic').focus();return true;
  }
  global.SciMentraMentorUI=Object.freeze({open});
})(window);
