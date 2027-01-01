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
  const transportError=e=>e?.name==='TypeError'||e?.name==='TimeoutError';
  function delay(ms,signal){return new Promise((resolve,reject)=>{
    if(signal?.aborted){reject(cancelled());return;}
    const finish=()=>{signal?.removeEventListener('abort',abort);resolve();};
    const timer=setTimeout(finish,ms),abort=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort);reject(cancelled());};
    signal?.addEventListener('abort',abort,{once:true});
  });}
  // Recover only from saved checkpoints. A lost response may still be running
  // on the server, so never blindly repeat a billable generation.
  async function lessonSteps(request,scope,{regenerate=false,signal,onProgress=()=>{},wait=delay}={}){
    let preparationId,progress=0,checkpoint=0;
    for(let step=0;step<24;step++){
      if(signal?.aborted)throw cancelled();
      let value;
      try{value=await request('lesson',{...scope,regenerate:step===0&&regenerate,startOnly:step===0,preparationVersion:4,preparationId},signal);}
      catch(error){
        if(signal?.aborted)throw cancelled();
        if(!transportError(error))throw error;
        if(step===0&&regenerate)throw Error('Connection interrupted while starting the new class. Select Prepare again to retry.');
        onProgress('Connection interrupted. Checking saved lesson progress…',progress);
        for(const ms of [1500,3500,7000]){
          await wait(ms,signal);
          if(signal?.aborted)throw cancelled();
          try{
            const saved=await request('lesson',{...scope,startOnly:true,preparationVersion:4,preparationId},signal);
            if(!saved.preparing||step===0||(saved.checkpoint??saved.progress)>(checkpoint||progress)){value=saved;break;}
          }catch(e){if(signal?.aborted)throw cancelled();if(!transportError(e))throw e;}
        }
        if(!value)throw Error('Connection interrupted. Select Prepare lesson to resume from the last saved section.');
      }
      if(!value.preparing)return value;
      if(step>0&&value.preparationId===preparationId&&(value.checkpoint??value.progress)<=checkpoint){
        onProgress('Waiting for the current saved section to advance…',progress);
        let advanced=false;
        for(const ms of [1500,3500,7000]){
          await wait(ms,signal);
          if(signal?.aborted)throw cancelled();
          const saved=await request('lesson',{...scope,startOnly:true,preparationVersion:4,preparationId},signal);
          if(!saved.preparing)return saved;
          if(saved.preparationId!==preparationId)throw Error('This class preparation changed. Select Prepare lesson to continue.');
          if((saved.checkpoint??saved.progress)>checkpoint){value=saved;advanced=true;break;}
        }
        if(!advanced)throw Error('Preparation has stopped at the same saved section. Select Prepare lesson to resume. Your completed sections are kept.');
      }
      preparationId=value.preparationId;progress=value.progress;checkpoint=value.checkpoint??value.progress;onProgress(value.message,progress);
    }
    throw Error('Class preparation is incomplete. Select Prepare lesson to resume.');
  }
  // Only one upcoming clip is requested. Questions can interrupt playback
  // without waiting for the remaining lesson audio to download.
  async function streamFrames(indices,{load,play,ready,onBuffering=()=>{},signal}){
    const result=p=>p.then(value=>({value}),error=>({error}));
    let next=indices.length?result(load(indices[0])):null;
    for(let n=0;n<indices.length;n++){
      if(signal?.aborted)throw cancelled();
      const index=indices[n],waiting=!ready(index);
      if(waiting)onBuffering(true);
      let item;try{item=await next;}finally{if(waiting&&!signal?.aborted)onBuffering(false);}
      if(signal?.aborted)throw cancelled();if(item.error)throw item.error;
      next=n+1<indices.length?result(load(indices[n+1])):null;
      await play(index,item.value);
    }
  }
  function mount({overlay,q,player,live,context,headings,onPause,onChange,getContext,onSelect}){
    const C=global.SciMentraMentorContract,P=global.SciMentraLessonPlayer;
    let session=null,auth=null,unsub=()=>{},destroyed=false,lessonId=null,chatSerial=0,chatAbort=null,chatVoice=null,capture=null,micSerial=0,micStarting=false,playback=null,playSerial=0,interactionVoice=null,previous=null,parentMeta=null,audioReady=false,liveVoice=null,liveVoiceKey='',activation=null;
    const scopeKey=C.key({...context,subtopic:headings[0],language:'English',duration:'complete'}),storageKey='scimentra-parent-gemini-tutor:'+scopeKey;
    const root=q('connection');root.innerHTML=`<section class="tm-parent-connect"><p data-parent="state" role="status">Checking the parent connection…</p><p>Connect the parent’s Gemini API key to start live Personal Tutor.</p><div class="tm-gemini-controls"><button data-parent="signin" hidden>Sign in with Google</button><button data-parent="signout" hidden>Sign out</button><button data-parent="device" hidden>Disconnect this device</button><button data-parent="change" hidden>Change Gemini key</button><button data-parent="revoke" hidden>Disconnect account</button></div><div data-parent="setup" hidden><label><input type="checkbox" data-parent="consent"> I am the parent or legal guardian. I authorise Personal Tutor for this chapter, including spoken questions, and use of my Gemini account quota.</label><form data-parent="fields" autocomplete="off" novalidate hidden><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Get a Gemini API key</a><label>Parent’s Gemini API key<input data-parent="key" name="scimentra-parent-gemini-api-key" type="password" maxlength="1600" autocomplete="section-scimentra-parent-gemini new-password" autocapitalize="none" spellcheck="false" placeholder="Paste the parent’s Gemini API key" aria-describedby="tm-parent-key-hint" data-lpignore="true" data-1p-ignore="true" data-bwignore="true"></label><p id="tm-parent-key-hint">Create the key in Google AI Studio. It is saved securely in the parent account and is not shown to the student.</p><button type="submit" data-parent="save">Connect Gemini</button><p data-parent="result" role="status" aria-atomic="true" hidden></p></form><button data-parent="start" hidden>Use for this chapter</button></div></section>`;
    const el=name=>root.querySelector('[data-parent="'+name+'"]'),state=text=>{if(!destroyed){el('state').textContent=text;if(!el('result').hidden)el('result').textContent=text;}},summary=q('connectionDetails').querySelector('summary');
    summary.textContent='Parent Gemini connection';
    let endpoint;try{endpoint=new URL(global.SciMentraMentorConfig?.endpoint);if(endpoint.protocol!=='https:'||endpoint.pathname!=='/'||endpoint.search||endpoint.hash||endpoint.username||endpoint.password)endpoint=null;}catch(_){}
    function clearSession(){session=null;lessonId=null;audioReady=false;previous=null;try{sessionStorage.removeItem(storageKey);}catch(_){};stopPlayback();dismiss();live.setRemote(null);summary.textContent='Parent Gemini connection';el('device').hidden=true;onChange(false);}
    async function api(path,data,signal){
      if(!endpoint||!session||session.expires<=Date.now())throw Error('Ask the parent to reconnect Personal Tutor.');
      const token=session.token,timeout=path==='lesson'?90000:70000;const response=await fetch(endpoint.origin+'/student/tutor/'+path,{method:'POST',credentials:'omit',cache:'no-store',headers:{'Content-Type':'application/json','X-Tutor-Token':session.token},body:JSON.stringify(data||{}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeout)]):AbortSignal.timeout(timeout)});
      if(session?.token!==token)throw cancelled();if(response.ok&&path==='voice')return response.arrayBuffer();
      let value;try{value=await response.json();}catch(error){if(signal?.aborted)throw cancelled();if(transportError(error))throw error;if(response.status===401)clearSession();throw Error('The tutoring service returned an incomplete response (HTTP '+response.status+'). '+(path==='lesson'?'Select Prepare lesson to resume.':'Resume the live class to continue.'));}
      if(!response.ok){if(response.status===401)clearSession();if(typeof value.diagnostic==='string')console.warn('Personal Tutor section check:',value.diagnostic.slice(0,500));throw Object.assign(Error(value.message||'Personal Tutor could not complete this request.'),{status:response.status});}return value;
    }
    async function parentRequest(path='',data,method='POST'){
      if(!auth?.currentUser)throw Error('Sign in with the parent account.');
      const token=await auth.currentUser.getIdToken(true);let response;
      try{response=await fetch(endpoint.origin+'/parent/'+(path||'connection'),{method,credentials:'omit',cache:'no-store',headers:{'X-Parent-Token':token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),signal:AbortSignal.timeout(140000)});}
      catch(e){throw Error(e.name==='TimeoutError'||e.name==='AbortError'?'The parent connection check timed out. Please retry.':'The parent connection service could not be reached. Check your internet connection and retry.');}
      let value;try{value=await response.json();}catch(_){throw Error('The parent connection service returned an incomplete response (HTTP '+response.status+'). Please retry.');}
      if(!response.ok)throw Error(value.message||'The parent connection could not be checked (HTTP '+response.status+').');return value;
    }
    const provider=()=>{const p=new global.firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;};
    async function fresh(){const t=await auth.currentUser.getIdTokenResult();if(!t.authTime||Date.now()-Date.parse(t.authTime)>240000)await auth.currentUser.reauthenticateWithPopup(provider());}
    async function manage(fn){for(const n of ['signin','signout','save','start','revoke'])el(n).disabled=true;try{await fn();}catch(e){state(e.message);}finally{if(!destroyed)for(const n of ['signin','signout','save','start','revoke'])el(n).disabled=false;}}
    function connected(value){session=value;try{sessionStorage.setItem(storageKey,JSON.stringify(value));}catch(_){}summary.textContent='Parent Gemini connected';el('device').hidden=false;state('Gemini connected for this chapter. Tap Start live class to begin.');q('connectionDetails').open=false;onChange(true);}
    function authorize(){
      if(session?.expires>Date.now())return Promise.resolve(true);
      if(activation)return activation;
      q('connectionDetails').open=true;
      const message=!auth?.currentUser?'Sign in with the parent account to start this chapter.':!parentMeta?.tutorConnected?'Connect the parent’s Gemini API key above to start live teaching.':!el('consent').checked?'Confirm the parent or guardian authorisation above, then select Start live class.':null;
      if(message){state(message);return Promise.reject(Error(message));}
      activation=(async()=>{
        state('Activating live teaching for this chapter…');await fresh();if(destroyed)return false;
        const value=await parentRequest('tutor/session',{...context,language:'English',subtopics:headings,guardianConsent:true,costConsent:true});
        if(destroyed)return false;connected(value);await auth.signOut();return true;
      })().finally(()=>{activation=null;});
      return activation;
    }
    async function refresh(user){
      if(destroyed)return;el('signin').hidden=!!user;el('signout').hidden=!user;el('setup').hidden=el('change').hidden=el('revoke').hidden=true;
      if(!user){el('key').value='';el('result').hidden=true;if(!session)state('Sign in with Google to connect your AI account.');return;}
      try{parentMeta=await parentRequest('',null,'GET');if(destroyed)return;el('setup').hidden=!parentMeta.tutorAvailable;el('fields').hidden=!!parentMeta.tutorConnected;el('start').hidden=!parentMeta.tutorConnected;el('change').hidden=!parentMeta.tutorConnected;el('revoke').hidden=!parentMeta.connected;
        summary.textContent=parentMeta.tutorConnected?'Parent Gemini connected':'Parent Gemini connection';
        state(parentMeta.tutorAvailable?parentMeta.tutorConnected?'Gemini connected. Select Use for this chapter to start tutoring.':'Enter the parent’s Gemini API key below.':parentMeta.message||'The parent AI connection service is temporarily unavailable.');
      }catch(e){state(e.message);}
    }
    el('signin').onclick=()=>manage(async()=>{await auth.signInWithPopup(provider());});
    el('signout').onclick=()=>manage(async()=>{clearSession();await auth.signOut();});
    el('device').onclick=()=>{clearSession();state('Disconnected on this device. The parent’s saved classes remain in their account.');};
    el('change').onclick=()=>{el('fields').hidden=false;el('start').hidden=true;};
    el('key').oninput=()=>el('key').removeAttribute('aria-invalid');
    el('fields').onsubmit=event=>{event.preventDefault();if(el('save').disabled)return;return manage(async()=>{
      const apiKey=el('key').value.trim();el('result').hidden=false;el('result').setAttribute('role','status');q('connectionDetails').open=true;
      try{
        if(!/^[A-Za-z0-9._~+/=-]{20,1600}$/.test(apiKey)){el('key').setAttribute('aria-invalid','true');el('key').focus();throw Error('Copy the complete Gemini API key from Google AI Studio, without quotes, spaces or line breaks.');}
        if(!el('consent').checked)throw Error('The parent must authorise tutoring and account usage.');
        el('key').readOnly=true;el('save').textContent='Connecting Gemini…';el('fields').setAttribute('aria-busy','true');state('Checking the parent’s Gemini teaching and voice…');
        await fresh();if(destroyed)return;await parentRequest('tutor/connect',{apiKey,guardianConsent:true,costConsent:true});
        // Clear only after the server has verified and encrypted the key.
        el('key').value='';if(!destroyed){await refresh(auth.currentUser);if(parentMeta?.tutorConnected)await authorize();}
      }catch(e){if(!destroyed)el('result').setAttribute('role','alert');throw e;}
      finally{if(!destroyed){el('key').readOnly=false;el('save').textContent='Connect Gemini';el('fields').setAttribute('aria-busy','false');}}
    });};
    el('start').onclick=()=>manage(authorize);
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
      const value=await lessonSteps(api,scope,{regenerate,signal,onProgress});
      lessonId=value.id;previous=null;live.setRemote((text,s)=>api('voice',{id:lessonId,text},s));
      onProgress('Class checked. Preparing the first spoken explanation…',40);return value.lesson;
    }
    async function voiceBuffer(text,signal){
      if(signal?.aborted)throw cancelled();
      const cached=live.buffers.get(text);if(cached)return cached;
      const token=session?.token,id=lessonId;
      if(!text||!id)throw Error('This lesson has no spoken explanation.');
      const Audio=global.AudioContext||global.webkitAudioContext;live.context=live.context||new Audio();
      let bytes;
      for(let attempt=0;;attempt++){
        try{bytes=await api('voice',{id,text},signal);break;}
        catch(e){if(signal?.aborted)throw cancelled();if(!transportError(e))throw e;if(attempt)throw Error('The spoken explanation could not be loaded. Check your connection and try again.');await delay(1200,signal);}
      }
      const buffer=await live.context.decodeAudioData(bytes);
      if(signal?.aborted||session?.token!==token||lessonId!==id)throw cancelled();
      live.buffers.set(text,buffer);return buffer;
    }
    async function prepareVoice(frames,{signal,onProgress=()=>{}}={}){
      const first=frames.find(f=>f.narration)?.narration;
      if(!first)throw Error('The lesson has no spoken explanation.');
      await voiceBuffer(first,signal);audioReady=true;
      onProgress('First spoken explanation ready. Later parts load during the lesson.',100);
      return frames.map(f=>live.buffers.get(f.narration)?.duration);
    }
    function stopPlayback(){
      playSerial++;if(!playback)return;const p=playback;playback=null;
      p.controller.abort();clearInterval(p.timer);p.cancelCurrent?.();
      for(const source of p.sources)try{source.stop();source.disconnect();}catch(_){}
    }
    async function playFrames(frames,index,seconds,{single=false,endExclusive=frames.length,onProgress=()=>{},onBuffering=()=>{}}={}){
      stopPlayback();const own=playSerial;await live.unlock();if(own!==playSerial||destroyed)throw cancelled();
      const audio=live.context,indices=[];
      for(let i=index;i<Math.min(frames.length,endExclusive);i++){
        if(single&&frames[i].step!==frames[index].step)break;indices.push(i);
      }
      const p=playback={sources:[],timer:null,controller:new AbortController(),cancelCurrent:null};
      const load=i=>voiceBuffer(frames[i].narration,p.controller.signal);
      const play=(i,buffer)=>new Promise((resolve,reject)=>{
        if(playback!==p){reject(cancelled());return;}
        const offset=i===index?Math.min(seconds,buffer.duration):0;
        if(offset>=buffer.duration){onProgress(i,buffer.duration,buffer.duration);resolve();return;}
        const source=audio.createBufferSource(),start=audio.currentTime+.02;
        source.buffer=buffer;source.connect(audio.destination);p.sources=[source];
        const tick=()=>{if(playback===p)onProgress(i,Math.min(buffer.duration,offset+Math.max(0,audio.currentTime-start)),buffer.duration);};
        p.cancelCurrent=()=>{clearInterval(p.timer);reject(cancelled());};
        source.onended=()=>{clearInterval(p.timer);try{source.disconnect();}catch(_){}p.sources=[];p.cancelCurrent=null;
          if(playback!==p){reject(cancelled());return;}onProgress(i,buffer.duration,buffer.duration);resolve();};
        try{source.start(start,offset);p.timer=setInterval(tick,25);tick();}catch(e){clearInterval(p.timer);reject(e);}
      });
      try{await streamFrames(indices,{load,play,ready:i=>live.buffers.has(frames[i].narration),onBuffering,signal:p.controller.signal});}
      finally{if(playback===p){playback=null;p.controller.abort();clearInterval(p.timer);for(const source of p.sources)try{source.stop();source.disconnect();}catch(_){}}}
    }
    async function speakInteraction(reply,onProgress){
      if(!session||!lessonId)throw Error('Connect the parent account before starting the lesson.');
      interactionVoice=interactionVoice||new P.AdultPilotVoice();
      interactionVoice.context=live.context;
      interactionVoice.setRemote((words,signal)=>api('voice',{kind:'answer',id:reply.voiceId,text:words},signal));
      return interactionVoice.narrate({},reply.speech,{onProgress});
    }
    function stopInteractionSpeech(){interactionVoice?.stop();}
    function requestInteraction(path,data,signal){return api(path,data,signal);}
    const liveLoads=new Map();
    function liveBytes(reply,text,signal){
      const key=reply.id+':'+reply.revision+':'+text;
      let item=liveLoads.get(key);
      if(!item||item.signal?.aborted){
        item={signal,promise:api('voice',{kind:'live',id:reply.voiceId,revision:reply.revision,text},signal)};liveLoads.set(key,item);
        item.promise.catch(()=>{if(liveLoads.get(key)===item)liveLoads.delete(key);});
      }
      // decodeAudioData may detach its input. Each prefetch/playback consumer
      // needs its own copy of the cached response bytes.
      return item.promise.then(bytes=>bytes.slice(0));
    }
    function liveSpeaker(reply){
      const key=reply.id+':'+reply.revision;
      liveVoice=liveVoice||new P.AdultPilotVoice();liveVoice.context=live.context;
      if(key!==liveVoiceKey){liveVoiceKey=key;liveLoads.clear();liveVoice.setRemote((text,signal)=>liveBytes(reply,text,signal));}
      return liveVoice;
    }
    async function prefetchLive(reply,index,signal){
      const speaker=liveSpeaker(reply),text=reply.stage.actions[index].narration;
      if(speaker.buffers.has(text))return;
      const bytes=await liveBytes(reply,text,signal);
      const buffer=await live.context.decodeAudioData(bytes);
      if(!signal.aborted&&liveVoiceKey===reply.id+':'+reply.revision)speaker.buffers.set(text,buffer);
    }
    function speakLive(reply,index,options){return liveSpeaker(reply).narrate({},reply.stage.actions[index].narration,options);}
    function stopLiveSpeech(){liveVoice?.stop();}
    async function unlockLive(){
      liveVoice=liveVoice||new P.AdultPilotVoice();
      if(!liveVoice.remote)liveVoice.setRemote(()=>Promise.reject(Error('Start the live class first.')));
      await liveVoice.unlock();live.context=liveVoice.context;
    }
    const library=document.createElement('details');library.className='tm-video-saved';library.innerHTML='<summary>My saved classes</summary><div></div>';player.options.before(library);library.hidden=true;
    library.ontoggle=async()=>{if(!library.open||!session)return;const body=library.querySelector('div');body.textContent='Loading saved classes…';try{const result=await api('library');body.replaceChildren();for(const row of result.lessons){const button=document.createElement('button');button.textContent=row.title;button.onclick=()=>onSelect(row.scope.subtopic);body.append(button);}if(!result.lessons.length)body.textContent='Prepared classes will appear here.';}catch(e){body.textContent=e.message;}};
    async function init(){
      if(!endpoint){state('The parent connection service is unavailable.');return;}
      try{const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');if(saved?.provider==='gemini'&&saved?.token&&saved.expires>Date.now()){session=saved;await api('library');connected(saved);}}
      catch(_){session=null;try{sessionStorage.removeItem(storageKey);}catch(_){}}
      try{const response=await fetch(endpoint.origin+'/parent/connection-status',{credentials:'omit',cache:'no-store'}),info=await response.json(),config=global.SciMentraMentorConfig?.teacherFirebase;if(!info.authReady||!global.firebase||config?.projectId!==info.firebase?.projectId)throw Error('Parent sign-in is unavailable.');const app=global.firebase.apps.find(a=>a.name==='scimentraParent')||global.firebase.initializeApp(config,'scimentraParent');auth=app.auth();await auth.setPersistence(global.firebase.auth.Auth.Persistence.NONE);if(!destroyed){el('signin').hidden=false;unsub=auth.onAuthStateChanged(refresh);}}
      catch(e){state(e.message);}
    }
    init();
    return {get ready(){return !!session&&session.expires>Date.now();},get audioReady(){return audioReady;},get lessonReady(){return !!session&&!!lessonId;},get listening(){return !!capture||micStarting;},authorize,prepare,prepareVoice,playFrames,stopPlayback,speakInteraction,stopInteractionSpeech,requestInteraction,speakLive,prefetchLive,stopLiveSpeech,unlockLive,get lessonId(){return lessonId;},openChat(){if(!session||!lessonId)return;show();turn();status.textContent='Ask about this class.';input.focus();},microphone,dismiss,update(){library.hidden=true;player.helpNotice.hidden=!!session;},destroy(){destroyed=true;chatSerial++;chatAbort?.abort();interactionVoice?.stop();liveVoice?.stop();chatVoice?.close();stopMic();stopPlayback();unsub();el('key').value='';if(auth)auth.signOut().catch(()=>{});}};
  }
  global.SciMentraParentTutor=Object.freeze({mount,SpeechTurn,lessonSteps,streamFrames});
})(typeof window==='undefined'?globalThis:window);

