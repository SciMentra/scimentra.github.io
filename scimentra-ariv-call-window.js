/* Ariv's real call audio and status in the browser's Picture-in-Picture window.
   Uses the existing call, microphone and AudioContext; captures no screen or camera. */
(function(root,factory){
  if(typeof module==='object'&&module.exports)module.exports={create:factory};
  if(root?.document)root.SciMentraArivCallWindow=factory(root.document,root);
})(typeof window==='undefined'?null:window,function(doc,win){
  'use strict';
  let current=null,fallbackCallbacks={};
  const videoProbe=doc.createElement('video'),canvasProbe=doc.createElement('canvas');
  const capable=doc.pictureInPictureEnabled!==false&&typeof videoProbe.requestPictureInPicture==='function'&&typeof canvasProbe.captureStream==='function'&&typeof win.MediaStream==='function';
  function notify(message){(current?.callbacks||fallbackCallbacks).onError?.(message);}
  function route(call,floating){
    call.direct.gain.value=floating?0:1;call.video.muted=!floating;
  }
  function draw(call){
    if(current!==call)return;
    const c=call.canvas.getContext('2d'),s=call.status,track=call.track;
    const listening=s.connected&&!s.muted&&track?.readyState==='live'&&!track.muted&&call.audio.state==='running';
    const text=s.connecting?'Connecting…':!s.connected?'Call ended':s.muted?'Microphone muted':listening?'Listening':'Microphone paused';
    c.fillStyle='#12344b';c.fillRect(0,0,384,216);c.textAlign='center';
    c.fillStyle=listening?'#b9f1d0':'#f4d79a';c.beginPath();c.arc(192,79,31,0,Math.PI*2);c.fill();
    c.strokeStyle='#087b75';c.lineWidth=4;c.lineCap='round';c.beginPath();c.moveTo(185,64);c.lineTo(185,80);c.arc(192,80,7,Math.PI,0,true);c.lineTo(199,64);c.arc(192,64,7,0,Math.PI,true);c.stroke();
    c.beginPath();c.arc(192,79,15,0,Math.PI);c.moveTo(192,94);c.lineTo(192,102);c.moveTo(184,102);c.lineTo(200,102);c.stroke();
    c.fillStyle='#ffffff';c.font='700 29px system-ui';c.fillText('Ariv',192,143);c.font='19px system-ui';c.fillText(text,192,175);
    c.fillStyle='#b8d7dc';c.font='12px system-ui';c.fillText('SciMentra · Live conversation',192,199);
    const media=win.navigator?.mediaSession;
    try{media?.setMicrophoneActive?.(listening);}catch{}
  }
  function setTrack(call,track){
    if(call.track===track)return;
    if(call.track)for(const type of ['mute','unmute','ended'])call.track.removeEventListener?.(type,call.trackChanged);
    call.track=track;
    if(track)for(const type of ['mute','unmute','ended'])track.addEventListener?.(type,call.trackChanged);
  }
  function attach(audio,track,callbacks={}){
    fallbackCallbacks=callbacks;
    if(!capable||!audio?.createMediaStreamDestination)return false;
    if(current?.audio===audio){current.callbacks=callbacks;setTrack(current,track);draw(current);return true;}
    close();let call;
    try{
      const canvas=doc.createElement('canvas');canvas.width=384;canvas.height=216;
      const video=doc.createElement('video'),input=audio.createGain(),direct=audio.createGain(),destination=audio.createMediaStreamDestination();
      const canvasStream=canvas.captureStream(2);input.connect(direct);direct.connect(audio.destination);input.connect(destination);
      video.playsInline=true;video.muted=true;video.disableRemotePlayback=true;video.setAttribute('aria-label','Ariv live conversation');
      video.srcObject=new win.MediaStream([...canvasStream.getVideoTracks(),...destination.stream.getAudioTracks()]);
      call={audio,canvas,video,input,direct,destination,canvasStream,callbacks,ready:false,floating:false,status:{},track:null,trackChanged:()=>draw(call),audioChanged:()=>draw(call),timer:null,pending:null};current=call;
      setTrack(call,track);audio.addEventListener?.('statechange',call.audioChanged);
      video.addEventListener('enterpictureinpicture',()=>{if(current!==call)return;call.floating=true;route(call,true);draw(call);call.callbacks.onFloating?.();});
      video.addEventListener('leavepictureinpicture',()=>{if(current!==call)return;call.floating=false;route(call,false);if(call.docking){call.docking=false;call.callbacks.onDocked?.();}else call.callbacks.onReturn?.();draw(call);});
      draw(call);call.timer=win.setInterval(()=>draw(call),1000);
      Promise.resolve(video.play()).then(()=>{if(current===call){call.ready=true;callbacks.onReady?.();}}).catch(()=>{if(current===call)notify('Tap Float Ariv while the call is open to allow its floating call window.');});
      const media=win.navigator?.mediaSession;
      if(media){
        for(const [action,callback] of [['togglemicrophone',()=>call.callbacks.onMute?.()],['hangup',()=>call.callbacks.onEnd?.()]])try{media.setActionHandler(action,callback);}catch{}
        try{if(win.MediaMetadata)media.metadata=new win.MediaMetadata({title:'Ariv · SciMentra',artist:'Live AI mentor conversation'});}catch{}
      }
      return true;
    }catch{if(call)close();return false;}
  }
  function request(){
    const call=current;
    if(!capable||!call){notify('This browser cannot float Ariv over ChatGPT. Open Ariv in Chrome to use the floating call window.');return Promise.resolve(false);}
    if(doc.pictureInPictureElement===call.video)return Promise.resolve(true);
    if(call.pending)return call.pending;
    if(!call.ready){
      Promise.resolve(call.video.play()).then(()=>{if(current===call){call.ready=true;call.callbacks.onReady?.();}}).catch(()=>{});
      notify('Tap Float Ariv once before opening ChatGPT.');return Promise.resolve(false);
    }
    let started;
    try{route(call,true);started=call.video.requestPictureInPicture();}
    catch{route(call,false);notify('The browser did not allow the floating call window. Tap Float Ariv while this page is visible.');return Promise.resolve(false);}
    call.pending=Promise.resolve(started).then(()=>{if(current!==call){if(doc.pictureInPictureElement===call.video)Promise.resolve(doc.exitPictureInPicture()).catch(()=>{});return false;}if(!call.floating){call.floating=true;call.callbacks.onFloating?.();}draw(call);return true;},()=>{if(current===call){route(call,false);notify('The browser did not allow the floating call window. Tap Float Ariv while this page is visible.');}return false;}).finally(()=>{call.pending=null;});return call.pending;
  }
  function dock(){
    const call=current;if(!call||doc.pictureInPictureElement!==call.video)return Promise.resolve(false);
    if(call.dockPending)return call.dockPending;
    call.docking=true;
    try{call.dockPending=Promise.resolve(doc.exitPictureInPicture()).then(()=>true,()=>{call.docking=false;return false;}).finally(()=>{call.dockPending=null;});return call.dockPending;}
    catch{call.docking=false;return Promise.resolve(false);}
  }
  function close(){
    const call=current;if(!call)return;current=null;win.clearInterval(call.timer);
    if(doc.pictureInPictureElement===call.video)try{Promise.resolve(doc.exitPictureInPicture()).catch(()=>{});}catch{}
    setTrack(call,null);call.audio.removeEventListener?.('statechange',call.audioChanged);
    try{call.video.pause();call.video.srcObject=null;call.input.disconnect();call.direct.disconnect();}catch{}
    for(const track of [...call.canvasStream.getTracks(),...call.destination.stream.getTracks()])track.stop();
    const media=win.navigator?.mediaSession;if(media){for(const action of ['togglemicrophone','hangup'])try{media.setActionHandler(action,null);}catch{}try{media.setMicrophoneActive?.(false);}catch{}}
  }
  return {supported:()=>capable,attach,request,dock,close,update(status){if(current){current.status=status;draw(current);}},output:audio=>current?.audio===audio?current.input:null,isReady:()=>Boolean(current?.ready),isFloating:()=>Boolean(current?.floating)};
});
