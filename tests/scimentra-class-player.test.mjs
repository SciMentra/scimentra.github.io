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

test('teaching actions preserve completed visuals and keep future board targets hidden',()=>{
  const {teachingFrames,frameProgress,Timeline}=globalThis.SciMentraLessonPlayer;
  const stage={board:'Constant = 5\nVariable = x',diagram:[{},{}],narration:'Mark five. This is fixed. Draw another container. Now label the variable.',actions:[
    {diagram:[0],lines:[0],narration:'Mark five. This is fixed.'},
    {diagram:[1],lines:[1],narration:'Draw another container.'},
    {diagram:[],lines:[],narration:'Now label the variable.'}]};
  const frames=teachingFrames(stage);
  assert.deepEqual(frames[0].targets,['d:0','l:0']);assert.deepEqual(frames[0].completed,[]);
  const second=frames.find(f=>f.targets.includes('d:1'));assert.deepEqual(second.completed,['d:0','l:0']);
  const last=frames.at(-1);assert.deepEqual(last.targets,[]);assert.deepEqual(last.completed,['d:0','l:0','d:1','l:1']);
  assert.equal(frameProgress(second,2,4),.5);assert.equal(frameProgress(second,10,4),1);
  const line=new Timeline(frames);frames.forEach((f,i)=>line.measure(i,3));assert.deepEqual(line.locate(4),{index:1,seconds:1});
});
test('prepared geometry cues draw their specified targets out of diagram array order',()=>{
  const {teachingFrames}=globalThis.SciMentraLessonPlayer;
  const stage={board:'A ray',diagram:[{},{},{}],narration:'Mark point A. Draw the ray. Add the arrow.',cues:[[[1],'Mark point A.'],[[0],'Draw the ray.'],[[2],'Add the arrow.',[0]]]};
  const f=teachingFrames(stage);assert.deepEqual(f.map(x=>x.targets),[['d:1'],['d:0'],['d:2','l:0']]);assert.deepEqual(f[2].completed,['d:1','d:0']);
});
test('invalid teaching action indexes and missing coverage are rejected',()=>{
  const C=globalThis.SciMentraMentorContract;
  const actions=[{narration:'Draw the circle.',diagram:[0],lines:[]},{narration:'Write the radius.',diagram:[],lines:[0]}];
  assert.deepEqual(C.teachingActions(actions,'Radius',[{}]),actions);
  assert.throws(()=>C.teachingActions([{narration:'Bad',diagram:[1],lines:[0]}],'Radius',[{}]));
  assert.throws(()=>C.teachingActions([{narration:'Missing',diagram:[0],lines:[]}],'Radius',[{}]));
  assert.throws(()=>C.teachingActions([...actions,actions[0]],'Radius',[{}]));
});
test('legacy saved lesson narration is retained over multiple board pages',()=>{
  const {teachingFrames}=globalThis.SciMentraLessonPlayer;
  const stage={board:'a\nb',diagram:[],narration:'One thing stays fixed. Another quantity may change. We call it a variable.'};
  const f=teachingFrames(stage,2);
  assert.equal(f.map(x=>x.narration).filter(Boolean).join(' '),stage.narration);assert.equal(f[0].page,0);assert.equal(f.at(-1).page,1);
});
test('buffered teaching audio is not scheduled before a complete cue has arrived',async()=>{
  const voice=new LiveAudio({});let scheduled=0,decoded=0;
  voice.audio={currentTime:0,decodeAudioData:async()=>{decoded++;return {duration:.5};}};
  voice.schedule=(buffer,offset)=>{scheduled++;assert.equal(buffer.duration,.5);assert.equal(offset,.1);};
  const turn=voice.turn={buffered:true,offset:.1,chunks:[],resolve:()=>{},onProgress:()=>{}};
  voice.queue(Buffer.from(new Int16Array([1,2]).buffer).toString('base64'),'audio/pcm;rate=8000');
  assert.equal(scheduled,0);assert.equal(turn.chunks.length,1);
  await voice.message({serverContent:{turnComplete:true}});
  assert.equal(decoded,1);assert.equal(scheduled,1);assert.equal(turn.duration,.5);clearTimeout(turn.finishTimer);voice.turn=null;
});

