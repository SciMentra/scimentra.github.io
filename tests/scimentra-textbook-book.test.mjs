import test from 'node:test';
import assert from 'node:assert/strict';
import '../scimentra-mentor-contract.js';
import {collectScopes,mapBook,parsePreparedBook,selectText} from '../scimentra-textbook-book-map.mjs';
import {approvedTextbook,textbookBookAdmin,textbookAdmin} from '../backend/teacher-mentor/textbook-content.mjs';
const C=globalThis.SciMentraMentorContract,scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT'};
const link='https://scimentra.github.io/scimentra-teacher-ai-tools.html?class=6th%20Class&subject=Math%20IIT&chapter=Algebra&subtopics=Variables%7CConstants';
const scopes=collectScopes([link,link],scope);
const pages=[{number:1,text:'Contents\nVariables\nConstants'},{number:2,text:'Algebra\n1. Variables\nA variable represents a changing quantity. Here is an example.'},{number:3,text:'2. Constants\nA constant represents a fixed quantity. Here is another example.\nWorksheet\nDo these questions.'}];
test('existing QR labels are preserved and foreign links ignored',()=>{
 assert.equal(scopes.length,2);
 assert.equal(scopes[0].subtopic,'Variables');
 assert.equal(collectScopes([link],{...scope,subject:'Physics'}).length,0);
 assert.equal(collectScopes([link.replace('scimentra.github.io','example.org')],scope).length,0);
});
test('book headings exclude contents when start page is given and stop at recognised boundaries',()=>{
 const rows=mapBook(pages,scopes,2);
 assert.equal(rows.length,2);
 assert.match(rows[0].text,/changing/);
 assert.doesNotMatch(rows[0].text,/fixed/);
 assert.match(rows[1].text,/fixed/);
 assert.doesNotMatch(rows[1].text,/Worksheet/);
 assert.equal(rows[0].verified,false);
 assert.equal(mapBook(pages,scopes,1)[0].text,'');
 assert.match(selectText(pages,2,3),/\[PDF page 3\]/);
 assert.throws(()=>selectText(pages,0,2));
});
function fixture(){const data=new Map();return {LESSONS:{get:async key=>data.has(key)?JSON.parse(data.get(key)):null,put:async(key,value)=>data.set(key,value)}};}
test('one approved edition serves all included subtopics, drafts do not change active edition',async()=>{
 const env=fixture(),call=(action,extra={})=>textbookBookAdmin(env,C,'POST',{scope,action,...extra});
 const entries=mapBook(pages,scopes,2).map(x=>({...x,title:'Official textbook',verified:true}));
 const first=await call('draft',{title:'First edition',entries});
 assert.equal(await approvedTextbook(env,C,scopes[0]),null);
 await assert.rejects(call('approve',{confirm:true,revision:'wrong'}),{status:409});
 await call('approve',{confirm:true,revision:first.draft.revision});
 assert.match((await approvedTextbook(env,C,scopes[0])).text,/changing/);
 assert.match((await approvedTextbook(env,C,scopes[1])).text,/fixed/);
 const next=await call('draft',{title:'Second edition',entries:[{...entries[0],text:entries[0].text+' Updated example.'},entries[1]]});
 assert.doesNotMatch((await approvedTextbook(env,C,scopes[0])).text,/Updated/);
 await call('approve',{confirm:true,revision:next.draft.revision});
 assert.match((await approvedTextbook(env,C,scopes[0])).text,/Updated/);
 await call('withdraw',{confirm:true});
 assert.equal(await approvedTextbook(env,C,scopes[0]),null);
});
test('individual approved reference overrides book; duplicate and unverified entries rejected',async()=>{
 const env=fixture(),call=(action,extra={})=>textbookBookAdmin(env,C,'POST',{scope,action,...extra});
 const entry={scope:scopes[0],title:'Book',text:'This is a verified textbook reference for variables.',verified:true};
 await assert.rejects(call('draft',{title:'Book',entries:[{...entry,verified:false}]}),{status:400});
 await assert.rejects(call('draft',{title:'Book',entries:[entry,entry]}),{status:400});
 const book=await call('draft',{title:'Book',entries:[entry]});
 await call('approve',{confirm:true,revision:book.draft.revision});
 const single=(action,extra={})=>textbookAdmin(env,C,'POST',{scope:scopes[0],action,...extra});
 const draft=await single('draft',{title:'Correction',text:'This corrected individual reference takes priority over the book.'});
 await single('approve',{confirm:true,revision:draft.draft.revision});
 assert.equal((await approvedTextbook(env,C,scopes[0])).title,'Correction');
 await single('withdraw',{confirm:true});
 assert.equal((await approvedTextbook(env,C,scopes[0])).title,'Book');
});

test('prepared textbook import uses exactly one valid reference per existing QR subtopic',()=>{
 const prepared={version:1,scope,title:'Official edition',links:[link],pageCount:3,firstTheoryPage:2,
  entries:mapBook(pages,scopes,2).map(row=>({chapter:row.scope.chapter,subtopic:row.scope.subtopic,text:row.text,first:row.first,last:row.last}))};
 const book=parsePreparedBook({...prepared,entries:[...prepared.entries].reverse()});
 assert.deepEqual(book.rows.map(row=>row.scope),scopes);
 assert.equal(book.rows[0].first,2);
 assert.equal(book.rows[1].last,3);
 assert.ok(book.rows.every(row=>!row.verified&&row.prepared));
 const [first,second]=prepared.entries;
 for(const invalid of [
  {...prepared,entries:[first]},
  {...prepared,entries:[first,first]},
  {...prepared,entries:[first,{...second,chapter:'Different chapter'}]},
  {...prepared,entries:[first,{...second,text:'Too short'}]},
  {...prepared,entries:[first,{...second,last:4}]},
  {...prepared,entries:[first,{...second,first:1}]},
  {...prepared,scope:{...scope,subject:'Physics'}},
  {...prepared,links:[link.replace('scimentra.github.io','example.com')]},
 ]) assert.throws(()=>parsePreparedBook(invalid),/complete prepared textbook mapping/);
});
