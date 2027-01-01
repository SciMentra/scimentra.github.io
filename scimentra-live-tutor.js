/* Conversation controls each teaching step; no prepared lesson or timeline. */
(function(global){
 'use strict';
 const targets=a=>[...a.diagram.map(i=>'d:'+i),...a.lines.map(i=>'l:'+i)];
 class Controller{
  constructor(o){
   this.o=o;this.mic=o.mic||new global.SciMentraStudentInteraction.Mic(o.request);
   this.active=false;this.phase='idle';this.reply=null;this.pending=null;this.action=0;this.offset=0;this.epoch=0;this.speechEpoch=0;this.interrupted=false;this.lastSpeech='';this.startID=global.crypto.randomUUID();this.notes=[];this.queued=[];this.userSpeaking=false;this.exchanging=false;this.cancelFollowup=null;
   this.schedule=o.schedule||((fn,ms)=>{const id=global.setTimeout(fn,ms);return()=>global.clearTimeout(id);});
  }
  state(phase,message){this.phase=phase;this.o.status(message);this.o.change?.(this.active,phase);}
  valid(epoch){return this.active&&epoch===this.epoch;}
  async start(scope,name,{voice=true}={}){
   if(this.active)return;this.active=true;this.voice=voice;const epoch=++this.epoch;this.abort=new AbortController();this.state('starting','Starting your live class…');
   try{
    await this.o.unlock?.();if(!this.valid(epoch))return;
    if(voice)await this.mic.start({accept:()=>this.active&&!!this.reply&&this.phase!=='starting',onStart:()=>this.started(),onText:t=>this.heard(t),onDiscard:e=>this.discarded(e),onError:e=>this.discarded(e)});
    if(!this.valid(epoch))return;
    if(this.pending&&this.reply){
     const saved=await this.o.request('live',{action:'status',id:this.reply.id,requestId:this.pending.requestId},this.abort.signal);
     if(!this.valid(epoch))return;this.pending=null;this.accept(saved.reply);if(!saved.found)this.o.notice?.('Your last answer was not saved. Please say it again.');
    }else if(!this.reply){
     const reply=await this.o.request('live',{...scope,action:'start',name,requestId:this.startID},this.abort.signal);
     if(!this.valid(epoch))return;this.accept(reply);
    }
    await this.present(epoch);
   }catch(e){if(this.valid(epoch))this.handleError(e);}
  }
  accept(reply){
   if(!reply?.live||!reply.stage?.actions?.length)throw Error('Refresh the page to load live teaching.');
   this.reply=reply;this.action=0;this.offset=0;this.interrupted=false;
   if(!this.notes.some(x=>x.revision===reply.revision))this.notes.push({revision:reply.revision,stage:reply.stage});this.o.begin?.(reply);
  }
  async present(epoch=this.epoch){
   this.clearFollowup();if(this.userSpeaking||this.exchanging)return;
   const speechEpoch=++this.speechEpoch,reply=this.reply;this.prefetch?.abort();this.prefetch=new AbortController();
   try{
    for(;this.action<reply.stage.actions.length;this.action++){
     if(!this.valid(epoch)||speechEpoch!==this.speechEpoch)return;
     const at=this.action;this.lastSpeech=reply.stage.actions[at].narration;this.state('speaking','Your tutor is explaining. You can interrupt with a question.');
     if(at+1<reply.stage.actions.length)this.o.prefetch?.(reply,at+1,this.prefetch.signal).catch(()=>{});
     await this.o.speak(reply,at,{offsetSeconds:this.offset,onProgress:p=>{
      if(!this.valid(epoch)||speechEpoch!==this.speechEpoch)return;
      const elapsed=Number(p?.seconds)||0,duration=Number(p?.duration)||1;this.offset=elapsed;this.o.paint?.(reply,at,Math.max(0,Math.min(1,elapsed/duration)),p);
     }});
     if(!this.valid(epoch)||speechEpoch!==this.speechEpoch)return;
     this.offset=0;this.o.paint?.(reply,at,1);
    }
    if(this.valid(epoch)&&speechEpoch===this.speechEpoch){this.lastSpeech=reply.stage.narration;this.state('waiting',reply.complete?'Listening for your final question…':reply.awaitingAnswer===false?'Continuing the explanation. You can ask a question at any time.':'Listening for your answer…');this.followup();}
   }catch(e){if(this.valid(epoch)&&speechEpoch===this.speechEpoch)this.handleError(e);}
  }
  clearFollowup(){this.cancelFollowup?.();this.cancelFollowup=null;}
  followup(){
   this.clearFollowup();if(!this.active||this.userSpeaking||this.exchanging||!this.reply||this.reply.complete)return;
   const epoch=this.epoch,revision=this.reply.revision;
   // A check leaves a brief speaking opportunity. Silence never ends the class.
   this.cancelFollowup=this.schedule(()=>{this.cancelFollowup=null;if(this.valid(epoch)&&this.reply.revision===revision&&!this.userSpeaking&&this.phase==='waiting')return this.advance();},this.reply.awaitingAnswer===false?0:5000);
  }
  async advance(){
   if(!this.active||this.userSpeaking||this.exchanging||!this.reply||this.reply.complete)return;
   await this.exchange({action:'continue',reason:this.reply.awaitingAnswer===false?'teaching':'silence',id:this.reply.id,revision:this.reply.revision,requestId:global.crypto.randomUUID()});
  }
  started(){
   if(!this.active||!this.reply||this.phase==='starting')return;
   this.clearFollowup();this.userSpeaking=true;this.position={heardDuringRevision:this.reply.revision,deliveredAction:this.action,deliveredSeconds:this.offset};
   if(this.phase==='speaking'){this.interrupted=true;++this.speechEpoch;this.prefetch?.abort();this.o.stopSpeech();}this.state('listening','Listening…');
  }
  discarded(error){
   if(!this.active)return;this.userSpeaking=false;
   if([401,403,429].includes(error?.status)||/NotReadableError|NotAllowedError|NotFoundError/.test(error?.name||'')){this.fail(error);return;}
   if(this.exchanging)return;
   this.state('waiting','I could not hear that clearly. Please say it again.');if(this.interrupted)this.present();else this.followup();
  }
  async heard(text,{typed=false,position}={}){
   if(!this.active||!this.reply||this.phase==='starting')return;
   this.clearFollowup();this.userSpeaking=false;
   text=String(text||'').trim();
   if(!text||(!typed&&global.SciMentraStudentInteraction.isEcho(text,this.lastSpeech))){if(!this.exchanging){if(this.interrupted){this.interrupted=false;await this.present();}else{this.state('waiting','Listening for your answer…');this.followup();}}return;}
   let delivered=position||this.position||{heardDuringRevision:this.reply.revision,deliveredAction:this.action,deliveredSeconds:this.offset};this.position=null;
   if(this.exchanging){this.queued.push({text,position:delivered});this.queued=this.queued.slice(-3);return;}
   if(this.queued.length){const earlier=this.queued.splice(0);text=[...earlier.map(q=>q.text),text].join(' ').slice(0,1500);delivered=earlier[0].position;}
   const epoch=this.epoch;
   try{
    if(this.pending){this.exchanging=true;const saved=await this.o.request('live',{action:'status',id:this.reply.id,requestId:this.pending.requestId},this.abort.signal);if(!this.valid(epoch))return;this.exchanging=false;this.pending=null;if(saved.found)this.accept(saved.reply);}
    await this.exchange({action:'reply',id:this.reply.id,revision:this.reply.revision,requestId:global.crypto.randomUUID(),heard:text,interrupted:this.interrupted||this.phase==='speaking'||delivered.heardDuringRevision!==this.reply.revision,...delivered});
   }catch(e){if(this.valid(epoch))this.handleError(e);}
  }
  async exchange(payload){
   const epoch=this.epoch;++this.speechEpoch;this.clearFollowup();this.prefetch?.abort();this.o.stopSpeech();this.state('thinking',payload.action==='continue'?'Continuing the explanation…':'Thinking about your question…');this.o.heard?.(payload.heard||'');
   this.pending=payload;this.exchanging=true;
   try{
    let reply;
    try{reply=await this.o.request('live',payload,this.abort.signal);}
    catch(error){
     if(!this.valid(epoch))return;
     if(error?.status&&error.status<500){this.pending=null;throw error;}
     // Checking a saved receipt cannot repeat a billable model request.
     const saved=await this.o.request('live',{action:'status',id:payload.id,requestId:payload.requestId},this.abort.signal);if(!saved.found){this.pending=null;throw error;}reply=saved.reply;
    }
    if(!this.valid(epoch))return;this.pending=null;this.exchanging=false;this.accept(reply);
    if(this.userSpeaking){this.state('listening','Listening…');return;}
    if(this.queued.length){const queue=this.queued.splice(0);this.state('waiting','Listening…');await this.heard(queue.map(q=>q.text).join(' ').slice(0,1500),{typed:true,position:queue[0].position});return;}
    await this.present(epoch);
   }catch(e){if(this.valid(epoch))this.handleError(e);}
   finally{if(epoch===this.epoch)this.exchanging=false;}
  }
  handleError(error){
   if(this.reply&&(!error?.status||error.status>=500)&&!/NotAllowedError|NotFoundError|NotReadableError/.test(error?.name||'')){
    this.clearFollowup();this.exchanging=false;this.userSpeaking=false;this.interrupted=true;this.o.error?.(error);this.state('waiting','The tutor is still listening. Please repeat your question.');return;
   }
   this.fail(error);
  }
  fail(error){this.pause();this.o.error?.(error);this.state('paused',error?.message||'The tutor could not respond. Resume to continue.');}
  pause(){this.active=false;++this.epoch;++this.speechEpoch;this.clearFollowup();this.userSpeaking=false;this.exchanging=false;this.queued=[];this.abort?.abort();this.prefetch?.abort();this.mic.stop();this.o.stopSpeech();this.state('paused','Class paused. Resume when you are ready.');}
  destroy(){this.pause();this.reply=null;this.pending=null;this.notes=[];}
 }
 function retained(previous,stage){
  if(!previous)return [];const out=[],old=previous.board.split('\n');
  stage.board.split('\n').forEach((line,i)=>{if(line&&line===old[i])out.push('l:'+i);});
  stage.diagram.forEach((shape,i)=>{if(JSON.stringify(shape)===JSON.stringify(previous.diagram[i]))out.push('d:'+i);});return out;
 }
 global.SciMentraLiveTutor=Object.freeze({Controller,targets,retained});
})(typeof window==='undefined'?globalThis:window);
