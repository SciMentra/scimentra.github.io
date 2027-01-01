import test from 'node:test';
import assert from 'node:assert/strict';
import {parseHTML} from 'linkedom';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';

test('student playback groups board actions, synchronizes progress and reuses voice buffers on replay',async()=>{
  const {document}=parseHTML('<html><body><details id="details"><summary>Parent</summary></details><div id="connection"></div></body></html>');
  const calls=[],progress=[],played=[];
  const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Introduction to Algebra',subtopic:'Simple Equations',language:'English'};
  const stage={heading:'Equal sides',kind:'concept',board:'x + 3 = 7',narration:'We write an equation. Both sides stay equal.',diagram:[]};
  const frames=[
    {stage,step:0,page:0,narration:'We write an equation.',targets:['l:0'],completed:[],from:0,to:.5},
    {stage,step:0,page:0,narration:'Both sides stay equal.',targets:[],completed:['l:0'],from:.5,to:1}
  ];
  const context={currentTime:0,destination:{},async decodeAudioData(){return {duration:8};},
    createBufferSource(){const source={connect(){},disconnect(){},stop(){},start(at,offset){
      played.push(offset);queueMicrotask(()=>{context.currentTime+=8-offset;source.onended?.();});
    }};return source;}};
  const live={buffers:new Map(),context,async unlock(){},setRemote(fn){this.remote=fn;this.buffers.clear();}};
  const sandbox={document,URL,AbortController,AbortSignal,Date,JSON,Promise,setTimeout,clearTimeout,setInterval,clearInterval,
    SciMentraMentorContract:globalThis.SciMentraMentorContract,SciMentraLessonPlayer:globalThis.SciMentraLessonPlayer,SciMentraPersonalPlayer:{icon(){}},
    SciMentraMentorConfig:{endpoint:'https://mentor.test/',teacherFirebase:{}},
    sessionStorage:{getItem:()=>JSON.stringify({provider:'gemini',token:'a'.repeat(64),expires:Date.now()+60000}),setItem(){},removeItem(){}},
    fetch:async(url,options)=>{
      const path=new URL(url).pathname,data=options?.body?JSON.parse(options.body):null;calls.push({path,data});
      if(path==='/student/tutor/library')return Response.json({lessons:[]});
      if(path==='/parent/connection-status')return Response.json({authReady:false});
      if(path==='/student/tutor/lesson')return Response.json({id:'saved',lesson:{title:'Simple Equations',stages:[stage]}});
      if(path==='/student/tutor/voice')return new Response(new Uint8Array([1,2,3]),{headers:{'Content-Type':'audio/wav'}});
      throw Error('Unexpected request '+path);
    }};
  sandbox.window=sandbox;runInNewContext(readFileSync(new URL('../scimentra-parent-tutor.js',import.meta.url),'utf8'),sandbox);
  const q=name=>document.getElementById(name==='connectionDetails'?'details':'connection');
  const element=()=>document.createElement('div');
  const player={options:document.getElementById('details'),help:element(),helpTitle:element(),helpBody:element(),
    popup:{hide(){}},helpMessage:element(),helpActions:element(),helpNotice:element()};
  const bubble=element();bubble.className='tm-explanation-bubble';player.help.append(bubble);
  const tutor=sandbox.SciMentraParentTutor.mount({q,player,live,context:scope,headings:[scope.subtopic],onChange(){},onPause(){},getContext:()=>({stage:0})});
  await new Promise(setImmediate);assert.equal(tutor.ready,true);
  await tutor.unlockPrepared();await tutor.prepare(scope);
  await tutor.playFrames(frames,0,0,{onProgress:(...p)=>progress.push(p)});
  const voiceCalls=()=>calls.filter(c=>c.path==='/student/tutor/voice');
  assert.equal(voiceCalls().length,1);
  assert.equal(voiceCalls()[0].data.text,'We write an equation. Both sides stay equal.');
  assert.ok(progress.some(([index])=>index===1),'board progress reaches the second action');
  await tutor.playFrames(frames,1,1,{onProgress(){}});
  assert.equal(voiceCalls().length,2,'a partial resume requests only the remaining section');
  await tutor.playFrames(frames,0,0,{onProgress(){}});
  assert.equal(voiceCalls().length,2,'replay reuses the saved audio buffer');
  assert.equal(played.length,3);tutor.destroy();
});