test('student preview never chooses a remotely hosted speech voice',async()=>{
  const {StudentPreviewVoice}=globalThis.SciMentraLessonPlayer;
  const remote={name:'Cloud',lang:'en-IN',localService:false},local={name:'Device',lang:'en-GB',localService:true};
  const voice=new StudentPreviewVoice({speechSynthesis:{getVoices:()=>[remote,local]},SpeechSynthesisUtterance:class{}});
  assert.equal(voice.localVoice(),local);
  const unavailable=new StudentPreviewVoice({speechSynthesis:{getVoices:()=>[remote]},SpeechSynthesisUtterance:class{}});
  unavailable.enabled=true;await assert.rejects(unavailable.unlock(),/No local English voice/);
});
test('student preview can play a visual cue without any speech provider',async()=>{
  const voice=new globalThis.SciMentraLessonPlayer.StudentPreviewVoice({});
  const progress=[];
  const result=await voice.narrate({},'A point',{offsetSeconds:1.5,onProgress:p=>progress.push(p)});
  assert.equal(result.duration,1.5);assert.equal(progress.at(-1).known,true);assert.equal(voice.active,null);
});
test('student preview pause cancels the reading cue',async()=>{
  const voice=new globalThis.SciMentraLessonPlayer.StudentPreviewVoice({});
  const pending=voice.narrate({},'A new diagram',{onProgress:()=>{}});
  await Promise.resolve();voice.stop();
  await assert.rejects(pending,error=>error.cancelled===true);assert.equal(voice.active,null);
});
test('student preview uses only its chosen local voice and never starts a microphone',async()=>{
  const voiceItem={name:'Offline',lang:'en-IN',localService:true};let spoken;
  const host={speechSynthesis:{getVoices:()=>[voiceItem],speak:u=>{spoken=u;u.onstart();u.onend();},cancel(){}},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}};
  const voice=new globalThis.SciMentraLessonPlayer.StudentPreviewVoice(host);voice.enabled=true;
  const result=await voice.narrate({},'Draw a line',{offsetSeconds:0});
  assert.equal(spoken.voice,voiceItem);assert.equal(spoken.text,'Draw a line');assert.ok(result.duration>0);
  assert.equal(voice.listen,undefined);assert.equal(voice.requestToken,undefined);
});
test('student device voice resumes near the selected word instead of rereading the cue from the start',async()=>{
  const local={name:'Offline',lang:'en-IN',localService:true};let spoken;const progress=[];
  const voice=new globalThis.SciMentraLessonPlayer.StudentPreviewVoice({speechSynthesis:{getVoices:()=>[local],speak:u=>{spoken=u;u.onstart();u.onend();},cancel(){}},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}}});voice.enabled=true;
  const result=await voice.narrate({},'First we subtract five from both sides and check equality.',{offsetSeconds:5/2.3,onProgress:p=>progress.push(p)});
  assert.equal(spoken.text,'both sides and check equality.');assert.ok(progress[0].seconds>=5/2.3);assert.ok(result.duration>=5/2.3);assert.equal(spoken.voice,local);
});
test('student tutor entry is internal and isolated from teacher API and identity',async()=>{
  const {readFile}=await import('node:fs/promises');
  const page=await readFile(new URL('../scimentra-teacher-ai-tools.html',import.meta.url),'utf8');
  const ui=await readFile(new URL('../scimentra-mentor-ui.js',import.meta.url),'utf8');
  const entry=await readFile(new URL('../scimentra-teacher-mentor.js',import.meta.url),'utf8');
  const route=page.slice(page.indexOf('if (tool === "personal-tutor")'),page.indexOf('if (tool === "teacher-mentor")'));
  assert.match(route,/SciMentraPersonalTutor.open/);assert.doesNotMatch(route,/openChatGPT|getIdToken/);
  assert.match(entry,/role:'student'/);
  assert.match(ui,/student\?'student-preview-local':G.uid\(\)/);
  assert.match(ui,/student\?\(\)=>parentUnmount\(\):G.mount/);
  assert.match(ui,/if\(student\)throw Error\('Live student AI is not enabled/);
  assert.match(ui,/if\(student&&!value\)throw/);
  assert.match(ui,/student\?new P.AdultPilotVoice/);
  assert.match(ui,/q\('question'\).closest\('section'\).hidden=true/);
  assert.match(page,/case "practice-me":\s*return buildPracticeMePrompt/);
});

test('student preview gates credential entry behind the adult-only approved test',async()=>{
  const {readFile}=await import('node:fs/promises');
  const ui=await readFile(new URL('../scimentra-mentor-ui.js',import.meta.url),'utf8');
  assert.match(ui,/Parent API Connection/);assert.match(ui,/Connect Parent AI/);
  const parent=ui.slice(ui.indexOf("const parentPanel="),ui.indexOf("const notice="));
  assert.match(parent,/credentials:'omit'/);assert.doesNotMatch(parent,/G\.call|G\.mount|X-Teacher-Token|apiKey:|type='password'/);
  assert.match(parent,/Get API Key/);assert.match(parent,/Sign in with Google/);assert.match(parent,/Test Connection & Save/);assert.match(parent,/Change Key/);assert.match(parent,/pilotBox.hidden=!pilot.available/);assert.match(parent,/pilot.available&&consentCheck.checked/);assert.match(parent,/adultOnly:true,costConsent:true/);assert.match(parent,/testSave.onclick/);
});

test('parent panel is collapsed by default and uses an isolated transient sign-in',async()=>{
  const {readFile}=await import('node:fs/promises');
  const ui=await readFile(new URL('../scimentra-mentor-ui.js',import.meta.url),'utf8');
  const parent=ui.slice(ui.indexOf('const details=q(\'connectionDetails\')'),ui.indexOf('const notice='));
  assert.match(parent,/details.open=false/);
  assert.match(parent,/scimentraParent/);assert.match(parent,/Persistence.NONE/);
  assert.match(parent,/X-Parent-Token/);assert.match(parent,/reauthenticateWithPopup/);
  assert.doesNotMatch(parent,/X-Teacher-Token|type='password'|apiKey:/);
});

test('Pattern-Making Rules is available locally with complete synchronized actions',async()=>{
  await import('../scimentra-mentor-contract.js');
  await import('../scimentra-prepared-science.js');
  const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Inroduction to Algebra',subtopic:'Pattern-Making Rules',language:'English'};
  const lesson=globalThis.SciMentraPreparedScience.patternLesson(scope);
  assert.ok(lesson);assert.equal(lesson.stages.filter(s=>s.kind==='worked-example').length,2);
  assert.ok(lesson.stages.every(s=>s.actions.length>0));
  assert.equal(lesson.stages[2].diagram.length,7);
  assert.match(lesson.stages[4].board,/16/);assert.match(lesson.stages[6].board,/38/);
  assert.equal(globalThis.SciMentraPreparedScience.patternLesson({...scope,subtopic:'Unrelated'}),null);
  assert.equal(globalThis.SciMentraPreparedScience.patternLesson({...scope,className:'7th Class'}),null);
  assert.equal(globalThis.SciMentraPreparedScience.patternLesson({...scope,subject:'Physics'}),null);
});

test('teacher audio capture prepares PCM without starting playback',async()=>{
  const voice=new LiveAudio({});let samples;
  const pcm=new Uint8Array(new Int16Array([16384,-16384,8192,-8192]).buffer);
  voice.narrate=async(scope,words,options)=>{assert.equal(options.captureOnly,true);assert.equal(options.buffered,true);return {blob:globalThis.SciMentraLiveAudio.wav([pcm],8000)};};
  voice.audio={createBuffer:(channels,length,rate)=>{assert.equal(channels,1);assert.equal(rate,8000);samples=new Float32Array(length);return {duration:length/rate,getChannelData:()=>samples};}};
  const buffer=await voice.prepareCue({},'A complete explanation','key');assert.equal(buffer.duration,4/8000);assert.deepEqual([...samples],[.5,-.5,.25,-.25]);
});
test('continuous teacher playback schedules adjacent cues without network gaps, including seek offsets',async()=>{
  const voice=new LiveAudio({});const starts=[],progress=[];
  voice.unlock=async()=>{};voice.recordingDestination={};
  voice.audio={currentTime:5,destination:{},createBufferSource:()=>({connect(){},disconnect(){},start(at,offset){starts.push([at,offset]);},stop(){}})};
  voice.narrate=()=>{throw Error('No Gemini requests during playback');};
  const pending=voice.playSequence([{buffer:{duration:2},offset:.5,text:'first'},{buffer:{duration:3},offset:0,text:'second'}],(entry,p)=>progress.push([entry.text,p.seconds]));
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(starts.length,2);assert.ok(Math.abs(starts[0][0]-5.08)<1e-8);assert.ok(Math.abs(starts[1][0]-6.58)<1e-8);assert.equal(starts[0][1],.5);
  voice.audio.currentTime=10;
  await pending;assert.deepEqual(progress.at(-1),['second',3]);
});
test('continuous teacher sequence can be cancelled without playing the remaining scheduled sources',async()=>{
  const voice=new LiveAudio({});let stopped=0;voice.unlock=async()=>{};voice.recordingDestination={};
  voice.audio={currentTime:0,destination:{},createBufferSource:()=>({connect(){},disconnect(){},start(){},stop(){stopped++;}})};
  const pending=voice.playSequence([{buffer:{duration:4}},{buffer:{duration:5}}]);
  await new Promise(resolve=>setImmediate(resolve));voice.stop();
  await assert.rejects(pending,error=>error.cancelled===true);assert.equal(stopped,2);assert.equal(voice.sources.size,0);
});

test('teacher preparation exposes cancellation and elapsed time and bounds the whole request',async()=>{
  const {readFile}=await import('node:fs/promises');
  const ui=await readFile(new URL('../scimentra-mentor-ui.js',import.meta.url),'utf8');
  const connection=await readFile(new URL('../scimentra-gemini-connection.js',import.meta.url),'utf8');
  assert.match(ui,/Cancel preparation/);assert.match(ui,/Awaiting Gemini response/);
  assert.match(ui,/controller\.abort\(\)/);assert.match(ui,/preparation\?\.controller\.signal/);
  assert.match(connection,/Promise\.race\(\[run\(\),aborted\]\)/);
  assert.match(connection,/310000/);
});

test('teacher voice uses fewer requests without crossing explicit board action boundaries',()=>{
  const P=globalThis.SciMentraLessonPlayer;
  const stage={board:'First line\nSecond line',diagram:[],narration:'First we explain this concept carefully with a clear example for the teacher. Then we write another line and explain why the operation is valid.',actions:[{narration:'First we explain this concept carefully with a clear example for the teacher.',diagram:[],lines:[0]},{narration:'Then we write another line and explain why the operation is valid.',diagram:[],lines:[1]}]};
  const groups=P.teacherFrames(stage);
  assert.equal(groups.length,2);assert.ok(P.teachingFrames(stage).length>groups.length);
  assert.deepEqual(groups.map(g=>g.targets),[['l:0'],['l:1']]);
  assert.deepEqual(groups[1].completed,['l:0']);
  assert.equal(groups.map(g=>g.narration).join(' '),stage.narration);
  assert.equal(groups[0].to,1);assert.equal(groups[1].from,0);
});
test('teacher voice groups legacy captions by page without changing student caption frames',()=>{
  const P=globalThis.SciMentraLessonPlayer;
  const stage={board:'A',diagram:[],narration:'We begin with a simple example and understand how each quantity behaves. Next we consider a different value and compare the two results.'};
  const groups=P.teacherFrames(stage,1);
  assert.equal(groups.length,1);assert.equal(groups[0].narration,stage.narration);
  assert.ok(P.teachingFrames(stage,1).length>1);
});

test('board voice sections preserve every teaching action, page boundary and seek position',()=>{
  const P=globalThis.SciMentraLessonPlayer,stage={};
  const frames=[{stage,page:0,step:0,narration:'First we write x.'},{stage,page:0,step:0,narration:'Then we add seven.'},{stage,page:1,step:1,narration:'Check the answer.'}];
  const sections=P.teacherSections(frames);
  assert.equal(sections.length,2);assert.equal(sections[0].text,'First we write x. Then we add seven.');
  assert.equal(sections.map(s=>s.text).join(' '),frames.map(f=>f.narration).join(' '));
  assert.deepEqual(P.sectionTiming(sections[0],8),[{index:0,start:0,end:4,duration:4},{index:1,start:4,end:8,duration:4}]);
  assert.deepEqual(P.teacherSections(frames,4).map(s=>s.parts.map(p=>p.index)),[[0],[1],[2]]);
});

const {ProgressivePlayback}=globalThis.SciMentraLiveAudio;
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function progressiveFixture(options={}){
  const starts=[],stops=[],progress=[],buffering=[];
  const audio={currentTime:0,destination:{},createBufferSource:()=>({connect(){},disconnect(){},start(at,offset){starts.push({at,offset});},stop(){stops.push(true);}})};
  const playback=new ProgressivePlayback({audio,prepare:async()=>({duration:2}),onProgress:(entry,value)=>progress.push([entry.id,value]),onBuffering:value=>buffering.push(value),...options});
  return {audio,playback,starts,stops,progress,buffering};
}
test('teaching starts before a slow later voice section is ready and buffered sections remain adjacent',async()=>{
  let release;
  const later=new Promise(resolve=>{release=resolve;});
  const f=progressiveFixture({prepare:entry=>entry.id===2?later:Promise.resolve({duration:4})});
  const done=f.playback.play([{id:1},{id:2}]);await flush();
  assert.equal(f.starts.length,1,'first section is scheduled without waiting for the rest');
  f.audio.currentTime=1;f.playback.tick();assert.equal(f.progress.at(-1)[0],1);assert.equal(f.progress.at(-1)[1].audible,true);
  release({duration:3});await flush();assert.equal(f.starts.length,2);assert.equal(f.starts[1].at,f.starts[0].at+4);
  f.audio.currentTime=8;f.playback.tick();await done;assert.equal(f.progress.at(-1)[0],2);assert.equal(f.playback.sources.size,0);
});
test('a real buffer underrun preserves the finished board and resumes from the prepared audio offset',async()=>{
  let release;const later=new Promise(resolve=>{release=resolve;});
  const f=progressiveFixture({prepare:entry=>entry.id===2?later:Promise.resolve({duration:2})});
  const done=f.playback.play([{id:1},{id:2,offset:1}]);await flush();
  f.audio.currentTime=3;f.playback.tick();assert.equal(f.buffering.at(-1),true);assert.equal(f.progress.at(-1)[1].seconds,2);
  release({duration:4});await flush();assert.equal(f.starts[1].offset,1);assert.ok(f.starts[1].at>=3);
  f.audio.currentTime=4;f.playback.tick();assert.equal(f.buffering.at(-1),false);assert.ok(f.progress.at(-1)[1].seconds>1);
  f.audio.currentTime=7;f.playback.tick();await done;
});
test('background preparation stays bounded and cancellation cannot play a late voice response',async()=>{
  let calls=0;
  const f=progressiveFixture({maxAheadSections:2,prepare:async()=>{calls++;return {duration:10};}});
  const done=f.playback.play(Array.from({length:20},(_,id)=>({id})));await flush();assert.equal(calls,2);assert.equal(f.starts.length,2);
  f.playback.stop();await assert.rejects(done,error=>error.cancelled===true);await flush();assert.equal(calls,2);assert.equal(f.stops.length,2);
  let release;const g=progressiveFixture({prepare:()=>new Promise(resolve=>{release=resolve;})});
  const pending=g.playback.play([{id:1}]);g.playback.stop();release({duration:4});await assert.rejects(pending,error=>error.cancelled===true);await flush();assert.equal(g.starts.length,0);
});
test('a transient preparation failure retries once while existing audio continues; quota failures wait for user recovery',async()=>{
  let attempts=0;
  const f=progressiveFixture({prepare:async entry=>{if(entry.id===2&&++attempts===1)throw Object.assign(Error('Temporary provider failure'),{status:503});return {duration:2};}});
  const done=f.playback.play([{id:1},{id:2}]);await flush();assert.equal(attempts,2);assert.equal(f.starts.length,2);assert.equal(f.stops.length,0);
  f.audio.currentTime=5;f.playback.tick();await done;
  let quotaCalls=0;
  const g=progressiveFixture({prepare:async entry=>{if(entry.id===2){quotaCalls++;throw Object.assign(Error('Project quota reached'),{status:429});}return {duration:2};}});
  const pending=g.playback.play([{id:1},{id:2}]);const rejected=assert.rejects(pending,error=>error.status===429);await flush();
  assert.equal(quotaCalls,1);assert.equal(g.stops.length,0);assert.equal(g.playback.finished,false,'already prepared speech can finish');
  g.audio.currentTime=3;g.playback.tick();await rejected;
});
test('stopping Live voice cancels playback and capture together without an old capture closing a new session',async()=>{
  const voice=new LiveAudio({});let rejectCapture,stops=0,resets=0;
  voice.narrate=()=>new Promise((resolve,reject)=>{rejectCapture=reject;});
  voice.resetConnection=()=>{resets++;};voice.sequence={stop(){stops++;}};
  const pending=voice.prepareCue({},'First explanation','one');voice.stop();
  voice.preparing=Symbol('new preparation');rejectCapture(cancelledError());
  await assert.rejects(pending,error=>error.cancelled===true);assert.equal(stops,1);assert.equal(resets,1);
});
function cancelledError(){return Object.assign(Error('Voice session cancelled.'),{cancelled:true});}
