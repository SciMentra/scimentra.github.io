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
const OFFLINE_FLIPBOOK_TEMPLATE="<!DOCTYPE html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>@@TITLE@@</title><style>\n*{box-sizing:border-box}body{margin:0;background:#e2e8e9;color:#153d57;font-family:system-ui,sans-serif;text-align:center}header{padding:10px 12px;background:#153d57;color:#fff}h1{margin:0;font-size:18px}p{margin:6px 0;font-size:12px}nav{display:flex;align-items:center;justify-content:center;gap:6px;padding:8px;flex-wrap:wrap}button{border:1px solid #8eb4b5;border-radius:8px;padding:9px 10px;color:#153d57;background:white;font-weight:600}button:disabled{opacity:.4}#stage{display:flex;justify-content:center;align-items:center;width:100%;overflow:hidden;touch-action:none}#stage.zoom{overflow:auto;display:block;touch-action:pan-x pan-y pinch-zoom;text-align:left;height:72vh}#stage.zoom img{display:block;max-width:none;touch-action:pan-x pan-y pinch-zoom} .paper-host{position:relative;flex:none;touch-action:none!important;user-select:none;-webkit-user-select:none;box-shadow:0 4px 12px #13334c30;overflow:hidden;background:white}.paper-host .stf__wrapper,.paper-host .stf__block,.paper-host .stf__item{touch-action:none!important}.paper-sheet{background:white;overflow:hidden;user-select:none;-webkit-user-select:none}.paper-image{display:block;width:100%;height:100%;object-fit:contain;pointer-events:none;user-select:none;-webkit-user-drag:none}\n</style></head><body><header><h1>SciMentra IIT & NEET Foundation</h1><p>@@LABEL@@</p></header><nav><button id=\"prev\">Previous</button><strong id=\"count\">1 / @@COUNT@@</strong><button id=\"next\">Next</button><button id=\"zoom\">Zoom</button><button id=\"sound\" aria-pressed=\"true\">Sound on</button></nav><div id=\"stage\" aria-label=\"Flipbook\"></div><p id=\"hint\">Drag a page corner or swipe left or right.</p><noscript>Open this HTML file in a browser with JavaScript enabled to turn the pages.</noscript><script>/* MIT License\n\nCopyright (c) 2020 Nodlik\n\nPermission is hereby granted, free of charge, to any person obtaining a copy\nof this software and associated documentation files (the \"Software\"), to deal\nin the Software without restriction, including without limitation the rights\nto use, copy, modify, merge, publish, distribute, sublicense, and/or sell\ncopies of the Software, and to permit persons to whom the Software is\nfurnished to do so, subject to the following conditions:\n\nThe above copyright notice and this permission notice shall be included in all\ncopies or substantial portions of the Software.\n\nTHE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\nIMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\nFITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\nAUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\nLIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\nOUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\nSOFTWARE.\n */\n/*! StPageFlip 2.0.7 | Copyright (c) 2020 Nodlik | MIT License. Local lifecycle patch stops rendering after destroy. */\nclass t{constructor(t,e){this.state={angle:0,area:[],position:{x:0,y:0},hardAngle:0,hardDrawingAngle:0},this.createdDensity=e,this.nowDrawingDensity=this.createdDensity,this.render=t}setDensity(t){this.createdDensity=t,this.nowDrawingDensity=t}setDrawingDensity(t){this.nowDrawingDensity=t}setPosition(t){this.state.position=t}setAngle(t){this.state.angle=t}setArea(t){this.state.area=t}setHardDrawingAngle(t){this.state.hardDrawingAngle=t}setHardAngle(t){this.state.hardAngle=t,this.state.hardDrawingAngle=t}setOrientation(t){this.orientation=t}getDrawingDensity(){return this.nowDrawingDensity}getDensity(){return this.createdDensity}getHardAngle(){return this.state.hardAngle}}class e extends t{constructor(t,e,i){super(t,i),this.image=null,this.isLoad=!1,this.loadingAngle=0,this.image=new Image,this.image.src=e}draw(t){const e=this.render.getContext(),i=this.render.convertToGlobal(this.state.position),s=this.render.getRect().pageWidth,n=this.render.getRect().height;e.save(),e.translate(i.x,i.y),e.beginPath();for(let t of this.state.area)null!==t&&(t=this.render.convertToGlobal(t),e.lineTo(t.x-i.x,t.y-i.y));e.rotate(this.state.angle),e.clip(),this.isLoad?e.drawImage(this.image,0,0,s,n):this.drawLoader(e,{x:0,y:0},s,n),e.restore()}simpleDraw(t){const e=this.render.getRect(),i=this.render.getContext(),s=e.pageWidth,n=e.height,h=1===t?e.left+e.pageWidth:e.left,r=e.top;this.isLoad?i.drawImage(this.image,h,r,s,n):this.drawLoader(i,{x:h,y:r},s,n)}drawLoader(t,e,i,s){t.beginPath(),t.strokeStyle=\"rgb(200, 200, 200)\",t.fillStyle=\"rgb(255, 255, 255)\",t.lineWidth=1,t.rect(e.x+1,e.y+1,i-1,s-1),t.stroke(),t.fill();const n={x:e.x+i/2,y:e.y+s/2};t.beginPath(),t.lineWidth=10,t.arc(n.x,n.y,20,this.loadingAngle,3*Math.PI/2+this.loadingAngle),t.stroke(),t.closePath(),this.loadingAngle+=.07,this.loadingAngle>=2*Math.PI&&(this.loadingAngle=0)}load(){this.isLoad||(this.image.onload=()=>{this.isLoad=!0})}newTemporaryCopy(){return this}getTemporaryCopy(){return this}hideTemporaryCopy(){}}class i{constructor(t,e){this.pages=[],this.currentPageIndex=0,this.currentSpreadIndex=0,this.landscapeSpread=[],this.portraitSpread=[],this.render=e,this.app=t,this.currentPageIndex=0,this.isShowCover=this.app.getSettings().showCover}destroy(){this.pages=[]}createSpread(){this.landscapeSpread=[],this.portraitSpread=[];for(let t=0;t<this.pages.length;t++)this.portraitSpread.push([t]);let t=0;this.isShowCover&&(this.pages[0].setDensity(\"hard\"),this.landscapeSpread.push([t]),t++);for(let e=t;e<this.pages.length;e+=2)e<this.pages.length-1?this.landscapeSpread.push([e,e+1]):(this.landscapeSpread.push([e]),this.pages[e].setDensity(\"hard\"))}getSpread(){return\"landscape\"===this.render.getOrientation()?this.landscapeSpread:this.portraitSpread}getSpreadIndexByPage(t){const e=this.getSpread();for(let i=0;i<e.length;i++)if(t===e[i][0]||t===e[i][1])return i;return null}getPageCount(){return this.pages.length}getPages(){return this.pages}getPage(t){if(t>=0&&t<this.pages.length)return this.pages[t];throw new Error(\"Invalid page number\")}nextBy(t){const e=this.pages.indexOf(t);return e<this.pages.length-1?this.pages[e+1]:null}prevBy(t){const e=this.pages.indexOf(t);return e>0?this.pages[e-1]:null}getFlippingPage(t){const e=this.currentSpreadIndex;if(\"portrait\"===this.render.getOrientation())return 0===t?this.pages[e].newTemporaryCopy():this.pages[e-1];{const i=0===t?this.getSpread()[e+1]:this.getSpread()[e-1];return 1===i.length||0===t?this.pages[i[0]]:this.pages[i[1]]}}getBottomPage(t){const e=this.currentSpreadIndex;if(\"portrait\"===this.render.getOrientation())return 0===t?this.pages[e+1]:this.pages[e-1];{const i=0===t?this.getSpread()[e+1]:this.getSpread()[e-1];return 1===i.length?this.pages[i[0]]:0===t?this.pages[i[1]]:this.pages[i[0]]}}showNext(){this.currentSpreadIndex<this.getSpread().length&&(this.currentSpreadIndex++,this.showSpread())}showPrev(){this.currentSpreadIndex>0&&(this.currentSpreadIndex--,this.showSpread())}getCurrentPageIndex(){return this.currentPageIndex}show(t=null){if(null===t&&(t=this.currentPageIndex),t<0||t>=this.pages.length)return;const e=this.getSpreadIndexByPage(t);null!==e&&(this.currentSpreadIndex=e,this.showSpread())}getCurrentSpreadIndex(){return this.currentSpreadIndex}setCurrentSpreadIndex(t){if(!(t>=0&&t<this.getSpread().length))throw new Error(\"Invalid page\");this.currentSpreadIndex=t}showSpread(){const t=this.getSpread()[this.currentSpreadIndex];2===t.length?(this.render.setLeftPage(this.pages[t[0]]),this.render.setRightPage(this.pages[t[1]])):\"landscape\"===this.render.getOrientation()&&t[0]===this.pages.length-1?(this.render.setLeftPage(this.pages[t[0]]),this.render.setRightPage(null)):(this.render.setLeftPage(null),this.render.setRightPage(this.pages[t[0]])),this.currentPageIndex=t[0],this.app.updatePageIndex(this.currentPageIndex)}}class s extends i{constructor(t,e,i){super(t,e),this.imagesHref=i}load(){for(const t of this.imagesHref){const i=new e(this.render,t,\"soft\");i.load(),this.pages.push(i)}this.createSpread()}}class n{static GetDistanceBetweenTwoPoint(t,e){return null===t||null===e?1/0:Math.sqrt(Math.pow(e.x-t.x,2)+Math.pow(e.y-t.y,2))}static GetSegmentLength(t){return n.GetDistanceBetweenTwoPoint(t[0],t[1])}static GetAngleBetweenTwoLine(t,e){const i=t[0].y-t[1].y,s=e[0].y-e[1].y,n=t[1].x-t[0].x,h=e[1].x-e[0].x;return Math.acos((i*s+n*h)/(Math.sqrt(i*i+n*n)*Math.sqrt(s*s+h*h)))}static PointInRect(t,e){return null===e?null:e.x>=t.left&&e.x<=t.width+t.left&&e.y>=t.top&&e.y<=t.top+t.height?e:null}static GetRotatedPoint(t,e,i){return{x:t.x*Math.cos(i)+t.y*Math.sin(i)+e.x,y:t.y*Math.cos(i)-t.x*Math.sin(i)+e.y}}static LimitPointToCircle(t,e,i){if(n.GetDistanceBetweenTwoPoint(t,i)<=e)return i;const s=t.x,h=t.y,r=i.x,a=i.y;let o=Math.sqrt(Math.pow(e,2)*Math.pow(s-r,2)/(Math.pow(s-r,2)+Math.pow(h-a,2)))+s;i.x<0&&(o*=-1);let g=(o-s)*(h-a)/(s-r)+h;return s-r+h===0&&(g=e),{x:o,y:g}}static GetIntersectBetweenTwoSegment(t,e,i){return n.PointInRect(t,n.GetIntersectBeetwenTwoLine(e,i))}static GetIntersectBeetwenTwoLine(t,e){const i=t[0].y-t[1].y,s=e[0].y-e[1].y,n=t[1].x-t[0].x,h=e[1].x-e[0].x,r=t[0].x*t[1].y-t[1].x*t[0].y,a=e[0].x*e[1].y-e[1].x*e[0].y,o=i*a-s*r,g=n*a-h*r,l=-(r*h-a*n)/(i*h-s*n),d=-(i*a-s*r)/(i*h-s*n);if(isFinite(l)&&isFinite(d))return{x:l,y:d};if(Math.abs(o-g)<.1)throw new Error(\"Segment included\");return null}static GetCordsFromTwoPoint(t,e){const i=Math.abs(t.x-e.x),s=Math.abs(t.y-e.y),n=Math.max(i,s),h=[t];function r(t,e,i,s,n){return e>t?t+n*(i/s):e<t?t-n*(i/s):t}for(let a=1;a<=n;a+=1)h.push({x:r(t.x,e.x,i,n,a),y:r(t.y,e.y,s,n,a)});return h}}class h extends t{constructor(t,e,i){super(t,i),this.copiedElement=null,this.temporaryCopy=null,this.isLoad=!1,this.element=e,this.element.classList.add(\"stf__item\"),this.element.classList.add(\"--\"+i)}newTemporaryCopy(){return\"hard\"===this.nowDrawingDensity?this:(null===this.temporaryCopy&&(this.copiedElement=this.element.cloneNode(!0),this.element.parentElement.appendChild(this.copiedElement),this.temporaryCopy=new h(this.render,this.copiedElement,this.nowDrawingDensity)),this.getTemporaryCopy())}getTemporaryCopy(){return this.temporaryCopy}hideTemporaryCopy(){null!==this.temporaryCopy&&(this.copiedElement.remove(),this.copiedElement=null,this.temporaryCopy=null)}draw(t){const e=t||this.nowDrawingDensity,i=this.render.convertToGlobal(this.state.position),s=this.render.getRect().pageWidth,n=this.render.getRect().height;this.element.classList.remove(\"--simple\");const h=`\\n            display: block;\\n            z-index: ${this.element.style.zIndex};\\n            left: 0;\\n            top: 0;\\n            width: ${s}px;\\n            height: ${n}px;\\n        `;\"hard\"===e?this.drawHard(h):this.drawSoft(i,h)}drawHard(t=\"\"){const e=this.render.getRect().left+this.render.getRect().width/2,i=this.state.hardDrawingAngle,s=t+\"\\n                backface-visibility: hidden;\\n                -webkit-backface-visibility: hidden;\\n                clip-path: none;\\n                -webkit-clip-path: none;\\n            \"+(0===this.orientation?`transform-origin: ${this.render.getRect().pageWidth}px 0; \\n                   transform: translate3d(0, 0, 0) rotateY(${i}deg);`:`transform-origin: 0 0; \\n                   transform: translate3d(${e}px, 0, 0) rotateY(${i}deg);`);this.element.style.cssText=s}drawSoft(t,e=\"\"){let i=\"polygon( \";for(const t of this.state.area)if(null!==t){let e=1===this.render.getDirection()?{x:-t.x+this.state.position.x,y:t.y-this.state.position.y}:{x:t.x-this.state.position.x,y:t.y-this.state.position.y};e=n.GetRotatedPoint(e,{x:0,y:0},this.state.angle),i+=e.x+\"px \"+e.y+\"px, \"}i=i.slice(0,-2),i+=\")\";const s=e+`transform-origin: 0 0; clip-path: ${i}; -webkit-clip-path: ${i};`+(this.render.isSafari()&&0===this.state.angle?`transform: translate(${t.x}px, ${t.y}px);`:`transform: translate3d(${t.x}px, ${t.y}px, 0) rotate(${this.state.angle}rad);`);this.element.style.cssText=s}simpleDraw(t){const e=this.render.getRect(),i=e.pageWidth,s=e.height,n=1===t?e.left+e.pageWidth:e.left,h=e.top;this.element.classList.add(\"--simple\"),this.element.style.cssText=`\\n            position: absolute; \\n            display: block; \\n            height: ${s}px; \\n            left: ${n}px; \\n            top: ${h}px; \\n            width: ${i}px; \\n            z-index: ${this.render.getSettings().startZIndex+1};`}getElement(){return this.element}load(){this.isLoad=!0}setOrientation(t){super.setOrientation(t),this.element.classList.remove(\"--left\",\"--right\"),this.element.classList.add(1===t?\"--right\":\"--left\")}setDrawingDensity(t){this.element.classList.remove(\"--soft\",\"--hard\"),this.element.classList.add(\"--\"+t),super.setDrawingDensity(t)}}class r extends i{constructor(t,e,i,s){super(t,e),this.element=i,this.pagesElement=s}load(){for(const t of this.pagesElement){const e=new h(this.render,t,\"hard\"===t.dataset.density?\"hard\":\"soft\");e.load(),this.pages.push(e)}this.createSpread()}}class a{constructor(t,e,i,s){this.direction=t,this.corner=e,this.topIntersectPoint=null,this.sideIntersectPoint=null,this.bottomIntersectPoint=null,this.pageWidth=parseInt(i,10),this.pageHeight=parseInt(s,10)}calc(t){try{return this.position=this.calcAngleAndPosition(t),this.calculateIntersectPoint(this.position),!0}catch(t){return!1}}getFlippingClipArea(){const t=[];let e=!1;return t.push(this.rect.topLeft),t.push(this.topIntersectPoint),null===this.sideIntersectPoint?e=!0:(t.push(this.sideIntersectPoint),null===this.bottomIntersectPoint&&(e=!1)),t.push(this.bottomIntersectPoint),(e||\"bottom\"===this.corner)&&t.push(this.rect.bottomLeft),t}getBottomClipArea(){const t=[];return t.push(this.topIntersectPoint),\"top\"===this.corner?t.push({x:this.pageWidth,y:0}):(null!==this.topIntersectPoint&&t.push({x:this.pageWidth,y:0}),t.push({x:this.pageWidth,y:this.pageHeight})),null!==this.sideIntersectPoint?n.GetDistanceBetweenTwoPoint(this.sideIntersectPoint,this.topIntersectPoint)>=10&&t.push(this.sideIntersectPoint):\"top\"===this.corner&&t.push({x:this.pageWidth,y:this.pageHeight}),t.push(this.bottomIntersectPoint),t.push(this.topIntersectPoint),t}getAngle(){return 0===this.direction?-this.angle:this.angle}getRect(){return this.rect}getPosition(){return this.position}getActiveCorner(){return 0===this.direction?this.rect.topLeft:this.rect.topRight}getDirection(){return this.direction}getFlippingProgress(){return Math.abs((this.position.x-this.pageWidth)/(2*this.pageWidth)*100)}getCorner(){return this.corner}getBottomPagePosition(){return 1===this.direction?{x:this.pageWidth,y:0}:{x:0,y:0}}getShadowStartPoint(){return\"top\"===this.corner?this.topIntersectPoint:null!==this.sideIntersectPoint?this.sideIntersectPoint:this.topIntersectPoint}getShadowAngle(){const t=n.GetAngleBetweenTwoLine(this.getSegmentToShadowLine(),[{x:0,y:0},{x:this.pageWidth,y:0}]);return 0===this.direction?t:Math.PI-t}calcAngleAndPosition(t){let e=t;if(this.updateAngleAndGeometry(e),e=\"top\"===this.corner?this.checkPositionAtCenterLine(e,{x:0,y:0},{x:0,y:this.pageHeight}):this.checkPositionAtCenterLine(e,{x:0,y:this.pageHeight},{x:0,y:0}),Math.abs(e.x-this.pageWidth)<1&&Math.abs(e.y)<1)throw new Error(\"Point is too small\");return e}updateAngleAndGeometry(t){this.angle=this.calculateAngle(t),this.rect=this.getPageRect(t)}calculateAngle(t){const e=this.pageWidth-t.x+1,i=\"bottom\"===this.corner?this.pageHeight-t.y:t.y;let s=2*Math.acos(e/Math.sqrt(i*i+e*e));i<0&&(s=-s);const n=Math.PI-s;if(!isFinite(s)||n>=0&&n<.003)throw new Error(\"The G point is too small\");return\"bottom\"===this.corner&&(s=-s),s}getPageRect(t){return\"top\"===this.corner?this.getRectFromBasePoint([{x:0,y:0},{x:this.pageWidth,y:0},{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}],t):this.getRectFromBasePoint([{x:0,y:-this.pageHeight},{x:this.pageWidth,y:-this.pageHeight},{x:0,y:0},{x:this.pageWidth,y:0}],t)}getRectFromBasePoint(t,e){return{topLeft:this.getRotatedPoint(t[0],e),topRight:this.getRotatedPoint(t[1],e),bottomLeft:this.getRotatedPoint(t[2],e),bottomRight:this.getRotatedPoint(t[3],e)}}getRotatedPoint(t,e){return{x:t.x*Math.cos(this.angle)+t.y*Math.sin(this.angle)+e.x,y:t.y*Math.cos(this.angle)-t.x*Math.sin(this.angle)+e.y}}calculateIntersectPoint(t){const e={left:-1,top:-1,width:this.pageWidth+2,height:this.pageHeight+2};\"top\"===this.corner?(this.topIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.topRight],[{x:0,y:0},{x:this.pageWidth,y:0}]),this.sideIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.bottomLeft],[{x:this.pageWidth,y:0},{x:this.pageWidth,y:this.pageHeight}]),this.bottomIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.bottomLeft,this.rect.bottomRight],[{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}])):(this.topIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.topLeft,this.rect.topRight],[{x:0,y:0},{x:this.pageWidth,y:0}]),this.sideIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[t,this.rect.topLeft],[{x:this.pageWidth,y:0},{x:this.pageWidth,y:this.pageHeight}]),this.bottomIntersectPoint=n.GetIntersectBetweenTwoSegment(e,[this.rect.bottomLeft,this.rect.bottomRight],[{x:0,y:this.pageHeight},{x:this.pageWidth,y:this.pageHeight}]))}checkPositionAtCenterLine(t,e,i){let s=t;const h=n.LimitPointToCircle(e,this.pageWidth,s);s!==h&&(s=h,this.updateAngleAndGeometry(s));const r=Math.sqrt(Math.pow(this.pageWidth,2)+Math.pow(this.pageHeight,2));let a=this.rect.bottomRight,o=this.rect.topLeft;if(\"bottom\"===this.corner&&(a=this.rect.topRight,o=this.rect.bottomLeft),a.x<=0){const t=n.LimitPointToCircle(i,r,o);t!==s&&(s=t,this.updateAngleAndGeometry(s))}return s}getSegmentToShadowLine(){const t=this.getShadowStartPoint();return[t,t!==this.sideIntersectPoint&&null!==this.sideIntersectPoint?this.sideIntersectPoint:this.bottomIntersectPoint]}}class o{constructor(t,e){this.flippingPage=null,this.bottomPage=null,this.calc=null,this.state=\"read\",this.render=t,this.app=e}fold(t){this.setState(\"user_fold\"),null===this.calc&&this.start(t),this.do(this.render.convertToPage(t))}flip(t){if(this.app.getSettings().disableFlipByClick&&!this.isPointOnCorners(t))return;if(null!==this.calc&&this.render.finishAnimation(),!this.start(t))return;const e=this.getBoundsRect();this.setState(\"flipping\");const i=e.height/10,s=\"bottom\"===this.calc.getCorner()?e.height-i:i,n=\"bottom\"===this.calc.getCorner()?e.height:0;this.calc.calc({x:e.pageWidth-i,y:s}),this.animateFlippingTo({x:e.pageWidth-i,y:s},{x:-e.pageWidth,y:n},!0)}start(t){this.reset();const e=this.render.convertToBook(t),i=this.getBoundsRect(),s=this.getDirectionByPoint(e),n=e.y>=i.height/2?\"bottom\":\"top\";if(!this.checkDirection(s))return!1;try{if(this.flippingPage=this.app.getPageCollection().getFlippingPage(s),this.bottomPage=this.app.getPageCollection().getBottomPage(s),\"landscape\"===this.render.getOrientation())if(1===s){const t=this.app.getPageCollection().nextBy(this.flippingPage);null!==t&&this.flippingPage.getDensity()!==t.getDensity()&&(this.flippingPage.setDrawingDensity(\"hard\"),t.setDrawingDensity(\"hard\"))}else{const t=this.app.getPageCollection().prevBy(this.flippingPage);null!==t&&this.flippingPage.getDensity()!==t.getDensity()&&(this.flippingPage.setDrawingDensity(\"hard\"),t.setDrawingDensity(\"hard\"))}return this.render.setDirection(s),this.calc=new a(s,n,i.pageWidth.toString(10),i.height.toString(10)),!0}catch(t){return!1}}do(t){if(null!==this.calc&&this.calc.calc(t)){const t=this.calc.getFlippingProgress();this.bottomPage.setArea(this.calc.getBottomClipArea()),this.bottomPage.setPosition(this.calc.getBottomPagePosition()),this.bottomPage.setAngle(0),this.bottomPage.setHardAngle(0),this.flippingPage.setArea(this.calc.getFlippingClipArea()),this.flippingPage.setPosition(this.calc.getActiveCorner()),this.flippingPage.setAngle(this.calc.getAngle()),0===this.calc.getDirection()?this.flippingPage.setHardAngle(90*(200-2*t)/100):this.flippingPage.setHardAngle(-90*(200-2*t)/100),this.render.setPageRect(this.calc.getRect()),this.render.setBottomPage(this.bottomPage),this.render.setFlippingPage(this.flippingPage),this.render.setShadowData(this.calc.getShadowStartPoint(),this.calc.getShadowAngle(),t,this.calc.getDirection())}}flipToPage(t,e){const i=this.app.getPageCollection().getCurrentSpreadIndex(),s=this.app.getPageCollection().getSpreadIndexByPage(t);try{s>i&&(this.app.getPageCollection().setCurrentSpreadIndex(s-1),this.flipNext(e)),s<i&&(this.app.getPageCollection().setCurrentSpreadIndex(s+1),this.flipPrev(e))}catch(t){}}flipNext(t){this.flip({x:this.render.getRect().left+2*this.render.getRect().pageWidth-10,y:\"top\"===t?1:this.render.getRect().height-2})}flipPrev(t){this.flip({x:10,y:\"top\"===t?1:this.render.getRect().height-2})}stopMove(){if(null===this.calc)return;const t=this.calc.getPosition(),e=this.getBoundsRect(),i=\"bottom\"===this.calc.getCorner()?e.height:0;t.x<=0?this.animateFlippingTo(t,{x:-e.pageWidth,y:i},!0):this.animateFlippingTo(t,{x:e.pageWidth,y:i},!1)}showCorner(t){if(!this.checkState(\"read\",\"fold_corner\"))return;const e=this.getBoundsRect(),i=e.pageWidth;if(this.isPointOnCorners(t))if(null===this.calc){if(!this.start(t))return;this.setState(\"fold_corner\"),this.calc.calc({x:i-1,y:1});const s=50,n=\"bottom\"===this.calc.getCorner()?e.height-1:1,h=\"bottom\"===this.calc.getCorner()?e.height-s:s;this.animateFlippingTo({x:i-1,y:n},{x:i-s,y:h},!1,!1)}else this.do(this.render.convertToPage(t));else this.setState(\"read\"),this.render.finishAnimation(),this.stopMove()}animateFlippingTo(t,e,i,s=!0){const h=n.GetCordsFromTwoPoint(t,e),r=[];for(const t of h)r.push(()=>this.do(t));const a=this.getAnimationDuration(h.length);this.render.startAnimation(r,a,()=>{this.calc&&(i&&(1===this.calc.getDirection()?this.app.turnToPrevPage():this.app.turnToNextPage()),s&&(this.render.setBottomPage(null),this.render.setFlippingPage(null),this.render.clearShadow(),this.setState(\"read\"),this.reset()))})}getCalculation(){return this.calc}getState(){return this.state}setState(t){this.state!==t&&(this.app.updateState(t),this.state=t)}getDirectionByPoint(t){const e=this.getBoundsRect();if(\"portrait\"===this.render.getOrientation()){if(t.x-e.pageWidth<=e.width/5)return 1}else if(t.x<e.width/2)return 1;return 0}getAnimationDuration(t){const e=this.app.getSettings().flippingTime;return t>=1e3?e:t/1e3*e}checkDirection(t){return 0===t?this.app.getCurrentPageIndex()<this.app.getPageCount()-1:this.app.getCurrentPageIndex()>=1}reset(){this.calc=null,this.flippingPage=null,this.bottomPage=null}getBoundsRect(){return this.render.getRect()}checkState(...t){for(const e of t)if(this.state===e)return!0;return!1}isPointOnCorners(t){const e=this.getBoundsRect(),i=e.pageWidth,s=Math.sqrt(Math.pow(i,2)+Math.pow(e.height,2))/5,n=this.render.convertToBook(t);return n.x>0&&n.y>0&&n.x<e.width&&n.y<e.height&&(n.x<s||n.x>e.width-s)&&(n.y<s||n.y>e.height-s)}}class g{constructor(t,e){this.leftPage=null,this.rightPage=null,this.flippingPage=null,this.bottomPage=null,this.direction=null,this.orientation=null,this.shadow=null,this.animation=null,this.pageRect=null,this.boundsRect=null,this.timer=0,this.safari=!1,this.setting=e,this.app=t;const i=new RegExp(\"Version\\\\/[\\\\d\\\\.]+.*Safari/\");this.safari=null!==i.exec(window.navigator.userAgent)}render(t){if(null!==this.animation){const e=Math.round((t-this.animation.startedAt)/this.animation.durationFrame);e<this.animation.frames.length?this.animation.frames[e]():(this.animation.onAnimateEnd(),this.animation=null)}this.timer=t,this.drawFrame()}start(){this.update(),this._arivStopped=false;const t=e=>{if(!this._arivStopped){this.render(e),this._arivFrame=requestAnimationFrame(t)}};this._arivFrame=requestAnimationFrame(t)}stop(){this._arivStopped=true,cancelAnimationFrame(this._arivFrame)}startAnimation(t,e,i){this.finishAnimation(),this.animation={frames:t,duration:e,durationFrame:e/t.length,onAnimateEnd:i,startedAt:this.timer}}finishAnimation(){null!==this.animation&&(this.animation.frames[this.animation.frames.length-1](),null!==this.animation.onAnimateEnd&&this.animation.onAnimateEnd()),this.animation=null}update(){this.boundsRect=null;const t=this.calculateBoundsRect();this.orientation!==t&&(this.orientation=t,this.app.updateOrientation(t))}calculateBoundsRect(){let t=\"landscape\";const e=this.getBlockWidth(),i=e/2,s=this.getBlockHeight()/2,n=this.setting.width/this.setting.height;let h=this.setting.width,r=this.setting.height,a=i-h;return\"stretch\"===this.setting.size?(e<2*this.setting.minWidth&&this.app.getSettings().usePortrait&&(t=\"portrait\"),h=\"portrait\"===t?this.getBlockWidth():this.getBlockWidth()/2,h>this.setting.maxWidth&&(h=this.setting.maxWidth),r=h/n,r>this.getBlockHeight()&&(r=this.getBlockHeight(),h=r*n),a=\"portrait\"===t?i-h/2-h:i-h):e<2*h&&this.app.getSettings().usePortrait&&(t=\"portrait\",a=i-h/2-h),this.boundsRect={left:a,top:s-r/2,width:2*h,height:r,pageWidth:h},t}setShadowData(t,e,i,s){if(!this.app.getSettings().drawShadow)return;const n=100*this.getSettings().maxShadowOpacity;this.shadow={pos:t,angle:e,width:3*this.getRect().pageWidth/4*i/100,opacity:(100-i)*n/100/100,direction:s,progress:2*i}}clearShadow(){this.shadow=null}getBlockWidth(){return this.app.getUI().getDistElement().offsetWidth}getBlockHeight(){return this.app.getUI().getDistElement().offsetHeight}getDirection(){return this.direction}getRect(){return null===this.boundsRect&&this.calculateBoundsRect(),this.boundsRect}getSettings(){return this.app.getSettings()}getOrientation(){return this.orientation}setPageRect(t){this.pageRect=t}setDirection(t){this.direction=t}setRightPage(t){null!==t&&t.setOrientation(1),this.rightPage=t}setLeftPage(t){null!==t&&t.setOrientation(0),this.leftPage=t}setBottomPage(t){null!==t&&t.setOrientation(1===this.direction?0:1),this.bottomPage=t}setFlippingPage(t){null!==t&&t.setOrientation(0===this.direction&&\"portrait\"!==this.orientation?0:1),this.flippingPage=t}convertToBook(t){const e=this.getRect();return{x:t.x-e.left,y:t.y-e.top}}isSafari(){return this.safari}convertToPage(t,e){e||(e=this.direction);const i=this.getRect();return{x:0===e?t.x-i.left-i.width/2:i.width/2-t.x+i.left,y:t.y-i.top}}convertToGlobal(t,e){if(e||(e=this.direction),null==t)return null;const i=this.getRect();return{x:0===e?t.x+i.left+i.width/2:i.width/2-t.x+i.left,y:t.y+i.top}}convertRectToGlobal(t,e){return e||(e=this.direction),{topLeft:this.convertToGlobal(t.topLeft,e),topRight:this.convertToGlobal(t.topRight,e),bottomLeft:this.convertToGlobal(t.bottomLeft,e),bottomRight:this.convertToGlobal(t.bottomRight,e)}}}class l extends g{constructor(t,e,i){super(t,e),this.canvas=i,this.ctx=i.getContext(\"2d\")}getContext(){return this.ctx}reload(){}drawFrame(){this.clear(),\"portrait\"!==this.orientation&&null!=this.leftPage&&this.leftPage.simpleDraw(0),null!=this.rightPage&&this.rightPage.simpleDraw(1),null!=this.bottomPage&&this.bottomPage.draw(),this.drawBookShadow(),null!=this.flippingPage&&this.flippingPage.draw(),null!=this.shadow&&(this.drawOuterShadow(),this.drawInnerShadow());const t=this.getRect();\"portrait\"===this.orientation&&(this.ctx.beginPath(),this.ctx.rect(t.left+t.pageWidth,t.top,t.width,t.height),this.ctx.clip())}drawBookShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath();const e=t.width/20;this.ctx.rect(t.left,t.top,t.width,t.height);const i={x:t.left+t.width/2-e/2,y:0};this.ctx.translate(i.x,i.y);const s=this.ctx.createLinearGradient(0,0,e,0);s.addColorStop(0,\"rgba(0, 0, 0, 0)\"),s.addColorStop(.4,\"rgba(0, 0, 0, 0.2)\"),s.addColorStop(.49,\"rgba(0, 0, 0, 0.1)\"),s.addColorStop(.5,\"rgba(0, 0, 0, 0.5)\"),s.addColorStop(.51,\"rgba(0, 0, 0, 0.4)\"),s.addColorStop(1,\"rgba(0, 0, 0, 0)\"),this.ctx.clip(),this.ctx.fillStyle=s,this.ctx.fillRect(0,0,e,2*t.height),this.ctx.restore()}drawOuterShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath(),this.ctx.rect(t.left,t.top,t.width,t.height);const e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y});this.ctx.translate(e.x,e.y),this.ctx.rotate(Math.PI+this.shadow.angle+Math.PI/2);const i=this.ctx.createLinearGradient(0,0,this.shadow.width,0);0===this.shadow.direction?(this.ctx.translate(0,-100),i.addColorStop(0,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),i.addColorStop(1,\"rgba(0, 0, 0, 0)\")):(this.ctx.translate(-this.shadow.width,-100),i.addColorStop(0,\"rgba(0, 0, 0, 0)\"),i.addColorStop(1,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\")),this.ctx.clip(),this.ctx.fillStyle=i,this.ctx.fillRect(0,0,this.shadow.width,2*t.height),this.ctx.restore()}drawInnerShadow(){const t=this.getRect();this.ctx.save(),this.ctx.beginPath();const e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y}),i=this.convertRectToGlobal(this.pageRect);this.ctx.moveTo(i.topLeft.x,i.topLeft.y),this.ctx.lineTo(i.topRight.x,i.topRight.y),this.ctx.lineTo(i.bottomRight.x,i.bottomRight.y),this.ctx.lineTo(i.bottomLeft.x,i.bottomLeft.y),this.ctx.translate(e.x,e.y),this.ctx.rotate(Math.PI+this.shadow.angle+Math.PI/2);const s=3*this.shadow.width/4,n=this.ctx.createLinearGradient(0,0,s,0);0===this.shadow.direction?(this.ctx.translate(-s,-100),n.addColorStop(1,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(.9,\"rgba(0, 0, 0, 0.05)\"),n.addColorStop(.7,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(0,\"rgba(0, 0, 0, 0)\")):(this.ctx.translate(0,-100),n.addColorStop(0,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(.1,\"rgba(0, 0, 0, 0.05)\"),n.addColorStop(.3,\"rgba(0, 0, 0, \"+this.shadow.opacity+\")\"),n.addColorStop(1,\"rgba(0, 0, 0, 0)\")),this.ctx.clip(),this.ctx.fillStyle=n,this.ctx.fillRect(0,0,s,2*t.height),this.ctx.restore()}clear(){this.ctx.fillStyle=\"white\",this.ctx.fillRect(0,0,this.canvas.width,this.canvas.height)}}class d{constructor(t,e,i){this.touchPoint=null,this.swipeTimeout=250,this.onResize=()=>{this.update()},this.onMouseDown=t=>{if(this.checkTarget(t.target)){const e=this.getMousePos(t.clientX,t.clientY);this.app.startUserTouch(e),t.preventDefault()}},this.onTouchStart=t=>{if(this.checkTarget(t.target)&&t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);this.touchPoint={point:i,time:Date.now()},setTimeout(()=>{null!==this.touchPoint&&this.app.startUserTouch(i)},this.swipeTimeout),this.app.getSettings().mobileScrollSupport||t.preventDefault()}},this.onMouseUp=t=>{const e=this.getMousePos(t.clientX,t.clientY);this.app.userStop(e)},this.onMouseMove=t=>{const e=this.getMousePos(t.clientX,t.clientY);this.app.userMove(e,!1)},this.onTouchMove=t=>{if(t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);this.app.getSettings().mobileScrollSupport?(null!==this.touchPoint&&(Math.abs(this.touchPoint.point.x-i.x)>10||\"read\"!==this.app.getState())&&t.cancelable&&this.app.userMove(i,!0),\"read\"!==this.app.getState()&&t.preventDefault()):this.app.userMove(i,!0)}},this.onTouchEnd=t=>{if(t.changedTouches.length>0){const e=t.changedTouches[0],i=this.getMousePos(e.clientX,e.clientY);let s=!1;if(null!==this.touchPoint){const t=i.x-this.touchPoint.point.x,e=Math.abs(i.y-this.touchPoint.point.y);Math.abs(t)>this.swipeDistance&&e<2*this.swipeDistance&&Date.now()-this.touchPoint.time<this.swipeTimeout&&(t>0?this.app.flipPrev(this.touchPoint.point.y<this.app.getRender().getRect().height/2?\"top\":\"bottom\"):this.app.flipNext(this.touchPoint.point.y<this.app.getRender().getRect().height/2?\"top\":\"bottom\"),s=!0),this.touchPoint=null}this.app.userStop(i,s)}},this.parentElement=t,t.classList.add(\"stf__parent\"),t.insertAdjacentHTML(\"afterbegin\",'<div class=\"stf__wrapper\"></div>'),this.wrapper=t.querySelector(\".stf__wrapper\"),this.app=e;const s=this.app.getSettings().usePortrait?1:2;t.style.minWidth=i.minWidth*s+\"px\",t.style.minHeight=i.minHeight+\"px\",\"fixed\"===i.size&&(t.style.minWidth=i.width*s+\"px\",t.style.minHeight=i.height+\"px\"),i.autoSize&&(t.style.width=\"100%\",t.style.maxWidth=2*i.maxWidth+\"px\"),t.style.display=\"block\",window.addEventListener(\"resize\",this.onResize,!1),this.swipeDistance=i.swipeDistance}destroy(){this.app.getSettings().useMouseEvents&&this.removeHandlers(),this.distElement.remove(),this.wrapper.remove()}getDistElement(){return this.distElement}getWrapper(){return this.wrapper}setOrientationStyle(t){this.wrapper.classList.remove(\"--portrait\",\"--landscape\"),\"portrait\"===t?(this.app.getSettings().autoSize&&(this.wrapper.style.paddingBottom=this.app.getSettings().height/this.app.getSettings().width*100+\"%\"),this.wrapper.classList.add(\"--portrait\")):(this.app.getSettings().autoSize&&(this.wrapper.style.paddingBottom=this.app.getSettings().height/(2*this.app.getSettings().width)*100+\"%\"),this.wrapper.classList.add(\"--landscape\")),this.update()}removeHandlers(){window.removeEventListener(\"resize\",this.onResize),this.distElement.removeEventListener(\"mousedown\",this.onMouseDown),this.distElement.removeEventListener(\"touchstart\",this.onTouchStart),window.removeEventListener(\"mousemove\",this.onMouseMove),window.removeEventListener(\"touchmove\",this.onTouchMove),window.removeEventListener(\"mouseup\",this.onMouseUp),window.removeEventListener(\"touchend\",this.onTouchEnd)}setHandlers(){window.addEventListener(\"resize\",this.onResize,!1),this.app.getSettings().useMouseEvents&&(this.distElement.addEventListener(\"mousedown\",this.onMouseDown),this.distElement.addEventListener(\"touchstart\",this.onTouchStart),window.addEventListener(\"mousemove\",this.onMouseMove),window.addEventListener(\"touchmove\",this.onTouchMove,{passive:!this.app.getSettings().mobileScrollSupport}),window.addEventListener(\"mouseup\",this.onMouseUp),window.addEventListener(\"touchend\",this.onTouchEnd))}getMousePos(t,e){const i=this.distElement.getBoundingClientRect();return{x:t-i.left,y:e-i.top}}checkTarget(t){return!this.app.getSettings().clickEventForward||![\"a\",\"button\"].includes(t.tagName.toLowerCase())}}class p extends d{constructor(t,e,i,s){super(t,e,i),this.wrapper.insertAdjacentHTML(\"afterbegin\",'<div class=\"stf__block\"></div>'),this.distElement=t.querySelector(\".stf__block\"),this.items=s;for(const t of s)this.distElement.appendChild(t);this.setHandlers()}clear(){for(const t of this.items)this.parentElement.appendChild(t)}updateItems(t){this.removeHandlers(),this.distElement.innerHTML=\"\";for(const e of t)this.distElement.appendChild(e);this.items=t,this.setHandlers()}update(){this.app.getRender().update()}}class c extends d{constructor(t,e,i){super(t,e,i),this.wrapper.innerHTML='<canvas class=\"stf__canvas\"></canvas>',this.canvas=t.querySelectorAll(\"canvas\")[0],this.distElement=this.canvas,this.resizeCanvas(),this.setHandlers()}resizeCanvas(){const t=getComputedStyle(this.canvas),e=parseInt(t.getPropertyValue(\"width\"),10),i=parseInt(t.getPropertyValue(\"height\"),10);this.canvas.width=e,this.canvas.height=i}getCanvas(){return this.canvas}update(){this.resizeCanvas(),this.app.getRender().update()}}class u extends g{constructor(t,e,i){super(t,e),this.outerShadow=null,this.innerShadow=null,this.hardShadow=null,this.hardInnerShadow=null,this.element=i,this.createShadows()}createShadows(){this.element.insertAdjacentHTML(\"beforeend\",'<div class=\"stf__outerShadow\"></div>\\n             <div class=\"stf__innerShadow\"></div>\\n             <div class=\"stf__hardShadow\"></div>\\n             <div class=\"stf__hardInnerShadow\"></div>'),this.outerShadow=this.element.querySelector(\".stf__outerShadow\"),this.innerShadow=this.element.querySelector(\".stf__innerShadow\"),this.hardShadow=this.element.querySelector(\".stf__hardShadow\"),this.hardInnerShadow=this.element.querySelector(\".stf__hardInnerShadow\")}clearShadow(){super.clearShadow(),this.outerShadow.style.cssText=\"display: none\",this.innerShadow.style.cssText=\"display: none\",this.hardShadow.style.cssText=\"display: none\",this.hardInnerShadow.style.cssText=\"display: none\"}reload(){this.element.querySelector(\".stf__outerShadow\")||this.createShadows()}drawHardInnerShadow(){const t=this.getRect(),e=this.shadow.progress>100?200-this.shadow.progress:this.shadow.progress;let i=(100-e)*(2.5*t.pageWidth)/100+20;i>t.pageWidth&&(i=t.pageWidth);let s=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+5).toString(10)};\\n            width: ${i}px;\\n            height: ${t.height}px;\\n            background: linear-gradient(to right,\\n                rgba(0, 0, 0, ${this.shadow.opacity*e/100}) 5%,\\n                rgba(0, 0, 0, 0) 100%);\\n            left: ${t.left+t.width/2}px;\\n            transform-origin: 0 0;\\n        `;s+=0===this.getDirection()&&this.shadow.progress>100||1===this.getDirection()&&this.shadow.progress<=100?\"transform: translate3d(0, 0, 0);\":\"transform: translate3d(0, 0, 0) rotateY(180deg);\",this.hardInnerShadow.style.cssText=s}drawHardOuterShadow(){const t=this.getRect();let e=(100-(this.shadow.progress>100?200-this.shadow.progress:this.shadow.progress))*(2.5*t.pageWidth)/100+20;e>t.pageWidth&&(e=t.pageWidth);let i=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+4).toString(10)};\\n            width: ${e}px;\\n            height: ${t.height}px;\\n            background: linear-gradient(to left, rgba(0, 0, 0, ${this.shadow.opacity}) 5%, rgba(0, 0, 0, 0) 100%);\\n            left: ${t.left+t.width/2}px;\\n            transform-origin: 0 0;\\n        `;i+=0===this.getDirection()&&this.shadow.progress>100||1===this.getDirection()&&this.shadow.progress<=100?\"transform: translate3d(0, 0, 0) rotateY(180deg);\":\"transform: translate3d(0, 0, 0);\",this.hardShadow.style.cssText=i}drawInnerShadow(){const t=this.getRect(),e=3*this.shadow.width/4,i=0===this.getDirection()?e:0,s=0===this.getDirection()?\"to left\":\"to right\",h=this.convertToGlobal(this.shadow.pos),r=this.shadow.angle+3*Math.PI/2,a=[this.pageRect.topLeft,this.pageRect.topRight,this.pageRect.bottomRight,this.pageRect.bottomLeft];let o=\"polygon( \";for(const t of a){let e=1===this.getDirection()?{x:-t.x+this.shadow.pos.x,y:t.y-this.shadow.pos.y}:{x:t.x-this.shadow.pos.x,y:t.y-this.shadow.pos.y};e=n.GetRotatedPoint(e,{x:i,y:100},r),o+=e.x+\"px \"+e.y+\"px, \"}o=o.slice(0,-2),o+=\")\";const g=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+10).toString(10)};\\n            width: ${e}px;\\n            height: ${2*t.height}px;\\n            background: linear-gradient(${s},\\n                rgba(0, 0, 0, ${this.shadow.opacity}) 5%,\\n                rgba(0, 0, 0, 0.05) 15%,\\n                rgba(0, 0, 0, ${this.shadow.opacity}) 35%,\\n                rgba(0, 0, 0, 0) 100%);\\n            transform-origin: ${i}px 100px;\\n            transform: translate3d(${h.x-i}px, ${h.y-100}px, 0) rotate(${r}rad);\\n            clip-path: ${o};\\n            -webkit-clip-path: ${o};\\n        `;this.innerShadow.style.cssText=g}drawOuterShadow(){const t=this.getRect(),e=this.convertToGlobal({x:this.shadow.pos.x,y:this.shadow.pos.y}),i=this.shadow.angle+3*Math.PI/2,s=1===this.getDirection()?this.shadow.width:0,h=0===this.getDirection()?\"to right\":\"to left\",r=[{x:0,y:0},{x:t.pageWidth,y:0},{x:t.pageWidth,y:t.height},{x:0,y:t.height}];let a=\"polygon( \";for(const t of r)if(null!==t){let e=1===this.getDirection()?{x:-t.x+this.shadow.pos.x,y:t.y-this.shadow.pos.y}:{x:t.x-this.shadow.pos.x,y:t.y-this.shadow.pos.y};e=n.GetRotatedPoint(e,{x:s,y:100},i),a+=e.x+\"px \"+e.y+\"px, \"}a=a.slice(0,-2),a+=\")\";const o=`\\n            display: block;\\n            z-index: ${(this.getSettings().startZIndex+10).toString(10)};\\n            width: ${this.shadow.width}px;\\n            height: ${2*t.height}px;\\n            background: linear-gradient(${h}, rgba(0, 0, 0, ${this.shadow.opacity}), rgba(0, 0, 0, 0));\\n            transform-origin: ${s}px 100px;\\n            transform: translate3d(${e.x-s}px, ${e.y-100}px, 0) rotate(${i}rad);\\n            clip-path: ${a};\\n            -webkit-clip-path: ${a};\\n        `;this.outerShadow.style.cssText=o}drawLeftPage(){\"portrait\"!==this.orientation&&null!==this.leftPage&&(1===this.direction&&null!==this.flippingPage&&\"hard\"===this.flippingPage.getDrawingDensity()?(this.leftPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.leftPage.setHardDrawingAngle(180+this.flippingPage.getHardAngle()),this.leftPage.draw(this.flippingPage.getDrawingDensity())):this.leftPage.simpleDraw(0))}drawRightPage(){null!==this.rightPage&&(0===this.direction&&null!==this.flippingPage&&\"hard\"===this.flippingPage.getDrawingDensity()?(this.rightPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.rightPage.setHardDrawingAngle(180+this.flippingPage.getHardAngle()),this.rightPage.draw(this.flippingPage.getDrawingDensity())):this.rightPage.simpleDraw(1))}drawBottomPage(){if(null===this.bottomPage)return;const t=null!=this.flippingPage?this.flippingPage.getDrawingDensity():null;\"portrait\"===this.orientation&&1===this.direction||(this.bottomPage.getElement().style.zIndex=(this.getSettings().startZIndex+3).toString(10),this.bottomPage.draw(t))}drawFrame(){this.clear(),this.drawLeftPage(),this.drawRightPage(),this.drawBottomPage(),null!=this.flippingPage&&(this.flippingPage.getElement().style.zIndex=(this.getSettings().startZIndex+5).toString(10),this.flippingPage.draw()),null!=this.shadow&&null!==this.flippingPage&&(\"soft\"===this.flippingPage.getDrawingDensity()?(this.drawOuterShadow(),this.drawInnerShadow()):(this.drawHardOuterShadow(),this.drawHardInnerShadow()))}clear(){for(const t of this.app.getPageCollection().getPages())t!==this.leftPage&&t!==this.rightPage&&t!==this.flippingPage&&t!==this.bottomPage&&(t.getElement().style.cssText=\"display: none\"),t.getTemporaryCopy()!==this.flippingPage&&t.hideTemporaryCopy()}update(){super.update(),null!==this.rightPage&&this.rightPage.setOrientation(1),null!==this.leftPage&&this.leftPage.setOrientation(0)}}class w{constructor(){this._default={startPage:0,size:\"fixed\",width:0,height:0,minWidth:0,maxWidth:0,minHeight:0,maxHeight:0,drawShadow:!0,flippingTime:1e3,usePortrait:!0,startZIndex:0,autoSize:!0,maxShadowOpacity:1,showCover:!1,mobileScrollSupport:!0,swipeDistance:30,clickEventForward:!0,useMouseEvents:!0,showPageCorners:!0,disableFlipByClick:!1}}getSettings(t){const e=this._default;if(Object.assign(e,t),\"stretch\"!==e.size&&\"fixed\"!==e.size)throw new Error('Invalid size type. Available only \"fixed\" and \"stretch\" value');if(e.width<=0||e.height<=0)throw new Error(\"Invalid width or height\");if(e.flippingTime<=0)throw new Error(\"Invalid flipping time\");return\"stretch\"===e.size?(e.minWidth<=0&&(e.minWidth=100),e.maxWidth<e.minWidth&&(e.maxWidth=2e3),e.minHeight<=0&&(e.minHeight=100),e.maxHeight<e.minHeight&&(e.maxHeight=2e3)):(e.minWidth=e.width,e.maxWidth=e.width,e.minHeight=e.height,e.maxHeight=e.height),e}}!function(t,e){void 0===e&&(e={});var i=e.insertAt;if(t&&\"undefined\"!=typeof document){var s=document.head||document.getElementsByTagName(\"head\")[0],n=document.createElement(\"style\");n.type=\"text/css\",\"top\"===i&&s.firstChild?s.insertBefore(n,s.firstChild):s.appendChild(n),n.styleSheet?n.styleSheet.cssText=t:n.appendChild(document.createTextNode(t))}}(\".stf__parent {\\n  position: relative;\\n  display: block;\\n  box-sizing: border-box;\\n  transform: translateZ(0);\\n\\n  -ms-touch-action: pan-y;\\n  touch-action: pan-y;\\n}\\n\\n.sft__wrapper {\\n  position: relative;\\n  width: 100%;\\n  box-sizing: border-box;\\n}\\n\\n.stf__parent canvas {\\n  position: absolute;\\n  width: 100%;\\n  height: 100%;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__block {\\n  position: absolute;\\n  width: 100%;\\n  height: 100%;\\n  box-sizing: border-box;\\n  perspective: 2000px;\\n}\\n\\n.stf__item {\\n  display: none;\\n  position: absolute;\\n  transform-style: preserve-3d;\\n}\\n\\n.stf__outerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__innerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__hardShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\\n\\n.stf__hardInnerShadow {\\n  position: absolute;\\n  left: 0;\\n  top: 0;\\n}\");class x extends class{constructor(){this.events=new Map}on(t,e){return this.events.has(t)?this.events.get(t).push(e):this.events.set(t,[e]),this}off(t){this.events.delete(t)}trigger(t,e,i=null){if(this.events.has(t))for(const s of this.events.get(t))s({data:i,object:e})}}{constructor(t,e){super(),this.isUserTouch=!1,this.isUserMove=!1,this.setting=null,this.pages=null,this.setting=(new w).getSettings(e),this.block=t}destroy(){this._arivDestroyed=true,this.render&&this.render.stop(),this.ui&&this.ui.destroy(),this.block.remove()}update(){this.render.update(),this.pages.show()}loadFromImages(t){this.ui=new c(this.block,this,this.setting);const e=this.ui.getCanvas();this.render=new l(this,this.setting,e),this.flipController=new o(this.render,this),this.pages=new s(this,this.render,t),this.pages.load(),this.render.start(),this.pages.show(this.setting.startPage),setTimeout(()=>{if(!this._arivDestroyed){this.ui.update(),this.trigger(\"init\",this,{page:this.setting.startPage,mode:this.render.getOrientation()})}},1)}loadFromHTML(t){this.ui=new p(this.block,this,this.setting,t),this.render=new u(this,this.setting,this.ui.getDistElement()),this.flipController=new o(this.render,this),this.pages=new r(this,this.render,this.ui.getDistElement(),t),this.pages.load(),this.render.start(),this.pages.show(this.setting.startPage),setTimeout(()=>{if(!this._arivDestroyed){this.ui.update(),this.trigger(\"init\",this,{page:this.setting.startPage,mode:this.render.getOrientation()})}},1)}updateFromImages(t){const e=this.pages.getCurrentPageIndex();this.pages.destroy(),this.pages=new s(this,this.render,t),this.pages.load(),this.pages.show(e),this.trigger(\"update\",this,{page:e,mode:this.render.getOrientation()})}updateFromHtml(t){const e=this.pages.getCurrentPageIndex();this.pages.destroy(),this.pages=new r(this,this.render,this.ui.getDistElement(),t),this.pages.load(),this.ui.updateItems(t),this.render.reload(),this.pages.show(e),this.trigger(\"update\",this,{page:e,mode:this.render.getOrientation()})}clear(){this.pages.destroy(),this.ui.clear()}turnToPrevPage(){this.pages.showPrev()}turnToNextPage(){this.pages.showNext()}turnToPage(t){this.pages.show(t)}flipNext(t=\"top\"){this.flipController.flipNext(t)}flipPrev(t=\"top\"){this.flipController.flipPrev(t)}flip(t,e=\"top\"){this.flipController.flipToPage(t,e)}updateState(t){this.trigger(\"changeState\",this,t)}updatePageIndex(t){this.trigger(\"flip\",this,t)}updateOrientation(t){this.ui.setOrientationStyle(t),this.update(),this.trigger(\"changeOrientation\",this,t)}getPageCount(){return this.pages.getPageCount()}getCurrentPageIndex(){return this.pages.getCurrentPageIndex()}getPage(t){return this.pages.getPage(t)}getRender(){return this.render}getFlipController(){return this.flipController}getOrientation(){return this.render.getOrientation()}getBoundsRect(){return this.render.getRect()}getSettings(){return this.setting}getUI(){return this.ui}getState(){return this.flipController.getState()}getPageCollection(){return this.pages}startUserTouch(t){this.mousePosition=t,this.isUserTouch=!0,this.isUserMove=!1}userMove(t,e){this.isUserTouch||e||!this.setting.showPageCorners?this.isUserTouch&&n.GetDistanceBetweenTwoPoint(this.mousePosition,t)>5&&(this.isUserMove=!0,this.flipController.fold(t)):this.flipController.showCorner(t)}userStop(t,e=!1){this.isUserTouch&&(this.isUserTouch=!1,e||(this.isUserMove?this.flipController.stopMove():this.flipController.flip(t)))}}window.OfflinePageFlip=x;\n</script><script>\nconst images=@@IMAGES@@;const ratio=@@RATIO@@;\n// A brief local paper rustle; no network call, media asset or voice interference.\nlet paperAudioContext=null,paperRustleBuffer=null,paperSoundEnabled=true;\nfunction unlockPaperSound(){\n if(!paperSoundEnabled)return;\n try{const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;if(!paperAudioContext)paperAudioContext=new Audio();\n if(paperAudioContext.state==='suspended')paperAudioContext.resume().catch(()=>{});}\n catch{}\n}\nfunction playPaperSound(){\n if(!paperSoundEnabled||!paperAudioContext||paperAudioContext.state!=='running')return;\n try{const ctx=paperAudioContext;\n if(!paperRustleBuffer){const n=Math.round(ctx.sampleRate*.24);paperRustleBuffer=ctx.createBuffer(1,n,ctx.sampleRate);const a=paperRustleBuffer.getChannelData(0);let previous=0,low=0;\n for(let i=0;i<n;i++){const t=i/n,white=Math.random()*2-1;low=.72*low+.28*white;const high=low-previous;previous=low;\n const envelope=Math.sin(Math.PI*t)**1.5*(.65+.35*Math.sin(35*t+1)**2);a[i]=(low*.28+high*.72)*envelope;}}\n const sound=ctx.createBufferSource();sound.buffer=paperRustleBuffer;\n const gain=ctx.createGain();gain.gain.value=.15;sound.connect(gain);gain.connect(ctx.destination);sound.start();}catch{}\n}\nfunction paperSoundToggle(button){\n button.textContent=paperSoundEnabled?'Sound on':'Sound off';button.setAttribute('aria-pressed',String(paperSoundEnabled));button.setAttribute('aria-label','Page-turn sound '+(paperSoundEnabled?'on':'off'));\n}\n\nconst stage=document.getElementById('stage'),prev=document.getElementById('prev'),next=document.getElementById('next'),count=document.getElementById('count'),zoomButton=document.getElementById('zoom'),hint=document.getElementById('hint');let page=0,flip=null,zoomed=false,cleanup=null;\nfunction refresh(){count.textContent=(page+1)+' / '+images.length;prev.disabled=page===0;next.disabled=page===images.length-1;}\nfunction mount(){if(cleanup){cleanup();cleanup=null}if(flip){flip.destroy();flip=null}stage.replaceChildren();stage.classList.remove('zoom');zoomed=false;zoomButton.textContent='Zoom';hint.textContent='Drag a page corner or swipe left or right.';\nconst hLimit=Math.max(180,window.innerHeight-document.querySelector('header').offsetHeight-document.querySelector('nav').offsetHeight-36);const w=Math.floor(Math.min(window.innerWidth-12,hLimit/ratio,800)),h=Math.round(w*ratio);const host=document.createElement('div');host.className='paper-host';host.style.cssText='width:'+w+'px;height:'+h+'px';stage.append(host);\nconst nodes=images.map((data,i)=>{const el=document.createElement('div');el.className='paper-sheet';el.dataset.density='soft';const img=document.createElement('img');img.className='paper-image';img.src=data;img.alt='Page '+(i+1);img.draggable=false;el.append(img);return el});\nconst f=new window.OfflinePageFlip(host,{width:w,height:h,size:'fixed',autoSize:false,usePortrait:true,startPage:page,showCover:false,drawShadow:true,maxShadowOpacity:.45,flippingTime:650,mobileScrollSupport:false,useMouseEvents:true,swipeDistance:28,showPageCorners:true,clickEventForward:false});flip=f;f.on('flip',e=>{if(flip===f){if(e.data!==page)playPaperSound();page=e.data;refresh()}});f.loadFromHTML(nodes);\nlet start=null,timer=null;const down=(x,y)=>{clearTimeout(timer);start={x,y,page}},up=(x,y)=>{const first=start;start=null;if(!first)return;const dx=x-first.x,dy=y-first.y;if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)*.65)return;const d=dx<0?1:-1;if(first.page+d<0||first.page+d>=images.length)return;const go=()=>{if(flip!==f||page!==first.page)return;if(f.getState()!=='read'){timer=setTimeout(()=>{if(flip===f&&page===first.page&&f.getState()==='read')d>0?f.flipNext('bottom'):f.flipPrev('bottom')},700);return}d>0?f.flipNext('bottom'):f.flipPrev('bottom')};timer=setTimeout(go,120)};\nconst md=e=>down(e.clientX,e.clientY),mu=e=>up(e.clientX,e.clientY),td=e=>{if(e.touches.length===1)down(e.touches[0].clientX,e.touches[0].clientY);else start=null},tu=e=>{if(e.changedTouches[0])up(e.changedTouches[0].clientX,e.changedTouches[0].clientY)};host.addEventListener('mousedown',md,true);window.addEventListener('mouseup',mu,true);host.addEventListener('touchstart',td,{capture:true,passive:true});window.addEventListener('touchend',tu,{capture:true,passive:true});cleanup=()=>{clearTimeout(timer);host.removeEventListener('mousedown',md,true);window.removeEventListener('mouseup',mu,true);host.removeEventListener('touchstart',td,true);window.removeEventListener('touchend',tu,true)};refresh()}\nfunction turn(delta){if(zoomed)mount();if(flip&&flip.getState()==='read')delta>0?flip.flipNext('bottom'):flip.flipPrev('bottom')}\nconst soundButton=document.getElementById('sound');paperSoundToggle(soundButton);soundButton.onclick=()=>{paperSoundEnabled=!paperSoundEnabled;paperSoundToggle(soundButton);unlockPaperSound()};document.body.addEventListener('pointerdown',unlockPaperSound,{passive:true});prev.onclick=()=>{unlockPaperSound();turn(-1)};next.onclick=()=>{unlockPaperSound();turn(1)};zoomButton.onclick=()=>{if(zoomed){mount();return}if(cleanup){cleanup();cleanup=null}if(flip){flip.destroy();flip=null}zoomed=true;stage.classList.add('zoom');const img=document.createElement('img');img.src=images[page];img.alt='Page '+(page+1);img.style.width=Math.max(window.innerWidth*1.8,700)+'px';stage.replaceChildren(img);zoomButton.textContent='Fit';hint.textContent='Pan to read. Tap Fit to turn pages.'};window.addEventListener('keydown',e=>{if(e.key==='ArrowRight')turn(1);if(e.key==='ArrowLeft')turn(-1)});let resize;window.addEventListener('resize',()=>{clearTimeout(resize);if(!zoomed)resize=setTimeout(mount,170)});mount();\n</script></body></html>";

