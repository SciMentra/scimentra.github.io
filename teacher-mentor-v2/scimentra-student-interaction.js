/* Spoken student turns over the existing parent-authorised tutor connection.
   No credentials, identities or provider configuration are handled here. */
(function(global){
 'use strict';
 const cancel=()=>Object.assign(Error('Interactive lesson stopped.'),{cancelled:true});
 const words={zero:'0',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7',eight:'8',nine:'9',ten:'10',eleven:'11',twelve:'12'};
 function norm(s){return String(s||'').toLowerCase().replace(/['’]/g,'').replace(/[^\p{L}\p{N}\s]/gu,' ').trim().split(/\s+/).filter(Boolean).map(w=>words[w]??w);}
 function isEcho(heard,spoken){
  const a=norm(heard),b=norm(spoken);if(a.length<3||!b.length)return false;
  const x=' '+a.join(' ')+' ',y=' '+b.join(' ')+' ';
  return y.includes(x)||(a.length>=4&&a.filter(w=>b.includes(w)).length/a.length>=.85);
 }
 function stops(frames,stages){
  if(!frames.length)return [];
  // A prepared lesson needs only a brief opening check and one check at
  // its hardest point, not a new model-generated turn for every board action.
  const out=[{at:0,stage:0,mode:'warmup',round:0}];
  const boundaries=[];
  for(let i=1;i<frames.length;i++)if(frames[i].stage!==frames[i-1].stage)boundaries.push({at:i,stage:stages.indexOf(frames[i-1].stage),kind:frames[i-1].stage.kind});
  const concept=boundaries.find(x=>x.kind==='concept');
  const difficult=boundaries.find(x=>x.kind==='misconception')||boundaries.find(x=>x.kind==='worked-example'&&x!==concept);
  for(const b of [difficult||concept])if(b&&b.stage>=0&&b.at<frames.length&&!out.some(x=>x.at===b.at&&x.mode==='check'))out.push({...b,mode:'check',round:0});
  return out.sort((a,b)=>a.at-b.at||a.round-b.round);
 }
 const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
 const worklet="class StudentMic extends AudioWorkletProcessor{constructor(){super();this.samples=[];this.offset=0;}process(inputs){const a=inputs[0]?.[0];if(!a)return true;const ratio=sampleRate/16000;let at=this.offset;for(;at<a.length;at+=ratio)this.samples.push(a[Math.min(a.length-1,Math.floor(at))]);this.offset=at-a.length;while(this.samples.length>=512){const f=this.samples.splice(0,512),b=new ArrayBuffer(1024),v=new DataView(b);for(let i=0;i<512;i++)v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(f[i]*32767))),true);this.port.postMessage(b,[b]);}return true;}}registerProcessor('student-interaction-mic',StudentMic);";
 class Mic{
  constructor(request){this.request=request;this.serial=0;this.active=null;this.starting=false;}
  async start({onStart,onText,onDiscard,onError,accept=()=>true}){
   this.stop();const serial=++this.serial;this.starting=true;
   let stream,context;
   try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('This browser cannot access the microphone. Open the lesson in Chrome over HTTPS.');
    stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(serial!==this.serial){stream.getTracks().forEach(t=>t.stop());throw cancel();}
    const Audio=global.AudioContext||global.webkitAudioContext;context=new Audio();
    const source=context.createMediaStreamSource(stream),gain=context.createGain();gain.gain.value=0;
    const current=this.active={stream,context,source,gain,turn:new global.SciMentraParentTutor.SpeechTurn(),busy:false,controller:null,node:null};
    this.starting=false;let streak=0,announced=false;
    const receive=async bytes=>{
     if(this.active!==current||current.busy)return;
     if(!accept()){current.turn.reset();streak=0;announced=false;return;}
     const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let energy=0;
     for(let i=0;i<bytes.length;i+=2)energy+=(v.getInt16(i,true)/32768)**2;
     const rms=Math.sqrt(energy/(bytes.length/2)),ms=bytes.length/32;
     streak=rms>.035?streak+ms:Math.max(0,streak-ms*.5);
     const ended=current.turn.push(bytes);
     if(!announced&&current.turn.started&&streak>=160){announced=true;onStart();}
     if(!ended)return;
     if(!announced){current.turn.reset();streak=0;return;}
     announced=false;streak=0;current.busy=true;
     const blob=current.turn.wav();current.turn.reset();const ac=current.controller=new AbortController();
     try{
      const audio=b64(new Uint8Array(await blob.arrayBuffer()));
      const result=await this.request('transcribe',{audio},ac.signal);
      if(this.active===current){current.busy=false;current.controller=null;onText(result.text);}
     }catch(e){if(this.active===current){current.busy=false;current.controller=null;if(e.name==='AbortError'||e.cancelled)return;onDiscard(e);}}
    };
    if(context.audioWorklet&&global.AudioWorkletNode){
     const url=URL.createObjectURL(new Blob([worklet],{type:'text/javascript'}));
     try{await context.audioWorklet.addModule(url);if(this.active!==current)throw cancel();current.node=new AudioWorkletNode(context,'student-interaction-mic');current.node.port.onmessage=e=>receive(new Uint8Array(e.data));}
     catch(e){if(e.cancelled)throw e;}
     finally{URL.revokeObjectURL(url);}
    }
    if(!current.node){
     const ratio=context.sampleRate/16000;let at=0;current.node=context.createScriptProcessor(2048,1,1);
     current.node.onaudioprocess=e=>{const f=e.inputBuffer.getChannelData(0),samples=[];for(;at<f.length;at+=ratio)samples.push(f[Math.min(f.length-1,Math.floor(at))]);at-=f.length;const b=new ArrayBuffer(samples.length*2),v=new DataView(b);samples.forEach((x,i)=>v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true));if(b.byteLength)receive(new Uint8Array(b));};
    }
    if(this.active!==current)throw cancel();
    source.connect(current.node);current.node.connect(gain);gain.connect(context.destination);await context.resume();
   }catch(e){if(!this.active){stream?.getTracks().forEach(t=>t.stop());context?.close().catch(()=>{});}if(serial===this.serial)this.stop();throw e;}
  }
  stop(){
   this.serial++;this.starting=false;const c=this.active;this.active=null;if(!c)return;
   c.controller?.abort();c.stream.getTracks().forEach(t=>t.stop());
   try{if(c.node?.port)c.node.port.onmessage=null;if(c.node)c.node.onaudioprocess=null;c.node?.disconnect();c.source.disconnect();c.gain.disconnect();}catch(_){}
   c.context.close().catch(()=>{});
  }
 }
 const SILENCE=Symbol('student-silence');
 function deferred(){let finish;const d={done:false,value:null,promise:new Promise(r=>finish=r),resolve(value){if(d.done)return;d.done=true;d.value=value;finish(value);}};return d;}
 class Controller{
  constructor(o){this.o=o;this.mic=o.mic||new Mic(o.request);this.active=false;this.phase='idle';this.pending=null;this.lastSpeech='';this.barged=false;this.controller=null;this.userSpeaking=false;this.queued=[];this.cancelWait=null;this.schedule=o.schedule||((fn,ms)=>{const id=global.setTimeout(fn,ms);return()=>global.clearTimeout(id);});}
  ensure(){if(!this.pending)this.pending=deferred();return this.pending;}
  started(){
   if(!this.active||!['playing','feedback','prompt','waiting','processing'].includes(this.phase))return;
   this.userSpeaking=true;this.cancelWait?.();this.cancelWait=null;
   this.ensure();
   if(this.phase==='playing'){this.barged=true;this.o.stopPlayback();}
   if(this.phase==='feedback'||this.phase==='prompt'){this.barged=true;this.o.stopSpeech();}
   this.o.status('Listening to your answer or question…');
  }
  heard(text){this.userSpeaking=false;if(!this.active)return;if(this.pending&&!this.pending.done)this.pending.resolve(text||null);else if(this.phase==='processing'&&text)this.queued.push(text);}
  discarded(){this.userSpeaking=false;if(this.active&&this.pending)this.pending.resolve(null);}
  async take({silenceMs=0}={}){
   while(this.active){
    const pending=this.ensure();
    if(silenceMs&&!this.userSpeaking&&!pending.done)this.cancelWait=this.schedule(()=>{this.cancelWait=null;pending.resolve(SILENCE);},silenceMs);
    const text=await pending.promise;this.cancelWait?.();this.cancelWait=null;
    if(this.pending===pending)this.pending=null;
    if(!this.active)throw cancel();
    if(text===SILENCE)return SILENCE;
    if(!text||isEcho(text,this.lastSpeech)||isEcho(text,this.o.narration()||''))return null;
    return text;
   }
   throw cancel();
  }
  async call(payload){if(!this.active)throw cancel();return this.o.request('interaction',{id:this.o.lessonId(),...payload},this.controller.signal);}
  async response(payload){
   this.phase='processing';let reply=await this.call(payload);const action=reply.action;
   // A student may finish a follow-up while Gemini is preparing the previous
   // response. Answer that doubt before speaking the older feedback.
   while(this.active&&(this.userSpeaking||this.pending?.done||this.queued.length)){
    const next=this.queued.length?this.queued.splice(0).join(' '):await this.take();
    if(typeof next==='string'&&next.trim())reply=await this.call({action:'reply',mode:'interrupt',stage:payload.stage,heard:next.slice(0,600)});
   }
   return {...reply,action};
  }
  async say(reply,phase){
   if(!this.active)throw cancel();this.phase=phase;this.lastSpeech=reply.speech||'';this.barged=false;
   this.o.board(reply.lines||[],reply.heading||'Tutor explanation',0);
   try{
    await this.o.speak(reply,p=>{
      const progress=typeof p==='number'?p:(p?.duration>0?p.seconds/p.duration:0);
      if(this.active)this.o.board(reply.lines||[],reply.heading||'Tutor explanation',Number.isFinite(progress)?Math.max(0,Math.min(1,progress)):0);
     });
    return true;
   }catch(e){if(this.barged&&this.active)return false;throw e;}
  }
  async question(marker,previousId){
   const prompt=await this.call({action:'prompt',mode:marker.mode,round:marker.round,stage:marker.stage,previousId});
   let attempt=0,ok=await this.say(prompt,'prompt');
   for(;;){
    if(!this.active)throw cancel();this.phase='waiting';this.barged=false;this.o.status('Listening for your spoken answer…');
    const heard=await this.take({silenceMs:5000});if(!heard)continue;
    this.phase='processing';
    const reply=await this.response(heard===SILENCE?{action:'silence',mode:marker.mode,stage:marker.stage,questionId:prompt.questionId}:{action:'reply',mode:marker.mode,stage:marker.stage,questionId:prompt.questionId,attempt,heard});
    ok=await this.say(reply,'feedback');
    if(!ok)continue;
    if(reply.action==='continue')return prompt.questionId;
    if(reply.action==='retry')attempt=1;
    // A doubt or hint stays on the same question, without a separate panel.
    const repeated=await this.say({...prompt,lines:[]},'prompt');
    if(!repeated)continue;
   }
  }
  async interrupt(stage){
   for(;;){
    const heard=await this.take();this.barged=false;
    if(!heard){this.phase='playing';return;}
    this.phase='processing';this.o.status('Preparing your explanation…');
    const reply=await this.response({action:'reply',mode:'interrupt',stage,heard});
    if(await this.say(reply,'feedback')){this.phase='playing';return;}
   }
  }
  async run({frames,stages,position,setPosition,name,period,valid}){
   this.active=true;this.controller=new AbortController();
   try{
    await this.mic.start({onStart:()=>this.started(),onText:t=>this.heard(t),onDiscard:e=>{this.discarded();if(e.status===429)this.o.status('The parent’s tutoring quota has been reached.');},onError:()=>this.discarded()});
    if(!valid()||!this.active)throw cancel();
    const markers=stops(frames,stages),done=new Set();let previousId=null;
    if(position().index===0&&position().seconds===0){
     const greeting=await this.call({action:'greeting',stage:0,name,period});
     await this.say(greeting,'prompt');
    }
    while(this.active&&valid()){
     const pos=position();
     const marker=markers.find((m,i)=>m.at===pos.index&&!done.has(i)&&pos.seconds===0);
     if(marker){
      const key=markers.indexOf(marker);
      previousId=await this.question(marker,marker.mode==='warmup'&&marker.round===1?previousId:null);
      done.add(key);this.o.restore();continue;
     }
     const next=markers.find((m,i)=>m.at>pos.index&&!done.has(i));
     const end=next?.at??frames.length;this.phase='playing';this.barged=false;this.o.restore();
     try{
      await this.o.playUntil(end);
      if(!this.active||!valid())throw cancel();
      if(end>=frames.length){
       this.o.complete();if(!this.o.keepListening)return;
       while(this.active&&valid()){
        this.phase='waiting';this.o.status('The lesson is complete. I am listening for your questions.');
        await this.interrupt(Math.max(0,stages.length-1));this.o.restore();
       }
       return;
      }
      setPosition(end,0);
     }catch(e){
      if(!this.barged||!this.active||!valid())throw e;
      const stage=stages.indexOf(frames[position().index].stage);
      await this.interrupt(Math.max(0,stage));
     }
    }
   }finally{this.stop();}
  }
  stop(){
   this.active=false;this.phase='idle';this.userSpeaking=false;this.queued=[];this.cancelWait?.();this.cancelWait=null;this.controller?.abort();this.controller=null;
   this.pending?.resolve(null);this.pending=null;this.mic.stop();this.o.stopSpeech();
  }
 }
 global.SciMentraStudentInteraction=Object.freeze({Controller,Mic,stops,isEcho,norm});
})(typeof window!=='undefined'?window:globalThis);

