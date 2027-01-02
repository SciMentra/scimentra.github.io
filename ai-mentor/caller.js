'use strict';
const $=id=>document.getElementById(id), el=(tag,css,text)=>{const x=document.createElement(tag);if(css)x.className=css;if(text!==undefined)x.textContent=text;return x};
const safeError=e=>e instanceof Error?e.message:'Something went wrong.';
// Anonymous browser-local indicator only: not an account, tracking ID or proof of identity.
const VISIT_HINT='ariv-previous-voice-session';
function isReturningBrowser(){try{return localStorage.getItem(VISIT_HINT)==='1'}catch{return false}}
function rememberVoiceVisit(){try{localStorage.setItem(VISIT_HINT,'1')}catch{}}
function greetingInstruction(returning){
 return returning
  ? 'Open with: Welcome back! I’m Ariv, your SciMentra AI Mentor. Are you following up on a previous enquiry, or is there something new I can help you with? You can speak in the language you’re comfortable with. Do not imply that you know the caller’s identity, earlier conversation details, or enquiry status. Do not use a title in the greeting.'
  : 'Open with a friendly greeting: Hi! I’m Ariv, your SciMentra AI Mentor. How can I help you today? You can speak in the language you’re comfortable with. Do not use a title in the opening greeting or ask how to address me. Do not assume my role.';
}

let state={publicMode:false,owner:false,sessionId:null,sessionKey:null,returningBrowser:false,wakeLock:null,wakePending:false,serverKeyConfigured:false,ws:null,audio:null,stream:null,source:null,mic:null,gain:null,playback:new Set(),endAt:0,startedAt:0,limitSeconds:3600,muted:false,session:0,active:false,connecting:false,timer:null,ready:false,msgChain:Promise.resolve(),currentUser:null,currentBot:null,queuedUntil:0};
const status=(id,txt,error=false)=>{$(id).textContent=txt;$(id).classList.toggle('error',error)};
async function api(path,body){let opt={cache:'no-store'};if(body!==undefined){opt.method='POST';opt.headers={'Content-Type':'text/plain;charset=UTF-8'};opt.body=JSON.stringify(body)}opt.credentials='omit';const r=await fetch('https://scimentra-mitra-reception-pilot.messiahsastry20.chatgpt.site'+path,opt);const j=await r.json().catch(()=>({error:'The private site did not return a response.'}));if(!r.ok)throw Object.assign(Error(j.error||'Unable to complete request.'),{status:r.status});return j}
// First visits are open. Returning visits require a verified platform passkey.
let deviceGateOpen=false,deviceBusy=false,deviceId=null,deviceRegistered=false,devicePending=null;
const DEVICE_INDEX='ariv-device-access-v1';
function deviceRecord(){
 try{const x=JSON.parse(localStorage.getItem(DEVICE_INDEX)||'null');return x&&/^[A-Za-z0-9_-]{43}$/.test(x.id)?x:null}catch{return null}
}
function newDeviceRecord(){
 const id=historyB64(crypto.getRandomValues(new Uint8Array(32)));
 localStorage.setItem(DEVICE_INDEX,JSON.stringify({id}));
 if(deviceRecord()?.id!==id)throw Error('Browser storage is unavailable.');
 return {id};
}
function gateScreen(message,button,showAction=true){
 document.body.classList.remove('ariv-boot');document.body.classList.add('ariv-locked');
 $('deviceGate').hidden=false;$('deviceGateText').textContent=message;
 $('deviceGateButton').textContent=button||'Verify with screen lock';$('deviceGateButton').hidden=!showAction;
}
function openDeviceGate(){
 deviceGateOpen=true;document.body.classList.remove('ariv-boot','ariv-locked');
 $('deviceGate').hidden=true;if($('deviceSetupCard'))$('deviceSetupCard').hidden=deviceRegistered;
 ui();maybeOfferInstall();
}
async function deviceOperation(register,automatic=false){
 if(deviceBusy||!deviceId)return;
 deviceBusy=true;const button=$('deviceGateButton'),setup=$('deviceSetupButton');
 button.disabled=true;setup.disabled=true;
 const feedback=deviceGateOpen?$('deviceSetupText'):$('deviceGateText');
 feedback.textContent=register?'Setting up screen lock…':'Waiting for your phone’s screen lock…';
 try{
  // Keep a fresh challenge for the one-tap fallback. This lets the native
  // prompt start directly inside the user's click, even on stricter browsers.
  const cached=!register&&devicePending&&devicePending.id===deviceId&&devicePending.until>Date.now()?devicePending.start:null;
  const start=cached||await api('/api/device-access',{action:register?'register-start':'auth-start',deviceId});
  if(!register&&!cached)devicePending={id:deviceId,start,until:Date.now()+60000};
  const options=historyOptions(start.options,register);
  const credential=register?await navigator.credentials.create({publicKey:options}):await navigator.credentials.get({publicKey:options});
  if(!credential)throw Error('Verification cancelled.');
  devicePending=null;
  const result=await api('/api/device-access',{action:register?'register-finish':'auth-finish',deviceId,challengeId:start.challengeId,response:historyCredential(credential)});
  if(!result.verified)throw Error('Verification was not completed.');
  deviceRegistered=true;
  if(!deviceGateOpen)openDeviceGate();
  else {$('deviceSetupCard').hidden=true;$('deviceSetupText').textContent='Screen lock is set up for your next visit.';}
 }catch(e){
  const msg=e?.name==='NotAllowedError'?'Screen-lock verification was cancelled or unavailable. Tap to try again in Chrome or Safari.':'Screen-lock verification could not be completed. Check that your phone has a screen lock, then try again in Chrome or Safari.';
  if(!deviceGateOpen){
   // A browser may require a user gesture to show its native passkey prompt.
   // Never unlock on cancellation or an unavailable authenticator.
   gateScreen(automatic?'Tap to show your phone’s screen-lock prompt.':msg,register?'Set up screen lock':'Verify with screen lock');
  }else feedback.textContent=msg;
 }finally{deviceBusy=false;button.disabled=false;setup.disabled=false;}
}
async function initDeviceGate(){
 const old=deviceRecord();let returning=!!old;
 try{if(!old&&isReturningBrowser())returning=true;deviceId=(old||newDeviceRecord()).id;}
 catch{gateScreen('Browser storage is needed to remember this device. Open Ariv in Chrome or Safari with site storage enabled.','Try again');$('deviceGateButton').onclick=()=>location.reload();return;}
 $('deviceGateButton').onclick=()=>deviceOperation(!deviceRegistered);
 $('deviceSetupButton').onclick=()=>deviceOperation(true);
 const supported=historySupported();
 if(typeof restoreToolConversation==='function'&&await restoreToolConversation())return;
 if(!returning){
  openDeviceGate();$('deviceSetupCard').hidden=!supported;
  if(!supported)$('deviceSetupText').textContent='Screen lock is not available in this browser.';
  return;
 }
 gateScreen('Checking screen lock…',null,false);$('deviceGateButton').disabled=true;
 if(!supported){gateScreen('Screen lock is not supported in this browser. Open Ariv in Chrome or Safari on a device with a screen lock.','Try again');$('deviceGateButton').disabled=false;$('deviceGateButton').onclick=()=>location.reload();return;}
 try{
  const r=await api('/api/device-access',{action:'status',deviceId});deviceRegistered=r.registered===true;
  $('deviceGateButton').disabled=false;
  if(deviceRegistered){
   gateScreen('Waiting for your phone’s screen lock…',null,false);
   await deviceOperation(false,true);
  }else gateScreen('Set up your phone’s screen lock to open Ariv on this browser.','Set up screen lock');
 }catch{gateScreen('Screen-lock service is unavailable. Check your connection and try again.','Try again');$('deviceGateButton').disabled=false;$('deviceGateButton').onclick=initDeviceGate;}
}
// Lock an idle app when it is reopened from the background. Do not interrupt a
// live voice call or the operating system's own passkey dialog.
let deviceResumeLocked=false;
function lockDeviceGate(){
 if(!state.publicMode||!deviceGateOpen||state.active||state.connecting||(state.resumeAuthorized&&state.pendingReturn&&typeof readToolReturn==='function'&&readToolReturn()))return;
 deviceGateOpen=false;deviceResumeLocked=true;devicePending=null;clearHistoryDetails();
 for(const id of ['installConfirmDialog','micPermissionDialog','brochureDialog','sampleDialog']){const d=$(id);if(d?.open)d.close();}
 gateScreen('Checking screen lock…',null,false);
}
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){if(!deviceBusy&&!state.active&&!state.connecting)lockDeviceGate();}
 else if(deviceResumeLocked&&!deviceBusy){deviceResumeLocked=false;initDeviceGate();}
});
window.addEventListener('pagehide',()=>{if(!deviceBusy)lockDeviceGate();});
window.addEventListener('pageshow',e=>{if(e.persisted&&deviceResumeLocked&&!deviceBusy){deviceResumeLocked=false;initDeviceGate();}});
const HISTORY_INDEX='ariv-secure-enquiry-references-v1';
let historyReady=false,historyTicket=null,historyClearTimer=null;
const historySupported=()=>!!(window.isSecureContext&&window.PublicKeyCredential&&navigator.credentials?.create&&navigator.credentials?.get&&typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable==='function');
function historyRows(){try{const rows=JSON.parse(localStorage.getItem(HISTORY_INDEX)||'[]');return Array.isArray(rows)?rows.filter(x=>/^[a-zA-Z0-9_-]{43}$/.test(x?.id)&&/^SM-[A-F0-9]{8}$/.test(x?.reference)).slice(-30):[]}catch{return []}}
function rememberLinked(x){try{const rows=historyRows().filter(r=>r.id!==x.id);rows.push({id:x.id,reference:x.reference});localStorage.setItem(HISTORY_INDEX,JSON.stringify(rows.slice(-30)));return historyRows().some(r=>r.id===x.id)}catch{return false}}
const historyBytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const historyB64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
function historyOptions(o,create){
 const options={...o,challenge:historyBytes(o.challenge)};
 if(create)options.user={...o.user,id:historyBytes(o.user.id)};
 for(const k of ['allowCredentials','excludeCredentials'])if(o[k])options[k]=o[k].map(x=>({...x,id:historyBytes(x.id)}));
 return options;
}
function historyCredential(c){
 if(typeof c.toJSON==='function')return c.toJSON();
 const r=c.response,json={id:c.id,rawId:historyB64(c.rawId),type:c.type,clientExtensionResults:c.getClientExtensionResults(),authenticatorAttachment:c.authenticatorAttachment,response:{clientDataJSON:historyB64(r.clientDataJSON)}};
 for(const k of ['attestationObject','authenticatorData','signature','userHandle'])if(r[k])json.response[k]=historyB64(r[k]);
 if(typeof r.getTransports==='function')json.response.transports=r.getTransports();
 return json;
}
function clearHistoryDetails(){const out=$('historyOutput');if(out)out.replaceChildren();clearTimeout(historyClearTimer)}
function updateHistorySelect(){
 const select=$('historySelect');if(!select)return;const rows=historyRows();
 select.replaceChildren(...rows.map(r=>{const op=document.createElement('option');op.value=r.id;op.textContent=r.reference;return op}));$('historyUnlock').disabled=!rows.length;
}
function offerHistoryLink(link){
 if(!historyReady||!link?.ticket||!link?.id)return false;
 historyTicket=link;$('historyEnroll').hidden=false;$('historyNotice').textContent='Optional: use your device screen lock to access this enquiry when you return.';return true;
}
function historyNotice(text){$('historyNotice').textContent=text}
async function enrollHistory(){
 const ticket=historyTicket;if(!ticket||!historyReady)return;
 $('historyEnroll').disabled=true;try{
  const a=await api('/api/enquiry-history',{action:'register-start',id:ticket.id,ticket:ticket.ticket});
  const credential=await navigator.credentials.create({publicKey:historyOptions(a.options,true)});
  if(!credential)throw Error('Verification cancelled.');
  const linked=await api('/api/enquiry-history',{action:'register-finish',id:ticket.id,ticket:ticket.ticket,challengeId:a.challengeId,response:historyCredential(credential)});
  if(!linked.linked||!rememberLinked(linked))throw Error('Secure access could not be saved in this browser.');
  historyTicket=null;$('historyEnroll').hidden=true;updateHistorySelect();historyNotice('Secure access enabled for this enquiry. Use Previous enquiries when you return.');
 }catch{historyNotice('Secure access was not enabled. You can continue talking to Ariv.')}
 finally{$('historyEnroll').disabled=false}
}
async function unlockHistory(){
 clearHistoryDetails();const id=$('historySelect').value;if(!historyReady||!id)return;
 $('historyUnlock').disabled=true;
 try{
  const a=await api('/api/enquiry-history',{action:'auth-start',id});
  const credential=await navigator.credentials.get({publicKey:historyOptions(a.options,false)});
  if(!credential)throw Error('Verification cancelled.');
  const result=await api('/api/enquiry-history',{action:'auth-finish',id,challengeId:a.challengeId,response:historyCredential(credential)});
  if(!result.enquiry)throw Error('No enquiry returned.');
  const e=result.enquiry,out=$('historyOutput');
  for(const [label,value] of [['Reference',e.id],['School',e.school],['Enquiry',e.question],['Phone',e.phone],['Recorded',e.created_at?.slice(0,10)]])if(value){const p=el('p','');p.append(el('strong','',label+': '),document.createTextNode(value));out.append(p)}
  historyNotice('Verified. These details are visible here only, not spoken by Ariv.');historyClearTimer=setTimeout(clearHistoryDetails,120000);
 }catch{historyNotice('Could not verify secure access. No previous details were disclosed.')}
 finally{updateHistorySelect()}
}
async function initHistory(){
 if(!historySupported())return;
 try{historyReady=await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()}catch{return}
 if(!historyReady)return;
 const card=el('section','teaching-card');card.id='historyCard';card.setAttribute('aria-label','Secure previous enquiries');
 const head=el('strong','','Previous enquiries'),notice=el('p','fine','Normal calls are open. Only enquiries linked with your device screen lock can be reopened.');notice.id='historyNotice';notice.setAttribute('aria-live','polite');
 const enroll=el('button','btn','Enable secure access');enroll.id='historyEnroll';enroll.hidden=true;enroll.onclick=enrollHistory;
 const select=el('select','');select.id='historySelect';select.setAttribute('aria-label','Select linked enquiry');
 const unlock=el('button','outline','Verify with screen lock');unlock.id='historyUnlock';unlock.onclick=unlockHistory;
 const controls=el('div','controls');controls.append(select,unlock);const out=el('div','');out.id='historyOutput';out.setAttribute('aria-live','polite');
 card.append(head,notice,enroll,controls,out);$('privacyNotice').after(card);updateHistorySelect();
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clearHistoryDetails()});window.addEventListener('pagehide',clearHistoryDetails);
}

