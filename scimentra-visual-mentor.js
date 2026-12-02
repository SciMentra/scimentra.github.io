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
slide("An angle and its parts",["Two rays with a common endpoint form an angle.","Vertex: O; arms: OA and OB.","Angle AOB: O is the middle letter."],"Draw two rays from point O. These form an angle. Point O is its vertex. The rays O A and O B are its arms. When naming angle A O B, keep the vertex in the middle.",line(90,145,310,145)+line(90,145,235,30)+arrow(310,145,"right")+path("M219 34 L235 30 L230 46")+path("M145 145 Q143 123 133 112")+dot(90,145)+label(68,164,"O")+label(270,135,"A")+label(204,46,"B")),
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
lessons[0].slides.push(slide("Worked example: count endpoints",["Line segment AB: 2 endpoints.","Ray PQ: 1 endpoint."],"",dot(65,55)+label(50,42,"A")+dot(280,55)+label(278,42,"B")+line(65,55,280,55)+dot(65,140)+label(50,129,"P")+dot(180,140)+label(176,129,"Q")+line(65,140,335,140)+arrow(335,140,"right")));
lessons[1].slides.push(slide("Worked example: classify two figures",["Figure 1: open curve.","Figure 2: simple closed curve."],"",path("M25 120 Q70 20 145 115")+dot(25,120)+dot(145,115)+path("M230 35 L325 135 L190 135 Z")));
lessons[2].slides.push(slide("Worked example: count diagonals",["Quadrilateral ABCD has 2 diagonals.","AC and BD."],"",path("M65 140 L105 40 L275 55 L315 140 Z")+label(50,159,"A")+label(92,30,"B")+label(276,45,"C")+label(318,159,"D")+line(65,140,275,55)+line(105,40,315,140)));
lessons[3].slides.push(slide("Worked example: name an angle",["∠PQR: vertex Q.","Arms: QP and QR."],"",dot(90,145)+label(75,165,"Q")+line(90,145,300,145)+arrow(300,145,"right")+label(265,135,"R")+line(90,145,210,25)+path("M194 29 L210 25 L206 41")+label(180,45,"P")+path("M140 145 Q140 124 125 110")));
lessons[4].slides.push(slide("Worked example: count the elements",["Triangle: 3 sides, 3 vertices, 3 angles.","Quadrilateral: 4 sides, 4 vertices, 4 angles."],"",path("M25 140 L80 35 L145 140 Z")+dot(25,140)+dot(80,35)+dot(145,140)+path("M195 140 L210 40 L315 40 L335 140 Z")+dot(195,140)+dot(210,40)+dot(315,40)+dot(335,140)));
lessons[5].slides.push(slide("Worked example: find the diameter",["Radius = 4 cm","Diameter = 2 × radius","Diameter = 2 × 4 = 8 cm"],"",dot(180,95)+label(170,116,"O")+path("M180 20 A75 75 0 1 1 179.99 20 Z")+line(180,95,255,95)+label(195,84,"4 cm")+line(105,95,180,95)+label(110,84,"4 cm")+label(145,180,"8 cm")));
const teachingCues = {
 "A point": [
  [
   [
    0
   ],
   "Mark a small dot on the board."
  ],
  [
   [
    1
   ],
   "Name this point A. A point shows an exact position and has no size.",
   [
    0,
    1
   ]
  ]
 ],
 "Line segment and line": [
  [
   [
    1,
    3
   ],
   "First mark point A."
  ],
  [
   [
    2,
    4
   ],
   "Now mark point B."
  ],
  [
   [
    0
   ],
   "Join A and B with a straight stroke. This is line segment A B. It has two endpoints.",
   [
    0
   ]
  ],
  [
   [
    8,
    10,
    9,
    11
   ],
   "Below it, mark C and D."
  ],
  [
   [
    5
   ],
   "Draw a straight line through them."
  ],
  [
   [
    6,
    7
   ],
   "Add arrowheads at both ends. Line C D continues forever in both directions.",
   [
    1
   ]
  ]
 ],
 "A ray": [
  [
   [
    1,
    4
   ],
   "Mark the starting point P."
  ],
  [
   [
    2,
    5
   ],
   "Mark point Q."
  ],
  [
   [
    0
   ],
   "Draw a straight path starting at P and passing through Q.",
   [
    0
   ]
  ],
  [
   [
    3
   ],
   "Add an arrowhead at the extending end. The ray continues forever in that direction.",
   [
    1
   ]
  ]
 ],
 "What is a curve?": [
  [
   [
    1
   ],
   "Start at this point."
  ],
  [
   [
    0
   ],
   "Move the chalk continuously, bending it as we draw."
  ],
  [
   [
    2
   ],
   "Stop here. This continuous drawing is a curve. A curve may be straight or bent.",
   [
    0,
    1
   ]
  ]
 ],
 "Open curve": [
  [
   [
    1,
    3
   ],
   "Mark point A."
  ],
  [
   [
    0
   ],
   "Draw a curved path from A without returning to A."
  ],
  [
   [
    2,
    4
   ],
   "Stop at B. Notice the two ends are different. This is an open curve.",
   [
    0,
    1
   ]
  ]
 ],
 "Closed curve": [
  [
   [
    1,
    2
   ],
   "Mark the starting point A."
  ],
  [
   [
    0
   ],
   "Draw a continuous curved path and keep drawing until it returns to A. The ends meet. This simple closed curve encloses a region.",
   [
    0,
    1
   ]
  ]
 ],
 "Inside, outside and boundary": [
  [
   [
    0
   ],
   "Draw a simple closed curve."
  ],
  [
   [
    1,
    2
   ],
   "Mark P inside the curve. This is the interior.",
   [
    0
   ]
  ],
  [
   [
    3,
    4
   ],
   "Mark Q outside. This is the exterior.",
   [
    1
   ]
  ],
  [
   [
    5,
    6
   ],
   "Mark R directly on the curve. This is the boundary.",
   [
    2
   ]
  ]
 ],
 "What is a polygon?": [
  [
   [
    0
   ],
   "Draw four straight sides, one after another, returning to the starting corner."
  ],
  [
   [
    1,
    2,
    3,
    4
   ],
   "Name the corners A, B, C and D. A polygon is a simple closed figure made only of line segments.",
   [
    0,
    1
   ]
  ]
 ],
 "Sides, vertices and diagonals": [
  [
   [
    0
   ],
   "Draw a four sided polygon."
  ],
  [
   [
    3,
    4,
    5,
    6
   ],
   "Label its four vertices A, B, C and D. Its sides are A B, B C, C D and D A.",
   [
    0,
    1
   ]
  ],
  [
   [
    1
   ],
   "Join A to C."
  ],
  [
   [
    2
   ],
   "Join B to D. These are the two diagonals, joining non adjacent vertices.",
   [
    2
   ]
  ]
 ],
 "An angle and its parts": [
  [
   [
    5,
    6
   ],
   "Mark point O."
  ],
  [
   [
    0,
    2,
    7
   ],
   "Draw ray O A."
  ],
  [
   [
    1,
    3,
    8
   ],
   "Draw ray O B from the same point.",
   [
    0,
    1
   ]
  ],
  [
   [
    4
   ],
   "Mark the opening with an arc. Name it angle A O B, keeping O in the middle.",
   [
    2
   ]
  ]
 ],
 "Size of an angle": [
  [
   [
    0
   ],
   "Draw two angles with the same opening, but make the second pair of arms longer."
  ],
  [
   [
    1
   ],
   "Mark both openings. They are equal. The length of the arms does not decide the size of an angle.",
   [
    0,
    1
   ]
  ]
 ],
 "Triangle": [
  [
   [
    0
   ],
   "Draw three straight sides and join the last side to the first."
  ],
  [
   [
    1,
    2,
    3
   ],
   "Label the corners A, B and C. Count three sides, three vertices and three angles. This is triangle A B C.",
   [
    0,
    1
   ]
  ]
 ],
 "Quadrilateral": [
  [
   [
    0
   ],
   "Draw four straight sides to make a closed figure."
  ],
  [
   [
    1,
    2,
    3,
    4
   ],
   "Label the vertices A, B, C and D. Count four sides and four angles.",
   [
    0
   ]
  ],
  [
   [],
   "A B and C D are opposite sides. B C and D A are also opposite sides.",
   [
    1
   ]
  ]
 ],
 "Circle, centre and radius": [
  [
   [
    2,
    4
   ],
   "Mark centre O."
  ],
  [
   [
    0
   ],
   "Draw a circle around O. Every point on the circle is equally far from O.",
   [
    0
   ]
  ],
  [
   [
    3,
    5
   ],
   "Mark A on the circle."
  ],
  [
   [
    1
   ],
   "Join O to A. This is radius O A.",
   [
    1
   ]
  ]
 ],
 "Chord and diameter": [
  [
   [
    0
   ],
   "Draw a circle."
  ],
  [
   [
    3,
    8
   ],
   "Mark centre O."
  ],
  [
   [
    2,
    6,
    7
   ],
   "Draw chord C D between two points on the circle.",
   [
    0
   ]
  ],
  [
   [
    1,
    4,
    5
   ],
   "Draw A B through the centre. It is a diameter, twice the radius.",
   [
    1,
    2
   ]
  ]
 ],
 "Arc, sector and segment": [
  [
   [
    1
   ],
   "Draw the first circle."
  ],
  [
   [
    2
   ],
   "Draw two radii from its centre to the circle. The curved part between their ends is an arc.",
   [
    0
   ]
  ],
  [
   [
    0,
    6
   ],
   "Shade the region between the two radii and the arc. This is a sector.",
   [
    1
   ]
  ],
  [
   [
    4
   ],
   "Draw a second circle."
  ],
  [
   [
    5
   ],
   "Draw a chord across it."
  ],
  [
   [
    3,
    7
   ],
   "Shade the region between the chord and the arc. This is a segment.",
   [
    2
   ]
  ]
 ],
 "Worked example: count endpoints": [
  [
   [
    0,
    1,
    2,
    3
   ],
   "Mark A and B."
  ],
  [
   [
    4
   ],
   "Join the points. Count two endpoints on segment A B.",
   [
    0
   ]
  ],
  [
   [
    5,
    6,
    7,
    8
   ],
   "Mark P and Q below."
  ],
  [
   [
    9,
    10
   ],
   "Draw the ray from P through Q, with an arrow. Only P is an endpoint.",
   [
    1
   ]
  ]
 ],
 "Worked example: classify two figures": [
  [
   [
    0
   ],
   "Draw the first curve."
  ],
  [
   [
    1,
    2
   ],
   "Mark the two separate ends. Therefore figure one is open.",
   [
    0
   ]
  ],
  [
   [
    3
   ],
   "Draw three straight sides, joining the last side to the starting point. Figure two is a simple closed curve. Straight sides can make a closed curve too.",
   [
    1
   ]
  ]
 ],
 "Worked example: count diagonals": [
  [
   [
    0
   ],
   "Draw a quadrilateral."
  ],
  [
   [
    1,
    2,
    3,
    4
   ],
   "Name its vertices A, B, C and D."
  ],
  [
   [
    5
   ],
   "Join A to C, giving the first diagonal."
  ],
  [
   [
    6
   ],
   "Join B to D, giving the second. A quadrilateral has two diagonals.",
   [
    0,
    1
   ]
  ]
 ],
 "Worked example: name an angle": [
  [
   [
    0,
    1
   ],
   "Mark Q as the common endpoint."
  ],
  [
   [
    2,
    3,
    4
   ],
   "Draw ray Q R."
  ],
  [
   [
    5,
    6,
    7
   ],
   "Draw ray Q P."
  ],
  [
   [
    8
   ],
   "Mark the opening. The angle is P Q R. Q is the vertex and must be the middle letter.",
   [
    0,
    1
   ]
  ]
 ],
 "Worked example: count the elements": [
  [
   [
    0
   ],
   "Draw a triangle."
  ],
  [
   [
    1,
    2,
    3
   ],
   "Mark each corner. Count one, two, three. There are three sides, vertices and angles.",
   [
    0
   ]
  ],
  [
   [
    4
   ],
   "Draw a quadrilateral next to it."
  ],
  [
   [
    5,
    6,
    7,
    8
   ],
   "Mark its four corners. Count four sides, four vertices and four angles.",
   [
    1
   ]
  ]
 ],
 "Worked example: find the diameter": [
  [
   [
    0,
    1,
    2
   ],
   "Draw a circle with centre O."
  ],
  [
   [
    3,
    4
   ],
   "Draw a radius of four centimetres.",
   [
    0
   ]
  ],
  [
   [
    5,
    6
   ],
   "Extend the radius in the opposite direction to make a diameter. It contains two radii.",
   [
    1
   ]
  ],
  [
   [
    7
   ],
   "Multiply two by four. The diameter is eight centimetres.",
   [
    2
   ]
  ]
 ]
};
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
 function render(preview=true){
  const s=lesson.slides[index];q("count").textContent="Step "+(index+1)+" of "+lesson.slides.length;
  q("title").textContent=s.title;q("svg").innerHTML=preview?s.art:"";q("svg").setAttribute("aria-label",s.title);
  q("notes").replaceChildren(...(preview?s.board:[]).map(t=>{const li=document.createElement("li");li.textContent=t;return li;}));
  q("caption").textContent=preview?"Completed board preview. Tap Play teaching to see each drawing stage.":"";
  q("prev").disabled=index===0;q("next").disabled=index===lesson.slides.length-1;
 }
 function speak(){
  if(!activated||closed)return;
  stop();const token=run;render(false);
  const s=lesson.slides[index], stages=teachingCues[s.title];
  const source=document.createElementNS("http://www.w3.org/2000/svg","svg");source.innerHTML=s.art;
  const shapes=Array.from(source.children), shown=new Set(), notes=new Set();
  const canSpeak=!!(speech&&window.SpeechSynthesisUtterance);
  let stage=0;
  const alive=()=>!closed&&token===run;
  function finish(){
   if(!alive())return;playing=false;
   if(index<lesson.slides.length-1){index++;speak();}
   else status("Lesson complete. Replay a step or choose another selected subtopic.");
  }
  function teachStage(){
   if(!alive())return;
   if(stage>=stages.length){finish();return;}
   const [ids,words,boardIds=[]]=stages[stage++];
   ids.forEach(id=>{if(shapes[id]&&!shown.has(id)){shown.add(id);q("svg").append(shapes[id].cloneNode(true));}});
   boardIds.forEach(id=>{if(s.board[id]&&!notes.has(id)){notes.add(id);const li=document.createElement("li");li.textContent=s.board[id];q("notes").append(li);}});
   q("caption").textContent=words;
   q("count").textContent="Step "+(index+1)+" of "+lesson.slides.length+" · Drawing "+stage+" of "+stages.length;
   const started=Date.now();
   const advance=()=>{if(alive())setTimeout(()=>{if(alive())teachStage();},Math.max(250,1650-(Date.now()-started)));};
   if(!canSpeak){setTimeout(()=>{if(alive())teachStage();},Math.max(2200,words.split(/\s+/).length*350));return;}
   const u=new SpeechSynthesisUtterance(words);u.lang="en-IN";u.rate=.91;
   const voices=speech.getVoices();const voice=voices.find(v=>v.lang==="en-IN"&&v.localService)||voices.find(v=>v.lang==="en-IN")||voices.find(v=>v.lang.startsWith("en")&&v.localService)||voices.find(v=>v.lang.startsWith("en"));
   if(voice)u.voice=voice;
   u.onend=advance;
   u.onerror=()=>{if(!alive())return;playing=false;status("Voice playback stopped. Tap Play teaching to retry, or use Next to see the board.");};
   speech.speak(u);
  }
  playing=true;status(canSpeak?"Drawing and teaching in simple English.":"Voice unavailable; showing the drawing and explanation in stages.");
  teachStage();
 }
 function unlock(value){
  if(activated||closed)return;
  if(norm(value).replace(/^sci mentra /,"scimentra ")!=="scimentra unlock wisdom"){status("Please say or type the complete activation phrase.");return;}
  activated=true;if(recognition){try{recognition.stop();}catch(e){}}
  q("gate").hidden=true;q("lesson").hidden=false;
  q("greeting").textContent=teacher?"Welcome, "+teacher:"Welcome";
  q("context").textContent=context.className+" • "+context.subject+" • "+context.chapter;
  list.forEach(l=>{const o=document.createElement("option");o.value=l.title;o.textContent=l.title;q("topic").append(o);});
  render(false);status("Choose a selected subtopic and tap Play teaching.");q("play").focus();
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
 function move(delta){const wasPlaying=playing;stop();index=Math.max(0,Math.min(lesson.slides.length-1,index+delta));if(wasPlaying)speak();else{render(!speech||!window.SpeechSynthesisUtterance);status("Tap Play teaching to see and hear this step.");}}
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
