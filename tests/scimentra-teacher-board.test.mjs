import test from 'node:test';
import assert from 'node:assert/strict';
import {narratedBoardLesson} from '../backend/teacher-mentor/teacher-board.mjs';
import '../scimentra-lesson-player.js';
import '../scimentra-chalk-board.js';
import '../scimentra-video-contract.js';
const scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT',chapter:'Algebra',subtopic:'Equations'};
function candidate(){return {title:'Equations',subtopic:scope.subtopic,stages:[
 {heading:'Balance',kind:'concept',board:'2x + 5 = 17',diagram:[{kind:'label',x:20,y:20,text:'Equal sides'}],actions:[{narration:'The balance remains level.',diagram:[0],lines:[]},{narration:'The two expressions have equal value.',diagram:[],lines:[0]}],narration:'The balance remains level. The two expressions have equal value.'},
 {heading:'Solve and check',kind:'worked-example',board:'2x = 12\nx = 6',diagram:[],actions:[{narration:'Subtract five from both sides.',diagram:[],lines:[0]},{narration:'Divide both sides by two; substituting six gives seventeen.',diagram:[],lines:[1]}],narration:'Subtract five from both sides. Divide both sides by two; substituting six gives seventeen.'}
]};}
test('every written heading, equation and diagram label has spoken words attached to its own action',()=>{
 const lesson=narratedBoardLesson(candidate(),scope),first=lesson.stages[0];
 assert.equal(first.actions[0].narration,'Balance.');assert.equal(first.actions[0].lines.length,0);
 assert.match(first.actions[1].narration,/^Equal sides\./);assert.deepEqual(first.actions[1].diagram,[0]);
 assert.match(first.actions[2].narration,/^2x plus 5 equals 17\./);assert.deepEqual(first.actions[2].lines,[0]);
 const solved=lesson.stages[1];assert.match(solved.actions[1].narration,/2x equals 12.*Subtract five/);assert.match(solved.actions[2].narration,/x equals 6.*Divide both sides/);
 assert.equal(first.narration,first.actions.map(a=>a.narration).join(' '));
 assert.deepEqual(narratedBoardLesson(lesson,scope),lesson,'adding readings is idempotent');
});
test('a formula is pronounced naturally and an existing literal reading is not repeated',()=>{
 const value=candidate(),stage=value.stages[0];stage.board='x = \\frac{12}{2}';stage.actions[1].narration='x equals the fraction 12 over 2, which gives six.';stage.narration=stage.actions.map(a=>a.narration).join(' ');
 const speech=narratedBoardLesson(value,scope).stages[0].narration;assert.doesNotMatch(speech,/\\frac|\{|\}/);assert.equal(speech.match(/the fraction/g).length,1);
});
test('unordered or combined board steps cannot become a saved Teacher Mentor lesson',()=>{
 const unordered=candidate(),stage=unordered.stages[1];stage.actions.reverse();stage.narration=stage.actions.map(a=>a.narration).join(' ');
 assert.throws(()=>narratedBoardLesson(unordered,scope),/top to bottom/);
 const combined=candidate(),other=combined.stages[1];other.actions=[{narration:other.narration,diagram:[],lines:[0,1]}];assert.throws(()=>narratedBoardLesson(combined,scope),/one board line/);
 const missing=candidate();delete missing.stages[0].actions;assert.throws(()=>narratedBoardLesson(missing,scope),/ordered teaching actions/);
});
test('measured audio timing finishes the current explanation before advancing to the next board line',()=>{
 const plan=globalThis.SciMentraVideoContract.plan(narratedBoardLesson(candidate(),scope),scope);
 const timeline=globalThis.SciMentraVideoContract.timeline(plan,plan.sections.map(()=>30));
 let line0=-1,line1=-1;
 for(const frame of timeline.frames)if(frame.stageIndex===1){if(frame.targets?.includes('l:0'))line0=Math.max(line0,frame.start+frame.duration);if(frame.targets?.includes('l:1')&&line1<0)line1=frame.start;}
 assert.ok(line0>0);assert.ok(line1>=line0-1e-6);
});
