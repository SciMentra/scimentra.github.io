/* Shared saved-video timeline. Values are data, never executable content. */
(function(global){
  'use strict';
  const C=global.SciMentraMentorContract,P=global.SciMentraLessonPlayer;
  const revision=2;
  function cleanLesson(value,scope){
    const lesson=C.validate(value,scope),biology=/bio|botany|zoology/i.test(scope.subject);
    return {...lesson,stages:lesson.stages.map(stage=>{const out={...stage};if(!biology){delete out.illustrationPrompt;delete out.image;}return out;})};
  }
  function measure(text,size){
    const H=global.SciMentraHandwriting;
    return H&&!H.unsupported(text).length?H.measure(text,{height:Math.max(8,size*.75),slant:.04,spacing:.65,weight:.085}):String(text).length*size*.62;
  }
  // Saved narration can read across board changes. Keep every action index,
  // with bounded voice turns instead of one request for each board.
  function batchSpeech(plan,prepared=0){
    const sections=plan.sections.slice(0,prepared).map(s=>({...s,parts:[...s.parts]}));
    for(const section of plan.sections.slice(prepared)){
      const previous=sections.length>prepared?sections.at(-1):null;
      if(previous&&previous.words+section.words<=140){previous.text+=' '+section.text;previous.words+=section.words;previous.parts.push(...section.parts);}
      else sections.push({...section,parts:[...section.parts]});
    }
    return {...plan,speechBatchRevision:3,sections:sections.map((s,id)=>({...s,id}))};
  }
  function plan(value,scope){
    const lesson=cleanLesson(value,scope);let step=0;
    const frames=lesson.stages.flatMap((stage,stageIndex)=>{
      const pages=global.SciMentraChalkBoard.pages(stage,measure).length,first=step;step+=pages;
      return P.teacherFrames(stage,pages).map(frame=>({...frame,stageIndex,step:first+frame.page}));
    });
    const sections=P.teacherSections(frames).map((s,i)=>({id:i,text:s.text,words:s.words,parts:s.parts,stageIndex:s.parts.length?frames[s.parts[0].index].stageIndex:0}));
    if(!sections.length||sections.length>160)throw Error('The class has an invalid number of spoken sections.');
    return batchSpeech({revision,scope:C.scope(scope),lesson,frames:frames.map(({stage,...frame})=>frame),sections});
  }
  function timeline(plan,durations){
    if(!Array.isArray(durations)||durations.length!==plan.sections.length||durations.some(d=>!Number.isFinite(d)||d<=0||d>600))throw Error('Every spoken section must be complete before video rendering.');
    let at=0;const frames=plan.frames.map(frame=>({...frame,start:0,duration:.001}));
    const sections=plan.sections.map((section,i)=>{
      const duration=durations[i],start=at;at+=duration;
      const timings=P.sectionTiming(section,duration);
      for(const t of timings){frames[t.index].start=start+t.start;frames[t.index].duration=t.duration;}
      return {...section,start,duration,timings};
    });
    if(at>3600)throw Error('This class is too long for one saved video. Select a smaller subtopic.');
    return {...plan,frames,sections,duration:at};
  }
  function position(manifest,seconds){
    const at=Math.min(manifest.duration,Math.max(0,Number(seconds)||0));
    const index=manifest.frames.findIndex(f=>at<f.start+f.duration);
    const frame=manifest.frames[index<0?manifest.frames.length-1:index];
    return {frame,index:index<0?manifest.frames.length-1:index,seconds:Math.min(frame.duration,Math.max(0,at-frame.start)),at};
  }
  function context(manifest,seconds){
    const p=position(manifest,seconds),stage=manifest.lesson.stages[p.frame.stageIndex];
    return {seconds:Math.round(p.at*10)/10,stageIndex:p.frame.stageIndex,heading:stage.heading,currentStep:p.frame.step+1,currentExplanation:p.frame.narration,board:stage.board,narration:stage.narration,diagram:stage.diagram};
  }
  function progress(phase,completed=0,total=1){
    const ratio=Math.min(1,Math.max(0,completed/Math.max(1,total)));
    return phase==='ready'?100:phase==='voice'?5+Math.floor(65*ratio):phase==='rendering'?70+Math.floor(20*ratio):phase==='saving'?90+Math.floor(9*ratio):0;
  }
  global.SciMentraVideoContract=Object.freeze({revision,cleanLesson,batchSpeech,plan,timeline,position,context,progress});
})(typeof window!=='undefined'?window:globalThis);
