import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Script} from 'node:vm';
const source=await readFile(new URL('../scimentra-gemini-connection.js',import.meta.url),'utf8');
function client(fetcher,online=true){
  const auth={currentUser:{uid:'test-teacher',getIdToken:async()=> 'test-only-token'}};
  const window={navigator:{onLine:online},SciMentraMentorConfig:{endpoint:'https://mentor.test',teacherFirebase:{apiKey:'public-test-config',projectId:'test',authDomain:'test',appId:'test'}},firebase:{apps:[{name:'scimentraMentorTeacher',auth:()=>auth}]}};
  new Script(source).runInNewContext({window,document:{createElement:()=>({}),head:{appendChild(){}}},fetch:fetcher,URL,Error,TypeError,DOMException,AbortController,AbortSignal,setTimeout,clearTimeout});
  return window.SciMentraGeminiConnection;
}
test('an online service transport failure never claims the device is disconnected',async()=>{
  const g=client(async()=>{throw new TypeError('Failed to fetch');});
  await assert.rejects(g.call('/videos',null,{},'GET'),error=>{assert.equal(error.network,true);assert.equal(error.retryable,true);assert.equal(error.offline,false);assert.match(error.message,/service could not be reached/);assert.doesNotMatch(error.message,/internet connection|device is offline/);return true;});
});
test('only a browser offline signal produces an offline message',async()=>{
  const g=client(async()=>{throw new TypeError('Failed to fetch');},false);
  await assert.rejects(g.call('/videos',null,{},'GET'),error=>error.offline===true&&/device is offline/.test(error.message));
});
test('service HTTP failures retain their actual explanation and recovery state',async()=>{
  for(const code of [429,503]){
    const g=client(async()=>Response.json({message:'Progress service is temporarily unavailable.'},{status:code}));
    await assert.rejects(g.call('/videos',null,{},'GET'),error=>error.status===code&&error.retryable===true&&error.message==='Progress service is temporarily unavailable.');
  }
  const g=client(async()=>Response.json({message:'Sign in again.'},{status:401}));
  await assert.rejects(g.call('/videos',null,{},'GET'),error=>error.status===401&&error.retryable===false&&error.message==='Sign in again.');
});
test('a successful subsequent request recovers without retaining a transport failure',async()=>{
  let count=0;
  const g=client(async()=>{if(count++===0)throw new TypeError('Temporary transport interruption');return Response.json({videos:[{id:'ready'}]});});
  await assert.rejects(g.call('/videos',null,{},'GET'));
  assert.deepEqual(await g.call('/videos',null,{},'GET'),{videos:[{id:'ready'}]});assert.equal(count,2);
});
test('an interrupted non-JSON service response remains recoverable without an offline claim',async()=>{
  const g=client(async()=>new Response('Service restarting',{status:503}));
  await assert.rejects(g.call('/videos',null,{},'GET'),error=>error.status===503&&error.retryable===true&&!/offline|internet connection/.test(error.message));
});
