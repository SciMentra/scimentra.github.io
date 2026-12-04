/* Prepared geometry data, shared by Teacher Mentor. No activation gate or external navigation. */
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
   "Let us find the number of endpoints on a line segment and on a ray. For the segment, we mark the two ends A and B."
  ],
  [
   [
    4
   ],
   "We join A to B. The segment stops at A and stops at B, so it has two endpoints.",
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
   "Next we mark P, the starting point of the ray, and Q, another point on it."
  ],
  [
   [
    9,
    10
   ],
   "The ray starts at P and continues through Q in the arrow direction without ending. Therefore only P is an endpoint; Q is not. We check by asking where each figure actually stops: twice for the segment and once for the ray.",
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
   "Let us classify the two figures as open or closed. We examine whether a complete boundary has a gap."
  ],
  [
   [
    1,
    2
   ],
   "Figure one has two separate ends. Tracing from one end brings us to a different end, so the curve is open.",
   [
    0
   ]
  ],
  [
   [
    3
   ],
   "In figure two, all three sides join and the last side meets the starting point. There is no gap and the sides do not cross, so it is a simple closed curve. Checking both closure and crossing confirms the classification. A curve can contain straight sides.",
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
   "Let us find all the diagonals of this quadrilateral. A diagonal joins two vertices that are not neighbours."
  ],
  [
   [
    1,
    2,
    3,
    4
   ],
   "Its vertices are A, B, C and D in order around the boundary. Adjacent vertices form sides, so those joins will not count as diagonals."
  ],
  [
   [
    5
   ],
   "A and C are not neighbours. Joining them gives the first diagonal, A C."
  ],
  [
   [
    6
   ],
   "B and D are also not neighbours, so B D is the second diagonal. These are the only non-adjacent pairs. Counting C A again would repeat A C, so the final answer is two diagonals.",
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
   "Let us name this angle, identify its vertex and name its arms. Both rays start at Q, so Q is the vertex."
  ],
  [
   [
    2,
    3,
    4
   ],
   "One arm starts at Q and passes through R, so we name it ray Q R."
  ],
  [
   [
    5,
    6,
    7
   ],
   "The other arm starts at Q and passes through P, so it is ray Q P."
  ],
  [
   [
    8
   ],
   "The opening between these rays is angle P Q R. The vertex Q must be the middle letter because the two arms meet there. We can also write angle R Q P; Q remains in the middle. This checks that our name matches the diagram.",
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
   "Let us count the sides, vertices and angles of a triangle and a quadrilateral. We start with the triangle."
  ],
  [
   [
    1,
    2,
    3
   ],
   "Tracing the triangle boundary gives three straight sides. Each pair of neighbouring sides meets at a corner and forms an interior angle. We therefore count three sides, three vertices and three angles.",
   [
    0
   ]
  ],
  [
   [
    4
   ],
   "We now trace the boundary of the quadrilateral next to it."
  ],
  [
   [
    5,
    6,
    7,
    8
   ],
   "The quadrilateral has four sides. Its four corners are its vertices, and each corner has one interior angle. The answer is four of each. Tracing once around each boundary checks that no side or corner was missed or counted twice.",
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
   "A circle has radius four centimetres. Let us find its diameter. We begin at the centre O."
  ],
  [
   [
    3,
    4
   ],
   "A radius joins the centre to the circle, so the marked segment from O to the boundary measures four centimetres.",
   [
    0
   ]
  ],
  [
   [
    5,
    6
   ],
   "Continuing in a straight line through O to the opposite boundary makes a diameter. It contains two equal radii, which is why diameter equals two times radius.",
   [
    1
   ]
  ],
  [
   [
    7
   ],
   "We substitute four into the rule: two times four equals eight centimetres. To check, half of eight is four, which is the given radius. The diameter is eight centimetres.",
   [
    2
   ]
  ]
 ]
};
window.SciMentraPreparedGeometry = Object.freeze({ lessons, teachingCues });
})();
