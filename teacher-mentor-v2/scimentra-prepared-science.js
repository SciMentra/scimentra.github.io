/* Reviewed pilot lessons. Other chapter/subtopic combinations use dynamic generation. */
(function(global){
  'use strict';
  const stage=(heading,board,narration,kind='concept',diagram=[])=>({heading,board,narration,kind,diagram});
  const mirror=[{kind:'line',x1:20,y1:200,x2:340,y2:200},{kind:'line',x1:180,y1:15,x2:180,y2:200,color:'green'},{kind:'arrow',x1:80,y1:27,x2:180,y2:200,color:'yellow'},{kind:'arrow',x1:180,y1:200,x2:280,y2:27,color:'yellow'},{kind:'label',x:203,y:8,text:'Normal',color:'green'},{kind:'label',x:83,y:124,text:'i = 30°'},{kind:'label',x:223,y:124,text:'r = 30°'},{kind:'label',x:185,y:211,text:'Plane mirror'}];
  const atom=[{kind:'circle',cx:180,cy:120,r:75,color:'green'},{kind:'circle',cx:180,cy:120,r:32,color:'green'},{kind:'dot',cx:180,cy:120,r:13,color:'yellow'},...[{cx:148,cy:120},{cx:212,cy:120},{cx:105,cy:120},{cx:255,cy:120},{cx:180,cy:45},{cx:180,cy:195}].map(p=>({kind:'dot',...p,r:4})),{kind:'label',x:261,y:9,text:'Nucleus',color:'yellow'},{kind:'arrow',x1:260,y1:34,x2:191,y2:110,color:'yellow'},{kind:'label',x:117,y:213,text:'Carbon-12'}];
  const lessons={
    powers:[
      stage('A power is repeated multiplication','2^{3} = 2 × 2 × 2\nBase = 2\nExponent = 3','We begin with the meaning of a power. Two cubed means three factors, each equal to two. The base tells us which number is repeated, and the exponent tells us how many equal factors there are. We should point to the base and exponent separately. A power is not the base multiplied by the exponent.'),
      stage('Combine equal factors','2^{3} × 2^{2}\n= (2 × 2 × 2) × (2 × 2)\n= 2^{5}','Now we combine two groups with the same base. The first power contains three factors of two. The second contains two more factors of two. Altogether there are five factors. The base remains two because every factor is still two. We add the exponents because we are counting all the equal factors.'),
      stage('The multiplication law','a^{m} × a^{n} = a^{m+n}\nSame base\nAdd the exponents','For positive integer exponents, a to the power m multiplied by a to the power n equals a to the power m plus n. We say the exponent clearly as m plus n. The condition to emphasise is the same base. This rule joins groups of equal factors; it does not apply simply because two powers are being multiplied.'),
      stage('Worked example 1','2^{3} × 2^{4}\n= 2^{3+4}\n= 2^{7}\n= 128','Consider two cubed multiplied by two to the power four. Both powers have base two, so we retain that base and add three and four. The result is two to the power seven, which is one hundred and twenty-eight. We should first write the answer as a single power, then evaluate it when a numerical value is required.','worked-example'),
      stage('Check the numerical answer','2^{3} = 8\n2^{4} = 16\n8 × 16 = 128','We can check the answer independently. Two cubed is eight, and two to the power four is sixteen. Eight multiplied by sixteen is one hundred and twenty-eight. This agrees with two to the power seven. Both methods give the same answer, confirming the calculation.','worked-example'),
      stage('Worked example 2','x^{2} × x^{5} × x\n= x^{2} × x^{5} × x^{1}\n= x^{2+5+1}\n= x^{8}','Now consider an algebraic example. We have x squared multiplied by x to the power five and multiplied by x. The last x has an unwritten exponent of one. All three bases are x, so the exponents add to eight. We write that hidden one because a single x is one factor of x. The result is x to the power eight.','worked-example'),
      stage('Keep coefficients separate','3x^{2} × 4x^{3}\n= (3 × 4) × x^{2+3}\n= 12x^{5}','In this extension, we multiply the numerical coefficients and then combine the equal powers. Three multiplied by four gives twelve. The x factors give x to the power two plus three, or x to the power five. We do not add the coefficients to the exponents. The final expression is twelve x to the power five.','worked-example'),
      stage('Different bases need another approach','2^{3} × 3^{2}\n= 8 × 9\n= 72','Here the bases are different. We cannot combine the expression by adding the exponents. We evaluate each power: two cubed is eight and three squared is nine. Their product is seventy-two. Comparing this with the same-base example shows why the bases must match before we can add exponents.','misconception'),
      stage('Multiplication and addition differ','2^{3} × 2^{2} = 2^{5}\n2^{3} + 2^{2} = 8 + 4 = 12','We should also contrast multiplication with addition. The exponent law applies to the product in the first line. The second line is a sum, so we evaluate the powers and add eight and four. Adding the exponents in that second line would be an error. The operation sign is just as important as the base.','misconception'),
      stage('Recap','Same base\nMultiply powers\nAdd exponents\nCheck the result','To recap, we first identify the operation, then compare the bases. For a product of powers with the same base, we retain the base and add the exponents. An unwritten exponent is one. Coefficients are multiplied separately. Expanding small powers and checking one numerical answer makes the rule understandable instead of turning it into a sentence to memorise.','recap')
    ],
    reflection:[
      stage('Light reflects at a surface','Reflection: light returns\nfrom a surface','Reflection is the return of light into the same medium after it strikes a surface. In a plane-mirror diagram, we draw the mirror, the point of incidence and the normal before naming angles. The normal gives us the reference line from which both angles are measured.'),
      stage('Name the rays and the normal','Incident ray: towards the mirror\nReflected ray: away from the mirror\nNormal: perpendicular to the mirror','The arrow pointing towards the mirror represents the incident ray. The arrow pointing away represents the reflected ray. The normal is an imaginary line drawn perpendicular to the surface at the point where the ray strikes. We measure both angles from this normal. The green line is the normal in this board diagram.','concept',mirror),
      stage('The laws of reflection','Angle of incidence = i\nAngle of reflection = r\ni = r','The first law states that the angle of incidence equals the angle of reflection. Both are measured from the normal. The incident ray, reflected ray and normal at the point of incidence also lie in the same plane. In this two-dimensional diagram, all three are drawn in the plane of the board.','concept',mirror),
      stage('Worked example 1','Given: i = 30°\nr = i\nr = 30°','A ray has an angle of incidence of thirty degrees. We must find its angle of reflection. The law of reflection gives r equals i because the incident and reflected angles, measured from the normal, are equal. Substituting thirty gives r equals thirty degrees. Both marked angles are equal, which checks our answer.','worked-example',mirror),
      stage('Worked example 2','Ray makes 35° with the mirror\ni = 90° − 35°\ni = 55°\nr = 55°','Suppose the incident ray makes thirty-five degrees with the mirror surface. That is not the angle of incidence. The mirror and normal are perpendicular, so the angle with the normal is ninety minus thirty-five, or fifty-five degrees. Applying the law of reflection gives an angle of reflection of fifty-five degrees. We check that thirty-five plus fifty-five equals ninety degrees, and that the incident and reflected angles from the normal are equal.','worked-example'),
      stage('At normal incidence','i = 0°\nr = 0°\nThe ray retraces its path','A ray travelling along the normal has zero angle of incidence. The reflected ray also has zero angle with the normal and travels back along the same line. This is a useful special case because students sometimes think every reflected ray must leave at a visibly different slant.','concept'),
      stage('Check a second surface angle','Ray makes 60° with the mirror\ni = 90° − 60° = 30°\nr = 30°','For a second check, let the ray make sixty degrees with the mirror surface. Its angle with the normal is thirty degrees, so the angle of reflection is thirty degrees. The diagram now agrees with our first example. This connects the calculation with the visible rays instead of treating them as separate tasks.','worked-example',mirror),
      stage('Check how the angle is measured','Measure i and r from the normal\nDo not measure them from the mirror','The most common mistake in these numerical problems is choosing the wrong reference line. Before substituting a number, we mark the normal and identify whether the given angle is measured from the normal or from the mirror. If it is measured from the mirror, we use its complement first.','misconception'),
      stage('Recap','Draw the mirror and normal\nAdd ray arrows\nMeasure from the normal\nUse i = r','We have seen that the normal is perpendicular to the mirror, the incident ray travels towards it and the reflected ray travels away. Both angles are measured from the normal and satisfy i equals r. When a given angle is measured from the mirror, we first subtract it from ninety degrees.','recap')
    ],
    atom:[
      stage('An atom has smaller particles','Proton: positive charge\nNeutron: no charge\nElectron: negative charge','An atom contains protons, neutrons and electrons. Protons and neutrons form the nucleus; electrons occupy regions around it. For this foundation lesson, we use a simple shell model to organise electron numbers. The circles are a model of shells, not a claim that electrons follow exact circular planetary paths.'),
      stage('A simple carbon-12 model','Carbon-12\n6 protons and 6 neutrons\n6 electrons: 2, 4','This board shows a simple carbon-twelve atom. Its nucleus has six protons and six neutrons. A neutral carbon atom has six electrons, arranged as two in the first shell and four in the second in this elementary model. The six electrons balance the six positively charged protons, making the atom neutral.','concept',atom),
      stage('Atomic number and mass number','Atomic number Z = protons\nMass number A = protons + neutrons\nNeutrons = A − Z','The atomic number is the number of protons. It identifies the element. The mass number is the total number of protons and neutrons in a particular nucleus. Subtracting the atomic number from the mass number gives the neutron number. Mass number is a whole-number count and is different from average relative atomic mass.'),
      stage('Worked example 1','Carbon-12: Z = 6, A = 12\nProtons = 6\nNeutrons = 12 − 6 = 6\nElectrons = 6 in a neutral atom','For carbon-twelve, the atomic number is six and the mass number is twelve. There are six protons. Subtracting six from twelve gives six neutrons. Because the atom is neutral, its electron number also equals six. We check that six protons plus six neutrons gives mass number twelve, while six protons and six electrons give zero net charge. An ion can have a different electron number.','worked-example',atom),
      stage('Worked example 2','Sodium-23: Z = 11, A = 23\nProtons = 11\nNeutrons = 23 − 11 = 12\nNeutral electrons = 11','For sodium-twenty-three, there are eleven protons and a total of twenty-three protons plus neutrons. Therefore the neutron number is twelve. A neutral sodium atom has eleven electrons. We can check the nucleus count by adding eleven and twelve to recover twenty-three.','worked-example'),
      stage('Forming a positive ion','Na → Na^{+} + e^{-}\n11 protons, 10 electrons\nNet charge = +1','When a neutral sodium atom loses one electron, it becomes a sodium ion with a positive charge of one. The nucleus still contains eleven protons. Only the electron count has changed, from eleven to ten. There is one more positive proton than negative electron, giving the ion its net positive charge.','worked-example'),
      stage('Isotopes have the same element identity','Carbon-12: 6p, 6n\nCarbon-14: 6p, 8n\nSame protons, different neutrons','Carbon-twelve and carbon-fourteen have the same atomic number, so both are carbon. Their neutron numbers differ. Atoms of the same element with different neutron numbers are isotopes. Changing neutrons changes the isotope; changing the number of protons changes the element.'),
      stage('Avoid mixing particle numbers','Atomic number counts protons\nMass number excludes electrons\nIon formation changes electrons','We should avoid using atomic number as a label for every particle count. Electron number equals proton number only for a neutral atom. We also exclude electrons when counting mass number. In ordinary ion formation, the nucleus does not change: electrons are gained or lost.','misconception'),
      stage('Recap','Identify Z and A\nProtons = Z\nNeutrons = A − Z\nAdjust electrons for charge','To recap, atomic number counts protons, and mass number counts protons plus neutrons. Subtracting atomic number from mass number gives neutrons. A neutral atom has equal protons and electrons; ion formation changes the electron number. We check our results using both the nucleus total and the net charge.','recap')
    ]
  };
  function get(scope){
    if(!/(^|\s)6(?:th)?(?:\s|$)/i.test(scope.className))return null;
    const norm=global.SciMentraMentorContract.norm,chapter=norm(scope.chapter),topic=norm(scope.subtopic);let source;
    if(/math/i.test(scope.subject)&&chapter==='exponents and powers'&&['multiplication of powers','multiplication law of exponents','product of powers with the same base'].includes(topic))source=lessons.powers;
    if(/physics|physical/i.test(scope.subject)&&chapter==='reflection of light'&&['laws of reflection','reflection at a plane mirror'].includes(topic))source=lessons.reflection;
    if(/chem/i.test(scope.subject)&&['structure of an atom','structure of the atom','atomic structure'].includes(chapter)&&['structure of an atom','atomic structure overview','chapter overview'].includes(topic))source=lessons.atom;
    return source?{version:1,title:scope.subtopic,subtopic:scope.subtopic,prepared:true,stages:source.map(s=>({...s,diagram:s.diagram.map(d=>({...d}))}))}:null;
  }
  // Student-facing, packaged example: no credentials or provider call.
  function patternLesson(scope){
    const norm=global.SciMentraMentorContract.norm;
    if(!/(^|\s)6(?:th)?(?:\s|$)/i.test(scope.className)||!/math/i.test(scope.subject)||!['introduction to algebra','inroduction to algebra'].includes(norm(scope.chapter))||norm(scope.subtopic)!=='pattern making rules')return null;
    const make=(heading,parts,kind='concept',diagram=[])=>{
      const actions=parts.map(([line,narration,indices=[]],i)=>({narration,diagram:indices,lines:[i]}));
      return {heading,board:parts.map(p=>p[0]).join('\n'),narration:actions.map(a=>a.narration).join(' '),kind,diagram,actions};
    };
    const squareRow=count=>{
      const lines=[],add=(x1,y1,x2,y2)=>lines.push({kind:'line',x1,y1,x2,y2,color:'yellow'});
      const x=30,y=75,w=65;
      add(x,y,x,y+w);
      for(let i=0;i<count;i++){const a=x+i*w,b=a+w;add(a,y,b,y);add(a,y+w,b,y+w);add(b,y,b,y+w);}
      return lines;
    };
    const two=squareRow(2);
    const stages=[
      make('Recognise a pattern',[
        ['2, 4, 6, 8, ...','Observe these numbers. Each new number is two more than the previous number.'],
        ['Next: 8 + 2 = 10','We add two to eight. The next number is ten.'],
        ['Rule: 2 × n','If n is the position starting from one, the number at that position is two times n.']
      ]),
      make('Position and rule',[
        ['Position n: 1, 2, 3, 4','The letter n represents the position. We start counting at one.'],
        ['Value: 2, 4, 6, 8','At position one, two times one is two. At position two, two times two is four.'],
        ['At n = 10: 2 × 10 = 20','The rule lets us find the tenth number directly, without listing every earlier number.']
      ]),
      make('A matchstick pattern',[
        ['1 square: 4 sticks','One square needs four matchsticks. Let us draw it.',[0,1,2,3]],
        ['2 squares: 4 + 3 = 7','A second square shares one side with the first, so we add only three sticks.',[4,5,6]]
      ],'concept',two),
      make('Find the general rule',[
        ['n squares in a row','Suppose n is the number of connected squares, with n at least one.'],
        ['4 + 3 × (n − 1)','The first square uses four sticks. Each of the remaining n minus one squares adds three.'],
        ['= 3n + 1','Four plus three n minus three simplifies to three n plus one.']
      ]),
      make('Worked example 1: five squares',[
        ['n = 5','Find the matchsticks needed for five squares in a single connected row.'],
        ['3n + 1 = 3 × 5 + 1','Substitute five for n in the matchstick rule.'],
        ['= 15 + 1 = 16','Multiply three by five, then add one. We need sixteen matchsticks.'],
        ['Check: 4 + 3 × 4 = 16','Check using four sticks for the first square and three for each of the four new squares. The answer agrees.']
      ],'worked-example'),
      make('A second number pattern',[
        ['5, 8, 11, 14, ...','This sequence starts at five and increases by three at each step.'],
        ['At position n: 5 + 3(n − 1)','There are n minus one steps from the first number to the number at position n.'],
        ['= 3n + 2','Simplifying the expression gives three n plus two.']
      ]),
      make('Worked example 2: find term 12',[
        ['n = 12','Find the twelfth number of the sequence five, eight, eleven, fourteen, and so on.'],
        ['3n + 2 = 3 × 12 + 2','Use the rule we found. Replace n with twelve.'],
        ['= 36 + 2 = 38','Multiplying three by twelve gives thirty-six. Add two to get thirty-eight.'],
        ['Check: 5 + 11 × 3 = 38','From position one to position twelve there are eleven steps of three. The check gives the same answer.']
      ],'worked-example'),
      make('Check a proposed rule',[
        ['Rule: 3n + 1, n = 1','Test our square rule at the first position.'],
        ['3 × 1 + 1 = 4','It gives four sticks, which matches one square.'],
        ['4n is wrong for shared sides','Four n would count each shared side twice. Always check how the pattern grows.']
      ],'misconception'),
      make('Recap',[
        ['Observe the pattern','Identify what changes from one position to the next.'],
        ['Write a rule using n','Use a variable for the position or number of figures.'],
        ['Substitute and check','Replace n with the required number and check the rule against known cases.']
      ],'recap')
    ];
    return global.SciMentraMentorContract.validate({version:1,title:scope.subtopic,subtopic:scope.subtopic,stages},scope);
  }
  global.SciMentraPreparedScience=Object.freeze({get,lessons,patternLesson});
})(typeof window!=='undefined'?window:globalThis);
