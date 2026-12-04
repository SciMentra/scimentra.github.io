import test from 'node:test';
import assert from 'node:assert/strict';
import '../scimentra-mentor-contract.js';
import '../scimentra-lesson-player.js';
import '../scimentra-live-audio.js';
const {Timeline,ModalHistory}=globalThis.SciMentraLessonPlayer;
const {LiveAudio}=globalThis.SciMentraLiveAudio;
test('the class timeline seeks across boards and clamps either end',()=>{
  const line=new Timeline([{narration:'first board'},{narration:'second board'}]);
  line.measure(0,10);line.measure(1,20);
  assert.equal(line.exact,true);assert.equal(line.total,30);
  assert.deepEqual(line.locate(-8),{index:0,seconds:0});
  assert.deepEqual(line.locate(12),{index:1,seconds:2});
  assert.deepEqual(line.locate(100),{index:1,seconds:20});
  assert.equal(line.position(1,2),12);assert.equal(line.position(1,200),30);
});
function browserHistory(){
  const listeners=new Set(),entries=[{page:'teacher-tools'}];let at=0,backs=0;
  const host={location:{href:'https://example.test/teacher-tools'},addEventListener:(name,fn)=>listeners.add(fn),removeEventListener:(name,fn)=>listeners.delete(fn)};
  host.history={get state(){return entries[at];},pushState(s){entries.splice(++at);entries.push(s);},replaceState(s){entries[at]=s;},back(){backs++;at--;for(const fn of [...listeners])fn();}};
  return {host,entries,get at(){return at;},get backs(){return backs;}};
}
test('browser Back dismisses only the mentor entry and preserves the tools page',()=>{
  const b=browserHistory();let closed=0;const nav=new ModalHistory(b.host,()=>{closed++;nav.release({fromBack:true});});
  b.host.history.back();assert.equal(closed,1);assert.equal(b.backs,1);assert.equal(b.at,0);assert.deepEqual(b.host.history.state,{page:'teacher-tools'});
});
test('replacing a mentor dialog does not accumulate Back entries',()=>{
  const b=browserHistory(),first=new ModalHistory(b.host,()=>{});
  const reused=first.release({reuse:true}),second=new ModalHistory(b.host,()=>{},reused);
  assert.equal(b.entries.length,2);second.release();assert.equal(b.backs,1);assert.equal(b.at,0);
});
test('saved voice resumes at the requested audio offset',()=>{
  let started,stopped=0;const voice=new LiveAudio({});
  voice.audio={currentTime:2,destination:{},createBufferSource:()=>({connect(){},start(...args){started=args;},stop(){stopped++;}})};voice.recordingDestination={};
  voice.schedule({duration:10},3);
  assert.deepEqual(started,[2.06,3]);assert.equal(voice.end,9.06);voice.clearAudio();assert.equal(stopped,1);
});
test('live seeking skips PCM playback without truncating the saved narration',async()=>{
  const pcm=new Int16Array([16384,-16384,8192,-8192]),bytes=new Uint8Array(pcm.buffer);let samples,saved,finished;
  const voice=new LiveAudio({store:{putAudio:async(key,blob)=>{saved=blob;}}});
  voice.audio={createBuffer:(channels,length,rate)=>{samples=new Float32Array(length);return {duration:length/rate,getChannelData:()=>samples};}};
  voice.schedule=()=>{};
  const turn=voice.turn={key:'voice',chunks:[],offset:2/8000,skipRemaining:2/8000,resolve:value=>{finished=value;}};
  voice.queue(Buffer.from(bytes).toString('base64'),'audio/pcm;rate=8000');
  assert.deepEqual([...samples],[.25,-.25]);assert.equal(turn.chunks[0].length,8);
  await voice.finishTurn(turn);assert.equal(finished.duration,4/8000);assert.equal(saved.size,44+8);
});
test('a seek or pause cancels an older pending audio-cache read',async()=>{
  let release,opens=0;const voice=new LiveAudio({getOwner:()=> 'one',store:{owner:'one',getAudio:()=>new Promise(resolve=>{release=resolve;})}});
  voice.unlock=async()=>{};voice.open=async()=>{opens++;};
  const pending=voice.narrate({className:'6',subject:'Math',chapter:'Algebra',subtopic:'Terms'},'A spoken explanation',{key:'cached'});
  await new Promise(resolve=>setImmediate(resolve));voice.stop();release(null);
  await assert.rejects(pending,error=>error.cancelled===true);assert.equal(opens,0);
});
test('complete classes have no selected minute target and do not reuse old timed cache keys',()=>{
  const value={className:'6',subject:'Math',chapter:'Algebra',subtopic:'Terms'},C=globalThis.SciMentraMentorContract;
  assert.equal(C.scope(value).duration,'complete');assert.notEqual(C.key(value),C.key({...value,duration:5}));
});

test('movie captions are short and follow seek position without repeating entire narration',()=>{
  const {captionCues,captionAt}=globalThis.SciMentraLessonPlayer;
  const narration='Five apples stay fixed in the first container. The second container may hold a different number of apples. This is a variable.';
  const cues=captionCues(narration);assert.ok(cues.length>=3);assert.ok(cues.every(c=>c.text.length<=64));assert.equal(cues.map(c=>c.text).join(' '),narration);assert.equal(captionAt(cues,0,15),cues[0].text);assert.equal(captionAt(cues,15,15),cues.at(-1).text);assert.equal(captionAt([],1,2),'');
});
