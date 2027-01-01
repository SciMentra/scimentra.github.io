import test from 'node:test';
import assert from 'node:assert/strict';
import {captureNarration,classroomPCM,stretchPCM,speechConfig,voiceProfile} from '../backend/teacher-mentor/teacher-voice.mjs';
import {deployArguments} from '../scripts/deploy-teacher-mentor.mjs';
import '../scimentra-mentor-contract.js';
import '../scimentra-live-audio.js';
const {LiveAudio}=globalThis.SciMentraLiveAudio;
const flush=async()=>{for(let i=0;i<5;i++)await new Promise(resolve=>setImmediate(resolve));};
function tone(rate=8000,seconds=2,hz=220){const samples=new Int16Array(rate*seconds);for(let i=0;i<samples.length;i++)samples[i]=Math.round(12000*Math.sin(i*2*Math.PI*hz/rate));return new Uint8Array(samples.buffer);}
function frequency(bytes,rate){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let crosses=0;for(let i=2;i<bytes.length;i+=2)if(v.getInt16(i-2,true)<=0&&v.getInt16(i,true)>0)crosses++;return crosses/(bytes.length/2/rate);}
class Socket extends EventTarget{
  constructor(onSend){super();this.onSend=onSend;this.sent=[];this.closed=false;}
  accept(){this.accepted=true;}
  send(text){const value=JSON.parse(text);this.sent.push(value);this.onSend?.(value,this);}
  message(value){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify(value)})));}
  close(){this.closed=true;}
}
test('saved narration uses the same Live Charon profile as clarification and waits for the complete audio turn',async()=>{
  const text='We subtract five from both sides to keep the equation balanced.';let setup,headers;
  const socket=new Socket((value,ws)=>{if(value.setup){setup=value.setup;ws.message({setupComplete:{}});}else if(value.clientContent){assert.equal(value.clientContent.turns[0].parts[0].text,'NARRATE: '+text);ws.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=8000',data:Buffer.from(tone()).toString('base64')}}]},outputTranscription:{text}}});ws.message({serverContent:{turnComplete:true}});}});
  const fetcher=async(url,init)=>{assert.doesNotMatch(url,/test-secret-key/);if(url.endsWith('/auth_tokens')){headers=init.headers;const token=JSON.parse(init.body);assert.equal(token.uses,1);return Response.json({name:'auth_tokens/test-ephemeral'});}assert.equal(init.headers.Upgrade,'websocket');return {webSocket:socket,status:101};};
  const result=await captureNarration({},'test-secret-key',text,{fetcher});
  assert.equal(headers['x-goog-api-key'],'test-secret-key');assert.deepEqual(setup.generationConfig.speechConfig,speechConfig('English'));assert.equal(setup.model,'models/'+voiceProfile().model);assert.equal(result.profile.voice,'Charon');assert.equal(result.profile.engine,'gemini-live');assert.equal(result.rate,8000);assert.equal(result.pcm.length,32000);assert.ok(socket.closed);
});
test('cancelled narration closes its socket and cannot return partial audio',async()=>{
  const controller=new AbortController(),socket=new Socket();
  const pending=captureNarration({},'test-key','A short teaching sentence.',{signal:controller.signal,fetcher:async url=>url.endsWith('/auth_tokens')?Response.json({name:'auth_tokens/test'}):{webSocket:socket,status:101}});
  const rejected=assert.rejects(pending,error=>error.name==='AbortError');await flush();controller.abort();await rejected;assert.ok(socket.closed);
});
test('the connection deadline cannot abort narration after a successful WebSocket upgrade',async()=>{
  let connectionSignal;
  const socket=new Socket((value,ws)=>{if(value.setup)ws.message({setupComplete:{}});if(value.clientContent)setTimeout(()=>{assert.equal(connectionSignal.aborted,false);ws.message({serverContent:{modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=8000',data:Buffer.from(tone()).toString('base64')}}]}}});ws.message({serverContent:{turnComplete:true}});},25);});
  const result=await captureNarration({},'test-key','We explain every step.',{connectTimeoutMs:5,fetcher:async(url,init)=>{if(url.endsWith('/auth_tokens'))return Response.json({name:'auth_tokens/test'});connectionSignal=init.signal;return {webSocket:socket,status:101};}});
  assert.ok(result.pcm.length);assert.ok(socket.closed);
});
test('teaching tempo gets slower while retaining vocal pitch',()=>{
  const source=tone(),slower=stretchPCM(source,8000,.8);
  assert.equal(slower.length,Math.round(source.length/.8));assert.ok(Math.abs(frequency(slower,8000)-frequency(source,8000))<3);assert.deepEqual(stretchPCM(source,8000,1),source);assert.throws(()=>stretchPCM(source,8000,.5));
});
function microphoneFixture(t){
  const previousNavigator=Object.getOwnPropertyDescriptor(globalThis,'navigator'),previousNode=globalThis.AudioWorkletNode;let stops=0,node,permission;
  const stream={getTracks:()=>[{stop(){stops++;}}]},ports=[];
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{mediaDevices:{getUserMedia(){return permission?permission:Promise.resolve(stream);}}}});
  globalThis.AudioWorkletNode=class{constructor(){this.port={};node=this;ports.push(this.port);}connect(){}disconnect(){}};
  t.after(()=>{if(previousNavigator)Object.defineProperty(globalThis,'navigator',previousNavigator);else delete globalThis.navigator;if(previousNode)globalThis.AudioWorkletNode=previousNode;else delete globalThis.AudioWorkletNode;});
  const audio={audioWorklet:{async addModule(){}},createMediaStreamSource:()=>({connect(){},disconnect(){}}),createGain:()=>({gain:{value:0},connect(){},disconnect(){}})};
  return {stream,audio,get node(){return node;},get stops(){return stops;},set permission(value){permission=value;}};
}
test('microphone captures the first words before the voice connection is ready and sends a finished question after connection',async t=>{
  const f=microphoneFixture(t),sent=[];let connect,changed=0;
  const voice=new LiveAudio({onMicrophoneChange:()=>changed++});voice.audio=f.audio;voice.unlock=async()=>{};voice.open=()=>new Promise(resolve=>{connect=()=>{voice.ws={readyState:1,send:text=>sent.push(JSON.parse(text)),close(){}};resolve();};});
  await voice.listen({});assert.ok(voice.microphone);assert.equal(voice.microphone.ready,false);
  const pcm=new Int16Array([200,-200,100,-100]);f.node.port.onmessage({data:pcm.buffer});assert.equal(sent.length,0);voice.stopListening();assert.equal(f.stops,1);connect();await flush();
  assert.equal(sent.length,2);assert.equal(sent[1].realtimeInput.audioStreamEnd,true);assert.deepEqual(Buffer.from(sent[0].realtimeInput.audio.data,'base64'),Buffer.from(pcm.buffer));assert.ok(changed>=2);voice.stop();
});
test('cancelling while microphone permission is pending closes a late stream',async t=>{
  const f=microphoneFixture(t);let permission,connect;
  f.permission=new Promise(resolve=>{permission=resolve;});const voice=new LiveAudio({});voice.audio=f.audio;voice.unlock=async()=>{};voice.open=()=>new Promise(resolve=>{connect=resolve;});
  const pending=voice.listen({});voice.stop();permission(f.stream);connect();await pending;assert.equal(f.stops,1);assert.equal(voice.microphone,null);
});
test('manual microphone turns retain the complete question and end only when Finish is pressed',async t=>{
  const f=microphoneFixture(t),sent=[];let connect;
  const voice=new LiveAudio({});voice.audio=f.audio;voice.unlock=async()=>{};voice.manualActivity=true;voice.open=()=>new Promise(resolve=>{connect=()=>{voice.ws={readyState:1,send:text=>sent.push(JSON.parse(text)),close(){}};resolve();};});
  await voice.listen({});f.node.port.onmessage({data:new Int16Array([250,-250]).buffer});voice.stopListening();connect();await flush();
  assert.deepEqual(sent.map(s=>Object.keys(s.realtimeInput)[0]),['activityStart','audio','activityEnd']);assert.ok(sent.every(s=>!s.realtimeInput.audioStreamEnd));voice.stop();
});
test('closing a voice question releases the microphone without submitting a partial question',async t=>{
  const f=microphoneFixture(t),sent=[];
  const voice=new LiveAudio({});voice.audio=f.audio;voice.unlock=async()=>{};voice.manualActivity=true;voice.open=async()=>{voice.ws={readyState:1,send:text=>sent.push(JSON.parse(text)),close(){}};};
  await voice.listen({});await flush();voice.stop();assert.equal(f.stops,1);assert.deepEqual(sent.map(s=>Object.keys(s.realtimeInput)[0]),['activityStart']);
});
test('automatic voice turns keep the microphone open for follow-ups without a finish-button signal',async t=>{
  const f=microphoneFixture(t),sent=[],heard=[],answers=[];let starts=0,ends=0;
  const voice=new LiveAudio({onInputStart:()=>starts++,onInputTranscript:text=>heard.push(text),onTranscript:text=>answers.push(text),onConversationEnd:()=>ends++});
  voice.audio={...f.audio,currentTime:0};voice.unlock=async()=>{};voice.open=async()=>{voice.manualActivity=false;voice.ws={readyState:1,send:text=>sent.push(JSON.parse(text)),close(){}};};
  await voice.listen({});await flush();f.node.port.onmessage({data:new Int16Array([200,-200]).buffer});
  await voice.message({serverContent:{inputTranscription:{text:'Why subtract five?'}}});
  await voice.message({serverContent:{outputTranscription:{text:'We preserve equality.'},turnComplete:true}});
  await new Promise(resolve=>setTimeout(resolve,75));assert.equal(ends,1);assert.ok(voice.microphone);assert.equal(f.stops,0);
  await voice.message({serverContent:{inputTranscription:{text:'What about multiplying?'}}});
  await voice.message({serverContent:{outputTranscription:{text:'Multiply both sides by the same value.'},turnComplete:true}});
  assert.equal(starts,2);assert.equal(heard.length,2);assert.equal(answers.length,2);assert.ok(sent.every(v=>!v.realtimeInput.activityEnd&&!v.realtimeInput.audioStreamEnd));voice.stop();assert.equal(f.stops,1);
});
test('closing a live conversation cancels a pending playback-complete callback',async()=>{
  let ends=0;const voice=new LiveAudio({onConversationEnd:()=>ends++});voice.audio={currentTime:0};
  await voice.message({serverContent:{turnComplete:true}});voice.stop();await new Promise(resolve=>setTimeout(resolve,75));assert.equal(ends,0);
});
test('a replaced voice turn cannot emit late board responses, transcript or audio',async()=>{
  let finishBoard,heard=0;const sent=[],voice=new LiveAudio({onBoard:()=>new Promise(resolve=>{finishBoard=resolve;}),onTranscript:()=>heard++});
  voice.scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Algebra',subtopic:'Equations'};voice.ws={readyState:1,send:text=>sent.push(text)};
  const pending=voice.message({toolCall:{functionCalls:[{name:'show_board',id:'old-question',args:{heading:'Old equation',board:'x = 7',narration:'The old answer is seven.',kind:'concept',diagram:[]}}]},serverContent:{outputTranscription:{text:'Old answer'},modelTurn:{parts:[{inlineData:{mimeType:'audio/pcm;rate=8000',data:Buffer.from(tone()).toString('base64')}}]}}},voice.epoch);
  await flush();assert.equal(typeof finishBoard,'function');voice.epoch++;finishBoard();await pending;assert.equal(heard,0);assert.equal(sent.length,0);assert.equal(voice.sources.size,0);
});
test('an unanswered text question cannot start after it has been closed or replaced',async()=>{
  let connect;const voice=new LiveAudio({});voice.open=()=>new Promise(resolve=>{connect=resolve;});
  const pending=voice.ask({},'An old question');const rejected=assert.rejects(pending,error=>error.cancelled===true);voice.stop();connect();await rejected;
});
test('build deployment publishes only main and validates every other branch without publishing',()=>{
  assert.equal(deployArguments('main').includes('--dry-run'),false);
  for(const branch of ['', 'feature/voice', ' main ', 'main-new'])assert.equal(deployArguments(branch).includes('--dry-run'),true);
});



test('normal teacher pace slows fast narration to 130 wpm without raising or lowering voice pitch',()=>{
 const source=tone(8000,2),slower=classroomPCM(source,8000,10);
 assert.ok(Math.abs(10/(slower.length/(2*8000))*60-130)<.1);
 assert.ok(Math.abs(frequency(slower,8000)-frequency(source,8000))<3);
 assert.deepEqual(classroomPCM(source,8000,3),source,'comfortable speech is never sped up');
 assert.throws(()=>classroomPCM(source,8000,20),/incomplete or too fast/);
});
