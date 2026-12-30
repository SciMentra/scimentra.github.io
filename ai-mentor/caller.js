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
async function api(path,body){let opt={cache:'no-store'};if(body!==undefined){opt.method='POST';opt.headers={'Content-Type':'text/plain;charset=UTF-8'};opt.body=JSON.stringify(body)}opt.credentials='omit';const r=await fetch('https://scimentra-mitra-reception-pilot.messiahsastry20.chatgpt.site'+path,opt);const j=await r.json().catch(()=>({error:'The private site did not return a response.'}));if(!r.ok)throw Error(j.error||'Unable to complete request.');return j}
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
function showTeachingCard(card){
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
function startTeamTour(group,groupImage,profiles,images){
 clearTeamTour();
 if(!Array.isArray(profiles)||!['prabhu,raj,surya','prabhu,raj,surya,messiah'].includes(profiles.map(p=>p.kind).join(','))||!images)return showBrochurePanel(group,groupImage);
 teamTour={cards:[group,...profiles],images:{team:groupImage,...images},index:0,listening:true,heard:new Set(),tail:'',timers:[],session:state.session};
 return chooseTeamPage(0);
}
const teamNames={
 messiah:/messiah\s*sastry|messiah\s*shastri|messiah\s*sastri|మెస్సయ్య\s*శాస్త్రి|మెసయ్య\s*శాస్త్రి|मसीहा\s*शास्त्री/iu,
 prabhu:/prabhu|prabhoo|nireeksh|neeriksh|ప్రభు|నిరీక్షణ|प्रभु|निरीक्षण/iu,
 raj:/raj\s*(kishor|kishore)|raaj\s*kishor|రాజ్\s*కిషోర్|రాజ్\s*కిశోర్|राज\s*किशोर/iu,
 surya:/surya\s*teja|soorya\s*teja|suryateja|సూర్య\s*తేజ|सूर्य\s*तेज/iu
};
function followTeamSpeech(text){
 const tour=teamTour;if(!tour?.listening||!state.active||tour.session!==state.session||!text)return;
 const combined=(tour.tail+' '+String(text)).replace(/\s+/g,' ');
 const found=[];
 tour.cards.forEach((card,index)=>{const pattern=teamNames[card.kind];if(!pattern||tour.heard.has(index))return;const m=pattern.exec(combined);if(m){tour.heard.add(index);found.push({index,at:m.index});}});
 tour.tail=combined.slice(-48);
 found.sort((a,b)=>a.at-b.at);
 const buffered=Math.max(0,((state.queuedUntil||0)-(state.audio?.currentTime||0))*1000);
 found.forEach((hit,j)=>{
  // Live transcript chunks can lead the audio playback. Use the current
  // audio queue and keep a minimum visual dwell if several names arrive together.
  const delay=state.audio?Math.min(buffered,15000)+j*1500:0;
  const apply=()=>{if(teamTour===tour&&state.active&&tour.session===state.session)chooseTeamPage(hit.index);};
  if(delay>50)tour.timers.push(setTimeout(apply,delay));else apply();
 });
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
 open.onclick=()=>{const dialog=$('brochureDialog');const picture=$('brochureFullImage');picture.src=img.src;picture.alt=img.alt;if(!dialog.open)dialog.showModal();};panel.append(problem,open);}
 if(preserveTeam&&teamTour){
  const nav=el('div','demo-nav team-nav'),prev=el('button','demo-btn','Previous'),next=el('button','demo-btn','Next'),count=el('span','demo-counter',teamTour.index===0?'Team overview':teamTour.index+' / '+(teamTour.cards.length-1));
  prev.type=next.type='button';prev.disabled=teamTour.index===0;next.disabled=teamTour.index===teamTour.cards.length-1;
  prev.onclick=()=>chooseTeamPage(teamTour.index-1,true);next.onclick=()=>chooseTeamPage(teamTour.index+1,true);
  nav.append(prev,count,next);panel.append(nav);
 }
 list.replaceChildren(panel);$('teachingCardLabel').textContent=card.details?'Academic team':'Original brochure';
 $('teachingCardSource').textContent=card.noPhoto?'SciMentra academic leadership · Approved professional details.':'From the published SciMentra brochure.';
 root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});return true;
}
// Real sample PDF pages, rendered in-place while the voice conversation continues.
const SAMPLE_ROOT='https://scimentra.github.io/ai-mentor/';
let sampleView=null,pdfModule=null;
// A brief local paper rustle; no network call, media asset or voice interference.
let paperAudioContext=null,paperRustleBuffer=null,paperSoundEnabled=true;
function unlockPaperSound(){
 if(!paperSoundEnabled)return;
 try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!paperAudioContext)paperAudioContext=new Audio();
 if(paperAudioContext.state==='suspended')paperAudioContext.resume().catch(()=>{});}
 catch{}
}
function playPaperSound(){
 if(!paperSoundEnabled||!paperAudioContext||paperAudioContext.state!=='running')return;
 try{const ctx=paperAudioContext;
 if(!paperRustleBuffer){const n=Math.round(ctx.sampleRate*.24);paperRustleBuffer=ctx.createBuffer(1,n,ctx.sampleRate);const a=paperRustleBuffer.getChannelData(0);let previous=0,low=0;
 for(let i=0;i<n;i++){const t=i/n,white=Math.random()*2-1;low=.72*low+.28*white;const high=low-previous;previous=low;
 const envelope=Math.sin(Math.PI*t)**1.5*(.65+.35*Math.sin(35*t+1)**2);a[i]=(low*.28+high*.72)*envelope;}}
 const sound=ctx.createBufferSource();sound.buffer=paperRustleBuffer;
 const gain=ctx.createGain();gain.gain.value=.15;sound.connect(gain);gain.connect(ctx.destination);sound.start();}catch{}
}
function paperSoundToggle(button){
 button.textContent=paperSoundEnabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(paperSoundEnabled));button.setAttribute('aria-label','Page-turn sound '+(paperSoundEnabled?'on':'off'));
}

