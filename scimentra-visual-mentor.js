/* SciMentra prepared visual mentoring. No paid AI API or external dependencies. */
(() => {
"use strict";
const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const line = (x1,y1,x2,y2) => '<path pathLength="1" d="M'+x1+' '+y1+' L'+x2+' '+y2+'"/>';
const path = d => '<path pathLength="1" d="'+d+'"/>';
const dot = (x,y) => '<circle class="vm-dot" cx="'+x+'" cy="'+y+'" r="5"/>';
const label = (x,y,t) => '<text x="'+x+'" y="'+y+'">'+t+'</text>';
const arrow = (x,y,dir) => path(dir==="left" ? "M"+(x+12)+" "+(y-8)+" L"+x+" "+y+" L"+(x+12)+" "+(y+8) : "M"+(x-12)+" "+(y-8)+" L"+x+" "+y+" L"+(x-12)+" "+(y+8));
const slide = (title,board,speech,art) => ({title,board,speech,art});
const lessons = [
{title:"Points, Lines, Line Segments and Rays", slides:[
slide("A point",["A point shows an exact position.","Name it with a capital letter."],"Begin with a small dot. Call it point A. A point shows an exact position. The dot represents a point, but a mathematical point has no size.",dot(180,90)+label(192,85,"A")),
slide("Line segment and line",["Segment AB: two endpoints.","Line CD: extends endlessly both ways."],"Draw a straight line between A and B. This is a line segment because it has two endpoints. Below it, draw a line through C and D. Arrowheads show that the line continues in both directions.",line(75,60,285,60)+dot(75,60)+dot(285,60)+label(65,45,"A")+label(280,45,"B")+line(25,140,335,140)+arrow(25,140,"left")+arrow(335,140,"right")+dot(110,140)+dot(250,140)+label(104,125,"C")+label(244,125,"D")),
slide("A ray",["Ray PQ: starts at P.","It passes through Q and extends endlessly."],"Mark point P. Draw a straight ray from P through Q. Put one arrowhead on the extending end. Remind the class that ray P Q and ray Q P have different starting points.",line(70,90,335,90)+dot(70,90)+dot(190,90)+arrow(335,90,"right")+label(64,72,"P")+label(184,72,"Q"))
]},
{title:"Curves and Closed Figures",slides:[
slide("What is a curve?",["A curve is a continuous drawing.","A curve may be straight or bent."],"Start by drawing a smooth curved path. In elementary geometry, a curve is a continuous drawing. It may bend or it may even be straight. A drawing does not have to look like a circle to be a curve.",path("M45 130 C100 10 145 160 220 70 S285 30 320 95")+dot(45,130)+dot(320,95)),
slide("Open curve",["Starting point and ending point are different.","The endpoints do not meet."],"Watch the curve as it is drawn from A to B. Its endpoints do not meet. We call this an open curve. A simple open curve does not enclose a region.",path("M60 140 C85 15 255 15 300 125")+dot(60,140)+dot(300,125)+label(46,163,"A")+label(305,145,"B")),
slide("Closed curve",["Starting point and ending point coincide.","A simple closed curve encloses a region."],"Now draw another curve. Continue drawing until we return to the starting point. The path closes. A simple closed curve has no self crossing, and it encloses a region.",path("M85 110 C35 35 145 10 205 35 C315 5 340 150 220 155 C145 190 65 155 85 110 Z")+dot(85,110)+label(44,105,"A")),
slide("Inside, outside and boundary",["Interior: inside the closed curve.","Exterior: outside it.","Boundary: the curve itself."],"Use a simple closed curve. Point P is inside. Point Q is outside. Point R lies on the boundary. Explain that the boundary itself is different from the interior. Ask students to identify these regions on familiar closed shapes.",path("M75 95 C75 20 275 20 275 95 C275 170 75 170 75 95 Z")+dot(170,90)+label(180,84,"P")+dot(320,90)+label(325,82,"Q")+dot(75,95)+label(48,87,"R"))
]},
{title:"Polygons and Their Elements",slides:[
slide("What is a polygon?",["A polygon is a simple closed figure formed by line segments.","No curved sides."],"Draw four straight segments and join their endpoints. A polygon is a simple closed figure made of line segments. The segments meet at vertices. A closed curved figure is not a polygon.",path("M65 140 L105 40 L275 55 L315 140 Z")+label(50,159,"A")+label(92,30,"B")+label(276,45,"C")+label(318,159,"D")),
slide("Sides, vertices and diagonals",["Sides: AB, BC, CD, DA.","Vertices: A, B, C, D.","Diagonals: AC and BD."],"Use quadrilateral A B C D. Name the sides in order. Each corner is a vertex. Join A to C and B to D. These diagonals connect non adjacent vertices, rather than forming sides.",path("M65 140 L105 40 L275 55 L315 140 Z")+line(65,140,275,55)+line(105,40,315,140)+label(50,159,"A")+label(92,30,"B")+label(276,45,"C")+label(318,159,"D"))
]},
{title:"Angles",slides:[
slide("An angle and its parts",["Two rays with a common endpoint form an angle.","Vertex: O; arms: OA and OB.","Angle AOB: O is the middle letter."],"Draw two rays from point O. These form an angle. Point O is its vertex. The rays O A and O B are its arms. When naming angle A O B, keep the vertex in the middle.",path("M90 145 L310 145 M90 145 L235 30")+arrow(310,145,"right")+path("M219 34 L235 30 L230 46")+path("M145 145 Q143 123 133 112")+dot(90,145)+label(68,164,"O")+label(270,135,"A")+label(204,46,"B")),
slide("Size of an angle",["Angle size depends on the opening.","It does not depend on the drawn arm lengths."],"Draw two angles with the same opening but different drawn arm lengths. The angles are equal in size. Students sometimes think longer arms mean a larger angle. Show that it is the opening between the arms that matters.",path("M45 145 L155 145 M45 145 L112 78 M205 145 L345 145 M205 145 L325 25")+path("M75 145 Q75 132 66 124 M235 145 Q235 132 226 124"))
]},
{title:"Triangles and Quadrilaterals",slides:[
slide("Triangle",["3 sides; 3 vertices; 3 angles.","Triangle ABC."],"Draw three line segments that form a simple closed figure. Name the vertices A, B and C. This is a triangle. Its three sides, three vertices and three interior angles belong to the same figure.",path("M65 145 L180 25 L305 145 Z")+label(50,164,"A")+label(174,19,"B")+label(307,164,"C")),
slide("Quadrilateral",["4 sides; 4 vertices; 4 angles.","Opposite sides: AB and CD; BC and DA."],"Now draw a four sided simple closed figure. Name the vertices A, B, C and D in order. This is a quadrilateral. Adjacent sides share a vertex. Opposite sides do not share a vertex.",path("M60 145 L100 35 L285 50 L315 145 Z")+label(45,164,"A")+label(92,25,"B")+label(288,40,"C")+label(318,164,"D"))
]},
{title:"Circles and Their Parts",slides:[
slide("Circle, centre and radius",["All points on a circle are equally far from its centre.","O: centre; OA: radius."],"Draw a circle and mark its centre O. Choose a point A on the circle. Join O to A. This segment is a radius. Every point on the circle is the same distance from O.",path("M180 20 A75 75 0 1 1 179.99 20 Z")+line(180,95,255,95)+dot(180,95)+dot(255,95)+label(165,115,"O")+label(263,100,"A")),
slide("Chord and diameter",["A chord joins two points on the circle.","A diameter is a chord through the centre.","Diameter = 2 × radius."],"Draw chord C D across the upper part of the circle. Draw diameter A B through centre O. Every diameter is a chord, but not every chord is a diameter. A diameter is twice the radius.",path("M180 20 A75 75 0 1 1 179.99 20 Z")+line(105,95,255,95)+line(120,50,240,50)+dot(180,95)+label(92,100,"A")+label(262,100,"B")+label(106,43,"C")+label(242,43,"D")+label(174,116,"O")),
slide("Arc, sector and segment",["Arc: part of the circle.","Sector: bounded by two radii and an arc.","Segment: bounded by a chord and an arc."],"Draw a circle and two radii to its top and right points. Highlight the sector between them. On a second circle, show a chord and the small segment above it. Distinguish a sector, which uses radii, from a segment, which uses a chord.",'<path class="vm-shade" d="M90 95 L90 30 A65 65 0 0 1 155 95 Z"/>'+path("M90 30 A65 65 0 1 1 89.99 30 Z")+path("M90 30 L90 95 L155 95")+'<path class="vm-shade" d="M217 55 A65 65 0 0 1 319 55 Z"/>'+path("M268 30 A65 65 0 1 1 267.99 30 Z")+line(217,55,319,55)+label(60,179,"Sector")+label(236,179,"Segment"))
]}
];
const byTitle = new Map(lessons.map(l=>[norm(l.title),l]));
function available(context, selected, topic) {
 if (!/(^|\s)6(?:th)?(?:\s|$)/i.test(String(context.className||"")) || !/math/i.test(context.subject||"") || norm(context.chapter)!=="basic geometrical ideas") return [];
 if (selected.length) return selected.map(t=>byTitle.get(norm(t))).filter(Boolean);
 if (topic.trim()) {const exact=byTitle.get(norm(topic));return exact?[exact]:[];}
 return lessons.slice();
}
function open(context, selected, topic, teacher, live) {
 const list=available(context,selected,topic);
 if (!list.length) return false;
 const overlay=document.createElement("div");
 overlay.className="vm-overlay";
 overlay.setAttribute("role","dialog");overlay.setAttribute("aria-modal","true");overlay.setAttribute("aria-label","SciMentra Visual Mentor");
 overlay.innerHTML='<section class="vm-panel"><header><strong>SciMentra Visual Mentor</strong><button data-vm="close" aria-label="Close visual mentor">Close</button></header><div data-vm="gate"><h2>Activate visual mentoring</h2><p>Say the activation phrase shown below. If microphone recognition is unavailable, type it exactly.</p><p><strong>SciMentra, unlock wisdom!</strong></p><button data-vm="mic">Say activation phrase</button><form data-vm="form"><label>Activation phrase <input data-vm="phrase" autocomplete="off" required></label><button type="submit">Unlock</button></form></div><div data-vm="lesson" hidden><h2 data-vm="greeting"></h2><p data-vm="context"></p><label>Selected subtopic <select data-vm="topic"></select></label><div class="vm-board"><p data-vm="count"></p><h3 data-vm="title"></h3><svg data-vm="svg" viewBox="0 0 360 190" role="img" aria-label="Lesson diagram"></svg><ul data-vm="notes"></ul></div><p data-vm="caption"></p><nav><button data-vm="play">Play teaching</button><button data-vm="stop">Stop / pause</button><button data-vm="prev">Previous</button><button data-vm="next">Next</button></nav></div><p data-vm="status" role="status"></p><button data-vm="live">Open live ChatGPT Mentor</button><p class="vm-small">Prepared visual lessons use browser speech. Live questions open ChatGPT separately.</p></section>';
 document.body.append(overlay);
 const q=k=>overlay.querySelector('[data-vm="'+k+'"]');
 let activated=false, index=0, lesson=list[0], run=0, playing=false, recognition=null, closed=false;
 const speech=window.speechSynthesis;
 const status=m=>q("status").textContent=m;
 const previousFocus=document.activeElement;
 const oldOverflow=document.body.style.overflow;document.body.style.overflow="hidden";
 function stop(){run++;playing=false;if(speech)speech.cancel();}
 function render(){
  const s=lesson.slides[index];q("count").textContent="Step "+(index+1)+" of "+lesson.slides.length;
  q("title").textContent=s.title;q("svg").innerHTML=s.art;q("svg").setAttribute("aria-label",s.title);
  q("notes").replaceChildren(...s.board.map(t=>{const li=document.createElement("li");li.textContent=t;return li;}));
  q("caption").textContent=s.speech;
  q("prev").disabled=index===0;q("next").disabled=index===lesson.slides.length-1;
 }
 function speak(){
  if(!activated||closed)return;
  stop();const token=run;render();
  if(!speech||!window.SpeechSynthesisUtterance){status("Speech is unavailable in this browser. Use Next to view each board step.");return;}
  const u=new SpeechSynthesisUtterance(lesson.slides[index].speech);u.lang="en-IN";u.rate=.91;
  const voices=speech.getVoices();const voice=voices.find(v=>v.lang==="en-IN"&&v.localService)||voices.find(v=>v.lang==="en-IN")||voices.find(v=>v.lang.startsWith("en")&&v.localService)||voices.find(v=>v.lang.startsWith("en"));
  if(voice)u.voice=voice;
  u.onend=()=>{if(closed||token!==run)return;playing=false;if(index<lesson.slides.length-1){index++;speak();}else status("Lesson complete. Replay a step or choose another selected subtopic.");};
  u.onerror=()=>{if(closed||token!==run)return;playing=false;status("Voice playback stopped or is unavailable. Tap Play teaching to retry, or use Next.");};
  playing=true;status("Teaching in simple English.");speech.speak(u);
 }
 function unlock(value){
  if(activated||closed)return;
  if(norm(value).replace(/^sci mentra /,"scimentra ")!=="scimentra unlock wisdom"){status("Please say or type the complete activation phrase.");return;}
  activated=true;if(recognition){try{recognition.stop();}catch(e){}}
  q("gate").hidden=true;q("lesson").hidden=false;
  q("greeting").textContent=teacher?"Welcome, "+teacher:"Welcome";
  q("context").textContent=context.className+" • "+context.subject+" • "+context.chapter;
  list.forEach(l=>{const o=document.createElement("option");o.value=l.title;o.textContent=l.title;q("topic").append(o);});
  render();status("Choose a selected subtopic and tap Play teaching.");q("play").focus();
 }
 q("form").addEventListener("submit",e=>{e.preventDefault();unlock(q("phrase").value);});
 q("mic").onclick=()=>{
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!Recognition){status("This browser does not support microphone recognition. Type the exact phrase instead.");return;}
  if(recognition){try{recognition.abort();}catch(e){}}
  const r=new Recognition();recognition=r;r.lang="en-IN";r.interimResults=false;r.maxAlternatives=1;
  r.onresult=e=>{if(recognition===r)unlock(e.results[0][0].transcript);};
  r.onerror=()=>{if(!activated&&!closed&&recognition===r)status("Microphone recognition unavailable. Type the exact phrase instead.");};
  r.onend=()=>{if(recognition===r)recognition=null;};
  try{r.start();status("Listening for the activation phrase. Your browser may use its speech service.");}catch(e){status("Could not start recognition. Type the phrase instead.");}
 };
 q("topic").onchange=()=>{stop();lesson=byTitle.get(norm(q("topic").value));index=0;speak();};
 q("play").onclick=speak;
 q("stop").onclick=()=>{stop();status("Paused. Play teaching restarts the current step.");};
 function move(delta){const wasPlaying=playing;stop();index=Math.max(0,Math.min(lesson.slides.length-1,index+delta));if(wasPlaying)speak();else{render();status("Tap Play teaching to hear this step.");}}
 q("prev").onclick=()=>move(-1);q("next").onclick=()=>move(1);
 function close(){closed=true;stop();if(recognition){try{recognition.abort();}catch(e){}}document.body.style.overflow=oldOverflow;document.removeEventListener("keydown",key);overlay.remove();if(previousFocus)previousFocus.focus();}
 function key(e){if(e.key==="Escape")close();if(e.key==="Tab"){const f=Array.from(overlay.querySelectorAll("button,input,select")).filter(el=>!el.disabled&&el.getClientRects().length);if(!f.length)return;const first=f[0],last=f[f.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
 q("close").onclick=close;q("live").onclick=()=>{close();live();};document.addEventListener("keydown",key);q("mic").focus();
 return true;
}
const style=document.createElement("style");
style.textContent=".vm-overlay{position:fixed;inset:0;z-index:100000;background:#000a;display:flex;align-items:center;justify-content:center;padding:12px;box-sizing:border-box}.vm-panel{background:#fff;color:#172334;border-radius:14px;width:min(760px,100%);max-height:95vh;overflow:auto;padding:18px;box-sizing:border-box;font:16px/1.45 system-ui,sans-serif}.vm-panel [hidden]{display:none!important}.vm-panel header,.vm-panel nav{display:flex;align-items:center;flex-wrap:wrap;gap:8px;justify-content:space-between}.vm-panel button{border:1px solid #35536d;background:#fff;color:#17334d;padding:9px 12px;border-radius:7px;cursor:pointer;font:inherit}.vm-panel button:disabled{opacity:.45;cursor:default}.vm-panel input,.vm-panel select{max-width:100%;padding:8px;font:inherit;border:1px solid #8293a3;border-radius:6px}.vm-panel form{margin:10px 0}.vm-panel label{display:block;margin:8px 0}.vm-board{background:#172d28;color:#f7f4e7;border:5px solid #9d744b;border-radius:9px;margin-top:12px;padding:12px}.vm-board h3,.vm-board p{margin:4px 0}.vm-board svg{width:100%;height:auto;max-height:300px;display:block}.vm-board svg path{fill:none;stroke:#f7f4e7;stroke-width:2.7;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:1;stroke-dashoffset:0;animation:vm-draw 1.5s ease-out both}.vm-board svg .vm-shade{fill:#9ad4b4;fill-opacity:.4;stroke:none;animation:none}.vm-board svg .vm-dot{fill:#f6d37b;stroke:none;animation:vm-show 1.5s both}.vm-board svg text{fill:#f6d37b;font:14px system-ui,sans-serif;animation:vm-show 1.5s both}.vm-board ul{margin:6px 0;padding-left:22px}.vm-small{font-size:13px;color:#526474}@keyframes vm-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}@keyframes vm-show{0%,45%{opacity:0}100%{opacity:1}}@media(prefers-reduced-motion:reduce){.vm-board svg *{animation:none!important}}";
document.head.append(style);
window.SciMentraVisualMentor={open,available};
})();
