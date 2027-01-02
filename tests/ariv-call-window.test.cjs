const test=require('node:test');
const assert=require('node:assert/strict');
const {create}=require('../scimentra-ariv-call-window.js');
function fixture({supported=true,rejected=false}={}){
 const videos=[],ownedTracks=[],actions={},text=[],errors=[];let exits=0,muted=0,ended=0,returns=0;
 const track=kind=>({kind,readyState:'live',muted:false,stopped:false,stop(){this.stopped=true;},addEventListener(){},removeEventListener(){}});
 const media=tracks=>({getTracks:()=>tracks,getVideoTracks:()=>tracks.filter(t=>t.kind==='video'),getAudioTracks:()=>tracks.filter(t=>t.kind==='audio')});
 const doc={pictureInPictureEnabled:supported,createElement(name){
  if(name==='canvas')return {getContext:()=>({fillRect(){},fillText:t=>text.push(t),beginPath(){},arc(){},fill(){},moveTo(){},lineTo(){},stroke(){}}),captureStream(){const t=track('video');ownedTracks.push(t);return media([t]);}};
  const events={},v={muted:true,srcObject:null,setAttribute(){},addEventListener:(name,fn)=>events[name]=fn,play:async()=>{},pause(){},requestPictureInPicture(){if(rejected)return Promise.reject(Error('Not allowed'));doc.pictureInPictureElement=v;events.enterpictureinpicture?.();return Promise.resolve({});},leave(){doc.pictureInPictureElement=null;events.leavepictureinpicture?.();}};videos.push(v);return v;
 },async exitPictureInPicture(){exits++;doc.pictureInPictureElement?.leave();}};
 const win={MediaStream:function(tracks){return media(tracks);},setInterval:()=>1,clearInterval(){},navigator:{mediaSession:{setActionHandler:(name,fn)=>actions[name]=fn,setMicrophoneActive(){}}}};
 const nodes=[],audio={state:'running',destination:{},addEventListener(){},removeEventListener(){},createGain(){const n={gain:{value:1},connect(){},disconnect(){}};nodes.push(n);return n;},createMediaStreamDestination(){const t=track('audio');ownedTracks.push(t);return {stream:media([t])};}};
 const mic=track('audio'),api=create(doc,win),callbacks={onMute:()=>muted++,onEnd:()=>ended++,onReturn:()=>returns++,onError:m=>errors.push(m)};
 return {api,audio,mic,callbacks,nodes,videos,ownedTracks,actions,text,errors,get exits(){return exits;},get muted(){return muted;},get ended(){return ended;},get returns(){return returns;}};
}
test('the real call window uses the existing speech audio once and restores normal output on return',async()=>{
 const f=fixture();assert.equal(f.api.attach(f.audio,f.mic,f.callbacks),true);await Promise.resolve();f.api.update({connected:true,muted:false});assert.equal(f.api.output(f.audio),f.nodes[0]);assert.equal(f.api.isReady(),true);
 const video=f.videos.at(-1);assert.equal(video.muted,true);assert.equal(f.nodes[1].gain.value,1);assert.equal(await f.api.request(),true);assert.equal(f.api.isFloating(),true);assert.equal(video.muted,false);assert.equal(f.nodes[1].gain.value,0);assert.ok(f.text.includes('Listening'));
 video.leave();assert.equal(f.api.isFloating(),false);assert.equal(video.muted,true);assert.equal(f.nodes[1].gain.value,1);assert.equal(f.returns,1);
 f.api.close();assert.equal(f.api.output(f.audio),null);assert.ok(f.ownedTracks.every(t=>t.stopped));assert.equal(f.mic.stopped,false);
});
test('native floating-call controls use the current mute and end actions and report a paused microphone',async()=>{
 const f=fixture();f.api.attach(f.audio,f.mic,f.callbacks);await Promise.resolve();await f.api.request();f.actions.togglemicrophone();f.actions.hangup();assert.equal(f.muted,1);assert.equal(f.ended,1);
 f.mic.muted=true;f.api.update({connected:true,muted:false});assert.equal(f.text.at(-2),'Microphone paused');f.api.update({connected:true,muted:true});assert.equal(f.text.at(-2),'Microphone muted');f.api.close();assert.equal(f.exits,1);assert.equal(f.actions.togglemicrophone,null);assert.equal(f.actions.hangup,null);
});
test('unsupported and refused floating windows do not mute or pretend to float the call',async()=>{
 let f=fixture({supported:false});assert.equal(f.api.attach(f.audio,f.mic,f.callbacks),false);assert.equal(await f.api.request(),false);assert.equal(f.api.isFloating(),false);assert.equal(f.nodes.length,0);assert.match(f.errors[0],/Open Ariv in Chrome/);
 f=fixture({rejected:true});f.api.attach(f.audio,f.mic,f.callbacks);await Promise.resolve();assert.equal(await f.api.request(),false);assert.equal(f.api.isFloating(),false);assert.equal(f.nodes[1].gain.value,1);assert.equal(f.videos.at(-1).muted,true);assert.ok(f.errors.length);f.api.close();
});
test('replacing a recovered microphone leaves the existing floating speaker and context intact',async()=>{
 const f=fixture();f.api.attach(f.audio,f.mic,f.callbacks);await Promise.resolve();await f.api.request();const input=f.api.output(f.audio),video=f.videos.at(-1),replacement={...f.mic};f.api.attach(f.audio,replacement,f.callbacks);assert.equal(f.api.output(f.audio),input);assert.equal(f.videos.at(-1),video);assert.equal(f.api.isFloating(),true);assert.equal(f.exits,0);f.api.close();
});
test('returning inside tools docks the native window without ending the call or opening another view',async()=>{
 const f=fixture();let docked=0;f.callbacks.onDocked=()=>docked++;f.api.attach(f.audio,f.mic,f.callbacks);await Promise.resolve();await f.api.request();const input=f.api.output(f.audio),video=f.videos.at(-1);
 assert.equal(await f.api.dock(),true);assert.equal(f.api.isFloating(),false);assert.equal(f.api.output(f.audio),input);assert.equal(video.muted,true);assert.equal(f.nodes[1].gain.value,1);assert.equal(f.api.isReady(),true);assert.equal(docked,1);assert.equal(f.returns,0);assert.equal(f.mic.stopped,false);assert.ok(f.ownedTracks.every(t=>!t.stopped));
 await f.api.request();assert.equal(f.api.isFloating(),true);assert.equal(f.api.output(f.audio),input);f.api.close();
});
