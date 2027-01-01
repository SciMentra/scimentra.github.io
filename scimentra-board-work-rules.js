/* One academic sequence for the Board Work tool and Teacher Mentor. */
(function(global){
  'use strict';
  const sequence=`1. PERIOD TITLE / SUBTOPICS

2. QUICK RECALL / INTRODUCTION
Brief prerequisite recall needed for this period.

3. KEY CONCEPTS / DEFINITIONS / RULES / FORMULAS
Include the important definitions, rules, formulas, conditions and special cases needed for the selected concepts. Explain why each key rule works. Use concise board-ready wording.

4. BOARD EXPLANATION SEQUENCE
Show what the teacher should write and explain in order. Include a labelled diagram, table or number line when it helps teach the concept.

5. WORKED EXAMPLES
For each major concept suited to worked examples, present the examples in this order.
- Textbook example first. If the matched textbook section contains a relevant worked example, use one of its actual problems with the original values. Explain every step using the textbook's method where correct. Label it "Textbook example".
- Then give two or three fresh, distinct worked examples within the same selected concept. Use genuinely different applications or reasoning. Progress from direct application to deeper reasoning at this class level.
- If the available textbook section has no relevant worked example, begin with an original introductory example, followed by two or three more original examples. Label the examples honestly.
- For every worked example, show the question, the reason for choosing the method, each board step on a separate line, the final answer, and a quick check or interpretation. Divide the work across periods when needed.

6. FOUNDATION MAINS
When appropriate, give a solved Main-level application. Count it among the two or three fresh examples for that concept.

7. FOUNDATION ADVANCED
When appropriate, give a solved Advanced-level application requiring deeper reasoning within the same concept. Count it among the two or three fresh examples. Present each problem only once.

8. COMMON STUDENT MISTAKES
Mention likely mistakes related to the concepts taught in that period and how to correct them.

9. QUICK ORAL CHECK
Give short oral questions with concise teacher answers.

10. PERIOD RECAP
Give the important points that should remain on the board at the end.
`;
  function boardWork(context){return `You are assisting a teacher in preparing classroom board work.

${context}

Prepare classroom-ready BOARD WORK for the selected chapter or topic.

Identify the major concepts within the selected scope. Use the matching textbook sections to establish the syllabus coverage, concept sequence, notation and level. Build a complete classroom explanation using your own words and original, class-appropriate applications.

If a specific Today's Topic / Concept is provided:
- Prepare detailed board work only for that topic.

If Scope says "Use the whole chapter":
- Divide the chapter into realistic 40-minute periods: PERIOD 1, PERIOD 2, PERIOD 3 and so on.
- Decide the number of periods according to the chapter content and difficulty.
- Follow a logical concept sequence.
- Do not overload any period.
- Keep prerequisite concepts before dependent concepts.

FOR EACH 40-MINUTE PERIOD GIVE:

${sequence}
IMPORTANT:
- Keep all content appropriate to the selected class, subject and chapter.
- Preserve the progression from basic understanding to Foundation Mains and Foundation Advanced.
- Do not introduce unnecessarily higher-class or unrelated concepts.
- Keep every period realistic for approximately 40 minutes.
- Keep the output concise and practical for actual classroom board work.
- Use correct mathematical/scientific notation.
- Verify all formulas, calculations, examples and answers before responding.`;}
  function teacherLesson(){return `Use the same academic sequence as the SciMentra Board Work AI tool for the complete selected subtopic. Use the approved matching textbook as the primary source for coverage, concept order, notation and the first worked example. Teach continuously across as many short board stages as needed, without a fixed duration or a 40-minute-period limit. The section names below describe teaching order, not a rigid number of stages.

${sequence.replace(/PERIOD TITLE \/ SUBTOPICS/g,'LESSON TITLE / SUBTOPICS').replace(/PERIOD RECAP/g,'LESSON RECAP')}

Adapt this board-work plan into direct spoken teaching, not instructions to a teacher. Present the oral checks with their explained answers without waiting for a response. Pause only when the viewer pauses or asks a question. Keep Main-level and Advanced-level applications appropriate to this class and the selected subtopic, count them among the two or three fresh examples, and never repeat a problem just to fill another heading. Verify definitions, calculations, units and final answers against the approved source. If no relevant worked problem is present, label the introductory example as original; never invent a textbook attribution.`;}
  global.SciMentraBoardWorkRules=Object.freeze({boardWork,teacherLesson});
})(typeof globalThis!=='undefined'?globalThis:window);
