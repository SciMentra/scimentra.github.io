import test from 'node:test';
import assert from 'node:assert/strict';
import {handle} from '../backend/teacher-mentor/worker.mjs';
import {textbookBookAdmin,publishedToolCatalog} from '../backend/teacher-mentor/textbook-content.mjs';
const C=globalThis.SciMentraMentorContract,scope={className:'6th Class',board:'IIT & NEET Foundation',subject:'Math IIT'};
function fixture(){const data=new Map();return {LESSONS:{get:async key=>data.has(key)?JSON.parse(data.get(key)):null,put:async(key,value)=>data.set(key,value)},ALLOWED_ORIGINS:'https://scimentra.github.io'};}
const entries=['Variables','Constants'].map(subtopic=>({scope:{...scope,chapter:'Inroduction to Algebra',subtopic},title:'Private source edition',text:'Private textbook explanation that must never be exposed in the public navigation API.',verified:true}));
test('live tools catalog exposes only approved chapter/subtopic metadata and exact QR labels',async()=>{
 const env=fixture(),action=(action,extra={})=>textbookBookAdmin(env,C,'POST',{scope,action,...extra});
 const draft=await action('draft',{title:'Private source edition',entries});assert.deepEqual((await publishedToolCatalog(env,C,scope)).chapters,[]);
 await action('approve',{confirm:true,revision:draft.draft.revision});const result=await publishedToolCatalog(env,C,scope);
 assert.deepEqual(result.chapters,[{chapter:'Inroduction to Algebra',subtopics:['Variables','Constants']}]);assert.doesNotMatch(JSON.stringify(result),/Private|textbook explanation|revision|draft|approved|textbook-book/);
 const next=await action('draft',{title:'Unpublished next edition',entries:[{...entries[0],scope:{...entries[0].scope,chapter:'Unpublished chapter'}}]});assert.ok(next.draft);assert.equal((await publishedToolCatalog(env,C,scope)).chapters[0].chapter,'Inroduction to Algebra');
 await action('withdraw',{confirm:true});assert.deepEqual((await publishedToolCatalog(env,C,scope)).chapters,[]);
});
test('chapter metadata is class/subject scoped and never invokes Gemini or grants textbook access',async()=>{
 const env=fixture();await assert.rejects(publishedToolCatalog(env,C,{...scope,className:'99th Class'}),{status:400});await assert.rejects(publishedToolCatalog(env,C,{...scope,subject:'__proto__'}),{status:400});
 const url='https://mentor.test/tool-catalog?'+new URLSearchParams(scope);const response=await handle(new Request(url,{headers:{Origin:'https://scimentra.github.io'}}),env,{},()=>{throw Error('Metadata navigation must not contact a provider');});
 assert.equal(response.status,200);assert.equal(response.headers.get('Access-Control-Allow-Origin'),'*');assert.deepEqual((await response.json()).chapters,[]);assert.equal((await handle(new Request(url,{headers:{Origin:'https://example.com'}}),env)).status,200);assert.equal((await handle(new Request(url,{method:'POST',headers:{Origin:'https://scimentra.github.io'}}),env)).status,405);
});
