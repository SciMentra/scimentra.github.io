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
  global.SciMentraLessonPlayer=Object.freeze({Timeline,ModalHistory,clock,captionCues,captionAt});
})(typeof window!=='undefined'?window:globalThis);