// Format-specific, local tool demonstration. All generated content is rendered as text nodes.
function hideTeachingCard(){
 clearTeamTour();closeSample();
 const c=$('teachingCard');if(c)c.hidden=true;
 const list=$('teachingPoints');if(list)list.replaceChildren?.();
 const dialog=$('brochureDialog');if(dialog?.open)dialog.close();
}
function demoPart(line){const at=line.indexOf('|');return at<0?['',line.trim()]:[line.slice(0,at).trim(),line.slice(at+1).trim()]}
function renderDemo(card,list){
 const entries=card.points.slice(0,8).map(p=>demoPart(String(p)));
 const format=card.format||'legacy';
 list.className='demo-surface demo-'+format;
 if(format==='legacy'){list.replaceChildren(...card.points.slice(0,4).map(p=>el('li','',String(p))));return}
 const row=(tag,cls,title,body)=>{const n=el(tag,cls);if(title)n.append(el('strong','demo-label',title));n.append(el('div','demo-content',body));return n};
 if(format==='mindmap'){
  const centre=el('div','map-centre',card.subtopic||card.chapter);
  const branches=el('div','map-branches');
  entries.forEach(([label,body],i)=>{const branch=el('li','map-branch map-colour-'+(i%6));branch.append(el('strong','map-heading',label||body));if(label)body.split(';').filter(Boolean).forEach(x=>branch.append(el('span','map-leaf',x.trim())));branches.append(branch)});
  list.replaceChildren(centre,branches);return;
 }
 if(format==='board'){
  const board=el('li','board-sample');board.append(el('div','board-title',card.subtopic||card.chapter));
  entries.forEach(([label,body],i)=>board.append(row('div','board-step',label||'Step '+(i+1),body)));
  list.replaceChildren(board);return;
 }
 if(['slides','animation','lesson','flashcards'].includes(format)){
  let index=0,flipped=false;const stage=el('li','demo-stage'),frame=el('div','demo-frame'),nav=el('div','demo-nav'),prev=el('button','demo-btn','Previous'),next=el('button','demo-btn','Next'),count=el('span','demo-counter'),flip=el('button','demo-btn demo-flip','Flip card');
  prev.type=next.type=flip.type='button';
  const paint=()=>{const [label,body]=entries[index];frame.replaceChildren();if(format==='flashcards'){frame.append(el('span','demo-kicker',flipped?'Answer':'Question'),el('strong','flash-face',flipped?body:label||body));flip.textContent=flipped?'Show question':'Flip card';}else{frame.append(el('span','demo-kicker',format==='slides'?'Slide preview':format==='animation'?'Animation stage':'Lesson step'),el('strong','demo-frame-title',label||'Step '+(index+1)),el('div','demo-frame-content',body));}count.textContent=(index+1)+' / '+entries.length;prev.disabled=index===0;next.disabled=index===entries.length-1;};
  prev.onclick=()=>{if(index>0){index--;flipped=false;paint()}};next.onclick=()=>{if(index<entries.length-1){index++;flipped=false;paint()}};flip.onclick=()=>{flipped=!flipped;paint()};
  nav.append(prev,count,next);stage.append(frame);if(format==='flashcards')stage.append(flip);stage.append(nav);list.replaceChildren(stage);paint();return;
 }
 if(format==='quiz'||format==='challenge'){
  const panel=el('li','quiz-sample');panel.append(el('span','demo-kicker',format==='challenge'?'Stage 1 · Concepts':'Sample quiz'));
  entries.forEach(([label,body],i)=>{const q=el('div','quiz-question');q.append(el('strong','demo-label',label||'Question '+(i+1)));const choices=body.split(';').filter(Boolean);if(choices.length>1){const opts=el('div','quiz-options');choices.forEach((choice,j)=>{const b=el('button','quiz-option',String.fromCharCode(65+j)+'. '+choice.trim());b.type='button';b.onclick=()=>{for(const other of opts.children){other.className='quiz-option';other.setAttribute('aria-pressed','false')}b.className='quiz-option selected';b.setAttribute('aria-pressed','true');feedback.textContent='Selected. Ask Ariv to discuss your attempt.'};b.setAttribute('aria-pressed','false');opts.append(b)});q.append(opts);const feedback=el('div','demo-counter','Choose an option to try.');q.append(feedback)}else q.append(el('div','demo-content',body));panel.append(q)});list.replaceChildren(panel);return;
 }
 const panels=entries.map(([label,body],i)=>row('li','demo-block panel-'+(i%4),label||('Example '+(i+1)),body));
 list.replaceChildren(...panels);
}
// Paper previews keep gestures inside the image instead of zooming the whole Ariv page.
function createPaperZoom(viewport,picture,win=window){
 if(!viewport?.addEventListener||!picture?.addEventListener)return {reset(){}};
 const points=new Map(),listeners=[];let scale=1,x=0,y=0,width=0,height=0,baseWidth=0,baseHeight=0,gesture=null;
 const listen=(target,type,handler,options)=>{target.addEventListener(type,handler,options);listeners.push(()=>target.removeEventListener(type,handler,options));};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const point=e=>{const r=viewport.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
 function draw(){
  const w=baseWidth*scale,h=baseHeight*scale;
  x=w<=width?(width-w)/2:clamp(x,width-w,0);y=h<=height?(height-h)/2:clamp(y,height-h,0);
  picture.style.width=baseWidth+'px';picture.style.height=baseHeight+'px';picture.style.transform='translate('+x+'px,'+y+'px) scale('+scale+')';
  viewport.classList.toggle('is-zoomed',scale>1);viewport.setAttribute('aria-label','Paper preview, '+Math.round(scale*100)+'% zoom. Pinch to zoom and drag to move. Keyboard: plus, minus, zero and arrow keys.');
 }
 function reset(){
  for(const id of points.keys())try{viewport.releasePointerCapture?.(id);}catch{}
  points.clear();gesture=null;scale=1;
  const r=viewport.getBoundingClientRect();width=viewport.clientWidth||r.width;height=viewport.clientHeight||r.height;
  const iw=picture.naturalWidth||picture.width||1,ih=picture.naturalHeight||picture.height||1,fit=Math.min(width/iw,height/ih);
  baseWidth=iw*fit;baseHeight=ih*fit;x=(width-baseWidth)/2;y=(height-baseHeight)/2;draw();
 }
 function zoom(value,anchor={x:width/2,y:height/2}){
  if(!baseWidth||!baseHeight)reset();if(!baseWidth||!baseHeight)return;
  const next=clamp(value,1,6),ax=(anchor.x-x)/scale,ay=(anchor.y-y)/scale;
  x=anchor.x-ax*next;y=anchor.y-ay*next;scale=next;draw();
 }
 function rebase(){
  const p=[...points.values()];
  if(p.length>=2){const a=p[0],b=p[1],mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};gesture={kind:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),scale,anchorX:(mid.x-x)/scale,anchorY:(mid.y-y)/scale};}
  else if(p.length===1)gesture={kind:'drag',start:p[0],x,y};else gesture=null;
 }
 function move(){
  const p=[...points.values()];if(!gesture)return false;
  if(p.length>=2&&gesture.kind==='pinch'){
   const a=p[0],b=p[1],next=clamp(gesture.scale*Math.hypot(a.x-b.x,a.y-b.y)/gesture.distance,1,6);
   x=(a.x+b.x)/2-gesture.anchorX*next;y=(a.y+b.y)/2-gesture.anchorY*next;scale=next;draw();return true;
  }
  if(p.length===1&&gesture.kind==='drag'&&scale>1){x=gesture.x+p[0].x-gesture.start.x;y=gesture.y+p[0].y-gesture.start.y;draw();return true;}return false;
 }
 const handled=e=>{if(e.cancelable)e.preventDefault();e.stopPropagation();};
 if(win.PointerEvent){
  listen(viewport,'pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;points.set(e.pointerId,point(e));rebase();if(scale>1||points.size>=2){for(const id of points.keys())try{viewport.setPointerCapture?.(id);}catch{}handled(e);}},{passive:false});
  listen(viewport,'pointermove',e=>{if(!points.has(e.pointerId))return;points.set(e.pointerId,point(e));if(move())handled(e);},{passive:false});
  const end=e=>{if(!points.has(e.pointerId))return;points.delete(e.pointerId);rebase();try{viewport.releasePointerCapture?.(e.pointerId);}catch{}if(scale>1)handled(e);};
  for(const type of ['pointerup','pointercancel','lostpointercapture'])listen(viewport,type,end,{passive:false});
 }else{
  const sync=e=>{points.clear();for(const t of Array.from(e.touches||[]))points.set(t.identifier,point(t));};
  listen(viewport,'touchstart',e=>{sync(e);rebase();if(points.size>=2||scale>1)handled(e);},{passive:false});
  listen(viewport,'touchmove',e=>{sync(e);if(move())handled(e);},{passive:false});
  for(const type of ['touchend','touchcancel'])listen(viewport,type,e=>{sync(e);rebase();if(scale>1)handled(e);},{passive:false});
 }
 listen(viewport,'dblclick',e=>{zoom(scale>1?1:2.5,point(e));handled(e);});
 listen(viewport,'wheel',e=>{if(e.ctrlKey||e.metaKey){zoom(scale*Math.exp(-e.deltaY*.008),point(e));handled(e);}else if(scale>1){x-=e.deltaX;y-=e.deltaY;draw();handled(e);}},{passive:false});
 listen(viewport,'keydown',e=>{
  if(e.key==='+'||e.key==='=')zoom(scale+.5);else if(e.key==='-')zoom(scale-.5);else if(e.key==='0')reset();
  else if(scale>1&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){x+=e.key==='ArrowLeft'?48:e.key==='ArrowRight'?-48:0;y+=e.key==='ArrowUp'?48:e.key==='ArrowDown'?-48:0;draw();}else return;handled(e);
 });
 listen(picture,'load',reset);listen(win,'resize',reset);
 const observer=win.ResizeObserver?new win.ResizeObserver(reset):null;observer?.observe(viewport);
 picture.draggable=false;viewport.tabIndex=0;reset();
 return {reset,getState:()=>({scale,x,y,width,height,baseWidth,baseHeight}),destroy(){for(const remove of listeners)remove();observer?.disconnect();points.clear();}};
}
let brochureZoom=null;
function openBrochureImage(src,alt,fallback){
 const dialog=$('brochureDialog'),picture=$('brochureFullImage');picture.alt=alt;picture.onerror=fallback?()=>{picture.onerror=null;picture.src=fallback;}:null;picture.src=src;
 if(!dialog.open)dialog.showModal();
 if(!brochureZoom)brochureZoom=createPaperZoom($('brochureZoomViewport'),picture);
 brochureZoom.reset();
}
const REAL_TOOL_EXAMPLE_ROOT='https://scimentra.github.io/assets/tool-examples/';
function showSampleAssessment(card,imageData){
 if(!state.publicMode||!state.active||!card||!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(imageData||''))return false;
 const root=$('teachingCard');if(!root)return false;
 clearTeamTour();closeSample();
 const dialog=$('brochureDialog');if(dialog?.open)dialog.close();
 $('teachingContext').textContent='Class '+card.classNumber+' · '+card.subject;
 $('teachingTitle').textContent=card.chapter;
 $('teachingTopic').textContent='';$('teachingTopic').hidden=true;
 const list=$('teachingPoints');list.className='demo-surface brochure-surface';
 const wrapper=el('li','tool-example'),img=el('img','tool-example-image');
 img.alt='IIT-NEET Foundation Sample Chapter Assessment — '+card.chapter;img.decoding='async';img.src=imageData;
 const open=el('button','demo-btn','Enlarge sample paper');open.type='button';
 function enlarge(){openBrochureImage(imageData,img.alt);}
 open.onclick=img.onclick=enlarge;wrapper.append(img,open);list.replaceChildren(wrapper);
 $('teachingCardLabel').textContent='IIT-NEET Foundation Sample Chapter Assessment';
 $('teachingCardSource').textContent='20 marks · One-page demonstration copy · Tap to enlarge. Official assessment tests are supplied only to school management.';
 root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});return true;
}
function showToolExamples(tool,examples){
 if(window.SciMentraArivTools?.isBrowsing())return false; if(!state.publicMode||!state.active||!Array.isArray(examples)||!examples.length)return false;
 const valid=examples.slice(0,2).filter(e=>e&&/^[a-z0-9-]+-\d{2}\.webp$/.test(e.file)&&typeof e.caption==='string'&&typeof e.type==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(e.imageData||''));
 if(!valid.length)return false;
 const root=$('teachingCard');if(!root)return false;
 clearTeamTour();closeSample();
 const dialog=$('brochureDialog');if(dialog?.open)dialog.close();
 $('teachingContext').textContent='SciMentra · Approved saved examples';
 $('teachingTitle').textContent=tool;
 $('teachingTopic').textContent='';$('teachingTopic').hidden=true;
 const list=$('teachingPoints');list.className='demo-surface brochure-surface';
 const gallery=el('li','tool-example-gallery');
 for(const e of valid){
  const card=el('div','tool-example'),img=el('img','tool-example-image');const full=REAL_TOOL_EXAMPLE_ROOT+e.file;
  img.alt=e.caption;img.decoding='async';img.src=e.animated?full:e.imageData;
  img.onerror=()=>{img.onerror=null;img.src=e.imageData;};
  const open=el('button','demo-btn','Enlarge example');open.type='button';
  function enlarge(){openBrochureImage(full,e.caption,e.imageData);}
  open.onclick=img.onclick=enlarge;
  card.append(img,el('div','tool-example-caption',e.caption),el('span','tool-example-type',e.type),open);gallery.append(card);
 }
 list.replaceChildren(gallery);
 $('teachingCardLabel').textContent='Real SciMentra tool examples';
 $('teachingCardSource').textContent='Approved saved examples · Tap to enlarge · Not a newly generated response.';
 root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});return true;
}
function showTeachingCard(card){
 if(window.SciMentraArivTools?.isBrowsing())return false;
 if(!state.publicMode||!state.active||!card||!Array.isArray(card.points)||!card.points.length)return false;
 const root=$('teachingCard');if(!root)return false;
 clearTeamTour();closeSample();
 $('teachingContext').textContent='Class '+card.classNumber+' · '+card.subject+' · '+card.tool;
 $('teachingTitle').textContent=card.chapter;
 $('teachingTopic').textContent=card.subtopic||'';
 $('teachingTopic').hidden=!card.subtopic;
 renderDemo(card,$('teachingPoints'));
 $('teachingCardLabel').textContent='Live tool demonstration';
 $('teachingCardSource').textContent='Illustrative output preview · SciMentra Foundation chapter · Not a generated file.';
 root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});
 return true;
}
const BROCHURE_BASE='https://scimentra-mitra-reception-pilot.messiahsastry20.chatgpt.site/brochure/';
const BROCHURE_KINDS=new Set(['tools','team','covers','catalogue','messiah','prabhu','raj','surya']);
let teamTour=null;
function clearTeamTour(){if(teamTour){for(const timer of teamTour.timers)clearTimeout(timer);teamTour=null;}}
function stopTeamSpeech(){if(teamTour){teamTour.listening=false;for(const timer of teamTour.timers)clearTimeout(timer);teamTour.timers=[];}}
function chooseTeamPage(index,manual=false){
 const tour=teamTour;if(!tour||!state.active||index<0||index>=tour.cards.length)return false;
 if(manual)stopTeamSpeech();
 tour.index=index;
 const card=tour.cards[index];
 return showBrochurePanel(card,tour.images[card.kind],true);
}
function startTeamTour(group,groupImage,profiles,images,automatic=false){
 // Repeated group requests in the same continuous introduction must not
 // clear the pending individual profiles.
 if(teamTour?.listening&&teamTour.session===state.session)return true;
 clearTeamTour();
 if(!Array.isArray(profiles)||!['prabhu,raj,surya','prabhu,raj,surya,messiah'].includes(profiles.map(p=>p.kind).join(',')))return showBrochurePanel(group,groupImage);
 teamTour={cards:[group,...profiles],images:{team:groupImage,...(images||{})},index:0,listening:true,heard:new Set(),tail:'',timers:[],session:state.session,speechStarted:false,lastScheduledAt:0,explicitMode:false,automatic:automatic===true,stageAudio:false,waitingAfterTool:false,advancePending:false,emptyRetry:false,emptyTimer:null,stageSerial:0};
 return chooseTeamPage(0);
}
const teamNames={
 messiah:/messiah\s*(sastry|shastri|sastri)|mes(s)?iah|మెస్సయ్య|మెసయ్య|मसीहा/iu,
 prabhu:/prabhu|prabhoo|prabou|nireeksh|neeriksh|nireksh|ప్రభు|నిరీక్షణ|प्रभु|निरीक्षण/iu,
 raj:/raj\s*(kishor|kishore)|raaj\s*kishor|rajkishor|రాజ్\s*కిషోర్|రాజ్\s*కిశోర్|राज\s*किशोर/iu,
 surya:/surya\s*teja|soorya\s*teja|suryateja|సూర్య\s*తేజ|सूर्य\s*तेज/iu
};
function queueTeamPage(tour,index,explicit=false){
 if(teamTour!==tour||!tour.listening||tour.heard.has(index))return true;
 // The provider sends transcript and function calls ahead of audible audio.
 // Tie the visual to the AudioContext playback clock, not message-arrival time.
 // Never cap a long backlog: on a slow phone 10+ seconds may already be queued.
 const audio=state.audio, at=audio?Math.max(audio.currentTime,state.queuedUntil||0,tour.lastScheduledAt||0):0;
 tour.heard.add(index);tour.lastScheduledAt=at;
 const apply=()=>{
  if(teamTour!==tour||!state.active||tour.session!==state.session)return;
  const remain=audio?at-audio.currentTime:0;
  if(remain>.025){tour.timers.push(setTimeout(apply,Math.min(250,Math.max(30,remain*1000))));return;}
  // A manual page selection or later explicit card may have superseded this.
  if(index>=tour.index)chooseTeamPage(index);
 };
 apply();return true;
}
// Automatic team presentation is a sequence of individual voice turns.
 // The browser, not the model or a Next button, owns the progression.
