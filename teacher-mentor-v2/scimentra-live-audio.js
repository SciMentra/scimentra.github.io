/* Gemini Live PCM audio. Permanent credentials stay in the backend. */
(function(global){
  'use strict';
  function bounded(promise,ms,fallback){let timer;return Promise.race([promise,new Promise(resolve=>{timer=setTimeout(()=>resolve(fallback),ms);})]).finally(()=>clearTimeout(timer));}
  const bytes64=bytes=>{let value='';for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(value);};
  function wav(chunks,rate){
    const length=chunks.reduce((n,c)=>n+c.length,0),buffer=new ArrayBuffer(44+length),view=new DataView(buffer),out=new Uint8Array(buffer);
    const text=(at,s)=>{for(let i=0;i<s.length;i++)view.setUint8(at+i,s.charCodeAt(i));};
    text(0,'RIFF');view.setUint32(4,36+length,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,length,true);
    let at=44;for(const c of chunks){out.set(c,at);at+=c.length;}return new Blob([buffer],{type:'audio/wav'});
  }
  const cancelled=()=>Object.assign(Error('Voice session cancelled.'),{cancelled:true});
  const retryable=error=>!error?.cancelled&&([408,500,502,503,504].includes(error?.status)||(!error?.status&&/timed out|connection|interrupted|did not respond/i.test(error?.message||'')));
  // Playback owns separate sources from the Live socket's capture turn. Preparing
  // the next section must never cancel voice that is already playing.
  class ProgressivePlayback {
    constructor(options){this.o=options;this.pending=[];this.sources=new Set();this.end=0;this.finished=false;this.produced=false;this.error=null;this.waiting=null;this.buffering=null;this.duration=0;this.suspendedAt=0;}
    hasSpace(){return this.pending.length<(this.o.maxAheadSections||4)&&this.end-this.o.audio.currentTime<(this.o.maxAheadSeconds||30);}
    wake(){if(this.waiting&&(this.finished||this.hasSpace())){const wake=this.waiting;this.waiting=null;wake();}}
    setBuffering(value){if(this.buffering!==value){this.buffering=value;this.o.onBuffering?.(value);}}
    release(segment){this.sources.delete(segment.source);try{segment.source.disconnect();}catch(_){};segment.source=null;}
    tick(){
      if(this.finished)return;
      try{
        if(this.o.audio.state==='suspended'){if(!this.suspendedAt)this.suspendedAt=Date.now();if(Date.now()-this.suspendedAt>15000)this.finish(Error('The browser suspended audio. Tap Play class to resume.'));return;}this.suspendedAt=0;
        const now=this.o.audio.currentTime;
        while(this.pending.length&&now>=this.pending[0].end){
          const segment=this.pending.shift();this.release(segment);this.o.onProgress?.(segment.entry,{seconds:segment.duration,duration:segment.duration,known:true,audible:false});
          if(this.finished)return;
        }
        this.wake();
        const segment=this.pending[0];
        if(segment&&now>=segment.begin){this.setBuffering(false);this.o.onProgress?.(segment.entry,{seconds:Math.min(segment.duration,segment.offset+now-segment.begin),duration:segment.duration,known:true,audible:true});}
        else if(!segment){
          if(this.produced){this.finish(this.error);return;}
          this.setBuffering(true);
        }
      }catch(error){this.finish(error);}
    }
    async produce(entries){
      try{
        for(const entry of entries){
          while(!this.finished&&!this.hasSpace())await new Promise(resolve=>{this.waiting=resolve;});
          if(this.finished)return;
          let buffer;
          for(let attempt=0;attempt<2;attempt++){
            try{buffer=await this.o.prepare(entry);break;}
            catch(error){if(this.finished)return;if(attempt||!retryable(error))throw error;this.o.onRetry?.(entry);}
          }
          if(this.finished)return;
          if(!buffer||!Number.isFinite(buffer.duration)||buffer.duration<=0)throw Error('Gemini returned empty narration.');
          this.o.onPrepared?.(entry,buffer);
          if(this.finished)return;
          const duration=buffer.duration,offset=Math.min(duration,Math.max(0,Number(entry.offset)||0));
          if(offset>=duration)continue;
          const audio=this.o.audio,source=audio.createBufferSource();source.buffer=buffer;source.connect(audio.destination);if(this.o.destination)source.connect(this.o.destination);
          const begin=Math.max(audio.currentTime+.06,this.end),end=begin+duration-offset;
          const segment={entry,source,begin,end,offset,duration};this.sources.add(source);this.pending.push(segment);
          try{source.start(begin,offset);}catch(error){this.pending.pop();this.release(segment);throw error;}
          this.end=end;this.duration+=duration-offset;this.tick();
        }
      }catch(error){this.error=error;}
      this.produced=true;this.tick();
    }
    play(entries){
      return new Promise((resolve,reject)=>{this.resolve=resolve;this.reject=reject;this.timer=setInterval(()=>this.tick(),25);this.tick();if(!this.finished)this.produce(entries);});
    }
    finish(error){
      if(this.finished)return;this.finished=true;clearInterval(this.timer);this.wake();
      for(const source of this.sources){try{source.stop();source.disconnect();}catch(_){}}this.sources.clear();this.pending=[];
      if(error)this.reject(error);else this.resolve({duration:this.duration});
    }
    stop(){this.finish(cancelled());}
  }
  class LiveAudio {
    constructor(options){this.o=options;this.sources=new Set();this.epoch=0;this.turnTicket=0;this.ws=null;this.audio=null;this.turn=null;this.microphone=null;this.end=0;this.opening=null;this.cueCache=new Map();this.micSerial=0;this.micCapture=null;this.manualActivity=false;this.inputTurn=false;this.conversationTimer=null;}
    async unlock(){
      if(!this.audio || this.audio.state==='closed'){const Audio=global.AudioContext || global.webkitAudioContext;if(!Audio)throw Error('This browser cannot play live audio. Use a current browser.');this.audio=new Audio();this.micReady=false;this.recordingDestination=this.audio.createMediaStreamDestination();}
      if(this.audio.state==='suspended'){const resumed=await bounded(this.audio.resume().then(()=>true),8000,false);if(!resumed||this.audio.state==='suspended')throw Error('The browser has not enabled audio. Tap Play class again.');}
    }
    async open(scope){
      await this.unlock();
      const owner=this.o.getOwner?.() || '',sessionKey=global.SciMentraMentorContract.key(scope)+'|'+owner;
      if(this.ws?.readyState===1 && this.scopeKey===sessionKey&&!this.reconnectAfterTurn)return;
      if(this.opening)return this.opening;
      if(this.ws){this.ws.onclose=this.ws.onerror=this.ws.onmessage=null;this.ws.close();this.ws=null;}
      this.reconnectAfterTurn=false;
      const epoch=++this.epoch;this.scope=scope;this.scopeKey=sessionKey;
      this.opening=(async()=>{
        const result=await this.o.requestToken(scope);
        if(epoch!==this.epoch || owner!==(this.o.getOwner?.() || ''))throw cancelled();
        this.manualActivity=result.setup?.realtimeInputConfig?.automaticActivityDetection?.disabled===true;
        const ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token='+encodeURIComponent(result.token));result.token='';this.ws=ws;
        await new Promise((resolve,reject)=>{
          const timer=setTimeout(()=>{reject(Error('The live voice connection timed out.'));ws.close();},16000);
          const ready=()=>{clearTimeout(timer);resolve();};
          ws.onopen=()=>ws.send(JSON.stringify({setup:result.setup}));
          let messages=Promise.resolve();
          ws.onmessage=event=>{messages=messages.then(async()=>{if(epoch!==this.epoch)return;if(owner!==(this.o.getOwner?.() || '')){this.stop();this.o.onError?.(Error('Your teacher account changed. Reconnect the voice session.'));return;}try{const value=JSON.parse(typeof event.data==='string'?event.data:await event.data.text());if(epoch!==this.epoch)return;if(value.setupComplete){ready();return;}await this.message(value,epoch);}catch(error){if(epoch===this.epoch)this.fail(error);}});};
          ws.onerror=()=>{clearTimeout(timer);if(epoch!==this.epoch)return;const error=Error('The live voice service could not connect.');reject(error);this.fail(error);};
          ws.onclose=()=>{clearTimeout(timer);if(epoch===this.epoch){reject(Error('The live voice connection ended.'));this.fail(Error('The live voice session ended. Tap Play to reconnect.'));}};
        });
      })();
      const opening=this.opening;try{await opening;}finally{if(this.opening===opening)this.opening=null;}
    }
    send(value){if(this.ws?.readyState!==1)throw Error('The live voice session is not connected.');this.ws.send(JSON.stringify(value));}
    async message(value,session=this.epoch){
      if(session!==this.epoch)return;
      if(value.error){const status=Number(value.error.code)||0;throw Object.assign(Error(status===429?'The Gemini voice project quota or rate limit was reached. Try again later.':[401,403].includes(status)?'Reconnect your Gemini project to use the teacher voice.':'Gemini Live could not complete this voice section. Press Play class to retry.'),{status});}
      if(value.toolCall?.functionCalls){
        for(const call of value.toolCall.functionCalls){
          let response;
          try{
            if(this.turn?.captureOnly)throw Error('Narration only.');
            if(call.name==='select_subtopic'){
              if(!Number.isInteger(call.args?.number) || call.args.number<1 || !this.o.onSelectTopic)throw Error('Invalid subtopic.');
              response={result:'switching'};setTimeout(()=>this.o.onSelectTopic(call.args.number),0);
            }else{
              if(call.name!=='show_board')throw Error('Unknown board command.');
              const stage=global.SciMentraMentorContract.validate({title:this.scope.subtopic,subtopic:this.scope.subtopic,stages:[call.args,{...call.args,kind:'worked-example'}]},this.scope).stages[0];
              await this.o.onBoard?.(stage);response={result:'displayed'};
            }
          }catch(_){response={error:'Use a valid, concise board stage with the declared diagram primitives.'};}
          if(session!==this.epoch)return;
          this.send({toolResponse:{functionResponses:[{id:call.id,name:call.name,response}]}});
        }
      }
      if(session!==this.epoch)return;
      if(value.goAway)this.reconnectAfterTurn=true;
      const content=value.serverContent;
      if(!content)return;
      if(content.interrupted){if(this.turn?.captureOnly){this.fail(Error('Gemini interrupted voice preparation. Press Play class to resume preparation.'));return;}clearTimeout(this.conversationTimer);this.clearAudio();this.cancelTurn();this.inputTurn=false;this.o.onInterruption?.();}
      if(content.inputTranscription?.text){if(!this.inputTurn){this.inputTurn=true;clearTimeout(this.conversationTimer);this.o.onInputStart?.();}this.o.onInputTranscript?.(content.inputTranscription.text);}
      if(content.outputTranscription?.text)this.o.onTranscript?.(content.outputTranscription.text);
      for(const part of content.modelTurn?.parts || [])if(part.inlineData?.data)this.queue(part.inlineData.data,part.inlineData.mimeType);
      if(content.turnComplete){
        this.inputTurn=false;
        const turn=this.turn;
        if(turn){
          if(!turn.started && !turn.bytes){this.fail(Error('Gemini returned no playable voice response.'));return;}
          turn.complete=true;
          if(turn.buffered){clearTimeout(turn.timeout);await this.playBuffered(turn);return;}
          this.progress(turn);
          clearTimeout(turn.timeout);
          turn.finishTimer=setTimeout(()=>this.finishTurn(turn),Math.max(0,(this.end-this.audio.currentTime)*1000)+80);
        }else{clearTimeout(this.conversationTimer);this.conversationTimer=setTimeout(()=>{if(session===this.epoch)this.o.onConversationEnd?.();},Math.max(0,(this.end-(this.audio?.currentTime||0))*1000)+60);}
      }
    }
    queue(data,mime){
      if(!/^audio\/pcm(?:;|$)/i.test(mime || ''))throw Error('Gemini returned an unsupported audio format.');
      const raw=atob(data);if(raw.length>2000000 || raw.length%2)throw Error('Gemini returned invalid audio.');
      const bytes=Uint8Array.from(raw,c=>c.charCodeAt(0)),rate=Number(/rate=(\d+)/i.exec(mime)?.[1] || 24000);
      if(rate<8000 || rate>48000)throw Error('Gemini returned an unsupported sample rate.');
      const turn=this.turn;
      if(turn){turn.bytes=(turn.bytes || 0)+bytes.length;turn.duration=(turn.duration||0)+bytes.length/(2*rate);if(turn.bytes<=12000000)turn.chunks.push(bytes);else turn.overflow=true;turn.rate=rate;}
      if(turn?.buffered){if(turn.overflow)throw Error('A spoken teaching cue exceeded the audio limit.');return;}
      const skip=turn?Math.min(bytes.length/2,Math.round((turn.skipRemaining||0)*rate)):0;
      if(turn)turn.skipRemaining=Math.max(0,(turn.skipRemaining||0)-skip/rate);
      if(skip===bytes.length/2)return;
      const buffer=this.audio.createBuffer(1,bytes.length/2-skip,rate),samples=buffer.getChannelData(0),view=new DataView(bytes.buffer);
      for(let i=0;i<samples.length;i++)samples[i]=view.getInt16((i+skip)*2,true)/32768;
      this.schedule(buffer);
    }
    async playBuffered(turn){
      const blob=wav(turn.chunks,turn.rate);
      if(turn.key){
        const id=String(turn.owner||'')+'|'+turn.key;this.cueCache.set(id,blob);
        while(this.cueCache.size>24)this.cueCache.delete(this.cueCache.keys().next().value);
        if(this.o.store&&(!this.o.getOwner||this.o.store.owner===turn.owner))this.o.store.putAudio(turn.key,blob).catch(()=>{});
      }
      if(turn.captureOnly){if(this.turn!==turn)return;clearTimeout(turn.timeout);this.turn=null;turn.resolve({blob,duration:turn.duration});return;}
      const buffer=await this.audio.decodeAudioData(await blob.arrayBuffer());
      if(this.turn!==turn)return;
      turn.duration=buffer.duration;turn.offset=Math.min(turn.offset||0,buffer.duration);turn.chunks=[];this.schedule(buffer,turn.offset);this.progress(turn);
      turn.finishTimer=setTimeout(()=>this.finishTurn(turn),Math.max(0,(this.end-this.audio.currentTime)*1000)+80);
    }
    schedule(buffer,offset=0){
      offset=Math.min(buffer.duration,Math.max(0,Number(offset)||0));if(offset>=buffer.duration)return;
      const source=this.audio.createBufferSource();source.buffer=buffer;source.connect(this.audio.destination);source.connect(this.recordingDestination);
      const at=Math.max(this.audio.currentTime+.06,this.end || 0);this.end=at+buffer.duration-offset;this.sources.add(source);source.onended=()=>this.sources.delete(source);source.start(at,offset);
      if(this.turn && !this.turn.started){const turn=this.turn;turn.started=true;turn.startAt=at;turn.onStart?.();turn.progressTimer=setInterval(()=>this.progress(turn),33);this.progress(turn);this.o.onAudio?.();}
      else if(!this.turn)this.o.onAudio?.();
    }
    progress(turn){if(this.turn!==turn)return;const seconds=turn.startAt===undefined?Math.min(turn.offset||0,turn.duration||0):(turn.offset||0)+Math.max(0,this.audio.currentTime-turn.startAt);turn.onProgress?.({seconds:turn.complete?Math.min(seconds,turn.duration):seconds,duration:turn.complete?turn.duration:Math.max(turn.duration||0,turn.estimated||0,seconds),known:!!turn.complete,audible:turn.startAt!==undefined&&this.audio.currentTime>=turn.startAt});}
    async finishTurn(turn){
      if(this.turn!==turn)return;clearInterval(turn.progressTimer);clearTimeout(turn.timeout);turn.complete=true;turn.onProgress?.({seconds:turn.duration,duration:turn.duration,known:true,audible:false});this.turn=null;
      if(turn.key && this.o.store && turn.chunks.length && !turn.overflow && (!this.o.getOwner || (turn.owner===this.o.getOwner() && this.o.store.owner===turn.owner)))this.o.store.putAudio(turn.key,wav(turn.chunks,turn.rate)).catch(()=>{});
      turn.resolve({duration:turn.duration});
    }
    async narrate(scope,words,{key,onStart,onProgress,offsetSeconds=0,expectedDuration,buffered=false,captureOnly=false}={}){
      const startingTicket=this.turnTicket;await this.unlock();if(startingTicket!==this.turnTicket){const error=Error('Voice session cancelled.');error.cancelled=true;throw error;}
      const sessionKey=global.SciMentraMentorContract.key(scope)+'|'+(this.o.getOwner?.() || '');
      if(this.ws && (this.ws.readyState!==1 || this.scopeKey!==sessionKey))this.resetConnection();
      this.cancelTurn();
      const ticket=this.turnTicket,check=()=>{if(ticket!==this.turnTicket){const error=Error('Voice session cancelled.');error.cancelled=true;throw error;}};
      const owner=this.o.getOwner?.();
      let saved=key?this.cueCache.get(String(owner||'')+'|'+key):null;try{if(!saved&&key&&this.o.store&&(!this.o.getOwner||this.o.store.owner===owner))saved=await bounded(this.o.store.getAudio(key),2500,null);}catch(_){}
      check();const offset=Math.max(0,Math.min(3600,Number(offsetSeconds)||0));
      if(this.o.getOwner && owner!==this.o.getOwner())throw Error('Your teacher account changed. Play starts a fresh voice session.');
      if(saved){
        if(captureOnly)return {blob:saved};
        this.o.onState?.('Playing saved teacher voice.');
        const buffer=await this.audio.decodeAudioData(await saved.arrayBuffer());
        check();return new Promise((resolve,reject)=>{const turn=this.turn={resolve,reject,started:false,onStart,onProgress,chunks:[],offset:Math.min(offset,buffer.duration),duration:buffer.duration,complete:true};this.schedule(buffer,turn.offset);this.progress(turn);turn.finishTimer=setTimeout(()=>this.finishTurn(turn),Math.max(0,(this.end-this.audio.currentTime)*1000)+80);});
      }
      await this.open(scope);
      check();
      if(!captureOnly)this.o.onState?.('Teaching with the live teacher voice.');
      return new Promise((resolve,reject)=>{
        this.turn={resolve,reject,onStart,onProgress,key,owner,buffered:buffered||captureOnly,captureOnly,chunks:[],offset,skipRemaining:offset,duration:0,estimated:expectedDuration || Math.max(2,words.split(/\s+/).length/2.6),started:false,rate:24000,timeout:setTimeout(()=>this.fail(Error('The live voice response timed out.')),90000)};
        try{this.send({clientContent:{turns:[{role:'user',parts:[{text:'NARRATE: '+words}]}],turnComplete:true}});}catch(error){this.fail(error);}
      });
    }
    // Capture one bounded narration while the previous section plays independently.
    // Decode the PCM WAV at its native sample rate, avoiding resampling and excess memory.
    async prepareCue(scope,words,key){
      const preparing=Symbol();this.preparing=preparing;
      let timeout;const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Gemini voice did not respond in time. Press Play class to continue preparing the remaining sections.')),50000);});
      let result;try{result=await Promise.race([this.narrate(scope,words,{key,buffered:true,captureOnly:true}),deadline]);}catch(error){if(this.preparing===preparing&&!error.cancelled)this.resetConnection();throw error;}finally{clearTimeout(timeout);if(this.preparing===preparing)this.preparing=null;}
      const bytes=await result.blob.arrayBuffer(),view=new DataView(bytes);
      if(bytes.byteLength<46||view.getUint32(0,false)!==0x52494646||view.getUint32(8,false)!==0x57415645||view.getUint32(12,false)!==0x666d7420||view.getUint32(16,true)!==16||view.getUint16(20,true)!==1||view.getUint16(22,true)!==1||view.getUint16(34,true)!==16||view.getUint32(36,false)!==0x64617461)throw Error('Saved teacher voice is invalid. Prepare the class again.');
      const rate=view.getUint32(24,true),length=view.getUint32(40,true);
      if(rate<8000||rate>48000||length%2||length!==bytes.byteLength-44)throw Error('Saved teacher voice has an invalid format.');
      const buffer=this.audio.createBuffer(1,length/2,rate),samples=buffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=view.getInt16(44+i*2,true)/32768;
      return buffer;
    }
    async playProgressive(entries,options){
      const ticket=this.turnTicket;await this.unlock();if(ticket!==this.turnTicket)throw cancelled();
      this.sequence?.stop();
      const sequence=new ProgressivePlayback({...options,audio:this.audio,destination:this.recordingDestination});this.sequence=sequence;
      try{return await sequence.play(entries);}finally{if(this.sequence===sequence){this.sequence=null;this.resetConnection();}}
    }
    // Schedule the complete prepared sequence against ONE Web Audio clock.
    // No API calls, decoding, timers between cues or socket dependencies during playback.
    async playSequence(entries,onProgress){
      const ticket=this.turnTicket;await this.unlock();
      if(ticket!==this.turnTicket){const error=Error('Voice session cancelled.');error.cancelled=true;throw error;}
      this.stop();
      const audio=this.audio,start=audio.currentTime+.08;
      let elapsed=0;
      const segments=entries.flatMap(entry=>{
        const duration=entry.buffer.duration,offset=Math.min(duration,Math.max(0,Number(entry.offset)||0));
        if(offset>=duration)return [];
        const segment={...entry,offset,duration,begin:elapsed,end:elapsed+duration-offset};elapsed=segment.end;return [segment];
      });
      if(!segments.length)return;
      return new Promise((resolve,reject)=>{
        const turn=this.turn={resolve,reject,chunks:[],duration:elapsed,complete:true,started:true};
        let cursor=0;
        const tick=()=>{
          if(this.turn!==turn)return;
          const position=audio.currentTime-start;
          if(position<0)return;
          while(cursor<segments.length-1&&position>=segments[cursor].end){
            const previous=segments[cursor++];onProgress?.(previous,{seconds:previous.duration,duration:previous.duration,known:true,audible:false});
          }
          const segment=segments[cursor];
          onProgress?.(segment,{seconds:Math.min(segment.duration,segment.offset+Math.max(0,position-segment.begin)),duration:segment.duration,known:true,audible:position<elapsed});
          if(position>=elapsed){clearInterval(turn.progressTimer);this.turn=null;this.end=0;resolve({duration:elapsed});}
        };
        try{
          for(const segment of segments){
            const source=audio.createBufferSource();source.buffer=segment.buffer;source.connect(audio.destination);source.connect(this.recordingDestination);
            this.sources.add(source);source.onended=()=>{this.sources.delete(source);try{source.disconnect();}catch(_){}};
            source.start(start+segment.begin,segment.offset);
          }
          this.end=start+elapsed;turn.progressTimer=setInterval(tick,25);tick();
        }catch(error){this.cancelTurnWithError(error);}
      });
    }
    async ask(scope,question){const ticket=this.turnTicket;await this.open(scope);if(ticket!==this.turnTicket)throw cancelled();this.cancelTurn();this.send({clientContent:{turns:[{role:'user',parts:[{text:question}]}],turnComplete:true}});}
    async listen(scope){
      if(!global.navigator.mediaDevices?.getUserMedia)throw Error('Microphone input needs a supported browser and a secure connection.');
      const serial=++this.micSerial;
      this.o.onState?.('Opening microphone and connecting the teacher…');
      // Request access immediately in the tap handler, while authentication connects.
      const permission=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      const opening=this.open(scope).then(()=>null,error=>error);let stream,mic;
      try{
        stream=await permission;
        if(serial!==this.micSerial){stream.getTracks().forEach(t=>t.stop());return;}
        await this.unlock();
        const source=this.audio.createMediaStreamSource(stream);
        const code=`class MentorMic extends AudioWorkletProcessor { constructor(){super();this.samples=[];this.offset=0;} process(inputs){const a=inputs[0]?.[0];if(!a)return true;const ratio=sampleRate/16000;let at=this.offset;for(;at<a.length;at+=ratio)this.samples.push(a[Math.min(a.length-1,Math.floor(at))]);this.offset=at-a.length;while(this.samples.length>=512){const f=this.samples.splice(0,512),b=new ArrayBuffer(1024),v=new DataView(b);for(let i=0;i<512;i++)v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(f[i]*32767))),true);this.port.postMessage(b,[b]);}return true;}}registerProcessor('mentor-mic',MentorMic);`;
        const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
        try{if(!this.micReady){await this.audio.audioWorklet.addModule(url);this.micReady=true;}}finally{URL.revokeObjectURL(url);}
        if(serial!==this.micSerial){stream.getTracks().forEach(t=>t.stop());return;}
        const node=new AudioWorkletNode(this.audio,'mentor-mic'),mute=this.audio.createGain();mute.gain.value=0;
        mic={stream,source,node,mute,ready:false,recording:true,pending:[],bytes:0,serial};this.microphone=mic;this.micCapture=mic;
        node.port.onmessage=e=>{
          if(this.microphone!==mic||serial!==this.micSerial)return;
          const bytes=new Uint8Array(e.data);
          if(mic.ready&&this.ws?.readyState===1)this.send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:bytes64(bytes)}}});
          else{mic.pending.push(bytes);mic.bytes+=bytes.length;if(mic.bytes>320000){this.stop();this.o.onError?.(Error('The teacher voice is taking too long to connect. Tap the microphone to try again.'));}}
        };
        source.connect(node);node.connect(mute);mute.connect(this.audio.destination);
        mic.timer=setTimeout(()=>{this.stop();this.o.onState?.('Voice chat ended. Tap the microphone to start again.');},180000);this.o.onMicrophoneChange?.();this.o.onState?.('Listening. Your question is captured while the teacher connects.');
        // Keep the first words; finishing before connection still sends the captured question.
        opening.then(error=>{
          if(serial!==this.micSerial)return;
          if(error){this.stop();this.o.onError?.(error);return;}
          if(!this.ws||this.ws.readyState!==1){this.stop();this.o.onError?.(Error('Reconnect the teacher voice before asking again.'));return;}
          this.cancelTurn();mic.ready=true;mic.manual=this.manualActivity;if(mic.manual)this.send({realtimeInput:{activityStart:{}}});
          for(const bytes of mic.pending)this.send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:bytes64(bytes)}}});mic.pending=[];mic.bytes=0;
          if(!mic.recording){this.send({realtimeInput:mic.manual?{activityEnd:{}}:{audioStreamEnd:true}});this.micCapture=null;}
          this.o.onState?.(mic.recording?'Listening. Speak naturally; the teacher answers when you finish.':'Preparing a spoken explanation…');this.o.onMicrophoneChange?.();
        }).catch(error=>{if(serial===this.micSerial){this.stop();this.o.onError?.(error);}});
      }catch(error){if(stream)stream.getTracks().forEach(t=>t.stop());if(serial===this.micSerial)this.resetConnection();throw error;}
    }
    stopListening({cancel=false}={}){
      const mic=this.microphone;if(!mic)return;this.microphone=null;mic.recording=false;clearTimeout(mic.timer);mic.stream.getTracks().forEach(t=>t.stop());mic.source.disconnect();mic.node.disconnect();mic.mute.disconnect();
      if(!cancel&&mic.ready!==false&&this.ws?.readyState===1){this.send({realtimeInput:mic.manual?{activityEnd:{}}:{audioStreamEnd:true}});if(this.micCapture===mic)this.micCapture=null;}
      this.o.onMicrophoneChange?.();if(!cancel)this.o.onState?.('Preparing a spoken explanation…');
    }
    clearAudio(){for(const source of this.sources){try{source.stop();}catch(_){}}this.sources.clear();this.end=0;}
    cancelTurn(){this.turnTicket++;if(this.turn){const turn=this.turn;this.turn=null;clearTimeout(turn.timeout);clearTimeout(turn.finishTimer);clearInterval(turn.progressTimer);const error=Error('Voice session cancelled.');error.cancelled=true;turn.reject(error);}this.clearAudio();}
    fail(error){this.cancelTurnWithError(error);this.o.onError?.(error);}
    cancelTurnWithError(error){this.turnTicket++;if(this.turn){const turn=this.turn;this.turn=null;clearTimeout(turn.timeout);clearTimeout(turn.finishTimer);clearInterval(turn.progressTimer);turn.reject(error);}this.clearAudio();}
    resetConnection(){clearTimeout(this.conversationTimer);this.inputTurn=false;this.stopListening({cancel:true});this.micSerial++;if(this.micCapture){this.micCapture.pending=[];this.micCapture=null;}this.epoch++;this.cancelTurn();if(this.ws){this.ws.onclose=this.ws.onerror=this.ws.onmessage=null;this.ws.close();this.ws=null;}this.opening=null;}
    stop(){this.sequence?.stop();this.sequence=null;this.preparing=null;this.resetConnection();}
    async close(){this.stop();if(this.audio && this.audio.state!=='closed')await this.audio.close();}
  }
  global.SciMentraLiveAudio=Object.freeze({LiveAudio,ProgressivePlayback,wav});
})(typeof window!=='undefined'?window:globalThis);