function buildOfflineFlipbook(card,images,ratio){
 if(!card||!Array.isArray(images)||images.length!==card.pageCount||images.length===0||!images.every(x=>typeof x==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x))||!Number.isFinite(ratio)||ratio<=0)throw Error('Flipbook pages are not ready.');
 const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const kind=card.kind==='contents'||card.key.startsWith('contents-')?'Contents':'Approved Sample';
 const title='Class '+card.classNumber+' '+card.subject+' · '+card.title;
 const data={'@@TITLE@@':esc('SciMentra · '+title),'@@LABEL@@':esc(title+' · '+kind),'@@COUNT@@':String(images.length),'@@IMAGES@@':JSON.stringify(images),'@@RATIO@@':String(ratio)};
 return OFFLINE_FLIPBOOK_TEMPLATE.replace(/@@(?:TITLE|LABEL|COUNT|IMAGES|RATIO)@@/g,s=>data[s]);
}
function downloadOfflineFlipbook(v){
 if(sampleView!==v||!v.imagesReady||v.images?.length!==v.card.pageCount)return;
 try{const html=buildOfflineFlipbook(v.card,v.images,v.ratio);const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='SciMentra-'+v.card.key+'-flipbook.html';a.style.display='none';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);v.status.textContent='Flipbook download requested. Open the .html file in your browser to turn pages offline.';}
 catch(e){v.status.textContent='Unable to prepare the download. Please reopen the book and try again.';}
}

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
 v.counter.textContent=v.page+' / '+v.card.pageCount;if(v.download)v.download.disabled=!v.imagesReady||v.images?.length!==v.card.pageCount;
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
  flip.on('flip',event=>{if(sampleView!==v||v.flip!==flip)return;const nextPage=event.data+1;if(nextPage!==v.page){idleActivity();playPaperSound();}v.page=nextPage;v.displayedPage=v.page;sampleButtons(v);});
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
 }catch(e){if(sampleView!==v||revision!==v.revision||e?.name==='RenderingCancelledException')return false;v.status.textContent='Unable to render this page. Please try opening the sample again.';return false}
}
function turnSample(v,step){
 if(sampleView!==v||!v.doc||v.flipping||!v.imagesReady)return;
 const next=Math.min(v.doc.numPages,Math.max(1,v.page+step));if(next===v.page)return;
 if(!v.flip&&v.images?.length===v.card.pageCount){v.zoom=1;mountPaper(v);}
 if(v.flip){if(step>0)v.flip.flipNext('bottom');else v.flip.flipPrev('bottom');return;}
 v.page=next;idleActivity();playPaperSound();paintSample(v);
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
 const download=el('button','demo-btn sample-download','Download Flipbook');download.type='button';download.disabled=true;const pdfUrl=SAMPLE_ROOT+'samples/'+card.key+'.pdf';const downloadNote=el('p','sample-status','Save the interactive .html file and open it in your browser to read offline.');
 for(const b of [prev,next,minus,plus,sound,expand])b.type='button';prev.disabled=next.disabled=true;minus.setAttribute('aria-label','Zoom out');plus.setAttribute('aria-label','Zoom in');
 nav.append(prev,counter,next);controls.append(minus,plus,sound,expand);book.append(nav,controls,viewport,status,download,downloadNote);panel.append(book);list.replaceChildren(panel);root.hidden=false;root.scrollIntoView?.({block:'start',behavior:'smooth'});
 const v={card,panel,book,prev,next,counter,viewport,status,download,page:1,zoom:1,revision:0,doc:null,session:state.session,imagesReady:false,images:[],flip:null,flipping:false,enlarged:false};sampleView=v;
 download.onclick=()=>downloadOfflineFlipbook(v);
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
 if(i.toolBusy||i.modelUntil>now||state.playback.size>0||state.queuedUntil>(state.audio?.currentTime||0)+.05){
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

function stop(reason='Call ended.',error=false){
 const had=state.active||state.connecting;state.session++;state.active=false;state.ready=false;state.connecting=false;state.idle=null;hideTeachingCard();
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
 const sendBuffer=b=>{if(testExpired())return;if(state.session===session&&state.ready&&state.active&&!state.muted&&state.ws?.readyState===WebSocket.OPEN){try{idleMicBuffer(b);if(state.ws.bufferedAmount>250000)return;send({realtimeInput:{audio:{mimeType:'audio/pcm;rate=16000',data:base64(b)}}})}catch{}}};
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
  state.connecting=false;state.active=true;state.ready=true;state.startedAt=Date.now();state.endAt=state.startedAt+1000*state.limitSeconds;resetIdle(state.startedAt);idleModelWork(state.startedAt);ui();requestScreen();
  state.timer=setInterval(()=>{const n=Math.max(0,Math.floor((Date.now()-state.startedAt)/1000));$('timer').textContent=String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')+' elapsed';if(Date.now()>=state.endAt)stop('The voice provider has reached its connection limit. You can start another conversation.');else idleTick()},250);
  status('voiceError','Connected. You can speak now.');
  if(state.publicMode)rememberVoiceVisit();
  send({clientContent:{turns:[{role:'user',parts:[{text:greetingInstruction(state.publicMode&&state.returningBrowser)}]}],turnComplete:true}});
  await wireMic(session);return
 }
 if(value.goAway){status('voiceError','Gemini indicates the session will end soon. Finish your conversation.')}
 if(value.toolCall?.functionCalls){
  if(state.idle)state.idle.toolBusy=true;idleModelWork();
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
   if((call.name==='show_sample_book'||call.name==='show_contents_pages')&&result.sampleBook&&session===state.session){if(!await showSampleBook(result.sampleBook))result={error:'The flipbook could not load. Tell the caller to try opening the sample again.'};}
   if(call.name==='show_teaching_card'&&result.visualCard&&session===state.session){if(!showTeachingCard(result.visualCard))result={error:'The card is not displayed. Continue the spoken explanation.'};}
   if(call.name==='record_enquiry'&&result.id){addBubble('system','Test enquiry '+result.id+' saved to AI Mentor Office. No external message sent.');}
   }catch(e){result={error:safeError(e)}}responses.push({id:call.id,name:call.name,response:result})
  }if(session===state.session&&state.ready){if(state.idle)state.idle.toolBusy=false;idleModelWork();send({toolResponse:{functionResponses:responses}})}
 }
 const c=value.serverContent;if(!c)return;
 if(c.interrupted){idleActivity();idleModelDone();stopTeamSpeech();stopPlayback();state.currentBot=null;status('voiceError','Listening — interrupted previous answer.')}
 if(c.inputTranscription?.text?.trim()){idleActivity();idleModelWork();chunk('user',c.inputTranscription.text);}
 if(c.outputTranscription?.text){idleModelWork();followTeamSpeech(c.outputTranscription.text);chunk('assistant',c.outputTranscription.text);}
 for(const p of c.modelTurn?.parts||[])if(p.inlineData?.data){idleModelWork();speakPCM(p.inlineData.data,p.inlineData.mimeType);}
 if(c.turnComplete){idleModelDone();if(teamTour)teamTour.listening=false;state.currentUser=null;state.currentBot=null;}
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
for(const name of ['pointerdown','touchstart','keydown','wheel'])document.addEventListener(name,idleUserAction,{capture:true,passive:true});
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