function teamStagePrompt(tour){
 const stage=tour.cards[tour.index],last=tour.index===tour.cards.length-1;
 const intro=tour.index===0?'Give a single short welcoming sentence about the SciMentra academic team shown on screen, without mentioning individual names.':('Introduce ONLY '+stage.title+' ('+stage.subtitle+'). Use these approved professional details: '+stage.details.join('; ')+'. Speak two or three natural sentences in the caller’s current language. Do not mention any other person.');
 return 'AUTOMATIC TEAM PRESENTATION — internal browser continuation, not a new caller question. '+intro+' The correct visual is already displayed. Do not call any tools, list future profiles, request a tap, ask a question or wait for a reply. '+(last?'After this last biography, briefly conclude and return to normal conversation.':'Finish this stage only; the browser will automatically start the next person once your audio has finished playing.');
}
function requestTeamStage(tour){
 if(teamTour!==tour||!tour.listening||!state.active||!state.ready||tour.session!==state.session)return;
 tour.stageAudio=false;tour.waitingAfterTool=false;tour.advancePending=false;tour.emptyTimer=null;
 idleModelWork();
 try{send({clientContent:{turns:[{role:'user',parts:[{text:teamStagePrompt(tour)}]}],turnComplete:true}});}
 catch{stopTeamSpeech();status('voiceError','The team introduction could not continue. You can ask Ariv again.');}
}
function noteTeamAudio(){
 const tour=teamTour;if(!tour?.automatic||!tour.listening||tour.session!==state.session)return;
 tour.stageAudio=true;tour.speechStarted=true;tour.waitingAfterTool=false;
 if(tour.emptyTimer!==null){clearTimeout(tour.emptyTimer);tour.emptyTimer=null;}
}
function finishAutomaticTeamTurn(tour){
 if(!tour.listening||tour.advancePending)return;
 if(!tour.stageAudio||tour.waitingAfterTool){
  // A tool-response turnComplete can precede the actual spoken response.
  // Retry an empty stage once only, after giving audio time to arrive.
  if(tour.emptyTimer!==null)return;
  const serial=tour.stageSerial;
  const retry=()=>{if(teamTour!==tour||!tour.listening||tour.stageSerial!==serial||(tour.stageAudio&&!tour.waitingAfterTool))return;
   tour.emptyTimer=null;if(tour.emptyRetry){stopTeamSpeech();status('voiceError','The team introduction paused. Ask Ariv to continue.');return;}
   tour.emptyRetry=true;requestTeamStage(tour);};
  tour.emptyTimer=setTimeout(retry,3500);tour.timers.push(tour.emptyTimer);return;
 }
 tour.advancePending=true;
 const serial=tour.stageSerial;
 const afterPlayback=()=>{
  if(teamTour!==tour||!tour.listening||!state.active||!state.ready||tour.session!==state.session||serial!==tour.stageSerial)return;
  // Re-read queuedUntil: every newly buffered chunk must finish before changing portraits.
  const remain=state.audio?Math.max(0,(state.queuedUntil||0)-state.audio.currentTime):0;
  if(remain>.025){tour.timers.push(setTimeout(afterPlayback,Math.min(200,Math.max(30,remain*1000))));return;}
  if(tour.index===tour.cards.length-1){tour.listening=false;tour.advancePending=false;return;}
  tour.stageSerial++;tour.emptyRetry=false;tour.stageAudio=false;tour.advancePending=false;
  if(!chooseTeamPage(tour.index+1)){stopTeamSpeech();return;}
  requestTeamStage(tour);
 };
 afterPlayback();
}
function showIndividualTeamProfile(card,imageData){
 const tour=teamTour;
 const index=tour?.listening?tour.cards.findIndex(p=>p.kind===card.kind):-1;
 if(index>0&&tour.session===state.session){
  tour.cards[index]=card;if(imageData)tour.images[card.kind]=imageData;
  if(tour.automatic){return index===tour.index;}
  tour.explicitMode=true;
  return queueTeamPage(tour,index,true);
 }
 return showBrochurePanel(card,imageData);
}
function followTeamSpeech(text){
 const tour=teamTour;if(!tour?.listening||!state.active||tour.session!==state.session||!text)return;
 tour.speechStarted=true;
 // Once the model uses explicit visual boundaries, transcript guesses must not
 // advance the profile. They arrive early and can mention the next author.
 if(tour.automatic||tour.explicitMode)return;
 const combined=(tour.tail+' '+String(text)).replace(/\s+/g,' ');
 const found=[];
 tour.cards.forEach((card,index)=>{
  const pattern=teamNames[card.kind];if(!pattern||tour.heard.has(index))return;
  const m=pattern.exec(combined)||pattern.exec(combined.replace(/\s+/g,''));
  if(m)found.push({index,at:m.index});
 });
 tour.tail=combined.slice(-80);
 found.sort((a,b)=>a.at-b.at);
 const next=found.find(hit=>hit.index===tour.heard.size+1);if(next)queueTeamPage(tour,next.index);
}
function finishTeamTurn(){
 if(teamTour?.automatic){finishAutomaticTeamTurn(teamTour);return;}
 // Gemini may emit turnComplete for an intermediate function call.
 // Keep the tour armed until every individual has actually been selected;
 // real caller interruptions and explicit manual navigation stop it.
 if(teamTour&&teamTour.heard.size>=teamTour.cards.length-1)teamTour.listening=false;
}
function showBrochurePanel(card,imageData,preserveTeam=false){
 if(!state.publicMode||!state.active||!card||!BROCHURE_KINDS.has(card.kind))return false;
 const root=$('teachingCard');if(!root)return false;
 if(!preserveTeam)clearTeamTour();closeSample();
 const dialog=$('brochureDialog');if(dialog?.open)dialog.close();
 $('teachingContext').textContent=card.subtitle||'SciMentra brochure';
 $('teachingTitle').textContent=card.title;
 $('teachingTopic').textContent='';$('teachingTopic').hidden=true;
 const list=$('teachingPoints');list.className='demo-surface brochure-surface';
 const panel=el('li',card.details?'profile-panel':'brochure-panel');
 let img=null;
 if(!card.noPhoto){img=el('img',card.details?'profile-photo':'brochure-image');img.alt=card.alt;img.src=typeof imageData==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(imageData)?imageData:BROCHURE_BASE+card.kind+'.jpg';img.decoding='async';panel.append(img);}
 if(card.details){const detail=el('div','profile-details');card.details.forEach(t=>detail.append(el('p','profile-detail',t)));panel.append(detail)}
 if(img){const open=el('button','demo-btn brochure-enlarge',card.details?'Enlarge Photo':'View Full Page');open.type='button';
 const problem=el('p','brochure-load-error','The image could not load. Please ask Ariv to show it again.');problem.hidden=true;
 img.onerror=()=>{img.hidden=true;open.disabled=true;problem.hidden=false;};
 open.onclick=()=>openBrochureImage(img.src,img.alt);panel.append(problem,open);}
 if(preserveTeam&&teamTour?.automatic){
  panel.append(el('div','demo-counter team-progress',teamTour.index===0?'Team overview':('Profile '+teamTour.index+' of '+(teamTour.cards.length-1))));
 }else if(preserveTeam&&teamTour){
  const nav=el('div','demo-nav team-nav'),prev=el('button','demo-btn','Previous'),next=el('button','demo-btn','Next'),count=el('span','demo-counter',teamTour.index===0?'Team overview':teamTour.index+' / '+(teamTour.cards.length-1));
  prev.type=next.type='button';prev.disabled=teamTour.index===0;next.disabled=teamTour.index===teamTour.cards.length-1;
  prev.onclick=()=>chooseTeamPage(teamTour.index-1,true);next.onclick=()=>chooseTeamPage(teamTour.index+1,true);
  nav.append(prev,count,next);panel.append(nav);
 }
 list.replaceChildren(panel);$('teachingCardLabel').textContent=card.details?'Academic team':'Original brochure';
 $('teachingCardSource').textContent=card.details?'SciMentra academic leadership · Approved portrait and professional details.':'From the published SciMentra brochure.';
 root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});return true;
}
// Real sample PDF pages, rendered in-place while the voice conversation continues.
const SAMPLE_ROOT='https://scimentra.github.io/ai-mentor/';
let sampleView=null,pdfModule=null;
const OFFLINE_FLIPBOOK_TEMPLATE="<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>@@TITLE@@</title><style>\n*{box-sizing:border-box}body{margin:0;background:#e2e8e9;color:#153d57;font-family:system-ui,sans-serif;text-align:center}header{padding:10px 12px;background:#153d57;color:#fff}h1{margin:0;font-size:18px}p{margin:6px 0;font-size:12px}nav{display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;flex-wrap:wrap}button{border:1px solid #8eb4b5;border-radius:8px;padding:9px 10px;color:#153d57;background:white;font-weight:600}button:disabled{opacity:.4}#stage{display:flex;justify-content:center;align-items:center;width:100%;overflow:hidden;touch-action:none}#stage.zoom{overflow:auto;display:block;touch-action:pan-x pan-y pinch-zoom;text-align:left;height:72vh}#stage.zoom img{display:block;max-width:none;touch-action:pan-x pan-y pinch-zoom} .paper-host{position:relative;flex:none;touch-action:none!important;user-select:none;-webkit-user-select:none;box-shadow:0 4px 12px #13334c30;overflow:hidden;background:white}.paper-host .stf__wrapper,.paper-host .stf__block,.paper-host .stf__item{touch-action:none!important}.paper-sheet{background:white;overflow:hidden;user-select:none;-webkit-user-select:none}.paper-image{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none}\n</style></head><body><header><h1>SciMentra IIT & NEET Foundation</h1><p>@@LABEL@@</p></header><nav><button id=\"prev\">Previous</button><strong id=\"count\">1 / @@COUNT@@</strong><button id=\"next\">Next</button><button id=\"zoom\">Zoom</button><button id=\"sound\" aria-pressed=\"true\">Sound on</button></nav><div id=\"stage\" aria-label=\"Flipbook\"></div><p id=\"hint\">Drag a page corner or swipe left or right.</p><noscript>Open this HTML file in a browser with JavaScript enabled to turn the pages.</noscript><script>/* MIT License\n\nCopyright (c) 2020 Nodlik\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n */\n/*! StPageFlip 2.0.7 | Copyright (c) 2020 Nodlik | MIT License. Local lifecycle patch stops rendering after destroy. */\nclass t{constructor(t,e){this.state={angle:0,area:[],position:{x:0,y:0},hardAngle:0,hardDrawingAngle:0},this.createdDensity=e,this.nowDrawingDensity=this.createdDensity,this.render=t}setDensity(t){this.createdDensity=t,this.nowDrawingDensity=t}setDrawingDensity(t){this.nowDrawingDensity=t}setPosition(t){this.state.position=t}setAngle(t){this.state.angle=t}setArea(t){this.state.area=t}setHardDrawingAngle(t){this.state.hardDrawingAngle=t}setHardAngle(t){this.state.hardAngle=t,this.state.hardDrawingAngle=t}setOrientation(t){this.orientation=t}getDrawingDensity(){return this.nowDrawingDensity}getDensity(){return this.createdDensity}getHardAngle(){return this.state.hardAngle}}class e extends t{constructor(t,e,i){super(t,i),this.image=null,this.isLoad=!1,this.loadingAngle=0,this.image=new Image,this.image.src=e}draw(t){const e=this.render.getContext(),i=this.render.convertToGlobal(this.state.position),s=this.render.getRect().pageWidth,n=this.render.getRect().height;e.save(),e.translate(i.x,i.y),e.beginPath();for(let t of this.state.area)null!==t&&(t=this.render.convertToGlobal(t),e.lineTo(t.x-i.x,t.y-i.y));e.rotate(this.state.angle),e.clip(),this.isLoad?e.drawImage(this.image,0,0,s,n):this.drawLoader(e,{x:0,y:0},s,n),e.restore()}simpleDraw(t){const e=this.render.getRect(),i=this.render.getContext(),s=e.pageWidth,n=e.height,h=1===t?e.left+e.pageWidth:e.left,r=e.top;this.isLoad?i.drawImage(this.image,h,r,s,n):this.drawLoader(i,{x:h,y:r},s,n)}drawLoader(t,e,i,s){t.beginPath(),t.strokeStyle=\"rgb(200, 200, 200)\",t.fillStyle=\"rgb(255, 255, 255)\",t.lineWidth=1,t.rect(e.x+1,e.y+1,i-1,s-1),t.stroke(),t.fill();const n={x:e.x+i/2,y:e.y+s/2};t.beginPath(),t.lineWidth=10,t.arc(n.x,n.y,20,this.loadingAngle,3*Math.PI/2+this.loadingAngle),t.stroke(),t.closePath(),this.loadingAngle+=.07,this.loadingAngle>=2*Math.PI&&(this.loadingAngle=0)}load(){this.isLoad||(this.image.onload=()=>{this.isLoad=!0})}newTemporaryCopy(){return this}getTemporaryCopy(){return this}hideTemporaryCopy(){}}class i{constructor(t,e){this.pages=[],this.currentPageIndex=0,this.currentSpreadIndex=0,this.landscapeSpread=[],this.portraitSpread=[],this.render=e,this.app=t,this.currentPageIndex=0,this.isShowCover=this.app.getSettings().showCover}destroy(){this.pages=[]}createSpread(){this.landscapeSpread=[],this.portraitSpread=[];for(let t=0;t<this.pages.length;t++)this.portraitSpread.push([t]);let t=0;this.isShowCover&&(this.pages[0].setDensity(\"hard\"),this.landscapeSpread.push([t]),t++);for(let e=t;e<this.pages.length;e+=2)e<this.pages.length-1?this.landscapeSpread.push([e,e+1]):(this.landscapeSpread.push([e]),this.pages[e].setDensity(\"hard\"))}getSpread(){return\"landscape\"===this.render.getOrientation()?this.landscapeSpread:this.portraitSpread}getSpreadIndexByPage(t){const e=this.getSpread();for(let i=0;i<e.length;i++)if(t===e[i][0]||t===e[i][1])return i;return null}getPageCount(){return this.pages.length}getPages(){return this.pages}getPage(t){if(t>=0&&t<this.pages.length)return this.pages[t];throw new Error(\"Invalid page number\")}nextBy(t){const e=this.pages.indexOf(t);return e<this.pages.length-1?this.pages[e+1]:null}prevBy(t){const e=this.pages.indexOf(t);return e>0?this.pages[e-1]:null}getFlippingPage(t){const e=this.currentSpreadIndex;if(\"portrait\"===this.render.getOrientation())return 0===t?this.pages[e].newTemporaryCopy():this.pages[e-1];{const i=0===t?this.getSpread()[e+1]:this.getSpread()[e-1];return 1===i.length||0===t?this.pages[i[0]]:this.pages[i[1]]}}getBottomPage(t){const e=this.currentSpreadIndex;if(\"portrait\"===this.render.getOrientation())return 0===t?this.pages[e+1]:this.pages[e-1];{const i=0===t?this.getSpread()[e+1]:this.getSpread()[e-1];return 1===i.length?this.pages[i[0]]:0===t?this.pages[i[1]]:this.pages[i[0]]}}showNext(){this.currentSpreadIndex<this.getSpread().length&&(this.currentSpreadIndex++,this.showSpread())}showPrev(){this.currentSpreadIndex>0&&(this.currentSpreadIndex--,this.showSpread())}getCurrentPageIndex(){return this.currentPageIndex}show(t=null){if(null===t&&(t=this.currentPageIndex),t<0||t>=this.pages.length)return;const e=this.getSpreadIndexByPage(t);null!==e&&(this.currentSpreadIndex=e,this.showSpread())}getCurrentSpreadIndex(){return this.currentSpreadIndex}setCurrentSpreadIndex(t){if(!(t>=0&&t<this.getSpread().length))throw new Error(\"Invalid page\");this.currentSpreadIndex=t}showSpread(){const t=this.getSpread()[this.currentSpreadIndex];2===t.length?(this.render.setLeftPage(this.pages[t[0]]),this.render.setRightPage(this.pages[t[1]])):\"landscape\"===this.render.getOrientation()&&t[0]===this.pages.length-1?(this.render.setLeftPage(this.pages[t[0]]),this.render.setRightPage(null)):(this.render.setLeftPage(null),this.render.setRightPage(this.pages[t[0]])),this.currentPageIndex=t[0],this.app.updatePageIndex(this.currentPageIndex)}}class s extends i{constructor(t,e,i){super(t,e),this.imagesHref=i}load(){for(const t of this.imagesHref){const i=new e(this.render,t,\"soft\");i.load(),this.pages.push(i)}this.createSpread()}}class n{static GetDistanceBetweenTwoPoint(t,e){return null===t||null===e?1/0:Math.sqrt(Math.pow(e.x-t.x,2)+Math.pow(e.y-t.y,2))}static GetSegmentLength(t){return n.GetDistanceBetweenTwoPoint(t[0],t[1])}static GetAngleBetweenTwoLine(t,e){const i=t[0].y-t[1].y,s=e[0].y-e[1].y,n=t[1].x-t[0].x,h=e[1].x-e[0].x;return Math.acos((i*s+n*h)/(Math.sqrt(i*i+n*n)*Math.sqrt(s*s+h*h)))}static PointInRect(t,e){return null===e?null:e.x>=t.left&&e.x<=t.width+t.left&&e.y>=t.top&&e.y<=t.top+t.height?e:null}static GetRotatedPoint(t,e,i){return{x:t.x*Math.cos(i)+t.y*Math.sin(i)+e.x,y:t.y*Math.cos(i)-t.x*Math.sin(i)+e.y}}static LimitPointToCircle(t,e,i){if(n.GetDistanceBetweenTwoPoint(t,i)<=e)return i;const s=t.x,h=t.y,r=i.x,a=i.y;let o=Math.sqrt(Math.pow(e,2)*Math.pow(s-r,2)/(Math.pow(s-r,2)+Math.pow(h-a,2)))+s;i.x<0&&(o*=-1);let g=(o-s)*(h-a)/(s-r)+h;return s-r+h===0&&(g=e),{x:o,y:g}}static GetIntersectBetweenTwoSegment(t,e,i){return n.PointInRect(t,n.GetIntersectBeetwenTwoLine(e,i))}static GetIntersectBeetwenTwoLine(t,e){const i=t[0].y-t[1].y,s=e[0].y-e[1].y,n=t[1].x-t[0].x,h=e[1].x-e[0].x,r=t[0].x*t[1].y-t[1].x*t[0].y,a=e[0].x*e[1].y-e[1].x*e[0].y,o=i*a-s*r,g=n*a-h*r,l=-(r*h-a*n)/(i*h-s*n),d=-(i*a-s*r)/(i*h-s*n);if(isFinite(l)&&isFinite(d))return{x:l,y:d};if(Math.abs(o-g)<.1)throw new Error(\"Segment included\");return null}static GetCordsFromTwoPoint(t,e){const i=Math.abs(t.x-e.x),s=Math.abs(t.y-e.y),n=Math.max(i,s),h=[t];function r(t,e,i,s,n){return e>t?t+n*(i/s):e<t?t-n*(i/s):t}for(let a=1;a<=n;a+=1)h.push({x:r(t.x,e.x,i,n,a),y:r(t.y,e.y,s,n,a)});return h}}class h extends t{constructor(t,e,i){super(t,i),this.copiedElement=null,this.temporaryCopy=null,this.isLoad=!1,this.element=e,this.element.classList.add(\"stf__item\"),this.element.classList.add(\"--\"+i)}newTemporaryCopy(){return\"hard\"===this.nowDrawingDensity?this:(null===this.temporaryCopy&&(this.copiedElement=this.element.cloneNode(!0),this.element.parentElement.appendChild(this.copiedElement),this.temporaryCopy=new h(this.render,this.copiedElement,this.nowDrawingDensity)),this.getTemporaryCopy())}getTemporaryCopy(){return this.temporaryCopy}hideTemporaryCopy(){null!==this.temporaryCopy&&(this.copiedElement.remove(),this.copiedElement=null,this.temporaryCopy=null)}draw(t){const e=t||this.nowDrawingDensity,i=this.render.convertToGlobal(this.state.position),s=this.render.getRect().pageWidth,n=this.render.getRect().height;this.element.classList.remove(\"--simple\");const h=`\\n            display: block;\\n            z-index: ${this.element.style.zIndex};\\n            left: 0;\\n            top: 0;\\n            width: ${s}px;\\n            height: ${n}px;\\n        `;\"hard\"===e?this.drawHard(h):this.drawSoft(i,h)}drawHard(t=\"\"){const e=this.render.getRect().left+this.render.getRect().width/2,i=this.state.hardDrawingAngle,s=t+\"\\n                backface-visibility: hidden;\\n                -webkit-backface-visibility: hidden;\\n                clip-path: none;\\n                -webkit-clip-path: none;\\n            \"+(0===this.orientation?`transform-origin: ${this.render.getRect().pageWidth}px 0; \\n                   transform: translate3d(0, 0, 0) rotateY(${i}deg);`:`transform-origin: 0 0; \\n                   transform: translate3d(${e}px, 0, 0) rotateY(${i}deg);`);this.element.style.cssText=s}drawSoft(t,e=\"\"){let i=\"polygon( \";for(const t of this.state.area)if(null!==t){let e=1===this.render.getDirection()?{x:-t.x+this.state.position.x,y:t.y-this.state.position.y}:{x:t.x-this.state.position.x,y:t.y-this.state.position.y};e=n.GetRotatedPoint(e,{x:0,y:0},this.state.angle),i+=e.x+\"px \"+e.y+\"px, \"}i=i.slice(0,-2),i+=\")\";const s=e+`transform-origin: 0 0; clip-path: ${i}; -webkit-clip-path: ${i};`+(this.render.isSafari()&&0===this.state.angle?`transform: translate(${t.x}px, ${t.y}px);`:`transform: translate3d(${t.x}px, ${t.y}px, 0) rotate(${this.state.angle}rad);`);this.element.style.cssText=s}simpleDraw(t){const e=this.render.getRect(),i=e.pageWidth,s=e.height,n=1===t?e.left+e.pageWidth:e.left,h=e.top;this.element.classList.add(\"--simple\"),this.element.style.cssText=`\\n            position: absolute; \\n            display: block; \\n            height: ${s}px; \\n            left: ${n}px; \\n            top: ${h}px; \\n            width: ${i}px; \\n            z-index: ${this.render.getSettings().startZIndex+1};`}getElement(){return this.element}load(){this.isLoad=!0}setOrientation(t){super.setOrientation(t),this.element.classList.remove(\"--left\",\"--right\"),this.element.classList.add(1===t?\"--right\":\"--left\")}setDrawingDensity(t){this.element.classList.remove(\"--soft\",\"--hard\"),this.element.classList.add(\"--\"+t),super.setDrawingDensity(t)}}class r extends i{constructor(t,e,i,s){super(t,e),this.element=i,this.pagesElement=s}load(){for(const t of this.pagesElement){const e=new h(this.render,t,\"hard\"===t.dataset.density?\"hard\":\"soft\");e.load(),this.pages.push(e)}this.createSpread()}}class a{constructor(t,e,i,s){this.direction=t,this.corner=e,this.topIntersectPoint=null,this.sideIntersectPoint=null,this.bottomIntersectPoint=null,this.pageWidth=parseInt(i,10),this.pageHeight=parseInt(s,10)}calc(t){try{return this.position=this.calcAngleAndPosition(t),this.calculateIntersectPoint(this.position),!0}catch(t){return!1}}getFlippingClipArea(){const t=[];let e=!1;return t.push(this.rect.topLeft),t.push(this.topIntersectPoint),null===this.sideIntersectPoint?e=!0:(t.push(this.sideIntersectPoint),null===this.bottomIntersectPoint&&(e=!1)),t.push(this.bottomIntersectPoint),(e||\"bottom\"===this.corner)&&t.push(this.rect.bottomLeft),t}getBottomClipArea(){const t=[];return t.push(this.topIntersectPoint),\"top\"===this.corner?t.push({x:this.pageWidth,y:0}):(null!==this.topIntersectPoint&&t.push({x:this.pageWidth,y:0}),t.push({x:this.pageWidth,y:this.pageHeight})),null!==this.sideIntersectPoint?n.GetDistanceBetweenTwoPoint(this.sideIntersectPoint,this.topIntersectPoint)>=10&&t.push(this.sideIntersectPoint):\"top\"===this.corner&&t.push({x:this.pageWidth,y:this.pageHeight}),t.push(this.bottomIntersectPoint),t.push(this.topIntersectPoint),t}getAngle(){return 0===this.direction?-this.angle:this.angle}getRect(){return this.rect}getPosition(){return this.position}getActiveCorner(){return 0===this.direction?this.rect.topLeft:this.rect.topRight}getDirection(){return this.direction}getFlippingProgress(){return Math.abs((this.position.x-this.pageWidth)/(2*this.pageWidth)*100)}getCorner(){return this.corner}getBottomPagePosition(){return 1===this.direction?{x:this.pageWidth,y:0}:{x:0,y:0}}getShadowStartPoint(){return\"top\"===this.corner?this.topIntersectPoint:null!==this.sideIntersectPoint?this.sideIntersectPoint:this.topIntersectPoint}getShadowAngle(){const t=n.GetAngleBetweenTwoLine(this.getSegmentToShadowLine(),[{x:0,y:0},{x:this.pageWidth,y:0}]);return 0===this.direction?t:Math.PI-t}calcAngleAndPosition(t){let e=t;if(this.updateAngleAndGeometry(e),e=\"top\"===this.corner?this.checkPositionAtCenterLine(e,{x:0,y:0},{x:0,y:this.pageHeight}):this.checkPositionAtCenterLine(e,{x:0,y:this.pageHeight},{x:0,y:0}),Math.abs(e.x-this.pageWidth)<1&&Math.abs(e.y)<1)throw new Error(\"Point is too small\");return e}updateAngleAndGeometry(t){this.angle=this.calculateAngle(t),this.rect=this.getPageRect(t)}calculateAngle(t){const e=this.pageWidth-t.x+1,i=\"bottom\"===this.corner?this.pageHeight-t.y:t.y;let s=2*Math.acos(e/Math.sqrt(i*i+e*e));i<0&&(s=-s);const n=Math.PI-s;if(!isFinite(s)||n>=0&&n<.003)throw new Error(\"The G point is too small\");return\"bottom\"===this.corner&&(s=-s),s}getPageRect(t){return\"top\"===this.corner?this.getRectFromBasePoint([{x:0,y:0},{x:this.pageWidth,y:0},{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}],t):this.getRectFromBasePoint([{x:0,y:-this.pageHeight},{x:this.pageWidth,y:-this.pageHeight},{x:0,y:0},{x:this.pageWidth,y:0}],t)}getRectFromBasePoint(t,e){return{topLeft:this.getRotatedPoint(t[0],e),topRight:this.getRotatedPoint(t[1],e),bottomLeft:this.getRotatedPoint(t[2],e),bottomRight:this.getRotatedPoint(t[3],e)}}getRotatedPoint(t,e){return{x:t.x*Math.cos(this.angle)+t.y*Math.sin(this.angle)+e.x,y:t.y*Math.cos(this.angle)-t.x*Math.sin(this.angle)+e.y}}calculateIntersectPoint(t){const e={left:-1,top:-1,width:this.pageWidth+2,height:this.pageHeight+2};\"top\"===this.corner?(this.topIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.topRight],[{x:0,y:0},{x:this.pageWidth,y:0}]),this.sideIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.bottomLeft],[{x:this.pageWidth,y:0},{x:this.pageWidth,y:this.pageHeight}]),this.bottomIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.bottomLeft,this.rect.bottomRight],[{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}])):(this.topIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.topLeft,this.rect.topRight],[{x:0,y:0},{x:this.pageWidth,y:0}]),this.sideIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.topLeft],[{x:this.pageWidth,y:0},{x:this.pageWidth,y:this.pageHeight}]),this.bottomIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.bottomLeft,this.rect.bottomRight],[{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}]))}checkPositionAtCenterLine(t,e,i){let s=t;const h=n.LimitPointToCircle(e,this.pageWidth,s);s!==h&&(s=h,this.updateAngleAndGeometry(s));const r=Math.sqrt(Math.pow(this.pageWidth,2)+Math.pow(this.pageHeight,2));let a=this.rect.bottomRight,o=this.rect.topLeft;if(\"bottom\"===this.corner&&(a=this.rect.topRight,o=this.rect.bottomLeft),a.x<=0){const t=n.LimitPointToCircle(i,r,o);t!==s&&(s=t,this.updateAngleAndGeometry(s))}return s}getSegmentToShadowLine(){const t=this.getShadowStartPoint();return[t,t!==this.sideIntersectPoint&&null!==this.sideIntersectPoint?this.sideIntersectPoint:this.bottomIntersectPoint]}}class o{constructor(t,e){this.flippingPage=null,this.bottomPage=null,this.calc=null,this.state=\"read\",this.render=t,this.app=e}fold(t){this.setState(\"user_fold\"),null===this.calc&&this.start(t),this.do(this.render.convertToPage(t))}flip(t){if(this.app.getSettings().disableFlipByClick&&!this.isPointOnCorners(t))return;if(null!==this.calc&&this.render.finishAnimation(),!this.start(t))return;const e=this.getBoundsRect();this.setState(\"flipping\");const i=e.height/10,s=\"bottom\"===this.calc.getCorner()?e.height-i:i,n=\"bottom\"===this.calc.getCorner()?e.height:0;this.calc.calc({x:e.pageWidth-i,y:s}),this.animateFlippingTo({x:e.pageWidth-i,y:s},{x:-e.pageWidth,y:n},!0)}start(t){this.reset();const e=this.render.convertToBook(t),i=this.getBoundsRect(),s=this.getDirectionByPoint(e),n=e.y>=i.height/2?\"bottom\":\"top\";if(!this.checkDirection(s))return!1;try{if(this.flippingPage=this.app.getPageCollection().getFlippingPage(s),this.bottomPage=this.app.getPageCollection().getBottomPage(s),\"landscape\"===this.render.getOrientation())if(1===s){const t=this.app.getPageCollection().nextBy(this.flippingPage);null!==t&&this.flippingPage.getDensity()!==t.getDensity()&&(this.flippingPage.setDrawingDensity(\"hard\"),t.setDrawingDensity(\"hard\"))}else{const t=this.app.getPageCollection().prevBy(this.flippingPage);null!==t&&this.flippingPage.getDensity()!==t.getDensity()&&(this.flippingPage.setDrawingDensity(\"hard\"),t.setDrawingDensity(\"hard\"))}return this.render.setDirection(s),this.calc=new a(s,n,i.pageWidth.toString(10),i.height.toString(10)),!0}catch(t){return!1}}do(t){if(null!==this.calc&&this.calc.calc(t)){const t=this.calc.getFlippingProgress();this.bottomPage.setArea(this.calc.getBottomClipArea()),this.bottomPage.setPosition(this.calc.getBottomPagePosition()),this.bottomPage.setAngle(0),this.bottomPage.setHardAngle(0),this.flippingPage.setArea(this.calc.getFlippingClipArea()),this.flippingPage.setPosition(this.calc.getActiveCorner()),this.flippingPage.setAngle(this.calc.getAngle()),0===this.calc.getDirection()?this.flippingPage.setHardAngle(90*(200-2*t)/100):this.flippingPage.setHardAngle(-90*(200-2*t)/100),this.render.setPageRect(this.calc.getRect()),this.render.setBottomPage(this.bottomPage),this.render.setFlippingPage(this.flippingPage),this.render.setShadowData(this.calc.getShadowStartPoint(),this.calc.getShadowAngle(),t,this.calc.getDirection())}}flipToPage(t,e){const i=this.app.getPageCollection().getCurrentSpreadIndex(),s=this.app.getPageCollection().getSpreadIndexByPage(t);try{s>i&&(this.app.getPageCollection().setCurrentSpreadIndex(s-1),this.flipNext(e)),s<i&&(this.app.getPageCollection().setCurrentSpreadIndex(s+1),this.flipPrev(e))}catch(t){}}flipNext(t){this.flip({x:this.render.getRect().left+2*this.render.getRect().pageWidth-10,y:\"top\"===t?1:this.render.getRect().height-2})}flipPrev(t){this.flip({x:10,y:\"top\"===t?1:this.render.getRect().height-2})}stopMove(){if(null===this.calc)return;const t=this.calc.getPosition(),e=this.getBoundsRect(),i=\"bottom\"===this.calc.getCorner()?e.height:0;t.x<=0?this.animateFlippingTo(t,{x:-e.pageWidth,y:i},!0):this.animateFlippingTo(t,{x:e.pageWidth,y:i},!1)}showCorner(t){if(!this.checkState(\"read\",\"fold_corner\"))return;const e=this.getBoundsRect(),i=e.pageWidth;if(this.isPointOnCorners(t))if(null===this.calc){if(!this.start(t))return;this.setState(\"fold_corner\"),this.calc.calc({x:i-1,y:1});const s=50,n=\"bottom\"===this.calc.getCorner()?e.height-1:1,h=\"bottom\"===this.calc.getCorner()?e.height-s:s;this.animateFlippingTo({x:i-1,y:n},{x:i-s,y:h},!1,!1)}else this.do(this.render.convertToPage(t));else this.setState(\"read\"),this.render.finishAnimation(),this.stopMove()}animateFlippingTo(t,e,i,s=!0){const h=n.GetCordsFromTwoPoint(t,e),r=[];for(const t of h)r.push(()=>this.do(t));const a=this.getAnimationDuration(h.length);this.render.startAnimation(r,a,()=>{this.calc&&(i&&(1===this.calc.getDirection()?this.app.turnToPrevPage():this.app.turnToNextPage()),s&&(this.render.setBottomPage(null),this.render.setFlippingPage(null),this.render.clearShadow(),this.setState(\"read\"),this.reset()))})}getCalculation(){return this.calc}getState(){return this.state}setState(t){this.state!==t&&(this.app.updateState(t),this.state=t)}getDirectionByPoint(t){const e=this.getBoundsRect();if(\"portrait\"===this.render.getOrientation()){if(t.x-e.pageWidth<=e.width/5)return 1}else if(t.x<e.width/2)return 1;return 0}getAnimationDuration(t){const e=this.app.getSettings().flippingTime;return t>=1e3?e:t/1e3*e}checkDirection(t){return 0===t?this.app.getCurrentPageIndex()<this.app.getPageCount()-1:this.app.getCurrentPageIndex()>=1}reset(){this.calc=null,this.flippingPage=null,this.bottomPage=null}getBoundsRect(){return this.render.getRect()}checkState(...t){for(const e of t)if(this.state===e)return!0;return!1}isPointOnCorners(t){const e=this.getBoundsRect(),i=e.pageWidth,s=Math.sqrt(Math.pow(i,2)+Math.pow(e.height,2))/5,n=this.render.convertToBook(t);return n.x>0&&n.y>0&&n.x<e.width&&n.y<e.height&&(n.x<s||n.x>e.width-s)&&(n.y<s||n.y>e.height-s)}}class g{constructor(t,e){this.leftPage=null,this.rightPage=null,this.flippingPage=null,this.bottomPage=null,this.direction=null,this.orientation=null,this.shadow=null,this.animation=null,this.pageRect=null,this.boundsRect=null,this.timer=0,this.safari=!1,this.setting=e,this.app=t;const i=new RegExp(\"Version\\\\/[\\\\d\\\\.]+.*Safari/\");this.safari=null!==i.exec(window.navigator.userAgent)}render(t){if(null!==this.animation){const e=Math.round((t-this.animation.startedAt)/this.animation.durationFrame);e<this.animation.frames.length?this.animation.frames[e]():(this.animation.onAnimateEnd(),this.animation=null)}this.timer=t,this.drawFrame()}start(){this.update(),this._arivStopped=false;const t=e=>{if(!this._arivStopped){this.render(e),this._arivFrame=requestAnimationFrame(t)}};this._arivFrame=requestAnimationFrame(t)}stop(){this._arivStopped=true,cancelAnimationFrame(this._arivFrame)}startAnimation(t,e,i){this.finishAnimation(),this.animation={frames:t,duration:e,durationFrame:e/t.length,onAnimateEnd:i,startedAt:this.timer}}finishAnimation(){null!==this.animation&&(this.animation.frames[this.animation.frames.length-1](),null!==this.animation.onAnimateEnd&&this.animation.onAnimateEnd()),this.animation=null}update(){this.boundsRect=null;const t=this.calculateBoundsRect();this.orientation!==t&&(this.orientation=t,this.app.updateOrientation(t))}calculateBoundsRect(){let t=\"landscape\";const e=this.getBlockWidth(),i=e/2,s=this.getBlockHeight()/2,n=this.setting.width/this.setting.height;let h=this.setting.width,r=this.setting.height,a=i-h;return\"stretch\"===this.setting.size?(e<2*this.setting.minWidth&&this.app.getSettings().usePortrait&&(t=\"portrait\"),h=\"portrait\"===t?this.getBlockWidth():this.getBlockWidth()/2,h>this.setting.maxWidth&&(h=this.setting.maxWidth),r=h/n,r>this.getBlockHeight()&&(r=this.getBlockHeight(),h=r*n),a=\"portrait\"===t?i-h/2-h:i-h):e<2*h&&this.app.getSettings().usePortrait&&(t=\"portrait\",a=i-h/2-h),this.boundsRect={left:a,top:s-r/2,width:2*h,height:r,pageWidth:h},t}setShadowData(t,e,i,s){if(!this.app.getSettings().drawShadow)return;const n=100*this.getSettings().maxShadowOpacity;this.shadow={pos:t,angle:e,width:3*this.getRect().pageWidth/4*i/100,opacity:(100-i)*n/100/100,direction:s,progress:2*i}}clearShadow(){this.shadow=null}getBlockWidth(){return this.app.getUI().getDistElement().offsetWidth}getBlockHeight(){return this.app.getUI().getDistElement().offsetHeight}getDirection(){return this.direction}getRect(){return null===this.boundsRect&&this.calculateBoundsRect(),this.boundsRect}getSettings(){return this.app.getSettings()}getOrientation(){return this.orientation}setPageRect(t){this.pageRect=t}setDirection(t){this.direction=t}setRightPage(t){null!==t&&t.setOrientation(1),this.rightPage=t}setLeftPage(t){null!==t&&t.setOrientation(0),this.leftPage=t}setBottomPage(t){null!==t&&t.setOrientation(1===this.direction?0:1),this.bottomPage=t}setFlippingPage(t){null!==t&&t.setOrientation(0===this.direction&&\"portrait\"!==this.orientation?0:1),this.flippingPage=t}convertToBook(t){const e=this.getRect();return{x:t.x-e.left,y:t.y-e.top}}isSafari(){return this.safari}convertToPage(t,e){e||(e=this.direction);const i=this.getRect();return{x:0===e?t.x-i.left-i.width/2:i.width/2-t.x+i.left,y:t.y-i.top}}convertToGlobal(t,e){if(e||(e=this.direction),null==t)return null;const i=this.getRect();return{x:0===e?t.x+i.left+i.width/2:i.width/2-t.x+i.left,y:t.y+i.top}}convertRectToGlobal(t,e){return e||(e=this.direction),{topLeft:this.convertToGlobal(t.topLeft,e),topRight:this.convertToGlobal(t.topRight,e),bottomLeft:this.convertToGlobal(t.bottomLeft,e),bottomRight:this.convertToGlobal(t.bottomRight,e)}}}class l extends g{constructor(t,e,i){super(t,e),this.canvas=i,this.ctx=i.getContext(\"2d\")}getContext(){return this.ctx}reload(){}drawFrame(){this.clear(),\"portrait\"!==this.orientation&&null!=this.leftPage&&this.leftPage.simpleDraw(0),null!=this.rightPage&&this.rightPage.simpleDraw(1),null!=this.bottomPage&&this.bottomPage.draw(),this.drawBookShadow(),null!=this.flippingPage&&this.flippingPage.draw(),null!=this.shadow&&(this.drawOuterShadow(),this.drawInnerShadow());const t=this.getRect();\"portrait\"===this.orientation&&(this.ctx.beginPath(),this.ctx.rect(t.left+t.pageWidth,t.top,t.width,t.height),this.ctx.clip())}drawBookShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath();const e=t.width/20;this.ctx.rect(t.left,t.top,t.width,t.height);const i={x:t.left+t.width/2-e/2,y:0};this.ctx.translate(i.x,i.y);const s=this.ctx.createLinearGradient(0,0,e,0);s.addColorStop(0,\"rgba(0, 0, 0, 0)\"),s.addColorStop(.4,\"rgba(0, 0, 0, 0.2)\"),s.addColorStop(.49,\"rgba(0, 0, 0, 0.1)\"),s.addColorStop(.5,\"rgba(0, 0, 0, 0.5)\"),s.addColorStop(.51,\"rgba(0, 0, 0, 0.4)\"),s.addColorStop(1,\"rgba(0, 0, 0, 0)\"),this.ctx.clip(),this.ctx.fillStyle=s,this.ctx.fillRect(0,0,e,2*t.height),this.ctx.restore()}drawOuterShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath(),this.ctx.rect(t.left,t.top,t.width,t.height);const e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y});this.ctx.translate(e.x,e.y),this.ctx.rotate(Math.PI+this.shadow.angle+Math.PI/2);const i=this.ctx.createLinearGradient(0,0,this.shadow.width,0);0===this.shadow.direction?(this.ctx.translate(0,-100),i.addColorStop(0,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),i.addColorStop(1,\"rgba(0, 0, 0, 0)\")):(this.ctx.translate(-this.shadow.width,-100),i.addColorStop(0,\"rgba(0, 0, 0, 0)\"),i.addColorStop(1,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\")),this.ctx.clip(),this.ctx.fillStyle=i,this.ctx.fillRect(0,0,this.shadow.width,2*t.height),this.ctx.restore()}drawInnerShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath();const e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y}),i=this.convertRectToGlobal(this.pageRect);this.ctx.moveTo(i.topLeft.x,i.topLeft.y),this.ctx.lineTo(i.topRight.x,i.topRight.y),this.ctx.lineTo(i.bottomRight.x,i.bottomRight.y),this.ctx.lineTo(i.bottomLeft.x,i.bottomLeft.y),this.ctx.translate(e.x,e.y),this.ctx.rotate(Math.PI+this.shadow.angle+Math.PI/2);const s=3*this.shadow.width/4,n=this.ctx.createLinearGradient(0,0,s,0);0===this.shadow.direction?(this.ctx.translate(-s,-100),n.addColorStop(1,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(.9,\"rgba(0, 0, 0, 0.05)\"),n.addColorStop(.7,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(0,\"rgba(0, 0, 0, 0)\")):(this.ctx.translate(0,-100),n.addColorStop(0,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(.1,\"rgba(0, 0, 0, 0.05)\"),n.addColorStop(.3,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(1,\"rgba(0, 0, 0, 0)\")),this.ctx.clip(),this.ctx.fillStyle=n,this.ctx.fillRect(0,0,s,2*t.height),this.ctx.restore()}clear(){this.ctx.fillStyle=\"white\",this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height)}}class d{constructor(t,e,i){this.touchPoint=null,this.swipeTimeout=250,this.onResize=()=>{this.update()},this.onMouseDown=t=>{if(this.checkTarget(t.target)){const e=this.getMousePos(t.clientX,t.clientY);this.app.startUserTouch(e),t.preventDefault()}},this.onTouchStart=t=>{if(this.checkTarget(t.target)&&t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);this.touchPoint={point:i,time:Date.now()},setTimeout(()=>{null!==this.touchPoint&&this.app.startUserTouch(i)},this.swipeTimeout),this.app.getSettings().mobileScrollSupport||t.preventDefault()}},this.onMouseUp=t=>{const e=this.getMousePos(t.clientX,t.clientY);this.app.userStop(e)},this.onMouseMove=t=>{const e=this.getMousePos(t.clientX,t.clientY);this.app.userMove(e,!1)},this.onTouchMove=t=>{if(t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);this.app.getSettings().mobileScrollSupport?(null!==this.touchPoint&&(Math.abs(this.touchPoint.point.x-i.x)>10||\"read\"!==this.app.getState())&&t.cancelable&&this.app.userMove(i,!0),\"read\"!==this.app.getState()&&t.preventDefault()):this.app.userMove(i,!0)}},this.onTouchEnd=t=>{if(t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);let s=!1;if(null!==this.touchPoint){const t=i.x-this.touchPoint.point.x,e=Math.abs(i.y-this.touchPoint.point.y);Math.abs(t)>this.swipeDistance&&e<2*this.swipeDistance&&Date.now()-this.touchPoint.time<this.swipeTimeout&&(t>0?this.app.flipPrev(this.touchPoint.point.y<this.app.getRender().getRect().height/2?\"top\":\"bottom\"):this.app.flipNext(this.touchPoint.point.y<this.app.getRender().getRect().height/2?\"top\":\"bottom\"),s=!0),this.touchPoint=null}this.app.userStop(i,s)}},this.parentElement=t,t.classList.add(\"stf__parent\"),t.insertAdjacentHTML(\"afterbegin\",'<div class=\"stf__wrapper\"></div>'),this.wrapper=t.querySelector(\".stf__wrapper\"),this.app=e;const s=this.app.getSettings().usePortrait?1:2;t.style.minWidth=i.minWidth*s+\"px\",t.style.minHeight=i.minHeight+\"px\",\"fixed\"===i.size&&(t.style.minWidth=i.width*s+\"px\",t.style.minHeight=i.height+\"px\"),i.autoSize&&(t.style.width=\"100%\",t.style.maxWidth=2*i.maxWidth+\"px\"),t.style.display=\"block\",window.addEventListener(\"resize\",this.onResize,!1),this.swipeDistance=i.swipeDistance}destroy(){this.app.getSettings().useMouseEvents&&this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}getDistElement(){return this.distElement}getWrapper(){return this.wrapper}setOrientationStyle(t){this.wrapper.classList.remove(\"--portrait\",\"--landscape\"),\"portrait\"===t?(this.app.getSettings().autoSize&&(this.wrapper.style.paddingBottom=this.app.getSettings().height/this.app.getSettings().width*100+\"%\"),this.wrapper.classList.add(\"--portrait\")):(this.app.getSettings().autoSize&&(this.wrapper.style.paddingBottom=this.app.getSettings().height/(2*this.app.getSettings().width)*100+\"%\"),this.wrapper.classList.add(\"--landscape\")),this.update()}removeHandlers(){window.removeEventListener(\"resize\",this.onResize),this.distElement.removeEventListener(\"mousedown\",this.onMouseDown),this.distElement.removeEventListener(\"touchstart\",this.onTouchStart),window.removeEventListener(\"mousemove\",this.onMouseMove),window.removeEventListener(\"touchmove\",this.onTouchMove),window.removeEventListener(\"mouseup\",this.onMouseUp),window.removeEventListener(\"touchend\",this.onTouchEnd)}setHandlers(){window.addEventListener(\"resize\",this.onResize,!1),this.app.getSettings().useMouseEvents&&(this.distElement.addEventListener(\"mousedown\",this.onMouseDown),this.distElement.addEventListener(\"touchstart\",this.onTouchStart),window.addEventListener(\"mousemove\",this.onMouseMove),window.addEventListener(\"touchmove\",this.onTouchMove,{passive:!this.app.getSettings().mobileScrollSupport}),window.addEventListener(\"mouseup\",this.onMouseUp),window.addEventListener(\"touchend\",this.onTouchEnd))}getMousePos(t,e){const i=this.distElement.getBoundingClientRect();return{x:t-i.left,y:e-i.top}}checkTarget(t){return!this.app.getSettings().clickEventForward||![\"a\",\"button\"].includes(t.tagName.toLowerCase())}}class p extends d{constructor(t,e,i,s){super(t,e,i),this.wrapper.insertAdjacentHTML(\"afterbegin\",'<div class=\"stf__block\"></div>'),this.distElement=t.querySelector(\".stf__block\"),this.items=s;for(const t of s)this.distElement.appendChild(t);this.setHandlers()}clear(){for(const t of this.items)this.parentElement.appendChild(t)}updateItems(t){this.removeHandlers(),this.distElement.innerHTML=\"\";for(const e of t)this.distElement.appendChild(e);this.items=t,this.setHandlers()}update(){this.app.getRender().update()}}class c extends d{constructor(t,e,i){super(t,e,i),this.wrapper.innerHTML='<canvas class=\"stf__canvas\"></canvas>',this.canvas=t.querySelectorAll(\"canvas\")[0],this.distElement=this.canvas,this.resizeCanvas(),this.setHandlers()}resizeCanvas(){const t=getComputedStyle(this.canvas),e=parseInt(t.getPropertyValue(\"width\"),10),i=parseInt(t.getPropertyValue(\"height\"),10);this.canvas.width=e,this.canvas.height=i}getCanvas(){return this.canvas}update(){this.resizeCanvas(),this.app.getRender().update()}}class u extends g{constructor(t,e,i){super(t,e),this.outerShadow=null,this.innerShadow=null,this.hardShadow=null,this.hardInnerShadow=null,this.element=i,this.createShadows()}createShadows(){this.element.insertAdjacentHTML(\"beforeend\",'<div class=\"stf__outerShadow\"></div>\\n             <div class=\"stf__innerShadow\"></div>\\n             <div class=\"stf__hardShadow\"></div>\\n             <div class=\"stf__hardInnerShadow\"></div>'),this.outerShadow=this.element.querySelector(\".stf__outerShadow\"),this.innerShadow=this.element.querySelector(\".stf__innerShadow\"),this.hardShadow=this.element.querySelector(\".stf__hardShadow\"),this.hardInnerShadow=this.element.querySelector(\".stf__hardInnerShadow\")}clearShadow(){super.clearShadow(),this.outerShadow.style.cssText=\"display: none\",this.innerShadow.style.cssText=\"display: none\",this.hardShadow.style.cssText=\"display: none\",this.hardInnerShadow.style.cssText=\"display: none\"}reload(){this.element.querySelector(\".stf__outerShadow\")||this.createShadows()}drawHardInnerShadow(){const t=this.getRect(),e=this.shadow.progress>100?200-this.shadow.progress:this.shadow.progress;let i=(100-e)*(2.5*t.pageWidth)/100+20;i>t.pageWidth&&(i=t.pageWidth);let s=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+5).toString(10)};\\n            width: ${i}px;\\n            height: ${t.height}px;\\n            background: linear-gradient(to right,\\n                rgba(0, 0, 0, ${this.shadow.opacity*e/100}) 5%,\\n                rgba(0, 0, 0, 0) 100%);\\n            left: ${t.left+t.width/2}px;\\n            transform-origin: 0 0;\\n        `;s+=0===this.getDirection()&&this.shadow.progress>100||1===this.getDirection()&&this.shadow.progress<=100?\"transform: translate3d(0, 0, 0);\":\"transform: translate3d(0, 0, 0) rotateY(180deg);\",this.hardInnerShadow.style.cssText=s}drawHardOuterShadow(){const t=this.getRect();let e=(100-(this.shadow.progress>100?200-this.shadow.progress:this.shadow.progress))*(2.5*t.pageWidth)/100+20;e>t.pageWidth&&(e=t.pageWidth);let i=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+4).toString(10)};\\n            width: ${e}px;\\n            height: ${t.height}px;\\n            background: linear-gradient(to left, rgba(0, 0, 0, ${this.shadow.opacity}) 5%, rgba(0, 0, 0, 0) 100%);\\n            left: ${t.left+t.width/2}px;\\n            transform-origin: 0 0;\\n        `;i+=0===this.getDirection()&&this.shadow.progress>100||1===this.getDirection()&&this.shadow.progress<=100?\"transform: translate3d(0, 0, 0) rotateY(180deg);\":\"transform: translate3d(0, 0, 0);\",this.hardShadow.style.cssText=i}drawInnerShadow(){const t=this.getRect(),e=3*this.shadow.width/4,i=0===this.getDirection()?e:0,s=0===this.getDirection()?\"to left\":\"to right\",h=this.convertToGlobal(this.shadow.pos),r=this.shadow.angle+3*Math.PI/2,a=[this.pageRect.topLeft,this.pageRect.topRight,this.pageRect.bottomRight,this.pageRect.bottomLeft];let o=\"polygon( \";for(const t of a){let e=1===this.getDirection()?{x:-t.x+this.shadow.pos.x,y:t.y-this.shadow.pos.y}:{x:t.x-this.shadow.pos.x,y:t.y-this.shadow.pos.y};e=n.GetRotatedPoint(e,{x:i,y:100},r),o+=e.x+\"px \"+e.y+\"px, \"}o=o.slice(0,-2),o+=\")\";const g=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+10).toString(10)};\\n            width: ${e}px;\\n            height: ${2*t.height}px;\\n            background: linear-gradient(${s},\\n                rgba(0, 0, 0, ${this.shadow.opacity}) 5%,\\n                rgba(0, 0, 0, 0.05) 15%,\\n                rgba(0, 0, 0, ${this.shadow.opacity}) 35%,\\n                rgba(0, 0, 0, 0) 100%);\\n            transform-origin: ${i}px 100px;\\n            transform: translate3d(${h.x-i}px, ${h.y-100}px, 0) rotate(${r}rad);\\n            clip-path: ${o};\\n            -webkit-clip-path: ${o};\\n        `;this.innerShadow.style.cssText=g}drawOuterShadow(){const t=this.getRect(),e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y}),i=this.shadow.angle+3*Math.PI/2,s=1===this.getDirection()?this.shadow.width:0,h=0===this.getDirection()?\"to right\":\"to left\",r=[{x:0,y:0},{x:t.pageWidth,y:0},{x:t.pageWidth,y:t.height},{x:0,y:t.height}];let a=\"polygon( \";for(const t of r)if(null!==t){let e=1===this.getDirection()?{x:-t.x+this.shadow.pos.x,y:t.y-this.shadow.pos.y}:{x:t.x-this.shadow.pos.x,y:t.y-this.shadow.pos.y};e=n.GetRotatedPoint(e,{x:s,y:100},i),a+=e.x+\"px \"+e.y+\"px, \"}a=a.slice(0,-2),a+=\")\";const o=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+10).toString(10)};\\n            width: ${this.shadow.width}px;\\n            height: ${2*t.height}px;\\n            background: linear-gradient(${h}, rgba(0, 0, 0, ${this.shadow.opacity}), rgba(0, 0, 0, 0));\\n            transform-origin: ${s}px 100px;\\n            transform: translate3d(${e.x-s}px, ${e.y-100}px, 0) rotate(${i}rad);\\n            clip-path: ${a};\\n            -webkit-clip-path: ${a};\\n        `;this.outerShadow.style.cssText=o}drawLeftPage(){\"portrait\"!==this.orientation&&null!==this.leftPage&&(1===this.direction&&null!==this.flippingPage&&\"hard\"===this.flippingPage.getDrawingDensity()?(this.leftPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.leftPage.setHardDrawingAngle(180+this.flippingPage.getHardAngle()),this.leftPage.draw(this.flippingPage.getDrawingDensity())):this.leftPage.simpleDraw(0))}drawRightPage(){null!==this.rightPage&&(0===this.direction&&null!==this.flippingPage&&\"hard\"===this.flippingPage.getDrawingDensity()?(this.rightPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.rightPage.setHardDrawingAngle(180+this.flippingPage.getHardAngle()),this.rightPage.draw(this.flippingPage.getDrawingDensity())):this.rightPage.simpleDraw(1))}drawBottomPage(){if(null===this.bottomPage)return;const t=null!=this.flippingPage?this.flippingPage.getDrawingDensity():null;\"portrait\"===this.orientation&&1===this.direction||(this.bottomPage.getElement().style.zIndex=(this.getSettings().startZIndex+3).toString(10),this.bottomPage.draw(t))}drawFrame(){this.clear(),this.drawLeftPage(),this.drawRightPage(),this.drawBottomPage(),null!=this.flippingPage&&(this.flippingPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.flippingPage.draw()),null!=this.shadow&&null!==this.flippingPage&&(\"soft\"===this.flippingPage.getDrawingDensity()?(this.drawOuterShadow(),this.drawInnerShadow()):(this.drawHardOuterShadow(),this.drawHardInnerShadow()))}clear(){for(const t of this.app.getPageCollection().getPages())t!==this.leftPage&&t!==this.rightPage&&t!==this.flippingPage&&t!==this.bottomPage&&(t.getElement().style.cssText=\"display: none\"),t.getTemporaryCopy()!==this.flippingPage&&t.hideTemporaryCopy()}update(){super.update(),null!==this.rightPage&&this.rightPage.setOrientation(1),null!==this.leftPage&&this.leftPage.setOrientation(0)}}class w{constructor(){this._default={startPage:0,size:\"fixed\",width:0,height:0,minWidth:0,maxWidth:0,minHeight:0,maxHeight:0,drawShadow:!0,flippingTime:1e3,usePortrait:!0,startZIndex:0,autoSize:!0,maxShadowOpacity:1,showCover:!1,mobileScrollSupport:!0,swipeDistance:30,clickEventForward:!0,useMouseEvents:!0,showPageCorners:!0,disableFlipByClick:!1}}getSettings(t){const e=this._default;if(Object.assign(e,t),\"stretch\"!==e.size&&\"fixed\"!==e.size)throw new Error('Invalid size type. Available only \"fixed\" and \"stretch\" value');if(e.width<=0||e.height<=0)throw new Error(\"Invalid width or height\");if(e.flippingTime<=0)throw new Error(\"Invalid flipping time\");return\"stretch\"===e.size?(e.minWidth<=0&&(e.minWidth=100),e.maxWidth<e.minWidth&&(e.maxWidth=2e3),e.minHeight<=0&&(e.minHeight=100),e.maxHeight<e.minHeight&&(e.maxHeight=2e3)):(e.minWidth=e.width,e.maxWidth=e.width,e.minHeight=e.height,e.maxHeight=e.height),e}}!function(t,e){void 0===e&&(e={});var i=e.insertAt;if(t&&\"undefined\"!=typeof document){var s=document.head||document.getElementsByTagName(\"head\")[0],n=document.createElement(\"style\");n.type=\"text/css\",\"top\"===i&&s.firstChild?s.insertBefore(n,s.firstChild):s.appendChild(n),n.styleSheet?n.styleSheet.cssText=t:n.appendChild(document.createTextNode(t))}}(\".stf__parent {\\n  position: relative;\\n  display: block;\\n  box-sizing: border-box;\\n  transform: translateZ(0);\\n\\n  -ms-touch-action: pan-y;\\n  touch-action: pan-y;\\n}\\n\\n.sft__wrapper {\\n  position: relative;\\n  width: 100%;\\n  box-sizing: border-box;\\n}\\n\\n.stf__parent canvas {\\n  position: absolute;\\n  width: 100%;\\n  height: 100%;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__block {\\n  position: absolute;\\n  width: 100%;\\n  height: 100%;\\n  box-sizing: border-box;\\n  perspective: 2000px;\\n}\\n\\n.stf__item {\\n  display: none;\\n  position: absolute;\\n  transform-style: preserve-3d;\\n}\\n\\n.stf__outerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__innerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__hardShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__hardInnerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\");class x extends class{constructor(){this.events=new Map}on(t,e){return this.events.has(t)?this.events.get(t).push(e):this.events.set(t,[e]),this}off(t){this.events.delete(t)}trigger(t,e,i=null){if(this.events.has(t))for(const s of this.events.get(t))s({data:i,object:e})}}{constructor(t,e){super(),this.isUserTouch=!1,this.isUserMove=!1,this.setting=null,this.pages=null,this.setting=(new w).getSettings(e),this.block=t}destroy(){this._arivDestroyed=true,this.render&&this.render.stop(),this.ui&&this.ui.destroy(),this.block.remove()}update(){this.render.update(),this.pages.show()}loadFromImages(t){this.ui=new c(this.block,this,this.setting);const e=this.ui.getCanvas();this.render=new l(this,this.setting,e),this.flipController=new o(this.render,this),this.pages=new s(this,this.render,t),this.pages.load(),this.render.start(),this.pages.show(this.setting.startPage),setTimeout(()=>{if(!this._arivDestroyed){this.ui.update(),this.trigger(\"init\",this,{page:this.setting.startPage,mode:this.render.getOrientation()})}},1)}loadFromHTML(t){this.ui=new p(this.block,this,this.setting,t),this.render=new u(this,this.setting,this.ui.getDistElement()),this.flipController=new o(this.render,this),this.pages=new r(this,this.render,this.ui.getDistElement(),t),this.pages.load(),this.render.start(),this.pages.show(this.setting.startPage),setTimeout(()=>{if(!this._arivDestroyed){this.ui.update(),this.trigger(\"init\",this,{page:this.setting.startPage,mode:this.render.getOrientation()})}},1)}updateFromImages(t){const e=this.pages.getCurrentPageIndex();this.pages.destroy(),this.pages=new s(this,this.render,t),this.pages.load(),this.pages.show(e),this.trigger(\"update\",this,{page:e,mode:this.render.getOrientation()})}updateFromHtml(t){const e=this.pages.getCurrentPageIndex();this.pages.destroy(),this.pages=new r(this,this.render,this.ui.getDistElement(),t),this.pages.load(),this.ui.updateItems(t),this.render.reload(),this.pages.show(e),this.trigger(\"update\",this,{page:e,mode:this.render.getOrientation()})}clear(){this.pages.destroy(),this.ui.clear()}turnToPrevPage(){this.pages.showPrev()}turnToNextPage(){this.pages.showNext()}turnToPage(t){this.pages.show(t)}flipNext(t=\"top\"){this.flipController.flipNext(t)}flipPrev(t=\"top\"){this.flipController.flipPrev(t)}flip(t,e=\"top\"){this.flipController.flipToPage(t,e)}updateState(t){this.trigger(\"changeState\",this,t)}updatePageIndex(t){this.trigger(\"flip\",this,t)}updateOrientation(t){this.ui.setOrientationStyle(t),this.update(),this.trigger(\"changeOrientation\",this,t)}getPageCount(){return this.pages.getPageCount()}getCurrentPageIndex(){return this.pages.getCurrentPageIndex()}getPage(t){return this.pages.getPage(t)}getRender(){return this.render}getFlipController(){return this.flipController}getOrientation(){return this.render.getOrientation()}getBoundsRect(){return this.render.getRect()}getSettings(){return this.setting}getUI(){return this.ui}getState(){return this.flipController.getState()}getPageCollection(){return this.pages}startUserTouch(t){this.mousePosition=t,this.isUserTouch=!0,this.isUserMove=!1}userMove(t,e){this.isUserTouch||e||!this.setting.showPageCorners?this.isUserTouch&&n.GetDistanceBetweenTwoPoint(this.mousePosition,t)>5&&(this.isUserMove=!0,this.flipController.fold(t)):this.flipController.showCorner(t)}userStop(t,e=!1){this.isUserTouch&&(this.isUserTouch=!1,e||(this.isUserMove?this.flipController.stopMove():this.flipController.flip(t)))}}window.OfflinePageFlip=x;\n</script><script>\nconst images=@@IMAGES@@;const ratio=@@RATIO@@;\n// A brief local paper rustle; no network call, media asset or voice interference.\nlet paperAudioContext=null,paperRustleBuffer=null,paperSoundEnabled=true;\nfunction unlockPaperSound(){\n if(!paperSoundEnabled)return;\n try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!paperAudioContext)paperAudioContext=new Audio();\n if(paperAudioContext.state==='suspended')paperAudioContext.resume().catch(()=>{});}\n catch{}\n}\n// Actual public-domain hardcover page turn: planish, Turning a page (2007).\n// Source: https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg\nconst PAPER_TURN_PCM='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5P8tAAAABAA9AMv/GAD8//T/CADo/yQABADw/yQAFADo/yAACADg/0EAx/8cABwA0/8tANj/DAAQANj/DAAQANj/CAAMAMv/CAAUAL//LQAAANz/JADs//T/EADw/xAA4P8UAPT/BADs/wQACADw/wAAAAD8/wAA/P8AAAAAAAAMAPT/AAAUAPD/CAAAAAQAFADg/yAA9P8AAAAABAAEAPz/CAD4/wwA+P/8/wgA9P8AAAQA/P8AAAQAAAAAAAQA/P8EAAQA/P8AAAQA/P/8/wQAAAAAAAAABAD8/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';\nfunction playPaperSound(){\n if(!paperSoundEnabled||!paperAudioContext||paperAudioContext.state!=='running')return;\n try{const ctx=paperAudioContext;\n if(!paperRustleBuffer){const raw=atob(PAPER_TURN_PCM);paperRustleBuffer=ctx.createBuffer(1,raw.length/2,16000);const a=paperRustleBuffer.getChannelData(0);\n for(let i=0;i<a.length;i++){let n=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);if(n>=32768)n-=65536;a[i]=n/32768;}}\n const sound=ctx.createBufferSource();sound.buffer=paperRustleBuffer;\n const gain=ctx.createGain();gain.gain.value=.20;sound.connect(gain);gain.connect(ctx.destination);sound.start();}catch{}\n}\nfunction paperSoundToggle(button){\n button.textContent=paperSoundEnabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(paperSoundEnabled));button.setAttribute('aria-label','Page-turn sound '+(paperSoundEnabled?'on':'off'));\n}\n\nconst stage=document.getElementById('stage'),prev=document.getElementById('prev'),next=document.getElementById('next'),count=document.getElementById('count'),zoomButton=document.getElementById('zoom'),hint=document.getElementById('hint');let page=0,flip=null,zoomed=false,cleanup=null;\nfunction refresh(){count.textContent=(page+1)+' / '+images.length;prev.disabled=page===0;next.disabled=page===images.length-1;}\nfunction mount(){if(cleanup){cleanup();cleanup=null}if(flip){flip.destroy();flip=null}stage.replaceChildren();stage.classList.remove('zoom');zoomed=false;zoomButton.textContent='Zoom';hint.textContent='Drag a page corner or swipe left or right.';\nconst hLimit=Math.max(180,window.innerHeight-document.querySelector('header').offsetHeight-document.querySelector('nav').offsetHeight-36);const w=Math.floor(Math.min(window.innerWidth-12,hLimit/ratio,800)),h=Math.round(w*ratio);const host=document.createElement('div');host.className='paper-host';host.style.cssText='width:'+w+'px;height:'+h+'px';stage.append(host);\nconst nodes=images.map((data,i)=>{const el=document.createElement('div');el.className='paper-sheet';el.dataset.density='soft';const img=document.createElement('img');img.className='paper-image';img.src=data;img.alt='Page '+(i+1);img.draggable=false;el.append(img);return el});\nconst f=new window.OfflinePageFlip(host,{width:w,height:h,size:'fixed',autoSize:false,usePortrait:true,startPage:page,showCover:false,drawShadow:true,maxShadowOpacity:.45,flippingTime:650,mobileScrollSupport:false,useMouseEvents:true,swipeDistance:28,showPageCorners:true,clickEventForward:false});flip=f;f.on('flip',e=>{if(flip===f){if(e.data!==page)playPaperSound();page=e.data;refresh()}});f.loadFromHTML(nodes);\nlet start=null,timer=null;const down=(x,y)=>{clearTimeout(timer);start={x,y,page}},up=(x,y)=>{const first=start;start=null;if(!first)return;const dx=x-first.x,dy=y-first.y;if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*.65)return;const d=dx<0?1:-1;if(first.page+d<0||first.page+d>=images.length)return;const go=()=>{if(flip!==f||page!==first.page)return;if(f.getState()!=='read'){timer=setTimeout(()=>{if(flip===f&&page===first.page&&f.getState()==='read')d>0?f.flipNext('bottom'):f.flipPrev('bottom')},700);return}d>0?f.flipNext('bottom'):f.flipPrev('bottom')};timer=setTimeout(go,120)};\nconst md=e=>down(e.clientX,e.clientY),mu=e=>up(e.clientX,e.clientY),td=e=>{if(e.touches.length===1)down(e.touches[0].clientX,e.touches[0].clientY);else start=null},tu=e=>{if(e.changedTouches[0])up(e.changedTouches[0].clientX,e.changedTouches[0].clientY)};host.addEventListener('mousedown',md,true);window.addEventListener('mouseup',mu,true);host.addEventListener('touchstart',td,{capture:true,passive:true});window.addEventListener('touchend',tu,{capture:true,passive:true});cleanup=()=>{clearTimeout(timer);host.removeEventListener('mousedown',md,true);window.removeEventListener('mouseup',mu,true);host.removeEventListener('touchstart',td,true);window.removeEventListener('touchend',tu,true)};refresh()}\nfunction turn(delta){if(zoomed)mount();if(flip&&flip.getState()==='read')delta>0?flip.flipNext('bottom'):flip.flipPrev('bottom')}\nconst soundButton=document.getElementById('sound');paperSoundToggle(soundButton);soundButton.onclick=()=>{paperSoundEnabled=!paperSoundEnabled;paperSoundToggle(soundButton);unlockPaperSound()};document.body.addEventListener('pointerdown',unlockPaperSound,{passive:true});prev.onclick=()=>{unlockPaperSound();turn(-1)};next.onclick=()=>{unlockPaperSound();turn(1)};zoomButton.onclick=()=>{if(zoomed){mount();return}if(cleanup){cleanup();cleanup=null}if(flip){flip.destroy();flip=null}zoomed=true;stage.classList.add('zoom');const img=document.createElement('img');img.src=images[page];img.alt='Page '+(page+1);img.style.width=Math.max(window.innerWidth*1.8,700)+'px';stage.replaceChildren(img);zoomButton.textContent='Fit';hint.textContent='Pan to read. Tap Fit to turn pages.'};window.addEventListener('keydown',e=>{if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1)});let resize;window.addEventListener('resize',()=>{clearTimeout(resize);if(!zoomed)resize=setTimeout(mount,170)});mount();\n</script></body></html>";

