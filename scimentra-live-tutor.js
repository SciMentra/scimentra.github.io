/* Conversation controls each teaching step; no prepared lesson or timeline. */
(function(global){
 'use strict';
 const targets=a=>[...a.diagram.map(i=>'d:'+i),...a.lines.map(i=>'l:'+i)];
 class Controller{
  constructor(o){
   this.o=o;this.mic=o.mic||new global.SciMentraStudentInteraction.Mic(o.request);
   this.active=false;this.phase='idle';this.reply=null;this.pending=null;this.action=0;this.offset=0;this.epoch=0;this.speechEpoch=0;this.interrupted=false;this.lastSpeech='';this.startID=global.crypto.randomUUID();this.notes=[];
  }
  state(phase,message){this.phase=phase;this.o.status(message);this.o.change?.(this.active,phase);}
  valid(epoch){return this.active&&epoch===this.epoch;}
  async start(scope,name,{voice=true}={}){
   if(this.active)return;this.active=true;this.voice=voice;const epoch=++this.epoch;this.abort=new AbortController();this.state('starting','Starting your live class…');
   try{
    await this.o.unlock?.();if(!this.valid(epoch))return;
    if(voice)await this.mic.start({accept:()=>this.active&&['speaking','waiting','listening'].includes(this.phase),onStart:()=>this.started(),onText:t=>this.heard(t),onDiscard:e=>this.discarded(e),onError:e=>this.discarded(e)});
    if(!this.valid(epoch))return;
    if(this.pending&&this.reply){
     const saved=await this.o.request('live',{action:'status',id:this.reply.id,requestId:this.pending.requestId},this.abort.signal);
     if(!this.valid(epoch))return;this.pending=null;this.accept(saved.reply);if(!saved.found)this.o.notice?.('Your last answer was not saved. Please say it again.');
    }else if(!this.reply){
     const reply=await this.o.request('live',{...scope,action:'start',name,requestId:this.startID},this.abort.signal);
     if(!this.valid(epoch))return;this.accept(reply);
    }
    await this.present(epoch);
   }catch(e){if(this.valid(epoch))this.fail(e);}
  }
  accept(reply){
   if(!reply?.live||!reply.stage?.actions?.length)throw Error('Refresh the page to load live teaching.');
   this.reply=reply;this.action=0;this.offset=0;this.interrupted=false;
   if(!this.notes.some(x=>x.revision===reply.revision))this.notes.push({revision:reply.revision,stage:reply.stage});this.o.begin?.(reply);
  }
  async present(epoch=this.epoch){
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
    if(this.valid(epoch)&&speechEpoch===this.speechEpoch){this.lastSpeech=reply.stage.narration;this.state('waiting',reply.complete?'Listening for your final question…':'Listening for your answer…');}
   }catch(e){if(this.valid(epoch)&&speechEpoch===this.speechEpoch)this.fail(e);}
  }
  started(){
   if(!this.active||!['speaking','waiting','listening'].includes(this.phase))return;
   if(this.phase==='speaking'){this.interrupted=true;++this.speechEpoch;this.prefetch?.abort();this.o.stopSpeech();}this.state('listening','Listening…');
  }
  discarded(error){
   if(!this.active)return;if(error?.status===429){this.fail(error);return;}
   this.state('waiting','I could not hear that clearly. Please say it again.');if(this.interrupted)this.present();
  }
  async heard(text,{typed=false}={}){
   if(!this.active||!this.reply||['starting','thinking'].includes(this.phase))return;
   text=String(text||'').trim();
   if(!text||(!typed&&global.SciMentraStudentInteraction.isEcho(text,this.lastSpeech))){if(this.interrupted){this.interrupted=false;await this.present();}else this.state('waiting','Listening for your answer…');return;}
   const epoch=this.epoch,interrupted=this.interrupted||this.phase==='speaking';++this.speechEpoch;this.prefetch?.abort();this.o.stopSpeech();this.state('thinking','Thinking about your answer…');this.o.heard?.(text);
   const payload=this.pending={action:'reply',id:this.reply.id,revision:this.reply.revision,requestId:global.crypto.randomUUID(),heard:text,interrupted,deliveredAction:this.action};
   try{
    let reply;
    try{reply=await this.o.request('live',payload,this.abort.signal);}
    catch(error){
     if(!this.valid(epoch))return;
     if(error?.status&&error.status<500){this.pending=null;throw error;}
     // Checking a saved receipt cannot repeat a billable model request.
     const saved=await this.o.request('live',{action:'status',id:payload.id,requestId:payload.requestId},this.abort.signal);if(!saved.found)throw error;reply=saved.reply;
    }
    if(!this.valid(epoch))return;this.pending=null;this.accept(reply);await this.present(epoch);
   }catch(e){if(this.valid(epoch))this.fail(e);}
  }
  fail(error){this.pause();this.o.error?.(error);this.state('paused',error?.message||'The tutor could not respond. Resume to continue.');}
  pause(){this.active=false;++this.epoch;++this.speechEpoch;this.abort?.abort();this.prefetch?.abort();this.mic.stop();this.o.stopSpeech();this.state('paused','Class paused. Resume when you are ready.');}
  destroy(){this.pause();this.reply=null;this.pending=null;this.notes=[];}
 }
 function retained(previous,stage){
  if(!previous)return [];const out=[],old=previous.board.split('\n');
  stage.board.split('\n').forEach((line,i)=>{if(line&&line===old[i])out.push('l:'+i);});
  stage.diagram.forEach((shape,i)=>{if(JSON.stringify(shape)===JSON.stringify(previous.diagram[i]))out.push('d:'+i);});return out;
 }
 global.SciMentraLiveTutor=Object.freeze({Controller,targets,retained});
})(typeof window==='undefined'?globalThis:window);
