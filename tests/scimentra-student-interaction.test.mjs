import test from 'node:test';
import assert from 'node:assert/strict';
import '../scimentra-student-interaction.js';
const {Controller,stops,isEcho}=globalThis.SciMentraStudentInteraction;
const stages=[{kind:'concept'},{kind:'worked-example'},{kind:'misconception'},{kind:'recap'}];
const frames=stages.map(stage=>({stage,narration:'The lesson continues.'}));

test('checkpoints follow meaningful board stages, and spoken prompts are not answers',()=>{
  assert.deepEqual(stops(frames,stages).map(x=>[x.at,x.mode]),[[0,'warmup'],[0,'warmup'],[1,'check'],[3,'check']]);
  assert.equal(isEcho('What is 4 plus 3?','What is four plus three?'),true);
  assert.equal(isEcho('seven','What is four plus three?'),false);
});

test('spoken wrong answer gets a hint, then a correct answer continues without a resume button',async()=>{
  const turns=[],spoken=[],board=[],answers=['eight','seven'];let c;
  c=new Controller({
    lessonId:()=> 'lesson',
    request:async(_,p)=>{turns.push(p);if(p.action==='prompt')return {questionId:'q',speech:'What is four plus three?',lines:['4 + 3 = ?']};
      return p.heard==='eight'?{action:'retry',speech:'Count on from four.',lines:['4, 5, 6, 7']}:{action:'continue',speech:'Very good, seven.',lines:['4 + 3 = 7']};},
    speak:async(r,progress)=>{spoken.push(r.speech);progress(1);},stopSpeech:()=>{},
    board:(lines)=>board.push(lines),narration:()=>'',status:()=>{queueMicrotask(()=>c.heard(answers.shift()));}
  });
  c.active=true;c.controller=new AbortController();
  await c.question({mode:'warmup',round:0,stage:0});
  assert.deepEqual(turns.map(x=>x.action),['prompt','reply','reply']);
  assert.equal(turns[2].attempt,1);assert.deepEqual(board[0],['4 + 3 = ?']);
  assert.deepEqual(spoken,['What is four plus three?','Count on from four.','What is four plus three?','Very good, seven.']);
});

test('a spoken doubt interrupts board playback, is explained, and the lesson continues automatically',async()=>{
  const events=[];let c,position={index:0,seconds:1},rejectPlayback;
  c=new Controller({
    lessonId:()=> 'lesson',request:async(_,p)=>{events.push(p.mode);return {action:'resume',speech:'Here is another example.',lines:['2 + 1 = 3']};},
    speak:async(r,progress)=>{events.push(r.speech);progress(1);},stopSpeech:()=>{},
    stopPlayback:()=>rejectPlayback(Object.assign(Error('interrupted'),{cancelled:true})),
    board:()=>{},restore:()=>{},narration:()=>'',status:()=>{},complete:()=>events.push('complete'),
    playUntil:()=>{if(!rejectPlayback)return new Promise((_,reject)=>{rejectPlayback=reject;queueMicrotask(()=>{c.started();c.heard('Why do we add?');});});events.push('continued');return Promise.resolve();}
  });
  c.mic={start:async()=>{},stop:()=>{}};
  await c.run({frames:[frames[0]],stages:[stages[0]],position:()=>position,setPosition:(index,seconds)=>{position={index,seconds};},name:'Ravi',period:'evening',valid:()=>true});
  assert.deepEqual(events,['interrupt','Here is another example.','continued','complete']);
});

test('spoken board replies use measured audio seconds for progressive writing',async()=>{
  const paints=[];
  const c=new Controller({
    board:(_,__,p)=>paints.push(p),
    speak:async(_,progress)=>{
      progress({seconds:0,duration:8,known:true,audible:true});
      progress({seconds:2,duration:8,known:true,audible:true});
      progress({seconds:8,duration:8,known:true,audible:false});
    }
  });
  c.active=true;
  await c.say({speech:'We add one to two.',lines:['2 + 1 = 3']},'feedback');
  assert.deepEqual(paints,[0,0,.25,1]);
});
test('invalid or out-of-range audio progress cannot hide the reply board',async()=>{
  const paints=[];
  const c=new Controller({board:(_,__,p)=>paints.push(p),speak:async(_,p)=>{p({seconds:3,duration:0});p({seconds:20,duration:10});p(NaN);}});
  c.active=true;await c.say({speech:'Example.',lines:['Example']},'feedback');
  assert.deepEqual(paints,[0,0,1,0]);
});