function buildOfflineFlipbook(card,images,ratio){
 if(!card||!Array.isArray(images)||images.length!==card.pageCount||images.length===0||!images.every(x=>typeof x==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x))||!Number.isFinite(ratio)||ratio<=0)throw Error('Flipbook pages are not ready.');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const kind=card.kind==='contents'||card.key.startsWith('contents-')?'Contents':'Approved Sample';
 const title='Class '+card.classNumber+' '+card.subject+' · '+card.title;
 const data={'@@TITLE@@':esc('SciMentra · '+title),'@@LABEL@@':esc(title+' · '+kind),'@@COUNT@@':String(images.length),'@@IMAGES@@':JSON.stringify(images),'@@RATIO@@':String(ratio)};
 return OFFLINE_FLIPBOOK_TEMPLATE.replace(/@@(?:TITLE|LABEL|COUNT|IMAGES|RATIO)@@/g,s=>data[s]);
}
// Native user-tapped download anchor. Avoid synthetic clicks and keep the
// URL alive long enough for Android's download manager to take ownership.
function prepareOfflineDownload(v){
 if(!v.download||v.downloadUrl||!v.imagesReady||v.images?.length!==v.card.pageCount)return;
 try{
  const html=buildOfflineFlipbook(v.card,v.images,v.ratio);
  const url=URL.createObjectURL(new Blob([html],{type:'application/octet-stream'}));
  v.downloadUrl=url;v.download.href=url;v.download.download='SciMentra-'+v.card.key+'-flipbook.html';
  v.download.textContent='Download Flipbook';v.download.setAttribute('aria-disabled','false');v.download.tabIndex=0;
  v.downloadNote.textContent='Saves '+v.download.download+' to Downloads. Open the file in Chrome.';
 }catch(e){v.download.textContent='Download unavailable';v.downloadNote.textContent='Please reopen the book and try again.';}
}
function downloadOfflineFlipbook(v,event){
 if(sampleView!==v||!v.downloadUrl){event?.preventDefault();return;}
 idleActivity();
 v.downloadNote.textContent='Look for '+v.download.download+' in Chrome → Downloads. If no file appears, open Ariv directly in Chrome instead of an in-app browser.';
}

