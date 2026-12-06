/* Parent-owned classes and turn-taking voice questions; no teacher credentials. */
(function(global){
  'use strict';
  const cancelled=()=>Object.assign(Error('Tutoring request cancelled.'),{cancelled:true});
  const base64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
  class SpeechTurn{
    constructor(){this.reset();}
    reset(){this.parts=[];this.samples=0;this.voiced=0;this.quiet=0;this.started=false;}
    push(bytes){
      const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let power=0;for(let i=0;i<bytes.length;i+=2)power+=(v.getInt16(i,true)/32768)**2;
      const n=bytes.length/2,ms=n/16,loud=Math.sqrt(power/Math.max(1,n))>.012;
      this.parts.push(bytes.slice());this.samples+=n;
      if(loud){this.voiced+=ms;this.quiet=0;if(this.voiced>=160)this.started=true;}
      else{this.quiet+=ms;if(!this.started&&this.quiet>200)this.voiced=0;}
      if(!this.started&&this.samples>8000){const first=this.parts.shift();this.samples-=first.length/2;}
      return this.started&&(this.quiet>=900||this.samples>=720000);
    }
    wav(){let remaining=1440000;const parts=this.parts.map(bytes=>{const part=bytes.subarray(0,Math.max(0,remaining));remaining-=part.length;return part;});return global.SciMentraLiveAudio.wav(parts,16000);}
  }
  function mount({overlay,q,player,live,context,headings,onPause,onChange,getContext,onSelect}){
    const C=global.SciMentraMentorContract,P=global.SciMentraLessonPlayer;
    let session=null,auth=null,unsub=()=>{},destroyed=false,lessonId=null,chatSerial=0,chatAbort=null,chatVoice=null,capture=null,micSerial=0,micStarting=false,playback=null,playSerial=0,previous=null,parentMeta=null,audioReady=false;
    const scopeKey=C.key({...context,subtopic:headings[0],language:'English',duration:'complete'}),storageKey='scimentra-parent-tutor:'+scopeKey;
    const root=q('connection');root.innerHTML=`<section class="tm-parent-connect"><strong>Parent AI connection</strong><p data-parent="state" role="status">Checking the parent connection…</p><p>Connect the parent’s own Workers AI account. Classes and narration are saved for replay. Spoken questions are transcribed; microphone recordings are not saved.</p><div class="tm-gemini-controls"><button data-parent="signin" hidden>Sign in with Google</button><button data-parent="signout" hidden>Sign out</button><button data-parent="device" hidden>Disconnect this device</button><button data-parent="change" hidden>Change key</button><button data-parent="revoke" hidden>Disconnect account</button></div><div data-parent="register" hidden><label><input type="checkbox" data-parent="guardian"> I am the parent or legal guardian.</label><button data-parent="registerButton">Register parent account</button></div><div data-parent="setup" hidden><label><input type="checkbox" data-parent="consent"> I authorise Personal Tutor for this chapter, including spoken questions, and use of my own account quota.</label><form data-parent="fields" autocomplete="off" novalidate hidden><a href="https://developers.cloudflare.com/workers-ai/get-started/rest-api/" target="_blank" rel="noopener noreferrer">Get Workers AI account details</a><label>Account ID<input data-parent="account" name="scimentra-workers-account-id" type="text" maxlength="32" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="Paste the Cloudflare Account ID" aria-describedby="tm-parent-account-hint" data-lpignore="true" data-1p-ignore="true" data-bwignore="true"></label><p id="tm-parent-account-hint">Copy the 32-character Account ID from Cloudflare. This is not your email address.</p><label>Workers AI API token<input data-parent="key" name="scimentra-workers-api-token" type="password" maxlength="512" autocomplete="section-scimentra-workers new-password" autocapitalize="none" spellcheck="false" placeholder="Paste the Workers AI API token" aria-describedby="tm-parent-token-hint" data-lpignore="true" data-1p-ignore="true" data-bwignore="true"></label><p id="tm-parent-token-hint">Use the API token created in Cloudflare, not a saved sign-in password.</p><button type="submit" data-parent="save">Test connection and save</button></form><button data-parent="start" hidden>Use for this chapter</button></div></section>`;
    const el=name=>root.querySelector('[data-parent="'+name+'"]'),state=text=>{if(!destroyed)el('state').textContent=text;},summary=q('connectionDetails').querySelector('summary');
    summary.textContent='Parent AI connection';
    let endpoint;try{endpoint=new URL(global.SciMentraMentorConfig?.endpoint);if(endpoint.protocol!=='https:'||endpoint.pathname!=='/'||endpoint.search||endpoint.hash||endpoint.username||endpoint.password)endpoint=null;}catch(_){}
    function clearSession(){session=null;lessonId=null;audioReady=false;previous=null;try{sessionStorage.removeItem(storageKey);}catch(_){};stopPlayback();dismiss();live.setRemote(null);summary.textContent='Parent AI connection';el('device').hidden=true;onChange(false);}
    async function api(path,data,signal){
      if(!endpoint||!session||session.expires<=Date.now())throw Error('Ask the parent to reconnect Personal Tutor.');
      const token=session.token,timeout=path==='lesson'?240000:70000;const response=await fetch(endpoint.origin+'/student/tutor/'+path,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-Tutor-Token':session.token},body:JSON.stringify(data||{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout)});
      if(session?.token!==token)throw cancelled();if(response.ok&&path==='voice')return response.arrayBuffer();const value=await response.json();if(!response.ok){if(response.status===401)clearSession();if(typeof value.diagnostic==='string')console.warn('Personal Tutor section check:',value.diagnostic.slice(0,500));throw Error(value.message||'Personal Tutor could not complete this request.');}return value;
    }
    async function parentRequest(path='',data,method='POST'){
      if(!auth?.currentUser)throw Error('Sign in with the parent account.');
      const response=await fetch(endpoint.origin+'/parent/'+(path||'connection'),{method,credentials:'omit',cache:'no-store',headers:{'X-Parent-Token':await auth.currentUser.getIdToken(true),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(140000)});
      const value=await response.json();if(!response.ok)throw Error(value.message||'The parent connection could not be checked.');return value;
    }
    const provider=()=>{const p=new global.firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
    async function fresh(){const t=await auth.currentUser.getIdTokenResult();if(!t.authTime||Date.now()-Date.parse(t.authTime)>240000)await auth.currentUser.reauthenticateWithPopup(provider());}
    async function manage(fn){for(const n of ['signin','signout','save','start','revoke','registerButton'])el(n).disabled=true;try{await fn();}catch(e){state(e.message);}finally{if(!destroyed)for(const n of ['signin','signout','save','start','revoke','registerButton'])el(n).disabled=false;}}
    function connected(value){session=value;try{sessionStorage.setItem(storageKey,JSON.stringify(value));}catch(_){}summary.textContent='Parent AI connected';el('device').hidden=false;state('Connected for this chapter. Classes are saved in the parent account.');q('connectionDetails').open=false;onChange(true);}
    async function refresh(user){
      if(destroyed)return;el('signin').hidden=!!user;el('signout').hidden=!user;el('register').hidden=el('setup').hidden=el('change').hidden=el('revoke').hidden=true;
      if(!user){if(!session)state('A parent can sign in to connect or manage the AI account.');return;}
      try{parentMeta=await parentRequest('',null,'GET');if(destroyed)return;el('register').hidden=!parentMeta.registrationAvailable;el('setup').hidden=!parentMeta.tutorAvailable;el('fields').hidden=!!parentMeta.tutorConnected;el('start').hidden=!parentMeta.tutorConnected;el('change').hidden=!parentMeta.tutorConnected;el('revoke').hidden=!parentMeta.connected;
        summary.textContent=parentMeta.tutorConnected?'Parent AI connected':'Parent AI connection';
        state(parentMeta.tutorAvailable?parentMeta.tutorConnected?'Workers AI connected. Select Use for this chapter to start tutoring.':'Enter the parent’s Workers AI account details below.':parentMeta.registrationAvailable?'Register the parent account first.':parentMeta.registered?'Parent registration is saved. Administrator approval is required before connecting AI.':'Parent access is awaiting administrator approval.');
      }catch(e){state(e.message);}
    }
    el('signin').onclick=()=>manage(async()=>{await auth.signInWithPopup(provider());});
    el('signout').onclick=()=>manage(async()=>{clearSession();await auth.signOut();});
    el('device').onclick=()=>{clearSession();state('Disconnected on this device. The parent’s saved classes remain in their account.');};
    el('change').onclick=()=>{el('fields').hidden=false;el('start').hidden=true;};
    el('registerButton').onclick=()=>manage(async()=>{if(!el('guardian').checked)throw Error('Confirm that you are the parent or legal guardian.');await fresh();await parentRequest('register',{guardianDeclaration:true,consentVersion:'parent-preview-v1'});await refresh(auth.currentUser);});
    for(const name of ['account','key'])el(name).oninput=()=>el(name).removeAttribute('aria-invalid');
    el('fields').onsubmit=event=>{event.preventDefault();if(el('save').disabled)return;manage(async()=>{
      const accountId=el('account').value.trim(),apiToken=el('key').value.trim();el('key').value='';
      if(!/^[a-f0-9]{32}$/i.test(accountId)){el('account').setAttribute('aria-invalid','true');el('account').focus();throw Error('Paste the 32-character Cloudflare Account ID. An email address or saved school login cannot be used here.');}
      if(!/^[A-Za-z0-9_-]{20,512}$/.test(apiToken)){el('key').setAttribute('aria-invalid','true');el('key').focus();throw Error('Paste the Workers AI API token created in Cloudflare. A saved sign-in password cannot be used here.');}
      if(!el('consent').checked)throw Error('The parent must authorise tutoring and account usage.');
      await fresh();state('Testing the parent text and male voice services…');await parentRequest('tutor/connect',{accountId,apiToken,guardianConsent:true,costConsent:true});el('account').value='';await refresh(auth.currentUser);
    });};
    el('start').onclick=()=>manage(async()=>{if(!el('consent').checked)throw Error('The parent must authorise tutoring and account usage.');await fresh();const value=await parentRequest('tutor/session',{...context,language:'English',subtopics:headings,guardianConsent:true,costConsent:true});connected(value);await auth.signOut();});
    el('revoke').onclick=()=>manage(async()=>{await fresh();await parentRequest('',null,'DELETE');clearSession();await refresh(auth.currentUser);});
    // The existing green speech bubble hosts the complete current question and answer.
    const messages=document.createElement('div');messages.className='tm-video-messages';messages.setAttribute('aria-live','polite');
    const status=document.createElement('p');status.className='tm-popup-state';status.setAttribute('role','status');
    const compose=document.createElement('div');compose.className='tm-video-compose';
    const input=document.createElement('textarea');input.rows=1;input.maxLength=1500;input.placeholder='Ask about the current explanation…';input.setAttribute('aria-label','Your question');
    const mic=document.createElement('button'),send=document.createElement('button');global.SciMentraPersonalPlayer.icon(mic,'Ask by voice','mic');global.SciMentraPersonalPlayer.icon(send,'Send question','send');compose.append(input,mic,send);
    player.helpBody.append(messages);player.help.querySelector('.tm-explanation-bubble').append(status,compose);compose.hidden=true;status.hidden=true;messages.hidden=true;
    let questionText=null,answerText=null;
    function textRow(who){const p=document.createElement('p'),label=document.createElement('strong'),text=document.createElement('span');label.textContent=who;text.className='tm-transcript-text';text.dataset.placeholder=who==='Your question'?'Listening for your question…':'Your explanation will appear here…';p.append(label,text);messages.append(p);return text;}
    function turn(){messages.replaceChildren();questionText=textRow('Your question');answerText=textRow('Explanation');player.helpBody.scrollTop=0;}
    function chatState(){const active=!!capture||micStarting;global.SciMentraPersonalPlayer.icon(mic,active?'End voice chat':'Ask by voice',active?'stop':'mic');mic.setAttribute('aria-pressed',String(active));onChange(!!session);}
    function show(){onPause();player.helpMessage.hidden=player.helpActions.hidden=player.helpNotice.hidden=true;messages.hidden=false;compose.hidden=false;status.hidden=false;player.help.classList.add('tm-conversation-popup');player.helpTitle.textContent='Tutor explanation';player.help.setAttribute('aria-label','Tutor explanation');player.popup.show();}
    function stopMic(){micStarting=false;micSerial++;const current=capture;capture=null;if(current){current.stream?.getTracks().forEach(t=>t.stop());clearTimeout(current.timeout);try{current.source?.disconnect();current.node?.disconnect();current.gain?.disconnect();}catch(_){}current.context?.close().catch(()=>{});}chatState();}
    function dismiss(){chatSerial++;chatAbort?.abort();chatAbort=null;chatVoice?.stop();stopMic();player.popup.hide();messages.hidden=compose.hidden=status.hidden=true;player.helpMessage.hidden=player.helpActions.hidden=false;player.helpNotice.hidden=!!session;player.helpTitle.textContent='Lesson help';player.help.setAttribute('aria-label','Lesson help');player.help.classList.remove('tm-conversation-popup');}
    async function ask(question,{voice=false}={}){
      question=question.trim();if(!question)return;if(!session||!lessonId){state('Prepare this class through the parent connection first.');return;}
      show();if(!voice)stopMic();const own=++chatSerial;chatAbort?.abort();chatVoice?.stop();const controller=chatAbort=new AbortController();turn();questionText.textContent=question;status.textContent='Preparing your explanation…';if(capture)capture.busy=true;
      try{const current=getContext(),result=await api('question',{id:lessonId,question,step:current.stage,previous},controller.signal);if(destroyed||own!==chatSerial)return;answerText.textContent=result.answer;previous={question,answer:result.answer};status.textContent='Speaking…';
        chatVoice=chatVoice||new P.AdultPilotVoice();chatVoice.setRemote((words,signal)=>api('voice',{kind:'answer',id:result.id,text:words},signal));await chatVoice.narrate({},result.answer);
        if(own===chatSerial)status.textContent=capture?'Listening for your next question…':'Ask another question, or close to return to the class.';
      }catch(e){if(own===chatSerial&&!destroyed&&!e.cancelled&&e.name!=='AbortError')status.textContent=e.message;}finally{if(own===chatSerial){chatAbort=null;if(capture){capture.turn.reset();capture.busy=false;}}}
    }
    async function microphone(){
      if(capture||micStarting){chatSerial++;chatAbort?.abort();chatVoice?.stop();stopMic();status.textContent='Voice chat ended. Your explanation stays here.';return;}
      if(!session||!lessonId){state('Prepare the class using the parent connection first.');q('connectionDetails').open=true;return;}
      show();turn();chatSerial++;chatAbort?.abort();chatVoice?.stop();status.textContent='Opening microphone…';micStarting=true;chatState();const serial=++micSerial;
      let permissionStream;try{
        const stream=permissionStream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});if(serial!==micSerial||destroyed){stream.getTracks().forEach(t=>t.stop());return;}
        const Audio=global.AudioContext||global.webkitAudioContext,context=new Audio(),source=context.createMediaStreamSource(stream),gain=context.createGain();gain.gain.value=0;
        micStarting=false;capture={stream,context,source,gain,busy:false,turn:new SpeechTurn()};const current=capture;chatState();
        const code="class TutorMic extends AudioWorkletProcessor{constructor(){super();this.samples=[];this.offset=0;}process(inputs){const a=inputs[0]?.[0];if(!a)return true;const ratio=sampleRate/16000;let at=this.offset;for(;at<a.length;at+=ratio)this.samples.push(a[Math.min(a.length-1,Math.floor(at))]);this.offset=at-a.length;while(this.samples.length>=512){const values=this.samples.splice(0,512),bytes=new ArrayBuffer(1024),v=new DataView(bytes);for(let i=0;i<512;i++)v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(values[i]*32767))),true);this.port.postMessage(bytes,[bytes]);}return true;}}registerProcessor('parent-tutor-mic',TutorMic);";
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));try{await context.audioWorklet.addModule(url);}finally{URL.revokeObjectURL(url);}
        if(serial!==micSerial||capture!==current)return;const node=current.node=new AudioWorkletNode(context,'parent-tutor-mic');
        node.port.onmessage=async event=>{if(capture!==current||current.busy)return;const bytes=new Uint8Array(event.data);if(!current.turn.push(bytes))return;current.busy=true;status.textContent='Recognising your question…';const own=chatSerial,controller=chatAbort=new AbortController(),blob=current.turn.wav();current.turn.reset();
          try{const audio=base64(new Uint8Array(await blob.arrayBuffer())),result=await api('transcribe',{audio},controller.signal);if(capture!==current||own!==chatSerial)return;await ask(result.text,{voice:true});}catch(e){if(capture===current&&own===chatSerial){status.textContent=e.message;current.busy=false;}}
        };
        source.connect(node);node.connect(gain);gain.connect(context.destination);await context.resume();if(capture!==current)return;
        current.timeout=setTimeout(()=>{stopMic();status.textContent='Voice chat ended. Tap the microphone to start again.';},180000);status.textContent='Listening. Speak naturally; the tutor answers when you finish.';
      }catch(e){if(!capture)permissionStream?.getTracks().forEach(t=>t.stop());if(serial===micSerial){stopMic();status.textContent=e.name==='NotAllowedError'?'Allow microphone access, or type your question below.':e.name==='NotFoundError'?'No microphone was found. Type your question below.':e.message;}}
    }
    send.onclick=()=>{const text=input.value;input.value='';ask(text);};mic.onclick=microphone;input.onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();send.click();}};
    async function prepare(scope,{regenerate=false,signal,onProgress=()=>{}}={}){
      audioReady=false;stopPlayback();dismiss();onProgress('Preparing concepts and visual demonstration…',0);
      let preparationId;
      for(let step=0;step<12;step++){
        if(signal?.aborted)throw cancelled();const value=await api('lesson',{...scope,regenerate:step===0&&regenerate,startOnly:step===0,preparationVersion:4,preparationId},signal);
        if(value.preparing){preparationId=value.preparationId;onProgress(value.message,value.progress);continue;}
        lessonId=value.id;previous=null;live.setRemote((text,s)=>api('voice',{id:lessonId,text},s));onProgress('Class checked. Preparing the male teacher voice…',40);return value.lesson;
      }
      throw Error('Class preparation is incomplete. Retry to continue from the saved sections.');
    }
    async function prepareVoice(frames,{signal,onProgress=()=>{}}={}){
      const token=session?.token;const Audio=global.AudioContext||global.webkitAudioContext;live.context=live.context||new Audio();const entries=[...new Set(frames.map(f=>f.narration).filter(Boolean))];let cursor=0,completed=0;
      await Promise.all(Array.from({length:Math.min(3,entries.length)},async()=>{for(;;){const i=cursor++;if(i>=entries.length)return;if(signal?.aborted)throw cancelled();const text=entries[i],bytes=await api('voice',{id:lessonId,text},signal);if(signal?.aborted)throw cancelled();const buffer=await live.context.decodeAudioData(bytes);if(signal?.aborted||session?.token!==token)throw cancelled();live.buffers.set(text,buffer);completed++;onProgress('Preparing the male teacher voice…',Math.round(completed/entries.length*100));}}));
      audioReady=true;return frames.map(f=>live.buffers.get(f.narration)?.duration||.001);
    }
    function stopPlayback(){playSerial++;if(!playback)return;const p=playback;playback=null;clearInterval(p.timer);for(const source of p.sources)try{source.stop();source.disconnect();}catch(_){}p.reject(cancelled());}
    async function playFrames(frames,index,seconds,{single=false,onProgress}={}){
      stopPlayback();const own=playSerial;await live.unlock();if(own!==playSerial||destroyed)throw cancelled();const audio=live.context,entries=[];let at=0;
      for(let i=index;i<frames.length;i++){if(single&&frames[i].step!==frames[index].step)break;const buffer=live.buffers.get(frames[i].narration);if(!buffer)throw Error('The class voice is incomplete. Prepare the class again.');const offset=i===index?Math.min(seconds,buffer.duration):0;entries.push({index:i,buffer,offset,start:at,end:at+buffer.duration-offset});at+=buffer.duration-offset;}
      return new Promise((resolve,reject)=>{const p=playback={sources:[],timer:null,reject},start=audio.currentTime+.06;let cursor=0;
        const tick=()=>{if(playback!==p)return;const elapsed=audio.currentTime-start;if(elapsed<0)return;while(cursor<entries.length-1&&elapsed>=entries[cursor].end)cursor++;const e=entries[cursor];onProgress(e.index,Math.min(e.buffer.duration,e.offset+Math.max(0,elapsed-e.start)),e.buffer.duration);if(elapsed>=at){clearInterval(p.timer);playback=null;for(const source of p.sources)try{source.disconnect();}catch(_){}resolve();}};
        try{for(const e of entries){const source=audio.createBufferSource();source.buffer=e.buffer;source.connect(audio.destination);p.sources.push(source);source.start(start+e.start,e.offset);}p.timer=setInterval(tick,25);tick();}catch(e){stopPlayback();reject(e);}
      });
    }
    const library=document.createElement('details');library.className='tm-video-saved';library.innerHTML='<summary>My saved classes</summary><div></div>';player.options.before(library);library.hidden=true;
    library.ontoggle=async()=>{if(!library.open||!session)return;const body=library.querySelector('div');body.textContent='Loading saved classes…';try{const result=await api('library');body.replaceChildren();for(const row of result.lessons){const button=document.createElement('button');button.textContent=row.title;button.onclick=()=>onSelect(row.scope.subtopic);body.append(button);}if(!result.lessons.length)body.textContent='Prepared classes will appear here.';}catch(e){body.textContent=e.message;}};
    async function init(){
      if(!endpoint){state('The parent connection service is unavailable.');return;}
      try{const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(saved?.token&&saved.expires>Date.now()){session=saved;await api('library');connected(saved);}}
      catch(_){session=null;try{sessionStorage.removeItem(storageKey);}catch(_){}}
      try{const response=await fetch(endpoint.origin+'/parent/connection-status',{credentials:'omit',cache:'no-store'}),info=await response.json(),config=global.SciMentraMentorConfig?.teacherFirebase;if(!info.authReady||!global.firebase||config?.projectId!==info.firebase?.projectId)throw Error('Parent sign-in is unavailable.');const app=global.firebase.apps.find(a=>a.name==='scimentraParent')||global.firebase.initializeApp(config,'scimentraParent');auth=app.auth();await auth.setPersistence(global.firebase.auth.Auth.Persistence.NONE);if(!destroyed){el('signin').hidden=false;unsub=auth.onAuthStateChanged(refresh);}}
      catch(e){state(e.message);}
    }
    init();
    return {get ready(){return !!session&&session.expires>Date.now();},get audioReady(){return audioReady;},get lessonReady(){return !!session&&!!lessonId&&audioReady;},get listening(){return !!capture||micStarting;},prepare,prepareVoice,playFrames,stopPlayback,openChat(){if(!session||!lessonId)return;show();turn();status.textContent='Ask about this class.';input.focus();},microphone,dismiss,update(){library.hidden=!session;player.helpNotice.hidden=!!session;},destroy(){destroyed=true;chatSerial++;chatAbort?.abort();chatVoice?.close();stopMic();stopPlayback();unsub();el('key').value='';if(auth)auth.signOut().catch(()=>{});}};
  }
  global.SciMentraParentTutor=Object.freeze({mount,SpeechTurn});
})(typeof window==='undefined'?globalThis:window);