function closeSample(){
 const v=sampleView;sampleView=null;
 if(v){destroyPaper(v);v.renderTask?.cancel?.();v.prepareTask?.cancel?.();v.loadingTask?.destroy?.().catch?.(()=>{});v.images=[];}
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
 v.counter.textContent=v.page+' / '+v.card.pageCount;
}
function mountPaper(v){
 if(sampleView!==v||!v.imagesReady||v.zoom!==1)return false;
 destroyPaper(v);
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
  flip.on('flip',event=>{if(sampleView!==v||v.flip!==flip)return;const nextPage=event.data+1;if(nextPage!==v.page)playPaperSound();v.page=nextPage;v.displayedPage=v.page;sampleButtons(v);});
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
function switchSampleZoom(v,zoom){
 if(sampleView!==v)return;
 v.zoom=Math.max(1,Math.min(2.5,zoom));
 if(v.zoom===1&&v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount){mountPaper(v);return;}
 destroyPaper(v);paintSample(v);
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
 }catch(e){if(sampleView!==v||revision!==v.revision||e?.name==='RenderingCancelledException')return false;v.status.textContent='Unable to render this page. Try again or open the sample PDF.';return false}
}
function turnSample(v,step){
 if(sampleView!==v||!v.doc||v.flipping||!v.imagesReady)return;
 const next=Math.min(v.doc.numPages,Math.max(1,v.page+step));if(next===v.page)return;
 if(!v.flip&&v.images?.length===v.card.pageCount){v.zoom=1;mountPaper(v);}
 if(v.flip){if(step>0)v.flip.flipNext('bottom');else v.flip.flipPrev('bottom');return;}
 v.page=next;playPaperSound();paintSample(v);
}
function closeSampleDialog(){
 const v=sampleView,dialog=$('sampleDialog');if(dialog?.open)dialog.close();
 if(v?.book&&v.panel){v.panel.append(v.book);v.enlarged=false;v.zoom=1;if(v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);else paintSample(v)}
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
 const download=el('a','sample-pdf-link',isContents?'Download original contents PDF':'Download original sample PDF');download.href=SAMPLE_ROOT+'samples/'+card.key+'.pdf';download.download=card.key+'.pdf';download.rel='noopener noreferrer';
 for(const b of [prev,next,minus,plus,sound,expand])b.type='button';prev.disabled=next.disabled=true;minus.setAttribute('aria-label','Zoom out');plus.setAttribute('aria-label','Zoom in');
 nav.append(prev,counter,next);controls.append(minus,plus,sound,expand);book.append(nav,controls,viewport,status,download);panel.append(book);list.replaceChildren(panel);root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});
 const v={card,panel,book,prev,next,counter,viewport,status,page:1,zoom:1,revision:0,doc:null,session:state.session,imagesReady:false,images:[],flip:null,flipping:false,enlarged:false};sampleView=v;
 paperSoundToggle(sound);sound.onclick=()=>{paperSoundEnabled=!paperSoundEnabled;paperSoundToggle(sound);unlockPaperSound();};
 book.addEventListener('pointerdown',unlockPaperSound,{passive:true});
 prev.onclick=()=>{unlockPaperSound();turnSample(v,-1)};next.onclick=()=>{unlockPaperSound();turnSample(v,1)};
 minus.onclick=()=>switchSampleZoom(v,v.zoom-.25);
 plus.onclick=()=>switchSampleZoom(v,v.zoom+.25);
 expand.onclick=()=>{const dialog=$('sampleDialog');$('sampleDialogTitle').textContent='Class '+card.classNumber+' · '+card.subject+' · '+card.title;$('sampleDialogBody').append(book);if(!dialog.open)dialog.showModal();v.enlarged=true;v.zoom=1;if(v.imagesReady&&v.PageFlip&&v.images?.length===v.card.pageCount)mountPaper(v);else paintSample(v);};
 let touch=null;viewport.addEventListener('touchstart',e=>{if(!v.flip&&e.touches.length===1)touch={x:e.touches[0].clientX,y:e.touches[0].clientY};else touch=null},{passive:true});
 viewport.addEventListener('touchend',e=>{if(v.flip||!touch||v.zoom!==1)return;const end=e.changedTouches[0],dx=end.clientX-touch.x,dy=end.clientY-touch.y;touch=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)turnSample(v,dx<0?1:-1)},{passive:true});
 try{
  const lib=await samplePdfLibrary();if(sampleView!==v||state.session!==v.session)return false;
  v.loadingTask=lib.getDocument({url:download.href,isEvalSupported:false,useSystemFonts:true});v.doc=await v.loadingTask.promise;
  if(sampleView!==v||state.session!==v.session)return false;
  if(v.doc.numPages!==card.pageCount)throw Error('Sample page count mismatch.');
  const shown=await paintSample(v);if(shown&&sampleView===v)preparePaper(v);return shown;
 }catch(e){if(sampleView===v){status.textContent='The flipbook could not load. You can still download the approved sample PDF below.';};return false;}
}
if($('sampleClose'))$('sampleClose').onclick=closeSampleDialog;
if($('sampleDialog'))$('sampleDialog').oncancel=e=>{e.preventDefault();closeSampleDialog();};
if($('brochureClose'))$('brochureClose').onclick=()=>{$('brochureDialog').close()};
if($('closeTeachingCard'))$('closeTeachingCard').onclick=()=>{hideTeachingCard();};
function addBubble(){return null}
function chunk(){}
function ui(){const connected=state.ready&&state.active;const busy=state.connecting||state.active;
 $('start').disabled=busy||!state.serverKeyConfigured;
 $('end').disabled=!busy;$('mute').disabled=!connected;$('ownerSetupHint').hidden=busy||state.serverKeyConfigured||!state.owner;
 $('key').disabled=busy;$('language').disabled=busy;$('consent').disabled=busy;
 $('voiceState').textContent=state.connecting?'Connecting to Gemini…':connected?(state.muted?'Microphone muted':'Connected. Speak naturally.'):'Ready to talk';
 $('connectionLabel').textContent=state.connecting?'Connecting':connected?'Gemini Live connected':'Not connected';
 $('onlineDot').classList.toggle('on',connected);$('orb').classList.toggle('on',connected);$('meter').classList.toggle('on',connected&&!state.muted);
 $('mute').textContent=state.muted?'Unmute microphone':'Mute microphone';
 if(!busy)$('timer').textContent='Ready when you are';syncScreenStatus();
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
function handleVisibility(){
 if(document.hidden){releaseScreen();return;}
 if(testExpired())return;
 if(state.active||state.connecting){requestScreen();if(state.audio?.state==='suspended'||state.audio?.state==='interrupted')state.audio.resume().catch(()=>{});}
}
function speakPCM(data,mime){if(!state.audio||!state.active||!/^audio\/pcm(?:;|$)/i.test(mime||''))return;const raw=atob(data);if(raw.length%2||raw.length>2e6)return;
 const rate=Number(/rate=(\d+)/i.exec(mime)?.[1]||24000);if(rate<8000||rate>48000)return;
 const arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
 const view=new DataView(arr.buffer);const audio=state.audio,b=audio.createBuffer(1,arr.length/2,rate);const dst=b.getChannelData(0);
 for(let i=0;i<dst.length;i++)dst[i]=view.getInt16(i*2,true)/32768;
 const src=audio.createBufferSource();src.buffer=b;src.connect(audio.destination);state.playback.add(src);
 const start=Math.max(audio.currentTime+0.02,state.queuedUntil);state.queuedUntil=start+b.duration;
 src.onended=()=>{state.playback.delete(src);try{src.disconnect()}catch{}};
 src.start(start)
}
function stopPlayback(){for(const p of state.playback){try{p.stop();p.disconnect()}catch{}}state.playback.clear();state.queuedUntil=state.audio?.currentTime||0}
function send(value){if(state.ws?.readyState===WebSocket.OPEN)state.ws.send(JSON.stringify(value));else throw Error('The voice session is not connected.')}
function stop(reason='Call ended.',error=false){
 const had=state.active||state.connecting;state.session++;state.active=false;state.ready=false;state.connecting=false;hideTeachingCard();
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
const workletCode="class MitraMic extends AudioWorkletProcessor {constructor(){super();this.pending=[];this.offset=0;} process(inputs){const a=inputs[0]?.[0];if(!a)return true;const ratio=sampleRate/16000;let at=this.offset;for(;at<a.length;at+=ratio)this.pending.push(a[Math.min(a.length-1,Math.floor(at))]);this.offset=at-a.length;while(this.pending.length>=512){const f=this.pending.splice(0,512),b=new ArrayBuffer(1024),v=new DataView(b);for(let i=0;i<512;i++)v.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(f[i]*32767))),true);this.port.postMessage(b,[b]);}return true;}}registerProcessor('mitra-mic',MitraMic);";
function base64(buf){const a=new Uint8Array(buf);let s='';for(let i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)}
async function wireMic(session){
 if(session!==state.session||!state.audio||!state.stream)return;
 state.source=state.audio.createMediaStreamSource(state.stream);
 state.gain=state.audio.createGain();state.gain.gain.value=0;
 const sendBuffer=b=>{if(testExpired())return;if(state.session===session&&state.ready&&state.active&&!state.muted&&state.ws?.readyState===WebSocket.OPEN){try{if(state.ws.bufferedAmount>250000)return;send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:base64(b)}}})}catch{}}};
 if(state.audio.audioWorklet && window.AudioWorkletNode){
  const uri=URL.createObjectURL(new Blob([workletCode],{type:'text/javascript'}));try{await state.audio.audioWorklet.addModule(uri);if(state.session!==session)return;state.mic=new AudioWorkletNode(state.audio,'mitra-mic');state.mic.port.onmessage=e=>sendBuffer(e.data);}catch{state.mic=null}finally{URL.revokeObjectURL(uri)}
 }
 if(!state.mic){const ratio=state.audio.sampleRate/16000;let offset=0;state.mic=state.audio.createScriptProcessor(2048,1,1);state.mic.onaudioprocess=e=>{const f=e.inputBuffer.getChannelData(0);const samples=[];let i=offset;for(;i<f.length;i+=ratio)samples.push(f[Math.min(f.length-1,Math.floor(i))]);offset=i-f.length;const b=new ArrayBuffer(samples.length*2);let dv=new DataView(b);samples.forEach((x,i)=>dv.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(x*32767))),true));if(samples.length)sendBuffer(b)}}
 state.source.connect(state.mic);state.mic.connect(state.gain);state.gain.connect(state.audio.destination);
}
async function handleMessage(event,session){
 if(session!==state.session||testExpired())return;const value=JSON.parse(typeof event.data==='string'?event.data:await event.data.text());
 if(value.error){stop('Gemini returned a service error. Check quota and project access.',true);return}
 if(value.setupComplete){
  state.connecting=false;state.active=true;state.ready=true;state.startedAt=Date.now();state.endAt=state.startedAt+1000*state.limitSeconds;ui();requestScreen();
  state.timer=setInterval(()=>{const n=Math.max(0,Math.floor((Date.now()-state.startedAt)/1000));$('timer').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+' elapsed';if(Date.now()>=state.endAt)stop('The voice provider has reached its connection limit. You can start another conversation.')},250);
  status('voiceError','Connected. You can speak now.');
  if(state.publicMode)rememberVoiceVisit();
  send({clientContent:{turns:[{role:'user',parts:[{text:greetingInstruction(state.publicMode&&state.returningBrowser)}]}],turnComplete:true}});
  await wireMic(session);return
 }
 if(value.goAway){status('voiceError','Gemini indicates the session will end soon. Finish your conversation.')}
 if(value.toolCall?.functionCalls){
  const responses=[];for(const call of value.toolCall.functionCalls){
   let result;try{if(state.publicMode){result=await api('/api/public-tool',{sessionId:state.sessionId,sessionKey:state.sessionKey,name:call.name,args:call.args||{},inlineBrochure:call.name==='show_brochure_panel',teamTour:call.name==='show_brochure_panel',sampleContext:call.name==='lookup_sample_page'&&sampleView?.displayedPage?{key:sampleView.card.key,page:sampleView.displayedPage}:undefined})}
   else if(call.name==='show_contact_card'){result={displayed:false,message:'Contact information cannot be read out in this owner-only voice session. Offer to record a non-personal enquiry instead.'}}
   else if(['lookup_syllabus','lookup_approved_answer','record_enquiry'].includes(call.name))result=await api('/api/tool',{name:call.name,args:call.args||{}});
   else result={error:'Unsupported tool.'}
   if(call.name==='show_brochure_panel'){
    // The image is delivered to this browser, NEVER to Gemini. Remove it before
    // building the real-time model tool response, including if a call ended.
    const imageData=result.imageData,teamImages=result.teamImageData;delete result.imageData;delete result.teamImageData;
    if(result.visualBrochure&&session===state.session){
     const displayed=result.visualBrochure.kind==='team'&&teamImages?startTeamTour(result.visualBrochure,imageData,result.teamProfiles,teamImages):showBrochurePanel(result.visualBrochure,imageData);
     if(!displayed)result={error:'Brochure not displayed. Continue speaking normally.'};
    }
   }
   if((call.name==='show_sample_book'||call.name==='show_contents_pages')&&result.sampleBook&&session===state.session){if(!await showSampleBook(result.sampleBook))result={error:'The flipbook could not load. Let the caller know they can open the sample PDF shown on the screen.'};}
   if(call.name==='show_teaching_card'&&result.visualCard&&session===state.session){if(!showTeachingCard(result.visualCard))result={error:'The card is not displayed. Continue the spoken explanation.'};}
   if(call.name==='record_enquiry'&&result.id){addBubble('system','Test enquiry '+result.id+' saved to AI Mentor Office. No external message sent.');}
   }catch(e){result={error:safeError(e)}}responses.push({id:call.id,name:call.name,response:result})
  }if(session===state.session&&state.ready)send({toolResponse:{functionResponses:responses}})
 }
 const c=value.serverContent;if(!c)return;
 if(c.interrupted){stopTeamSpeech();stopPlayback();state.currentBot=null;status('voiceError','Listening — interrupted previous answer.')}
 if(c.inputTranscription?.text)chunk('user',c.inputTranscription.text);
 if(c.outputTranscription?.text){followTeamSpeech(c.outputTranscription.text);chunk('assistant',c.outputTranscription.text);}
 for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data)speakPCM(p.inlineData.data,p.inlineData.mimeType);
 if(c.turnComplete){if(teamTour)teamTour.listening=false;state.currentUser=null;state.currentBot=null;}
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
 if(state.active||state.connecting||$('start').disabled)return;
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
$('micAllow').onclick=()=>{$('micPermissionDialog').close();start()};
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
  const audioError=await audioResume;if(session!==state.session)return;if(audioError)throw audioError;
  requestScreen();
  const lang='auto';
  $('key').value='';status('voiceError','Requesting a short-lived Gemini voice connection…');
  state.returningBrowser=state.publicMode&&isReturningBrowser();
  const res=await api(state.publicMode?'/api/public-token':'/api/token',{apiKey:key,language:lang,consent:true,...(state.publicMode?{returningBrowser:state.returningBrowser,visualCards:!!$('teachingCard')}:{})});key='';
  if(session!==state.session)return;
  state.sessionId=res.sessionId||null;state.sessionKey=res.sessionKey||null;state.limitSeconds=res.limitSeconds||3600;let token=res.token;
  const ws=new WebSocket('wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token='+encodeURIComponent(token));token='';res.token='';
  state.ws=ws;state.msgChain=Promise.resolve();
  const timeout=setTimeout(()=>{if(session===state.session&&!state.ready)stop('Gemini voice connection timed out. Check the project key and quota.',true)},18000);
  ws.onopen=()=>{if(session===state.session)send({setup:res.setup})};
  ws.onmessage=e=>{state.msgChain=state.msgChain.then(async()=>{if(session===state.session){await handleMessage(e,session);if(state.ready)clearTimeout(timeout)}}).catch(()=>{if(session===state.session)stop('The voice message could not be processed safely.',true)})};
  ws.onerror=()=>{clearTimeout(timeout);if(session===state.session)stop('Gemini voice service could not connect. Please start another call if needed.',true)};
  ws.onclose=()=>{clearTimeout(timeout);if(session===state.session)stop('Conversation ended. Start another call if needed.')};
 }catch(e){key='';$('key').value='';if(session===state.session){if(requestingMic&&['NotAllowedError','PermissionDeniedError','SecurityError'].includes(e?.name)){micGrantedOnce=false;stop('This website could not access your microphone.',true);showMicrophonePermission(true,'The browser refused microphone access, even if the Android app permission is allowed.')}else if(requestingMic&&['NotReadableError','AbortError'].includes(e?.name)){stop('The microphone may be busy or unavailable. Close other calls or recording apps, check microphone access, and try again.',true)}else if(requestingMic&&e?.name==='NotFoundError'){stop('No microphone was found. Check your device and try again.',true)}else stop(safeError(e),true)}else if(stream)stream.getTracks().forEach(t=>t.stop());}
}
$('start').onclick=onStartClick;$('end').onclick=()=>stop('Call ended.');$('consent').onchange=ui;$('key').oninput=ui;
$('mute').onclick=()=>{state.muted=!state.muted;state.stream?.getAudioTracks().forEach(t=>t.enabled=!state.muted);ui()};
$('keepAwake').onchange=()=>{$('keepAwake').checked?requestScreen():releaseScreen()};
document.addEventListener('visibilitychange',handleVisibility);window.addEventListener('pagehide',()=>stop(''));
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
 if(installedMentor()){$('installCard').hidden=true;return}
 $('installConfirmHelp').hidden=true;$('installConfirm').hidden=false;$('installCancel').textContent='Not Now';
 if(!installDialog.open)installDialog.showModal();
}
function maybeOfferInstall(){
 if(installedMentor()){$('installCard').hidden=true;return}
 if(readInstallHint('session','ariv-install-dismissed')||readInstallHint('local','ariv-install-confirmed'))return;
 if(state.active||state.connecting||$('micPermissionDialog').open||installDialog.open)return;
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


ui();api('/api/caller-status').then(h=>{state.publicMode=h.publicMode===true;state.owner=h.owner===true;state.serverKeyConfigured=h.ready===true;$('privacyNotice').textContent=state.publicMode?'AI voice uses Gemini. Starting authorises microphone access. With your permission we may save school contact details for follow-up. This browser remembers only whether you previously connected, not your identity or contact details. Do not share student or sensitive information.':'AI voice powered by Gemini. By starting, you permit microphone access until the call ends. Please do not share personal or student information.';if(!h.ready&&!h.owner)status('voiceError','Voice calling is not available at the moment.',true);ui()}).catch(e=>status('voiceError','Voice service temporarily unavailable.',true));