// A brief local paper rustle; no network call, media asset or voice interference.
let paperAudioContext=null,paperRustleBuffer=null,paperSoundEnabled=true;
function unlockPaperSound(){
 if(!paperSoundEnabled)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!paperAudioContext)paperAudioContext=new Audio();
 if(paperAudioContext.state==='suspended')paperAudioContext.resume().catch(()=>{});}
 catch{}
}
// Actual public-domain hardcover page turn: planish, Turning a page (2007).
// Source: https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg
const PAPER_TURN_PCM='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5P8tAAAABAA9AMv/GAD8//T/CADo/yQABADw/yQAFADo/yAACADg/0EAx/8cABwA0/8tANj/DAAQANj/DAAQANj/CAAMAMv/CAAUAL//LQAAANz/JADs//T/EADw/xAA4P8UAPT/BADs/wQACADw/wAAAAD8/wAA/P8AAAAAAAAMAPT/AAAUAPD/CAAAAAQAFADg/yAA9P8AAAAABAAEAPz/CAD4/wwA+P/8/wgA9P8AAAQA/P8AAAQAAAAAAAQA/P8EAAQA/P8AAAQA/P/8/wQAAAAAAAAABAD8/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
function playPaperSound(){
 if(!paperSoundEnabled||!paperAudioContext||paperAudioContext.state!=='running')return;
 try{const ctx=paperAudioContext;
 if(!paperRustleBuffer){const raw=atob(PAPER_TURN_PCM);paperRustleBuffer=ctx.createBuffer(1,raw.length/2,16000);const a=paperRustleBuffer.getChannelData(0);
 for(let i=0;i<a.length;i++){let n=raw.charCodeAt(i*2)|(raw.charCodeAt(i*2+1)<<8);if(n>=32768)n-=65536;a[i]=n/32768;}}
 const sound=ctx.createBufferSource();sound.buffer=paperRustleBuffer;
 const gain=ctx.createGain();gain.gain.value=.20;sound.connect(gain);gain.connect(ctx.destination);sound.start();}catch{}
}
function paperSoundToggle(button){
 button.textContent=paperSoundEnabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(paperSoundEnabled));button.setAttribute('aria-label','Page-turn sound '+(paperSoundEnabled?'on':'off'));
}

