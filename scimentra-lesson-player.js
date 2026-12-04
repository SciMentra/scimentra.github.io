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
    const all=[...(stage.illustrationPrompt||stage.image?['image']:[]),...diagrams,...lines];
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
  function frameProgress(frame,seconds,duration){return frame.from+(frame.to-frame.from)*clamp(seconds/Math.max(.001,duration),0,1);}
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
  global.SciMentraLessonPlayer=Object.freeze({Timeline,ModalHistory,clock,captionCues,captionAt,teachingFrames,frameProgress});
})(typeof window!=='undefined'?window:globalThis);
