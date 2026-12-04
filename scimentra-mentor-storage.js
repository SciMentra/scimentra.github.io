/* Saved teaching content and generated voice; never credentials. */
(function(global){
  'use strict';
  class Store {
    constructor(owner){this.owner=owner || 'local';this.ready=null;}
    async db(){
      if(!global.indexedDB)return null;
      if(!this.ready)this.ready=new Promise((resolve,reject)=>{let expired=false;const timer=setTimeout(()=>{expired=true;reject(Error('Device lesson storage is unavailable.'));},3000),r=indexedDB.open('scimentra-mentor-v2',1);r.onupgradeneeded=()=>{const s=r.result.createObjectStore('items',{keyPath:'id'});s.createIndex('ownerKind','ownerKind');};r.onsuccess=()=>{clearTimeout(timer);if(expired)r.result.close();else resolve(r.result);};r.onerror=()=>{clearTimeout(timer);reject(r.error);};});
      return this.ready;
    }
    async get(id){const db=await this.db();if(!db)return null;return new Promise((resolve,reject)=>{const r=db.transaction('items').objectStore('items').get(this.owner+':'+id);r.onsuccess=()=>resolve(r.result || null);r.onerror=()=>reject(r.error);});}
    async put(id,value,kind){const db=await this.db();if(!db)return;return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite');tx.objectStore('items').put({...value,id:this.owner+':'+id,ownerKind:this.owner+':'+kind,at:Date.now()});tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);});}
    async list(kind='lesson'){const db=await this.db();if(!db)return [];return new Promise((resolve,reject)=>{const r=db.transaction('items').objectStore('items').index('ownerKind').getAll(this.owner+':'+kind);r.onsuccess=()=>resolve(r.result.sort((a,b)=>b.at-a.at));r.onerror=()=>reject(r.error);});}
    async remove(id){const db=await this.db();if(!db)return;return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite');tx.objectStore('items').delete(id.startsWith(this.owner+':')?id:this.owner+':'+id);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
    async getAudio(key){const item=await this.get('audio:'+key);return item && Date.now()-item.at<30*86400000?item.blob:null;}
    async putAudio(key,blob){
      if(blob.size>12000000)return;
      const all=await this.list('audio');let total=all.reduce((n,r)=>n+(r.blob?.size || 0),blob.size);
      for(const old of all.reverse())if(total>100000000 || Date.now()-old.at>30*86400000){await this.remove(old.id);total-=old.blob?.size || 0;}
      if(total<=100000000)await this.put('audio:'+key,{blob},'audio');
    }
    async saveLesson(scope,lesson,teachingRevision){return this.put('lesson:'+global.SciMentraMentorContract.key(scope),{scope,lesson,teachingRevision},'lesson');}
  }
  async function audioKey(scope,narration){const raw=JSON.stringify([global.SciMentraMentorContract.key(scope),'gemini-3.8-live','Charon',narration]),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));return Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');}
  function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
  class Recorder {
    constructor(svg,voice,onState){this.svg=svg;this.voice=voice;this.onState=onState;this.running=false;this.blob=null;}
    async start(){
      if(!global.MediaRecorder || !HTMLCanvasElement.prototype.captureStream)throw Error('Video recording is unavailable in this browser.');
      await this.voice.unlock();this.canvas=document.createElement('canvas');this.canvas.width=1920;this.canvas.height=1080;const context=this.canvas.getContext('2d');
      this.stream=this.canvas.captureStream(12);for(const track of this.voice.recordingDestination.stream.getAudioTracks())this.stream.addTrack(track.clone());
      const mime=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find(m=>MediaRecorder.isTypeSupported(m));
      if(!mime)throw Error('This browser cannot record a supported video format.');
      const chunks=[];this.recorder=new MediaRecorder(this.stream,{mimeType:mime,videoBitsPerSecond:2500000});this.recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      this.finished=new Promise(resolve=>{this.recorder.onstop=()=>{this.blob=new Blob(chunks,{type:mime});this.stream.getTracks().forEach(t=>t.stop());this.onState?.('Video ready to download.');resolve(this.blob);};});
      this.running=true;this.blob=null;
      const draw=async()=>{
        if(!this.running)return;
        try{const copy=this.svg.cloneNode(true);copy.setAttribute('xmlns','http://www.w3.org/2000/svg');copy.setAttribute('width','1920');copy.setAttribute('height','1080');const style=document.createElementNS('http://www.w3.org/2000/svg','style');style.textContent='text{font-family:system-ui,sans-serif}.tm-heading{font-size:27px;fill:#ffda82;font-weight:600}.tm-brand,.tm-footer{font-size:14px;fill:#b9dbc6}';copy.prepend(style);const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(copy)],{type:'image/svg+xml'}));const image=new Image();try{image.src=url;await image.decode();context.fillStyle='#142d25';context.fillRect(0,0,1920,1080);context.drawImage(image,0,0,1920,1080);}finally{URL.revokeObjectURL(url);}}catch(_){}
        if(this.running)this.frame=setTimeout(draw,84);
      };
      await draw();this.recorder.start(1000);this.timer=setTimeout(()=>this.stop(),15*60000);this.onState?.('Recording the board and teacher voice.');
    }
    async stop(){this.running=false;clearTimeout(this.frame);clearTimeout(this.timer);if(this.recorder?.state==='recording')this.recorder.stop();return this.finished;}
    save(name){if(this.blob)download(this.blob,name+'.webm');}
  }
  global.SciMentraMentorStorage=Object.freeze({Store,audioKey,download,Recorder});
})(typeof window!=='undefined'?window:globalThis);