function closeSample(){
 const v=sampleView;sampleView=null;
 if(v){v.paperZoom?.destroy();if(v.downloadUrl){const oldUrl=v.downloadUrl;setTimeout(()=>URL.revokeObjectURL(oldUrl),120000);}destroyPaper(v);v.renderTask?.cancel?.();v.prepareTask?.cancel?.();v.loadingTask?.destroy?.().catch?.(()=>{});v.images=[];}
 const dialog=$('sampleDialog');if(dialog?.open)dialog.close();
 if(v?.book&&v?.panel&&!v.panel.contains(v.book))v.panel.append(v.book);
}
function samplePdfLibrary(){
 if(!pdfModule)pdfModule=import(SAMPLE_ROOT+'pdfjs/pdf.min.mjs').then(lib=>{lib.GlobalWorkerOptions.workerSrc=SAMPLE_ROOT+'pdfjs/pdf.worker.min.mjs';return lib}).catch(e=>{pdfModule=null;throw e;});
 return pdfModule;
}
let paperModule=null;
function paperLibrary(){
 if(!paperModule)paperModule=import(SAMPLE_ROOT+'pageflip/page-flip.mjs').catch(e=>{paperModule=null;throw e;});
 return paperModule;
}
function destroyPaper(v){
 if(v?.gestureCleanup){v.gestureCleanup();v.gestureCleanup=null;}
 if(v?.flip){try{v.flip.destroy()}catch{}v.flip=null;}
 if(v?.viewport){v.viewport.classList.remove('paper-mode');v.viewport.style.height='';}
}
function sampleButtons(v){
 const busy=!v.imagesReady||v.flipping;
 v.prev.disabled=busy||v.page<=1;v.next.disabled=busy||v.page>=v.card.pageCount;
 v.counter.textContent=v.page+' / '+v.card.pageCount;if(v.download)prepareOfflineDownload(v);
}
function mountPaper(v){
 if(sampleView!==v||!v.imagesReady||v.zoom!==1)return false;
 v.paperZoom?.reset();destroyPaper(v);
 const wide=Math.max(180,v.viewport.clientWidth||320);
 const heightLimit=Math.max(200,Math.floor(window.innerHeight*(v.enlarged?.68:.67)));
 const w=Math.max(150,Math.floor(Math.min(wide-2,heightLimit/v.ratio)));
 const h=Math.round(w*v.ratio);
 const host=el('div','paper-host');host.style.width=w+'px';host.style.height=h+'px';
 v.viewport.classList.add('paper-mode');v.viewport.style.height=(h+2)+'px';v.viewport.replaceChildren(host);
 const pages=v.images.map((data,i)=>{const page=el('div','paper-sheet');page.dataset.density='soft';const img=el('img','paper-image');img.src=data;img.alt='Sample page '+(i+1)+' of '+v.images.length;img.draggable=false;page.append(img);return page;});
 try{
  const flip=new v.PageFlip(host,{width:w,height:h,size:'fixed',autoSize:false,usePortrait:true,startPage:v.page-1,showCover:false,drawShadow:true,maxShadowOpacity:.45,flippingTime:650,mobileScrollSupport:false,useMouseEvents:true,swipeDistance:28,showPageCorners:true,clickEventForward:false});
  v.flip=flip;v.flipping=false;
  flip.on('flip',event=>{if(sampleView!==v||v.flip!==flip)return;const nextPage=event.data+1;v.paperZoom?.reset();if(nextPage!==v.page){idleActivity();playPaperSound();}v.page=nextPage;v.displayedPage=v.page;sampleButtons(v);});
  flip.on('changeState',event=>{if(sampleView!==v||v.flip!==flip)return;v.flipping=event.data==='flipping'||event.data==='user_fold';sampleButtons(v);});
  flip.loadFromHTML(pages);
  // The flip library tracks the actual dragged fold. Also handle horizontal
  // swipes that the browser does not pass through as a complete corner gesture.
  let dragStart=null,gestureTimer=null;
  const start=(x,y)=>{if(gestureTimer)clearTimeout(gestureTimer);dragStart={x,y,page:v.page};};
  const end=(x,y)=>{const origin=dragStart;dragStart=null;if(!origin)return;const dx=x-origin.x,dy=y-origin.y;if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*.65)return;
   const direction=dx<0?1:-1;if(origin.page+direction<1||origin.page+direction>v.card.pageCount)return;
   const check=()=>{if(sampleView!==v||v.flip!==flip||v.page!==origin.page)return;if(flip.getState()!=='read'){gestureTimer=setTimeout(()=>{if(sampleView===v&&v.flip===flip&&v.page===origin.page&&flip.getState()==='read'){if(direction>0)flip.flipNext('bottom');else flip.flipPrev('bottom');}},700);return;}if(direction>0)flip.flipNext('bottom');else flip.flipPrev('bottom');};
   gestureTimer=setTimeout(check,120);
  };
  const mouseStart=e=>start(e.clientX,e.clientY),mouseEnd=e=>end(e.clientX,e.clientY);
  const touchStart=e=>{if(e.touches.length===1)start(e.touches[0].clientX,e.touches[0].clientY);else dragStart=null;},touchEnd=e=>{const t=e.changedTouches[0];if(t)end(t.clientX,t.clientY);};
  host.addEventListener('mousedown',mouseStart,true);window.addEventListener('mouseup',mouseEnd,true);
  host.addEventListener('touchstart',touchStart,{capture:true,passive:true});window.addEventListener('touchend',touchEnd,{capture:true,passive:true});
  v.gestureCleanup=()=>{if(gestureTimer)clearTimeout(gestureTimer);host.removeEventListener('mousedown',mouseStart,true);window.removeEventListener('mouseup',mouseEnd,true);host.removeEventListener('touchstart',touchStart,true);window.removeEventListener('touchend',touchEnd,true);};
  v.displayedPage=v.page;sampleButtons(v);v.status.textContent='Drag a page corner or swipe left/right to turn pages.';return true;
 }catch(e){destroyPaper(v);v.status.textContent='Paper turn could not start. Use Previous or Next to read the sample.';return false;}
}
async function preparePaper(v){
 if(sampleView!==v||!v.doc)return;
 try{
  const lib=await paperLibrary();if(sampleView!==v)return;v.PageFlip=lib.PageFlip;
  v.images=[];v.imagesReady=false;
  v.status.textContent='Preparing paper turns…';sampleButtons(v);
  for(let i=1;i<=v.doc.numPages;i++){
   if(sampleView!==v)return;
   const page=await v.doc.getPage(i);
   if(sampleView!==v)return;
   const base=page.getViewport({scale:1});if(i===1)v.ratio=base.height/base.width;
   const viewport=page.getViewport({scale:Math.min(2.4,1250/base.width)});
   const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
   const task=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport});v.prepareTask=task;await task.promise;
   if(sampleView!==v)return;
   v.images.push(canvas.toDataURL('image/jpeg',.94));canvas.width=canvas.height=0;
  }
  if(sampleView!==v)return;
  v.imagesReady=true;v.flipping=false;
  if(v.zoom===1){if(!mountPaper(v))paintSample(v);}else sampleButtons(v);
 }catch(e){if(sampleView!==v)return;v.imagesReady=true;v.flipping=false;sampleButtons(v);v.status.textContent='Paper turn unavailable; you can still read the original sample pages.';}
}
// A separate zoom surface keeps two-finger gestures out of the page-flip engine.
// At 100% the original page-flip remains visible; enlarged pages can be panned.
function createSamplePaperZoom(v){
 const viewport=v.viewport, removers=[];
 let layer=null,picture=null,geometry=null,x=0,y=0,gesture=null,swipe=null,pinched=false,mouse=null;
 const listen=(target,type,fn,options)=>{target.addEventListener(type,fn,options);removers.push(()=>target.removeEventListener(type,fn,options));};
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
 const point=t=>{const r=viewport.getBoundingClientRect();return {x:t.clientX-r.left,y:t.clientY-r.top};};
 const measure=()=>{
  const r=viewport.getBoundingClientRect(),w=viewport.clientWidth||r.width,h=viewport.clientHeight||r.height;
  const canvas=viewport.querySelector('canvas.flipbook-page');
  const ratio=v.ratio||(canvas&&canvas.height/canvas.width)||1.4142;
  const bw=Math.min(w,h/ratio),bh=bw*ratio;
  return {w,h,bw,bh,ox:(w-bw)/2,oy:(h-bh)/2};
 };
 const geom=()=>geometry||(geometry=measure());
 const consume=e=>{if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();};
 const ensureLayer=()=>{
  if(layer?.isConnected)return true;
  const canvas=viewport.querySelector('canvas.flipbook-page');
  const src=v.images?.[v.page-1]||(canvas?canvas.toDataURL('image/png'):'');
  if(!src)return false;
  layer=document.createElement('div');layer.className='sample-zoom-layer';
  Object.assign(layer.style,{position:'absolute',inset:'0',overflow:'hidden',background:'#e2e8e9',zIndex:'5',touchAction:'none',pointerEvents:'none'});
  picture=document.createElement('img');picture.alt='Enlarged sample page '+v.page;picture.draggable=false;picture.src=src;
  Object.assign(picture.style,{position:'absolute',left:'0',top:'0',maxWidth:'none',margin:'0',transformOrigin:'0 0',pointerEvents:'none'});
  layer.append(picture);viewport.append(layer);return true;
 };
 const draw=()=>{
  const g=geom(),s=v.zoom;
  x=g.bw*s<=g.w?(g.w-g.bw*s)/2:clamp(x,g.w-g.bw*s,0);
  y=g.bh*s<=g.h?(g.h-g.bh*s)/2:clamp(y,g.h-g.bh*s,0);
  if(picture)Object.assign(picture.style,{width:g.bw+'px',height:g.bh+'px',transform:'translate('+x+'px,'+y+'px) scale('+s+')'});
  viewport.classList.toggle('is-sample-zoomed',s>1);
 };
 const reset=()=>{layer?.remove();layer=picture=geometry=null;x=y=0;v.zoom=1;gesture=swipe=mouse=null;pinched=false;viewport.classList.remove('is-sample-zoomed');};
 const apply=(next,anchor,ax,ay)=>{
  next=clamp(next,1,4);
  if(next<=1.001){layer?.remove();layer=picture=null;v.zoom=1;const g=geom();x=g.ox;y=g.oy;draw();return;}
  const g=geom();if(!ensureLayer())return;
  v.zoom=next;x=anchor.x-ax*next;y=anchor.y-ay*next;draw();
 };
 const setZoom=(next,anchor)=>{
  const g=geom();if(v.zoom===1&&!layer){x=g.ox;y=g.oy;}
  anchor=anchor||{x:g.w/2,y:g.h/2};
  apply(next,anchor,(anchor.x-x)/v.zoom,(anchor.y-y)/v.zoom);
 };
 const rebase=touches=>{
  const g=geom();if(v.zoom===1&&!layer){x=g.ox;y=g.oy;}
  if(touches.length>=2){
   const a=point(touches[0]),b=point(touches[1]),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
   gesture={kind:'pinch',distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),scale:v.zoom,ax:(mid.x-x)/v.zoom,ay:(mid.y-y)/v.zoom};pinched=true;
  }else if(touches.length===1){const p=point(touches[0]);gesture={kind:'drag',start:p,x,y};}
  else gesture=null;
 };
 listen(viewport,'touchstart',e=>{
  consume(e);if(!e.touches.length)return;
  if(e.touches.length===1&&!pinched)swipe=point(e.touches[0]);
  rebase(e.touches);
 },{capture:true,passive:false});
 listen(viewport,'touchmove',e=>{
  consume(e);const ts=e.touches;
  if(ts.length>=2){
   if(gesture?.kind!=='pinch')rebase(ts);
   const a=point(ts[0]),b=point(ts[1]),mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2},q=gesture;
   apply(q.scale*Math.hypot(a.x-b.x,a.y-b.y)/q.distance,mid,q.ax,q.ay);
  }else if(ts.length===1&&v.zoom>1&&gesture?.kind==='drag'){
   const p=point(ts[0]);x=gesture.x+p.x-gesture.start.x;y=gesture.y+p.y-gesture.start.y;draw();
  }
 },{capture:true,passive:false});
 const end=(e,cancelled)=>{
  consume(e);
  if(e.touches.length){rebase(e.touches);return;}
  const start=swipe,finish=e.changedTouches[0]?point(e.changedTouches[0]):null,wasPinch=pinched;
  gesture=swipe=null;pinched=false;
  if(!cancelled&&!wasPinch&&v.zoom===1&&start&&finish){
   const dx=finish.x-start.x,dy=finish.y-start.y;
   if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)turnSample(v,dx<0?1:-1);
  }
  if(v.zoom===1&&!v.flip&&v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);
 };
 listen(viewport,'touchend',e=>end(e,false),{capture:true,passive:false});
 listen(viewport,'touchcancel',e=>end(e,true),{capture:true,passive:false});
 listen(viewport,'mousedown',e=>{if(v.zoom<=1||e.button!==0)return;consume(e);mouse={p:point(e),x,y};},{capture:true});
 listen(window,'mousemove',e=>{if(!mouse)return;consume(e);const p=point(e);x=mouse.x+p.x-mouse.p.x;y=mouse.y+p.y-mouse.p.y;draw();},{capture:true});
 listen(window,'mouseup',e=>{if(mouse){consume(e);mouse=null;}},{capture:true});
 listen(viewport,'wheel',e=>{
  if(e.ctrlKey||e.metaKey){consume(e);setZoom(v.zoom*Math.exp(-e.deltaY*.008),point(e));}
  else if(v.zoom>1){consume(e);x-=e.deltaX;y-=e.deltaY;draw();}
 },{passive:false});
 viewport.style.position='relative';viewport.style.touchAction='none';viewport.tabIndex=0;
 return {setZoom,reset,destroy(){reset();for(const remove of removers)remove();}};
}

