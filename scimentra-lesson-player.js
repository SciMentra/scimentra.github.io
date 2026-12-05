/* Time positions and modal navigation shared by the class player and its tests. */
(function(global){
  'use strict';
  const clamp=(value,min,max)=>Math.min(max,Math.max(min,Number(value)||0));
  class Timeline {
    constructor(frames=[]){this.durations=frames.map(f=>Math.max(2,String(f.narration||'').trim().split(/\s+/).length/2.6));this.known=frames.map(()=>false);}
    get total(){return this.durations.reduce((a,b)=>a+b,0);}
    get exact(){return this.known.length>0 && this.known.every(Boolean);}
    measure(index,duration){if(index>=0 && index<this.durations.length && Number.isFinite(duration) && duration>0){this.durations[index]=duration;this.known[index]=true;}}
    position(index,seconds=0){return this.durations.slice(0,index).reduce((a,b)=>a+b,0)+clamp(seconds,0,this.durations[index]||0);}
    locate(seconds){let left=clamp(seconds,0,this.total);for(let i=0;i<this.durations.length;i++){if(left<this.durations[i] || i===this.durations.length-1)return {index:i,seconds:Math.min(left,this.durations[i])};left-=this.durations[i];}return {index:0,seconds:0};}
  }
  // Phrase-sized captions; use narration's own word count as a fallback timing track.
  function captionCues(text){
    const words=String(text||'').trim().split(/\s+/).filter(Boolean),cues=[];let chunk=[],start=0;
    function flush(){if(chunk.length){cues.push({text:chunk.join(' '),start,end:start+chunk.length});start+=chunk.length;chunk=[];}}
    for(const word of words){if(chunk.length && (chunk.length>=10 || (chunk.join(' ').length+word.length+1)>64))flush();chunk.push(word);if(chunk.length>=4 && /[.!?;:][”"')]*$/.test(word))flush();}
    flush();return cues;
  }
  function captionAt(cues,seconds,duration){
    if(!cues.length)return '';
    const total=cues[cues.length-1].end,at=clamp(seconds/Math.max(.1,duration)*total,0,Math.max(0,total-.0001));
    return (cues.find(c=>at<c.end)||cues[cues.length-1]).text;
  }
  // Each audio request is one short subtitle. A board action may span several spoken cues.
  // Earlier board targets persist; a narration-only cue does not advance any chalk.
  function teachingFrames(stage,pageCount=1){
    const lines=stage.board.split('\n').map((line,i)=>line.trim()?'l:'+i:null).filter(Boolean);
    const diagrams=(stage.diagram||[]).map((_,i)=>'d:'+i);
    const all=[...(stage.image?['image']:[]),...diagrams,...lines];
    let actions=stage.actions?.map(a=>({narration:a.narration,targets:[...a.diagram.map(i=>'d:'+i),...a.lines.map(i=>'l:'+i)]}));
    if(!actions?.length&&stage.cues?.length)actions=stage.cues.map(c=>({narration:c[1],targets:[...(c[0]||[]).map(i=>'d:'+i),...(c[2]||[]).map(i=>'l:'+i)]}));
    const explicit=!!actions?.length&&pageCount===1;
    if(!explicit){
      const phrases=captionCues(stage.narration);
      return Array.from({length:pageCount},(_,page)=>{
        const part=phrases.slice(Math.floor(page*phrases.length/pageCount),Math.floor((page+1)*phrases.length/pageCount));
        const n=part.reduce((sum,c)=>sum+c.end-c.start,0)||1;let at=0;
        return part.length?part.map(c=>{const start=at/n;at+=c.end-c.start;return {stage,page,narration:c.text,from:start,to:at/n,legacy:true};}):[{stage,page,narration:'',from:0,to:1,legacy:true}];
      }).flat();
    }
    const used=new Set(),frames=[];
    const valid=new Set(all);
    const missing=all.filter(id=>!actions.some(a=>a.targets.includes(id)));
    actions=actions.map((a,i)=>({...a,targets:[...a.targets,...(i===actions.length-1?missing:[])]}));
    for(const action of actions){
      const targets=[...new Set(action.targets)].filter(id=>valid.has(id)&&!used.has(id));
      const cues=captionCues(action.narration),total=cues.at(-1)?.end||1;
      for(const cue of cues)frames.push({stage,page:0,narration:cue.text,completed:[...used],targets,from:cue.start/total,to:cue.end/total});
      for(const id of targets)used.add(id);
    }
    return frames;
  }
  // Teacher speech is requested once per teaching action rather than per subtitle.
  // Preserve each board-action boundary; captions within an action follow word-weighted timing.
  function teacherFrames(stage,pageCount=1){
    const groups=[];
    for(const frame of teachingFrames(stage,pageCount)){
      const previous=groups.at(-1);
      if(previous&&previous.page===frame.page&&previous.legacy===frame.legacy&&
         Math.abs(previous.to-frame.from)<1e-8&&
         JSON.stringify(previous.targets||[])===JSON.stringify(frame.targets||[])&&
         JSON.stringify(previous.completed||[])===JSON.stringify(frame.completed||[])){
        previous.narration=[previous.narration,frame.narration].filter(Boolean).join(' ');previous.to=frame.to;
      }else groups.push({...frame});
    }
    return groups;
  }
  // Request a natural explanation per board, retaining each action's own timing.
  // Short sections bound preparation latency; they never omit or rewrite narration.
  function teacherSections(frames,maxWords=90){
    const sections=[];
    for(const [index,frame] of frames.entries()){
      const text=String(frame.narration||'').trim();if(!text)continue;
      const words=text.split(/\s+/).length,previous=sections.at(-1);
      if(previous&&previous.stage===frame.stage&&previous.page===frame.page&&previous.step===frame.step&&previous.words+words<=maxWords){
        previous.text+=' '+text;previous.words+=words;previous.parts.push({index,words});
      }else sections.push({stage:frame.stage,page:frame.page,step:frame.step,text,words,parts:[{index,words}]});
    }
    return sections;
  }
  function sectionTiming(section,duration){
    let start=0;
    return section.parts.map((part,i)=>{const end=i===section.parts.length-1?duration:start+duration*part.words/section.words;const timing={index:part.index,start,end,duration:end-start};start=end;return timing;});
  }
  function frameProgress(frame,seconds,duration){return frame.from+(frame.to-frame.from)*clamp(seconds/Math.max(.001,duration),0,1);}
  // Local-only student preview. No cloud speech, student identity, API token, or microphone.
  // Device speech is optional and explicitly labelled; when seeking, replay the current phrase.
  class StudentPreviewVoice {
    constructor(host=global){this.host=host;this.enabled=false;this.active=null;this.o={};}
    localVoice(){return (this.host.speechSynthesis?.getVoices?.()||[]).filter(v=>v.localService===true&&/^en(?:-|_)/i.test(v.lang)).sort((a,b)=>Number(/en[-_]IN/i.test(b.lang))-Number(/en[-_]IN/i.test(a.lang)))[0];}
    async unlock(){if(this.enabled&&(!this.localVoice()||!this.host.SpeechSynthesisUtterance))throw Error('No local English voice is available. Turn off Device voice to use the visual preview.');}
    stop(){const active=this.active;if(!active)return;this.active=null;clearInterval(active.timer);if(active.utterance)this.host.speechSynthesis.cancel();const error=Error('Preview cancelled.');error.cancelled=true;active.reject(error);}
    async close(){this.stop();}
    async narrate(scope,words,{offsetSeconds=0,onProgress}={}){
      await this.unlock();this.stop();
      const tokens=String(words).trim().split(/\s+/),duration=Math.max(1.5,tokens.length/2.3),offset=clamp(offsetSeconds,0,duration),host=this.host;
      if(this.enabled&&offset>=duration){onProgress?.({seconds:duration,duration,known:true,audible:false});return {duration};}
      return new Promise((resolve,reject)=>{
        const active=this.active={reject,timer:null,utterance:null},start=performance.now();let spokenStart=start;
        const tick=()=>{if(this.active!==active)return;const seconds=Math.min(duration,offset+(performance.now()-spokenStart)/1000);onProgress?.({seconds,duration,known:!active.utterance,audible:true});if(!active.utterance&&seconds>=duration)finish(duration);};
        const finish=actual=>{if(this.active!==active)return;this.active=null;clearInterval(active.timer);onProgress?.({seconds:actual,duration:actual,known:true,audible:false});resolve({duration:actual});};
        if(this.enabled){const first=Math.floor(offset/duration*tokens.length),remaining=first?tokens.slice(first).join(' '):words,u=active.utterance=new host.SpeechSynthesisUtterance(remaining);u.voice=this.localVoice();u.lang=u.voice.lang;u.rate=.95;u.onstart=()=>{if(this.active!==active)return;spokenStart=performance.now();active.timer=setInterval(tick,33);tick();};u.onend=()=>finish(offset+Math.max(.1,(performance.now()-spokenStart)/1000));u.onerror=()=>{if(this.active!==active)return;this.active=null;clearInterval(active.timer);reject(Error('Device voice could not play. Turn it off for the visual preview.'));};host.speechSynthesis.speak(u);}
        else{active.timer=setInterval(tick,33);tick();}
      });
    }
  }
  // Remote voice is used only for an authenticated, adult-only evaluation.
  // Decode the actual audio before starting the clock; pause and seek use audio seconds.
  class AdultPilotVoice extends StudentPreviewVoice {
    constructor(host=global){super(host);this.remote=null;this.context=null;this.buffers=new Map();this.pending=null;this.remotePlay=null;this.serial=0;}
    setRemote(fn){this.stop();this.remote=fn||null;this.buffers.clear();}
    async unlock(){
      if(!this.remote)return super.unlock();
      const Audio=this.host.AudioContext||this.host.webkitAudioContext;
      if(!Audio)throw Error('Cloud voice is not supported by this browser.');
      this.context=this.context||new Audio();
      if(this.context.state!=='running')await this.context.resume();
    }
    stop(){
      this.serial++;
      if(this.pending){this.pending.abort();this.pending=null;}
      if(this.remotePlay){const p=this.remotePlay;this.remotePlay=null;clearInterval(p.timer);try{p.source.stop();}catch(_){};p.source.disconnect();const e=Error('Voice cancelled.');e.cancelled=true;p.reject(e);}
      super.stop();
    }
    async close(){this.setRemote(null);if(this.context)try{await this.context.close();}catch(_){};this.context=null;}
    async narrate(scope,words,options={}){
      if(!this.remote)return super.narrate(scope,words,options);
      this.stop();const own=this.serial,fn=this.remote,controller=new AbortController();this.pending=controller;
      const cancelled=()=>{const e=Error('Voice cancelled.');e.cancelled=true;return e;};
      try{
        await this.unlock();if(own!==this.serial)throw cancelled();
        let buffer=this.buffers.get(words);
        if(!buffer){const raw=await fn(words,controller.signal);if(own!==this.serial)throw cancelled();buffer=await this.context.decodeAudioData(raw);if(own!==this.serial)throw cancelled();if(this.buffers.size>=180)this.buffers.delete(this.buffers.keys().next().value);this.buffers.set(words,buffer);}
        this.pending=null;if(own!==this.serial)throw cancelled();
        const duration=buffer.duration,offset=clamp(options.offsetSeconds||0,0,duration);
        if(offset>=duration)return {duration};
        return await new Promise((resolve,reject)=>{
          const source=this.context.createBufferSource();source.buffer=buffer;source.connect(this.context.destination);
          const started=this.context.currentTime,active={source,reject,timer:null};this.remotePlay=active;
          const tick=()=>{if(this.remotePlay===active)options.onProgress?.({seconds:clamp(offset+this.context.currentTime-started,0,duration),duration,known:true,audible:true});};
          source.onended=()=>{if(this.remotePlay!==active)return;this.remotePlay=null;clearInterval(active.timer);source.disconnect();options.onProgress?.({seconds:duration,duration,known:true,audible:false});resolve({duration});};
          source.start(0,offset);active.timer=setInterval(tick,33);tick();
        });
      }catch(e){if(own!==this.serial||controller.signal.aborted)throw cancelled();throw e;}
      finally{if(this.pending===controller)this.pending=null;}
    }
  }
  let navigationSequence=0;
  class ModalHistory {
    constructor(host,onBack,reuse){
      this.host=host;this.id='mentor-'+(++navigationSequence);this.base=reuse?.base ?? host.history?.state;
      this.marker='scimentraMentor';this.enabled=!!host.history?.pushState;
      this.listener=()=>{if(host.history.state?.[this.marker]!==this.id)onBack();};
      if(this.enabled){const state={...(this.base && typeof this.base==='object'?this.base:{}),[this.marker]:this.id};host.history[reuse?'replaceState':'pushState'](state,'',host.location.href);host.addEventListener('popstate',this.listener);}
    }
    rearm(){if(this.enabled)this.host.history.pushState({...this.base,[this.marker]:this.id},'',this.host.location.href);}
    release({fromBack=false,reuse=false}={}){if(!this.enabled)return null;this.host.removeEventListener('popstate',this.listener);if(reuse)return this;if(!fromBack && this.host.history.state?.[this.marker]===this.id)this.host.history.back();return null;}
  }
  const clock=seconds=>{const n=Math.max(0,Math.floor(Number(seconds)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};
  global.SciMentraLessonPlayer=Object.freeze({Timeline,ModalHistory,clock,captionCues,captionAt,teachingFrames,teacherFrames,teacherSections,sectionTiming,frameProgress,StudentPreviewVoice,AdultPilotVoice});
})(typeof window!=='undefined'?window:globalThis);
