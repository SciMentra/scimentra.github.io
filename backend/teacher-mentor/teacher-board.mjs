import '../../scimentra-handwriting-engine.js';
import '../../scimentra-math-engine.js';
import '../../scimentra-mentor-contract.js';

export const TEACHER_TEACHING_REVISION=4;
const C=globalThis.SciMentraMentorContract;
const spoken=text=>globalThis.SciMentraMath.narrate(text);
const normalized=text=>String(text).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const sentence=text=>/[.!?]$/.test(text)?text:text+'.';

// Validate first, then attach the actual written words to their own drawing
// action. A plausible explanation alone must not leave an equation or label silent.
// This is applied after academic review, never to a student's existing video.
export function narratedBoardLesson(value,scope){
  const lesson=C.validate(value,scope);
  for(const stage of lesson.stages){
    if(!stage.actions?.length)throw Error('Every board stage needs ordered teaching actions.');
    const lines=stage.board.split('\n'),expected=[...stage.diagram.map((_,i)=>'d:'+i),...lines.flatMap((line,i)=>line.trim()?['l:'+i]:[])];
    const targets=stage.actions.flatMap(a=>[...a.diagram.map(i=>'d:'+i),...a.lines.filter(i=>lines[i].trim()).map(i=>'l:'+i)]);
    if(JSON.stringify(targets)!==JSON.stringify(expected))throw Error('Draw diagrams in order, then explain board lines from top to bottom.');
    stage.actions=stage.actions.map(action=>{
      if(action.lines.length>1)throw Error('Write and explain one board line per teaching action.');
      const words=[...action.diagram.flatMap(i=>stage.diagram[i].kind==='label'?[stage.diagram[i].text]:[]),...action.lines.map(i=>lines[i]).filter(line=>line.trim())];
      let narration=action.narration;
      const missing=words.map(spoken).filter(text=>!(' '+normalized(narration)+' ').includes(' '+normalized(text)+' '));
      if(missing.length)narration=missing.map(sentence).join(' ')+' '+narration;
      return {...action,narration};
    });
    const heading=spoken(stage.heading);
    if(!normalized(stage.actions[0].narration).startsWith(normalized(heading)))stage.actions.unshift({narration:sentence(heading),diagram:[],lines:[]});
    stage.narration=stage.actions.map(a=>a.narration).join(' ');
  }
  // The bounded display contract also bounds the final, expanded audio script.
  return C.validate(lesson,scope);
}