function switchSampleZoom(v,zoom){
 if(sampleView!==v)return;
 v.paperZoom?.setZoom(zoom);
 if(v.zoom===1&&!v.flip&&v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);
}
async function paintSample(v){
 if(sampleView!==v||!v.doc)return false;
 const revision=++v.revision;try{v.renderTask?.cancel?.()}catch{}
 v.status.textContent='Loading page '+v.page+'…';sampleButtons(v);
 try{
  const page=await v.doc.getPage(v.page);if(sampleView!==v||revision!==v.revision)return false;
  const natural=page.getViewport({scale:1});
  const frameWidth=Math.max(240,v.viewport.clientWidth||320);
  const cssWidth=Math.round(frameWidth*v.zoom);
  const dpr=Math.min(2,window.devicePixelRatio||1);
  const viewport=page.getViewport({scale:Math.min(3,cssWidth*dpr/natural.width)});
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.style.width=cssWidth+'px';canvas.style.height='auto';canvas.className='flipbook-page';canvas.setAttribute('aria-label','Sample page '+v.page+' of '+v.doc.numPages);
  const task=page.render({canvasContext:canvas.getContext('2d',{alpha:false}),viewport});v.renderTask=task;await task.promise;
  if(sampleView!==v||revision!==v.revision)return false;
  v.viewport.replaceChildren(canvas);v.displayedPage=v.page;v.viewport.scrollTop=0;v.viewport.scrollLeft=0;v.status.textContent=v.imagesReady?'':'Preparing paper turns…';return true;
 }catch(e){if(sampleView!==v||revision!==v.revision||e?.name==='RenderingCancelledException')return false;v.status.textContent='Unable to render this page. Please try opening the sample again.';return false}
}
function turnSample(v,step){
 if(sampleView!==v||!v.doc||v.flipping||!v.imagesReady)return;
 const next=Math.min(v.doc.numPages,Math.max(1,v.page+step));if(next===v.page)return;
 v.paperZoom?.reset();
 if(!v.flip&&v.images?.length===v.card.pageCount){v.zoom=1;mountPaper(v);}
 if(v.flip){if(step>0)v.flip.flipNext('bottom');else v.flip.flipPrev('bottom');return;}
 v.page=next;idleActivity();playPaperSound();paintSample(v);
}
function closeSampleDialog(){
 const v=sampleView,dialog=$('sampleDialog');if(dialog?.open)dialog.close();
 if(v?.book&&v.panel){v.panel.append(v.book);v.enlarged=false;v.paperZoom?.reset();if(v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);else paintSample(v)}
}
async function showSampleBook(card){
 if(!state.publicMode||!state.active||!card||! /^(?:contents-)?(mathematics|physics|chemistry|biology)-[6-9]$/.test(card.key)||!Number.isInteger(card.pageCount)||card.pageCount<1||card.pageCount>100)return false;
 clearTeamTour();closeSample();
 const root=$('teachingCard');if(!root)return false;
 const isContents=card.kind==='contents'||card.key.startsWith('contents-');
 $('teachingCardLabel').textContent=isContents?'Original textbook contents':'Original sample chapter';
 $('teachingContext').textContent='Class '+card.classNumber+' · '+card.subject;
 $('teachingTitle').textContent=card.title;
 $('teachingTopic').textContent='';$('teachingTopic').hidden=true;
 $('teachingCardSource').textContent=isContents?'Original textbook contents · Chapters and subtopics.':'Approved SciMentra sample edition · Original excerpt, not full textbook.';
 const list=$('teachingPoints');list.className='demo-surface sample-surface';
 const panel=el('li','sample-panel'),book=el('div','sample-book'),nav=el('div','demo-nav sample-nav');
 const prev=el('button','demo-btn','Previous'),next=el('button','demo-btn','Next'),counter=el('span','demo-counter','1 / '+card.pageCount);
 const controls=el('div','sample-zoom'),minus=el('button','demo-btn','−'),plus=el('button','demo-btn','+'),expand=el('button','demo-btn','Full screen'),sound=el('button','demo-btn','Sound on');
 const viewport=el('div','sample-viewport'),status=el('p','sample-status','Loading sample chapter…');
 const download=el('a','demo-btn sample-download','Preparing download…');download.setAttribute('aria-disabled','true');download.tabIndex=-1;download.style.textAlign='center';const pdfUrl=SAMPLE_ROOT+'samples/'+card.key+'.pdf';const downloadNote=el('p','sample-status','The download will become available when all sample pages are ready.');
 for(const b of [prev,next,minus,plus,sound,expand])b.type='button';prev.disabled=next.disabled=true;minus.setAttribute('aria-label','Zoom out');plus.setAttribute('aria-label','Zoom in');
 nav.append(prev,counter,next);controls.append(minus,plus,sound,expand);book.append(nav,controls,viewport,status,download,downloadNote);panel.append(book);list.replaceChildren(panel);root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});
 const v={card,panel,book,prev,next,counter,viewport,status,download,downloadNote,page:1,zoom:1,revision:0,doc:null,session:state.session,imagesReady:false,images:[],flip:null,flipping:false,enlarged:false};sampleView=v;
 v.paperZoom=createSamplePaperZoom(v);
 download.onclick=event=>downloadOfflineFlipbook(v,event);
 paperSoundToggle(sound);sound.onclick=()=>{paperSoundEnabled=!paperSoundEnabled;paperSoundToggle(sound);unlockPaperSound();};
 book.addEventListener('pointerdown',unlockPaperSound,{passive:true});
 prev.onclick=()=>{unlockPaperSound();turnSample(v,-1)};next.onclick=()=>{unlockPaperSound();turnSample(v,1)};
 minus.onclick=()=>switchSampleZoom(v,v.zoom-.25);
 plus.onclick=()=>switchSampleZoom(v,v.zoom+.25);
 expand.onclick=()=>{const dialog=$('sampleDialog');$('sampleDialogTitle').textContent='Class '+card.classNumber+' · '+card.subject+' · '+card.title;$('sampleDialogBody').append(book);if(!dialog.open)dialog.showModal();v.enlarged=true;v.paperZoom?.reset();if(v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);else paintSample(v);};

 try{
  const lib=await samplePdfLibrary();if(sampleView!==v||state.session!==v.session)return false;
  v.loadingTask=lib.getDocument({url:pdfUrl,isEvalSupported:false,useSystemFonts:true});v.doc=await v.loadingTask.promise;
  if(sampleView!==v||state.session!==v.session)return false;
  if(v.doc.numPages!==card.pageCount)throw Error('Sample page count mismatch.');
  const shown=await paintSample(v);if(shown&&sampleView===v)preparePaper(v);return shown;
 }catch(e){if(sampleView===v){status.textContent='The flipbook could not load. Please reopen it to try again.';};return false;}
}
if($('sampleClose'))$('sampleClose').onclick=closeSampleDialog;
if($('sampleDialog'))$('sampleDialog').oncancel=e=>{e.preventDefault();closeSampleDialog();};
if($('brochureClose'))$('brochureClose').onclick=()=>{$('brochureDialog').close()};
if($('closeTeachingCard'))$('closeTeachingCard').onclick=()=>{hideTeachingCard();};
function addBubble(){return null}
function chunk(){}
function ui(){const connected=state.ready&&state.active;const busy=state.connecting||state.active;
 if($('chatAriv'))$('chatAriv').disabled=!deviceGateOpen;
 $('start').disabled=busy||!state.serverKeyConfigured||!deviceGateOpen;
 $('end').disabled=!busy;$('mute').disabled=!connected;$('ownerSetupHint').hidden=busy||state.serverKeyConfigured||!state.owner;
 $('key').disabled=busy;$('language').disabled=busy;$('consent').disabled=busy;
 $('voiceState').textContent=state.connecting?'Connecting to Gemini…':connected?(state.muted?'Microphone muted':'Connected. Speak naturally.'):'Ready to talk';
 $('connectionLabel').textContent=state.connecting?'Connecting':connected?'Gemini Live connected':'Not connected';
 $('onlineDot').classList.toggle('on',connected);$('orb').classList.toggle('on',connected);$('meter').classList.toggle('on',connected&&!state.muted);
 $('mute').textContent=state.muted?'Unmute microphone':'Mute microphone';
 window.SciMentraArivCallWindow?.update({connected,connecting:state.connecting,muted:state.muted});
 const float=$('floatAriv');if(float){float.hidden=!connected||!window.SciMentraArivCallWindow?.supported();float.disabled=!window.SciMentraArivCallWindow?.isReady();}
 const browserHelp=$('callBrowserHelp');if(browserHelp&&connected&&!window.SciMentraArivCallWindow?.supported())browserHelp.hidden=false;
 if(!busy)$('timer').textContent='Ready when you are';syncScreenStatus();
 if(window.CustomEvent)window.dispatchEvent?.(new window.CustomEvent('ariv-voice-state',{detail:{connected,connecting:state.connecting,muted:state.muted}}));
}
function syncScreenStatus(){
 const active=state.connecting||state.active;
 $('screenStatus').textContent=!active?'Screen stays awake during calls if supported.':!$('keepAwake').checked?'Automatic screen sleep enabled.':state.wakeLock&&!state.wakeLock.released?'Screen awake during this call.':'Screen may sleep; keep this page visible for reliable audio.';
}
function releaseScreen(){
 const lock=state.wakeLock;state.wakeLock=null;if(lock&&!lock.released)lock.release().catch(()=>{});syncScreenStatus();
}
async function requestScreen(){
 if(!navigator.wakeLock||document.hidden||(!$('keepAwake').checked)||(!state.active&&!state.connecting)||state.wakePending||state.wakeLock&&!state.wakeLock.released){syncScreenStatus();return}
 const session=state.session;state.wakePending=true;
 try{
  const lock=await navigator.wakeLock.request('screen');
  if(session!==state.session||document.hidden||!$('keepAwake').checked||(!state.active&&!state.connecting)){await lock.release();return}
  state.wakeLock=lock;
  lock.addEventListener('release',()=>{if(state.wakeLock===lock){state.wakeLock=null;syncScreenStatus()}});
 }catch{}finally{state.wakePending=false;syncScreenStatus()}
}
function testExpired(){if(state.active&&state.endAt&&Date.now()>=state.endAt){stop('The voice provider has reached its connection limit. You can start another conversation.');return true}return false}
// Keep the existing call microphone usable when returning from another app.
function attachCallWindow(){
 window.SciMentraArivCallWindow?.attach(state.audio,state.stream?.getAudioTracks?.()[0],{
  onReady:()=>ui(),onMute:()=>{if(state.active)$('mute').click();},onEnd:()=>stop('Call ended.'),
  onReturn:()=>{window.SciMentraArivTools?.returnToConversation();returnFromTools();recoverMicAfterTools();},
  onFloating:()=>{state.toolsAway=true;saveToolReturn();idleActivity();ui();scheduleCallWindowDock();},
  onDocked:()=>{returnFromTools();ui();},
  onError:message=>{status('voiceError',message,true);const help=$('callBrowserHelp');if(help)help.hidden=false;}
 });
}
function dockCallWindowInTools(){
 if(!document.hidden&&state.toolsVisible)window.SciMentraArivCallWindow?.dock?.();
}
function scheduleCallWindowDock(){
 clearTimeout(state.callWindowDockTimer);const session=state.session;
 state.callWindowDockTimer=setTimeout(()=>{if(session===state.session)dockCallWindowInTools();},500);
}
async function recoverMicAfterTools(){
 if(document.hidden||!state.active||!state.ready||state.micRecovering)return;
 const session=state.session;state.micRecovering=true;
 try{
  if(state.audio?.state==='suspended'||state.audio?.state==='interrupted')await state.audio.resume();
  const tracks=state.stream?.getAudioTracks?.()||[];
  if(tracks.some(t=>t.readyState==='live'&&!t.muted)){attachCallWindow();ui();return;}
  const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  if(session!==state.session||!state.active||document.hidden){stream.getTracks().forEach(t=>t.stop());return;}
  if(state.mic){if(state.mic.port)state.mic.port.onmessage=null;state.mic.onaudioprocess=null;try{state.mic.disconnect();}catch{}}
  for(const node of [state.source,state.gain])try{node?.disconnect();}catch{}
  state.stream?.getTracks().forEach(t=>t.stop());state.stream=stream;state.source=state.gain=state.mic=null;
  stream.getAudioTracks().forEach(t=>t.enabled=!state.muted);await wireMic(session);attachCallWindow();ui();
  status('voiceError',state.muted?'Microphone reconnected and muted.':'Microphone reconnected. You can speak now.');
 }catch(error){
  if(session!==state.session)return;
  status('voiceError','The phone paused microphone access. Return to Ariv and allow the microphone to continue.',true);
  if(['NotAllowedError','PermissionDeniedError','SecurityError'].includes(error?.name))showMicrophonePermission(true,'Allow Ariv to reconnect the microphone for this conversation.');
 }finally{if(session===state.session)state.micRecovering=false;}
}
function handleVisibility(){
 if(document.hidden){releaseScreen();return;}
 if(testExpired())return;
 if(state.active||state.connecting){dockCallWindowInTools();requestScreen();if(state.connecting&&(state.audio?.state==='suspended'||state.audio?.state==='interrupted'))state.audio.resume().catch(()=>{});recoverMicAfterTools();}
}
function speakPCM(data,mime){if(!state.audio||!state.active||!/^audio\/pcm(?:;|$)/i.test(mime||''))return;const raw=atob(data);if(raw.length%2||raw.length>2e6)return;
 const rate=Number(/rate=(\d+)/i.exec(mime)?.[1]||24000);if(rate<8000||rate>48000)return;
 const arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
 const view=new DataView(arr.buffer);const audio=state.audio,b=audio.createBuffer(1,arr.length/2,rate);const dst=b.getChannelData(0);
 for(let i=0;i<dst.length;i++)dst[i]=view.getInt16(i*2,true)/32768;
 const src=audio.createBufferSource();src.buffer=b;src.connect(window.SciMentraArivCallWindow?.output(audio)||audio.destination);state.playback.add(src);
 const start=Math.max(audio.currentTime+0.02,state.queuedUntil);state.queuedUntil=start+b.duration;
 src.onended=()=>{state.playback.delete(src);try{src.disconnect()}catch{}};
 src.start(start);noteTeamAudio();
}
function stopPlayback(){for(const p of state.playback){try{p.stop();p.disconnect()}catch{}}state.playback.clear();state.queuedUntil=state.audio?.currentTime||0}
function send(value){if(state.ws?.readyState===WebSocket.OPEN)state.ws.send(JSON.stringify(value));else throw Error('The voice session is not connected.')}

// Timeout applies to genuinely idle conversations, never to active calls.
const IDLE_FIRST_MS=30000,IDLE_NEXT_MS=12000,IDLE_MODEL_GRACE_MS=25000;
const IDLE_PROMPTS=[
 'Are you still there?',
 'Are you listening?',
 'Shall I end the call? If I do not hear back, I will end this conversation. You can call again anytime.'
];
function resetIdle(now=Date.now()){
 state.idle={phase:0,quietSince:now,modelUntil:0,toolBusy:false,loudFrames:0,noise:.003};
}
function idleActivity(now=Date.now()){
 if(!state.active||!state.ready||!state.idle)return;
 state.idle.phase=0;state.idle.quietSince=now;
}
function idleModelWork(now=Date.now()){
 if(!state.idle)return;state.idle.quietSince=now;state.idle.modelUntil=now+IDLE_MODEL_GRACE_MS;
}
function idleModelDone(now=Date.now()){
 if(!state.idle)return;state.idle.quietSince=now;state.idle.modelUntil=0;
}
function idleMicBuffer(buffer,now=Date.now()){
 const i=state.idle;if(!i||!state.active||state.muted||state.playback.size)return;
 try{const arr=new Int16Array(buffer);if(!arr.length)return;let energy=0;for(let j=0;j<arr.length;j++)energy+=(arr[j]/32768)**2;const rms=Math.sqrt(energy/arr.length);
 const threshold=Math.max(.022,Math.min(.09,i.noise*3.5));if(rms>threshold)i.loudFrames++;else{i.loudFrames=0;i.noise=.98*i.noise+.02*rms;}
 if(i.loudFrames>=4)idleActivity(now);
 }catch{}
}
function idleTick(now=Date.now()){
 const i=state.idle;if(!state.active||!state.ready||!i||state.ws?.readyState!==WebSocket.OPEN)return;
 if(state.toolsVisible||state.toolsAway||teamTour?.automatic&&teamTour.listening||i.toolBusy||i.modelUntil>now||state.playback.size>0||state.queuedUntil>(state.audio?.currentTime||0)+.05){
  i.quietSince=now;return;
 }
 const delay=i.phase===0?IDLE_FIRST_MS:IDLE_NEXT_MS;
 if(now-i.quietSince<delay)return;
 if(i.phase>=IDLE_PROMPTS.length){stop('The conversation ended because there was no response. You can start a new call anytime.');return}
 const prompt=IDLE_PROMPTS[i.phase];i.phase++;i.quietSince=now;i.modelUntil=now+IDLE_MODEL_GRACE_MS;
 status('voiceError',prompt);
 try{send({clientContent:{turns:[{role:'user',parts:[{text:'Internal inactivity check (not an actual caller request). Speak only this short check naturally in the language the caller has been using, or English if unknown: '+prompt+' Do not initiate tools, record an enquiry, or give any other information. Then wait for the caller.'}]}],turnComplete:true}});}
 catch{stop('The voice connection ended. You can start a new call anytime.');}
}
function idleUserAction(e){
 if(e?.isTrusted===false)return;
 if(state.active&&state.ready)idleActivity();
}

function stop(reason='Call ended.',error=false,preserveReturn=false){
 if(!preserveReturn){clearToolReturn();state.resumeHandle=null;state.pendingReturn=false;state.resumeAuthorized=false;state.toolsAway=false;if(state.publicMode&&state.sessionId&&state.sessionKey)api('/api/public-resume',{sessionId:state.sessionId,sessionKey:state.sessionKey,end:true}).catch(()=>{});$('start').textContent='Start Conversation';}
 clearTimeout(state.callWindowDockTimer);window.SciMentraArivCallWindow?.close();state.micRecovering=false;const had=state.active||state.connecting;state.session++;state.active=false;state.ready=false;state.connecting=false;state.idle=null;hideTeachingCard();
 clearInterval(state.timer);state.timer=null;state.sessionId=null;state.sessionKey=null;releaseScreen();stopPlayback();
 if(state.ws){const w=state.ws;state.ws=null;w.onclose=w.onerror=w.onmessage=w.onopen=null;try{w.close()}catch{}}
 if(state.mic){if(state.mic.port)state.mic.port.onmessage=null; state.mic.onaudioprocess=null;try{state.mic.disconnect()}catch{};state.mic=null;}
 if(state.source){try{state.source.disconnect()}catch{};state.source=null}
 if(state.gain){try{state.gain.disconnect()}catch{};state.gain=null}
 if(state.stream){state.stream.getTracks().forEach(t=>t.stop());state.stream=null}
 if(state.audio){state.audio.close().catch(()=>{});state.audio=null}
 state.currentUser=null;state.currentBot=null;state.muted=false;state.endAt=0;state.startedAt=0;state.queuedUntil=0;
 if(reason){status('voiceError',reason,error);if(had)addBubble('system',reason)}
 ui()
}

// Tools return: keep an existing call alive and retain only opaque continuation
// credentials in this tab. No transcript, audio or owner API key is persisted.
const ARIV_RETURN_KEY='ariv-active-tools-return-v1';
function readToolReturn(){
 try{
  const r=JSON.parse(sessionStorage.getItem(ARIV_RETURN_KEY)||'null');
  if(r&&typeof r.sessionId==='string'&&r.sessionId.length>0&&r.sessionId.length<=80&&typeof r.sessionKey==='string'&&r.sessionKey.length>=40&&r.sessionKey.length<=100&&typeof r.handle==='string'&&r.handle.length>0&&r.handle.length<=8192&&!/[\u0000-\u001f]/.test(r.handle)&&Number.isFinite(r.endAt)&&r.endAt>Date.now()&&r.endAt<=Date.now()+3600000)return r;
  clearToolReturn();return null;
 }catch{clearToolReturn();return null;}
}
function clearToolReturn(){try{sessionStorage.removeItem(ARIV_RETURN_KEY)}catch{}}
function saveToolReturn(){
 if(!state.publicMode||!state.active||!state.sessionId||!state.sessionKey||!state.resumeHandle||!state.endAt)return false;
 try{sessionStorage.setItem(ARIV_RETURN_KEY,JSON.stringify({sessionId:state.sessionId,sessionKey:state.sessionKey,handle:state.resumeHandle,startedAt:state.startedAt,endAt:state.endAt,returningBrowser:state.returningBrowser,language:'auto'}));return true;}catch{return false;}
}
function waitingForToolReturn(message='Tap Resume conversation to continue with Ariv.'){
 state.pendingReturn=true;state.resumeAuthorized=true;state.connecting=false;openDeviceGate();ui();$('start').textContent='Resume conversation';$('start').disabled=false;status('voiceError',message);
}
async function restoreToolConversation(fromTap=false){
 const saved=readToolReturn();if(!saved||state.restoreBusy||!state.publicMode)return false;
 state.restoreBusy=true;let audio=null,stream=null,earlyAudio;
 if(fromTap){audio=new AudioContext();earlyAudio=audio.resume().catch(()=>{});}
 try{
  const res=await api('/api/public-resume',{sessionId:saved.sessionId,sessionKey:saved.sessionKey,handle:saved.handle,language:saved.language,returningBrowser:saved.returningBrowser});
  if(!res.resumed||res.expiresAt!==saved.endAt)throw Object.assign(Error('The previous conversation has ended.'),{status:401});
  state.resumeAuthorized=true;
  // Returning to an already authorised call never unlocks private enquiries.
  if(!audio)audio=new AudioContext();
  const ready=await Promise.race([Promise.resolve(earlyAudio||audio.resume()).then(()=>audio.state==='running'),new Promise(resolve=>setTimeout(()=>resolve(false),1200))]);
  if(!ready){await audio.close().catch(()=>{});audio=null;waitingForToolReturn();return true;}
  stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const session=++state.session;state.audio=audio;state.stream=stream;audio=null;stream=null;state.connecting=true;state.active=false;state.ready=false;state.pendingReturn=false;state.resumeMode=true;state.resumeStartedAt=saved.startedAt;state.resumeEndAt=saved.endAt;state.resumeHandle=saved.handle;state.returningBrowser=saved.returningBrowser;state.toolsAway=false;
  attachCallWindow();openDeviceGate();ui();status('voiceError','Resuming your conversation…');connectVoice(res,session);return true;
 }catch(error){
  if(error.status===401||error.status===410){clearToolReturn();state.pendingReturn=false;state.resumeAuthorized=false;return false;}
  if(state.resumeAuthorized){waitingForToolReturn(error?.name==='NotAllowedError'?'Allow the microphone, then tap Resume conversation.':'The conversation could not reconnect yet. Tap Resume conversation to retry.');return true;}
  // Stay locked if the server has not verified the original call credential.
  gateScreen('Ariv could not reconnect yet. Tap to retry.','Retry conversation');$('deviceGateButton').disabled=false;$('deviceGateButton').onclick=()=>restoreToolConversation(true).then(restored=>{if(!restored)initDeviceGate();});return true;
 }finally{state.restoreBusy=false;if(stream)stream.getTracks().forEach(t=>t.stop());if(audio)await audio.close().catch(()=>{});}
}
function handleVoiceTransportLoss(message){
 if((state.toolsAway||state.toolsVisible||state.resumeMode)&&readToolReturn()){
  stop('',false,true);state.pendingReturn=true;state.resumeAuthorized=true;state.toolsAway=true;
  if(!document.hidden)restoreToolConversation();return;
 }
 stop(message,true);
}
function onArivPageHide(event){
 if((state.active||state.connecting)&&(state.toolsAway||state.toolsVisible)){releaseScreen();saveToolReturn();return;}
 if(event?.persisted&&state.pendingReturn&&readToolReturn())return;
 stop('');lockDeviceGate();
}
function returnFromTools(){
 if(document.hidden||!state.toolsAway)return;
 if(state.active&&state.ws?.readyState===WebSocket.OPEN){state.toolsAway=Boolean(window.SciMentraArivCallWindow?.isFloating());if(!state.toolsAway)clearToolReturn();idleActivity();handleVisibility();return;}
 if(readToolReturn())restoreToolConversation();
}
window.addEventListener('ariv-tools-requested',()=>hideTeachingCard());
function updateOpenViews(){state.toolsVisible=Boolean(state.toolsPageVisible||state.chatVisible);if(state.toolsVisible){saveToolReturn();dockCallWindowInTools();}else if(!state.toolsAway)clearToolReturn();if(state.active||state.connecting){idleActivity();ui();}}
window.addEventListener('ariv-tools-view',event=>{state.toolsPageVisible=event.detail?.open===true;updateOpenViews();});
window.addEventListener('ariv-chat-view',event=>{state.chatVisible=event.detail?.open===true;updateOpenViews();});
window.addEventListener('ariv-chat-activity',()=>{if(state.active)idleActivity();});
window.addEventListener('ariv-tools-opening',()=>{if(state.active||state.connecting){state.toolsAway=true;saveToolReturn();idleActivity();}});
window.addEventListener('pageshow',returnFromTools);window.addEventListener('focus',returnFromTools);document.addEventListener('visibilitychange',returnFromTools);

const workletCode="class MitraMic extends AudioWorkletProcessor {constructor(){super();this.pending=[];this.offset=0;} process(inputs){const a=inputs[0]?.[0];if(!a)return true;const ratio=sampleRate/16000;let at=this.offset;for(;at<a.length;at+=ratio)this.pending.push(a[Math.min(a.length-1,Math.floor(at))]);this.offset=at-a.length;while(this.pending.length>=512){const f=this.pending.splice(0,512),b=new ArrayBuffer(1024),v=new DataView(b);for(let i=0;i<512;i++)v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(f[i]*32767))),true);this.port.postMessage(b,[b]);}return true;}}registerProcessor('mitra-mic',MitraMic);";
function base64(buf){const a=new Uint8Array(buf);let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)}
async function wireMic(session){
 if(session!==state.session||!state.audio||!state.stream)return;
 state.source=state.audio.createMediaStreamSource(state.stream);
 state.gain=state.audio.createGain();state.gain.gain.value=0;
 const sendBuffer=b=>{if(testExpired())return;if(state.session===session&&state.ready&&state.active&&!state.muted&&state.ws?.readyState===WebSocket.OPEN){try{idleMicBuffer(b);if(state.ws.bufferedAmount>250000)return;send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:base64(b)}}})}catch{}}};
 if(state.audio.audioWorklet && window.AudioWorkletNode){
  const uri=URL.createObjectURL(new Blob([workletCode],{type:'text/javascript'}));try{await state.audio.audioWorklet.addModule(uri);if(state.session!==session)return;state.mic=new AudioWorkletNode(state.audio,'mitra-mic');state.mic.port.onmessage=e=>sendBuffer(e.data);}catch{state.mic=null}finally{URL.revokeObjectURL(uri)}
 }
 if(!state.mic){const ratio=state.audio.sampleRate/16000;let offset=0;state.mic=state.audio.createScriptProcessor(2048,1,1);state.mic.onaudioprocess=e=>{const f=e.inputBuffer.getChannelData(0);const samples=[];let i=offset;for(;i<f.length;i+=ratio)samples.push(f[Math.min(f.length-1,Math.floor(i))]);offset=i-f.length;const b=new ArrayBuffer(samples.length*2);let dv=new DataView(b);samples.forEach((x,i)=>dv.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true));if(samples.length)sendBuffer(b)}}
 state.source.connect(state.mic);state.mic.connect(state.gain);state.gain.connect(state.audio.destination);
}
async function handleMessage(event,session){
 if(session!==state.session||testExpired())return;const value=JSON.parse(typeof event.data==='string'?event.data:await event.data.text());
 if(value.sessionResumptionUpdate?.resumable&&value.sessionResumptionUpdate.newHandle){state.resumeHandle=value.sessionResumptionUpdate.newHandle;if(state.toolsAway||state.toolsVisible)saveToolReturn();}
 if(value.error){stop('Gemini returned a service error. Check quota and project access.',true);return}
 if(value.setupComplete){
  const resuming=state.resumeMode===true;state.resumeMode=false;state.pendingReturn=false;
  state.connecting=false;state.active=true;state.ready=true;state.startedAt=resuming?state.resumeStartedAt:Date.now();state.endAt=resuming?state.resumeEndAt:state.connectionExpiresAt||state.startedAt+1000*state.limitSeconds;if(resuming){clearToolReturn();$('start').textContent='Start Conversation';}
  attachCallWindow();resetIdle(state.startedAt);idleModelWork(state.startedAt);ui();requestScreen();
  state.timer=setInterval(()=>{const n=Math.max(0,Math.floor((Date.now()-state.startedAt)/1000));$('timer').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+' elapsed';if(Date.now()>=state.endAt)stop('The voice provider has reached its connection limit. You can start another conversation.');else idleTick()},250);
  status('voiceError','Connected. You can speak now.');
  if(state.publicMode)rememberVoiceVisit();
  if(!resuming)send({clientContent:{turns:[{role:'user',parts:[{text:greetingInstruction(state.publicMode&&state.returningBrowser)}]}],turnComplete:true}});
  await wireMic(session);return
 }
 if(value.goAway){status('voiceError','Gemini indicates the session will end soon. Finish your conversation.')}
 if(value.toolCall?.functionCalls){
  if(state.idle)state.idle.toolBusy=true;idleModelWork();
  if(teamTour?.automatic&&teamTour.listening)teamTour.waitingAfterTool=true;
  let teamProfileCall=false;const responses=[];for(const call of value.toolCall.functionCalls){
   let result;try{
   if(teamTour?.automatic&&teamTour.listening&&teamTour.session===state.session){
    responses.push({id:call.id,name:call.name,response:{message:'The automatic team presentation already has the current visual on screen. Speak only the current stage, then finish the voice turn. The browser will continue automatically.'}});continue;
   }
   const individual=call.name==='show_brochure_panel'&&['prabhu','raj','surya','messiah'].includes(call.args?.kind);
   if(individual&&teamProfileCall){responses.push({id:call.id,name:call.name,response:{error:'Show only one individual at a time. Finish speaking about the current person and then call the next profile separately.'}});continue;}
   if(individual)teamProfileCall=true;
   if(call.name==='lookup_current_chat'){result=window.SciMentraArivChat?.currentContext()||{error:'No tool chat is open.'};}
   else if(state.publicMode){result=await api('/api/public-tool',{sessionId:state.sessionId,sessionKey:state.sessionKey,name:call.name,args:call.args||{},inlineBrochure:call.name==='show_brochure_panel',teamTour:call.name==='show_brochure_panel',automaticTeamTour:call.name==='show_brochure_panel',inlineToolExamples:call.name==='lookup_ai_tool'&&call.args?.showExamples===true,inlineAssessment:call.name==='show_sample_assessment',secureHistory:historyReady,sampleContext:call.name==='lookup_sample_page'&&sampleView?.displayedPage?{key:sampleView.card.key,page:sampleView.displayedPage}:undefined})}
   else if(call.name==='show_contact_card'){result={displayed:false,message:'Contact information cannot be read out in this owner-only voice session. Offer to record a non-personal enquiry instead.'}}
   else if(['lookup_syllabus','lookup_approved_answer','record_enquiry'].includes(call.name))result=await api('/api/tool',{name:call.name,args:call.args||{}});
   else result={error:'Unsupported tool.'}
   if(call.name==='show_tool_browser'&&result.toolBrowser&&session===state.session){result=await window.SciMentraArivTools?.open(result.toolBrowser)||{error:'The live tools panel is unavailable.'};}
   if(call.name==='show_sample_assessment'){
    // Never send the large image or any private key to the voice model.
    const image=result.imageData;delete result.imageData;
    if(result.assessment&&session===state.session&&!showSampleAssessment(result.assessment,image))result={error:'Sample paper not displayed. Offer to try again.'};
   }
   if(call.name==='lookup_ai_tool'&&result.toolExamples){
    // Inline thumbnails never leave the browser for the real-time voice model.
    const examples=result.toolExamples;delete result.toolExamples;
    if(session===state.session&&showToolExamples(result.toolGuide?.name||'AI tool',examples)){
     result.examplesShown=examples.map(e=>({caption:e.caption,type:e.type,animated:e.animated===true}));
    }
   }
   if(call.name==='show_brochure_panel'){
    // The image is delivered to this browser, NEVER to Gemini. Remove it before
    // building the real-time model tool response, including if a call ended.
    const imageData=result.imageData,teamImages=result.teamImageData;delete result.imageData;delete result.teamImageData;
    if(result.visualBrochure&&session===state.session){
     const displayed=result.visualBrochure.kind==='team'?startTeamTour(result.visualBrochure,imageData,result.teamProfiles,teamImages,result.automaticTour===true):result.visualBrochure.details?showIndividualTeamProfile(result.visualBrochure,imageData):showBrochurePanel(result.visualBrochure,imageData);
     if(!displayed)result={error:'Brochure not displayed. Continue speaking normally.'};
    }
   }
   if((call.name==='show_sample_book'||call.name==='show_contents_pages')&&result.sampleBook&&session===state.session){if(!await showSampleBook(result.sampleBook))result={error:'The flipbook could not load. Tell the caller to try opening the sample again.'};}
   if(call.name==='show_teaching_card'&&result.visualCard&&session===state.session){if(!showTeachingCard(result.visualCard))result={error:'The card is not displayed. Continue the spoken explanation.'};}
   if(call.name==='record_enquiry'&&result.id){const link=result.historyLink;delete result.historyLink;if(link&&session===state.session)result.secureHistoryAvailable=offerHistoryLink(link);addBubble('system','Enquiry '+result.id+' recorded. No external message sent.');}
   }catch(e){result={error:safeError(e)}}responses.push({id:call.id,name:call.name,response:result})
  }if(session===state.session&&state.ready){if(state.idle)state.idle.toolBusy=false;idleModelWork();send({toolResponse:{functionResponses:responses}})}
 }
 const c=value.serverContent;if(!c)return;
 if(c.interrupted){idleActivity();idleModelDone();stopTeamSpeech();stopPlayback();state.currentBot=null;status('voiceError','Listening — interrupted previous answer.')}
 if(c.inputTranscription?.text?.trim()){if(teamTour?.speechStarted)stopTeamSpeech();idleActivity();idleModelWork();chunk('user',c.inputTranscription.text);window.SciMentraArivTools?.observe(c.inputTranscription.text);}
 if(c.outputTranscription?.text){idleModelWork();followTeamSpeech(c.outputTranscription.text);chunk('assistant',c.outputTranscription.text);}
 for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data){idleModelWork();speakPCM(p.inlineData.data,p.inlineData.mimeType);}
 if(c.turnComplete){idleModelDone();finishTeamTurn();state.currentUser=null;state.currentBot=null;}
}
let micGrantedOnce=false,micPermission=null;
function showMicrophonePermission(blocked=false,reason=''){
 const dialog=$('micPermissionDialog'),ua=navigator.userAgent||'';
 const ios=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1),android=/Android/.test(ua);
 $('micPermissionTitle').textContent=blocked?'Microphone access needed':'Allow microphone access';
 $('micPermissionHelp').hidden=!blocked;
 $('micAndroidHelp').hidden=!android;$('micIosHelp').hidden=!ios;$('micDesktopHelp').hidden=android||ios;
 $('micPermissionReason').textContent=reason||'The browser has not allowed this website to use your microphone.';
 $('micPermissionText').textContent=blocked?'If you already gave your phone permission, check the website permission below. Then tap Try again.':'Ariv needs your microphone to hear you. Tap Allow Microphone, then allow access if your browser asks.';
 $('micAllow').textContent=blocked?'Try again':'Allow Microphone';
 if(!dialog.open)dialog.showModal();
}
function onStartClick(){
 if(state.pendingReturn){restoreToolConversation(true).then(restored=>{if(!restored){state.pendingReturn=false;state.resumeAuthorized=false;$('start').textContent='Start Conversation';initDeviceGate();ui();}});return;}
 if(!deviceGateOpen||state.active||state.connecting||$('start').disabled)return;
 // PermissionStatus is only a hint, never a reason to prevent a fresh browser request.
 // A previously denied result can become stale after the user leaves for device settings.
 if(micGrantedOnce||micPermission?.state==='granted'||micPermission?.state==='denied'){start();return;}
 showMicrophonePermission();
}
function refreshMicPermission(){
 if(navigator.permissions?.query)navigator.permissions.query({name:'microphone'}).then(p=>{micPermission=p;p.addEventListener?.('change',()=>{if(p.state!=='granted')micGrantedOnce=false})}).catch(()=>{});
}
refreshMicPermission();window.addEventListener('focus',refreshMicPermission);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshMicPermission()});
$('micCancel').onclick=()=>$('micPermissionDialog').close();
$('micAllow').onclick=()=>{$('micPermissionDialog').close();state.pendingReturn?restoreToolConversation(true):state.active?recoverMicAfterTools():start()};
function connectVoice(res,session){
  state.connectionExpiresAt=res.expiresAt||0;state.sessionId=res.sessionId||null;state.sessionKey=res.sessionKey||null;state.limitSeconds=res.limitSeconds||3600;let token=res.token;
  const ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token='+encodeURIComponent(token));token='';res.token='';
  state.ws=ws;state.msgChain=Promise.resolve();
  const timeout=setTimeout(()=>{if(session===state.session&&!state.ready)handleVoiceTransportLoss('Gemini voice connection timed out. Please retry.')},18000);
  ws.onopen=()=>{if(session===state.session)send({setup:res.setup})};
  ws.onmessage=e=>{state.msgChain=state.msgChain.then(async()=>{if(session===state.session){await handleMessage(e,session);if(state.ready)clearTimeout(timeout)}}).catch(()=>{if(session===state.session)stop('The voice message could not be processed safely.',true)})};
  ws.onerror=()=>{clearTimeout(timeout);if(session===state.session)handleVoiceTransportLoss('Gemini voice service could not connect. Please retry.')};
  ws.onclose=()=>{clearTimeout(timeout);if(session===state.session)handleVoiceTransportLoss('Conversation ended. Start another call if needed.')};
}
async function start(){
 if(state.active||state.connecting||!$('consent').checked)return;
 let key=state.serverKeyConfigured?'':$('key').value.trim();if(!state.serverKeyConfigured&&key.length<20)return;
 if(!navigator.mediaDevices?.getUserMedia||!window.AudioContext){status('voiceError','This browser does not support secure microphone/audio access.',true);return}
 const session=++state.session;state.connecting=true;state.active=false;state.ready=false;state.muted=false;ui();status('voiceError','Requesting microphone permission…');
 let audio,stream,requestingMic=false;
 try{
  audio=new AudioContext();state.audio=audio;
  // Start both requests from the actual tap, before awaiting anything. Mobile browsers require that gesture.
  requestingMic=true;
  const micRequest=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
  const audioResume=audio.resume().then(()=>null,error=>error);
  stream=await micRequest;requestingMic=false;micGrantedOnce=true;
  if(session!==state.session){stream.getTracks().forEach(t=>t.stop());return;}state.stream=stream;
  const audioError=await audioResume;if(session!==state.session)return;if(audioError)throw audioError;attachCallWindow();
  requestScreen();
  const lang='auto';
  $('key').value='';status('voiceError','Requesting a short-lived Gemini voice connection…');
  state.returningBrowser=state.publicMode&&isReturningBrowser();
  const res=await api(state.publicMode?'/api/public-token':'/api/token',{apiKey:key,language:lang,consent:true,...(state.publicMode?{returningBrowser:state.returningBrowser,visualCards:!!$('teachingCard')}:{})});key='';
  if(session!==state.session)return;
  connectVoice(res,session);
 }catch(e){key='';$('key').value='';if(session===state.session){if(requestingMic&&['NotAllowedError','PermissionDeniedError','SecurityError'].includes(e?.name)){micGrantedOnce=false;stop('This website could not access your microphone.',true);showMicrophonePermission(true,'The browser refused microphone access, even if the Android app permission is allowed.')}else if(requestingMic&&['NotReadableError','AbortError'].includes(e?.name)){stop('The microphone may be busy or unavailable. Close other calls or recording apps, check microphone access, and try again.',true)}else if(requestingMic&&e?.name==='NotFoundError'){stop('No microphone was found. Check your device and try again.',true)}else stop(safeError(e),true)}else if(stream)stream.getTracks().forEach(t=>t.stop());}
}
if($('callOpenChrome')&&/Android/.test(navigator.userAgent||''))$('callOpenChrome').href='intent://scimentra.github.io/ai-mentor/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fscimentra.github.io%2Fai-mentor%2F;end';
if($('floatAriv'))$('floatAriv').onclick=()=>{window.SciMentraArivCallWindow?.request();recoverMicAfterTools();};
$('start').onclick=onStartClick;$('end').onclick=()=>stop('Call ended.');$('consent').onchange=ui;$('key').oninput=ui;
$('mute').onclick=()=>{state.muted=!state.muted;state.stream?.getAudioTracks().forEach(t=>t.enabled=!state.muted);ui()};
$('keepAwake').onchange=()=>{$('keepAwake').checked?requestScreen():releaseScreen()};
for(const name of ['pointerdown','touchstart','keydown','wheel'])document.addEventListener(name,idleUserAction,{capture:true,passive:true});
document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',onArivPageHide);
let installPrompt=null;
function installedMentor(){return Boolean(window.matchMedia?.('(display-mode: standalone)').matches||navigator.standalone===true)}
function showInstallInstructions(){
 $('installHelp').hidden=false;
 const ua=navigator.userAgent||'';
 const ios=/iPad|iPhone|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
 $('installStatus').textContent=ios?'Open in Safari, tap Share, then Add to Home Screen (choose Open as Web App if offered).':/Android/.test(ua)?'Google app: tap the three-dot menu and choose Open in browser or Open in Chrome. Then in Chrome, tap the three-dot menu and choose Install and create shortcut, Install app, or Add to Home screen. If you already opened Ariv in Chrome, start with the Chrome menu.':'In Chrome or Edge, use the browser menu to install this site as an app, or bookmark it.';
}
// A user-facing invitation on first opening; the browser stays in control of installation.
const installDialog=$('installConfirmDialog');
const readInstallHint=(kind,key)=>{try{return (kind==='local'?localStorage:sessionStorage).getItem(key)==='1'}catch{return false}};
const writeInstallHint=(kind,key,on)=>{try{const storage=kind==='local'?localStorage:sessionStorage;if(on)storage.setItem(key,'1');else storage.removeItem(key)}catch{}};
function closeInstallDialog(){if(installDialog.open)installDialog.close()}
function dismissInstall(){writeInstallHint('session','ariv-install-dismissed',true);closeInstallDialog()}
function openInstallDialog(){
 if(!deviceGateOpen)return;
 if(installedMentor()){$('installCard').hidden=true;return}
 $('installConfirmHelp').hidden=true;$('installConfirm').hidden=false;$('installCancel').textContent='Not Now';
 if(!installDialog.open)installDialog.showModal();
}
function maybeOfferInstall(){
 if(!deviceGateOpen)return;
 if(installedMentor()){$('installCard').hidden=true;return}
 if(readInstallHint('session','ariv-install-dismissed')||readInstallHint('local','ariv-install-confirmed'))return;
 if(state.active||state.connecting||state.pendingReturn||$('micPermissionDialog').open||installDialog.open)return;
 openInstallDialog();
}
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();installPrompt=event;
 // The browser reports install eligibility again; a previous installation may have been removed.
 writeInstallHint('local','ariv-install-confirmed',false);
 if(installDialog.open&&$('installConfirmHelp').hidden===false){$('installConfirmHelp').textContent='Ariv is ready to install. Tap Add.';$('installConfirm').hidden=false;}
 else maybeOfferInstall();
});
window.addEventListener('appinstalled',()=>{installPrompt=null;writeInstallHint('local','ariv-install-confirmed',true);$('installCard').hidden=true;closeInstallDialog()});
$('openMentor').href=location.origin+'/ai-mentor/';
$('installCancel').onclick=dismissInstall;installDialog.oncancel=()=>writeInstallHint('session','ariv-install-dismissed',true);
$('installMentor').onclick=openInstallDialog;
function showInstallDialogHelp(){
 showInstallInstructions();$('installConfirmHelp').textContent=$('installStatus').textContent;
 $('installConfirmHelp').hidden=false;$('installConfirm').hidden=true;$('installCancel').textContent='Close';
 if(!installDialog.open)installDialog.showModal();
}
$('installConfirm').onclick=async()=>{
 if(installedMentor()){closeInstallDialog();$('installCard').hidden=true;return}
 if(!installPrompt){showInstallDialogHelp();return}
 const current=installPrompt;installPrompt=null;closeInstallDialog();writeInstallHint('session','ariv-install-dismissed',true);
 try{await current.prompt();const result=await current.userChoice;if(result?.outcome==='accepted'){writeInstallHint('local','ariv-install-confirmed',true);$('installCard').hidden=true;}else $('installCard').hidden=false}catch{showInstallDialogHelp()}
};
// Script runs after the page has been parsed, so no scrolling or extra tap is required.
maybeOfferInstall();


ui();api('/api/caller-status').then(h=>{state.publicMode=h.publicMode===true;if(state.publicMode){initHistory();initDeviceGate();}else{deviceRegistered=true;openDeviceGate();}state.owner=h.owner===true;state.serverKeyConfigured=h.ready===true;$('privacyNotice').textContent=state.publicMode?'AI voice uses Gemini. Starting authorises microphone access. With your permission we may save school contact details for follow-up. This browser remembers whether you previously connected. This tab keeps a temporary call reference so you can return from tools. Optional secure access stores linked enquiry references here; your fingerprint or screen-lock PIN never reaches Ariv. Do not share student or sensitive information.':'AI voice powered by Gemini. By starting, you permit microphone access until the call ends. Please do not share personal or student information.';if(!h.ready&&!h.owner)status('voiceError','Voice calling is not available at the moment.',true);ui()}).catch(e=>{gateScreen('Ariv could not connect. Please try again.','Try again');$('deviceGateButton').onclick=()=>location.reload();status('voiceError','Voice service temporarily unavailable.',true)});

// Chat shares this call's session; it never acquires another microphone.
window.SciMentraArivChat?.configure({
 access:()=>deviceGateOpen&&(state.owner||(state.active&&state.ready&&!!state.sessionId&&!!state.sessionKey)),
 status:()=>api('/api/chat-status'),
 voice:()=>({connected:state.active&&state.ready,connecting:state.connecting,muted:state.muted}),
 request:(body,signal)=>fetch('https://scimentra-mitra-reception-pilot.messiahsastry20.chatgpt.site'+(state.owner?'/api/chat':'/api/public-chat'),{method:'POST',cache:'no-store',credentials:'omit',signal,headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...body,...(state.owner?{}:{sessionId:state.sessionId,sessionKey:state.sessionKey})})})
});
if($('chatAriv'))$('chatAriv').onclick=()=>window.SciMentraArivChat?.open();
