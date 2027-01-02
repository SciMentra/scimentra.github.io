const test=require('node:test');
const assert=require('node:assert/strict');
const {parseHTML}=require('linkedom');
const chat=require('../scimentra-ariv-chat.js');
const tools=require('../scimentra-ariv-tools.js');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture({ready=true,allowed=true,request}={}){
 const {document,window}=parseHTML('<html><head></head><body><button id="origin">Tool</button></body></html>');
 const stack=[null];let at=0;window.history={get state(){return stack[at];},pushState(value){stack.splice(++at);stack[at]=value;},back(){this.go(-1);},go(n){at=Math.max(0,at+n);window.dispatchEvent(new window.Event('popstate'));}};
 let micStarts=0,calls=0,statusCalls=0;const requests=[];window.navigator.mediaDevices={getUserMedia(){micStarts++;}};
 const api=chat.install(document,window);api.configure({access:()=>allowed,status:async()=>{statusCalls++;return {ready};},voice:()=>({connected:true,muted:false}),request:async(body,signal)=>{calls++;requests.push(structuredClone(body));if(request)return request(body,signal);return new Response('data: '+JSON.stringify({type:'delta',text:'**Nutrition** means obtaining food. <img src=x onerror=alert(1)>'})+'\n\n'+'data: '+JSON.stringify({type:'done'})+'\n\n');}});
 const finish=async()=>{for(let i=0;i<20&&document.querySelector('#sm-ariv-chat')?.getAttribute('aria-busy')==='true';i++)await tick();};
 return {document,window,api,requests,finish,activate:()=>{ready=true;},get calls(){return calls;},get statusCalls(){return statusCalls;},get micStarts(){return micStarts;}};
}
test('chat stays dormant until asked and reports pending connection without an AI request',async()=>{
 const f=fixture({ready:false});assert.equal(f.document.getElementById('sm-ariv-chat'),null);assert.equal(f.calls,0);assert.equal(f.statusCalls,0);
 await f.api.openTool({prompt:'A textbook-grounded board-work prompt.',title:'Board Work'});await tick();assert.equal(f.api.visible,true);assert.equal(f.calls,0);assert.match(f.document.querySelector('.sm-chat-status').textContent,/waiting for SciMentra/);assert.equal(f.micStarts,0);
});
test('tool prompts and follow-ups stay in Ariv, preserve source and hint restrictions, and never start another microphone',async()=>{
 const f=fixture();const prompt='Use ONLY plant nutrition. BEGIN TEXTBOOK SOURCE DATA: authorised excerpt. HINT ONLY.';
 await f.api.openTool({prompt,title:'Worksheet hint',role:'student',hintOnly:true,context:{className:'6th Class',subject:'Biology NEET',chapter:'Nutrition in Plants'}});await f.finish();
 assert.equal(f.calls,1);assert.equal(f.requests[0].prompt,prompt);assert.equal(f.requests[0].role,'student');assert.equal(f.requests[0].hintOnly,true);assert.deepEqual(f.requests[0].messages,[]);assert.equal(f.micStarts,0);
 assert.equal(f.document.querySelector('.sm-chat-answer img'),null);assert.equal(f.document.querySelector('.sm-chat-answer strong').textContent,'Nutrition');
 f.document.querySelector('textarea').value='Please explain this.';f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();
 assert.equal(f.calls,2);assert.equal(f.requests[1].prompt,prompt);assert.equal(f.requests[1].messages.at(-1).content,'Please explain this.');assert.equal(f.requests[1].hintOnly,true);assert.equal(f.api.currentContext().hintOnly,true);
 f.api.close();assert.equal(f.api.visible,false);await f.api.open();assert.equal(f.calls,2);assert.ok(f.api.currentContext().messages.length);assert.equal(f.micStarts,0);
});
test('chat cannot send until the existing call authorises it',async()=>{
 const f=fixture({allowed:false});await f.api.openTool({prompt:'Board work',title:'Board Work'});await tick();assert.equal(f.calls,0);assert.match(f.document.querySelector('.sm-chat-status').textContent,/Start your Ariv conversation/);
});
test('Stop aborts only the text reply; Clear does not restore a late answer',async()=>{
 let aborted=0;const f=fixture({request:(body,signal)=>new Promise((resolve,reject)=>{signal.addEventListener('abort',()=>{aborted++;reject(new DOMException('Stopped','AbortError'));},{once:true});})});
 await f.api.openTool({prompt:'Board work',title:'Board Work'});await tick();assert.equal(f.calls,1);f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await f.finish();assert.equal(aborted,1);assert.match(f.document.querySelector('.sm-chat-status').textContent,/Reply stopped/);assert.equal(f.micStarts,0);
 f.document.querySelector('.sm-chat-clear').onclick();await tick();assert.equal(f.api.currentContext().error,'No tool chat is open yet.');
});
test('the green button returns from nested tools and chat in one action',async()=>{
 const f=fixture({ready:false});f.window.history.pushState({arivToolsView:true});await f.api.open();assert.equal(f.window.history.state.arivChatView,true);f.document.querySelector('.sm-chat-float').onclick();assert.equal(f.api.visible,false);assert.equal(f.window.history.state,null);assert.equal(f.micStarts,0);
});
test('only the visible trusted tool frame can open a chat with its prepared prompt',async()=>{
 const {document,window}=parseHTML('<html><head></head><body><section id="teachingCard"></section></body></html>');window.location={origin:'https://scimentra.github.io'};window.history={state:null,pushState(value){this.state=value;},back(){}};window.fetch=async()=>Response.json({className:'6th Class',subject:'Biology NEET',board:'IIT & NEET Foundation',chapters:[{chapter:'Nutrition in Plants',subtopics:['Nutrition']} ]});
 let opened=0;window.SciMentraArivChat={openTool:async value=>{assert.equal(value.prompt,'Authorised selected-book context');opened++;}};
 const menu=tools.installMenu(document,window);await menu.open({role:'teacher',classNumber:6,subject:'Biology'});document.querySelector('#sm-ariv-menu a').click();const frame=document.querySelector('iframe'),url=new URL(frame.src),source={};Object.defineProperty(frame,'contentWindow',{value:source});assert.equal(url.searchParams.get('arivChat'),'1');
 const message=overrides=>{const e=new window.Event('message');Object.assign(e,{origin:'https://scimentra.github.io',source,data:{type:'ariv-tool-chat',channel:url.searchParams.get('arivChannel'),chat:{prompt:'Authorised selected-book context'}},...overrides});window.dispatchEvent(e);};
 message({origin:'https://elsewhere.test'});message({source:{}});message({data:{type:'ariv-tool-chat',channel:'wrong',chat:{prompt:'Injected'}}});assert.equal(opened,0);message({});await tick();assert.equal(opened,1);assert.equal(menu.visible,true);
});

test('Send prepares a waiting tool after connection becomes ready, with no text entry or new microphone',async()=>{
 const f=fixture({ready:false});await f.api.openTool({prompt:'Prepare only the selected textbook board work.',title:'Board Work',role:'teacher'});await tick();assert.equal(f.calls,0);f.activate();
 f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();assert.equal(f.calls,1);assert.deepEqual(f.requests[0].messages,[]);assert.equal(f.requests[0].prompt,'Prepare only the selected textbook board work.');assert.equal(f.micStarts,0);
 const generic=fixture();await generic.api.open();generic.document.querySelector('form').dispatchEvent(new generic.window.Event('submit',{cancelable:true}));await tick();assert.equal(generic.calls,0);
});

test('automatic continuation updates one assistant bubble without another user message or microphone',async()=>{
 let finishStream;const f=fixture({request:()=>new Response(new ReadableStream({start(c){
  c.enqueue(new TextEncoder().encode('data: '+JSON.stringify({type:'delta',text:'First section.'})+'\n\n'+'data: '+JSON.stringify({type:'status',message:'Continuing your lesson…'})+'\n\n'));
  finishStream=()=>{c.enqueue(new TextEncoder().encode('data: '+JSON.stringify({type:'delta',text:'\n\nFinal section.'})+'\n\n'+'data: '+JSON.stringify({type:'done',incomplete:false})+'\n\n'));c.close();};
 }}))});
 await f.api.openTool({prompt:'Use the selected book section only.',title:'Board Work Generator',toolId:'board-work'});await tick();
 assert.equal(f.calls,1);assert.equal(f.requests[0].toolId,'board-work');assert.equal(f.document.querySelectorAll('.sm-chat-assistant').length,1);assert.match(f.document.querySelector('.sm-chat-status').textContent,/Continuing your lesson/);
 finishStream();await f.finish();assert.equal(f.calls,1);assert.equal(f.document.querySelectorAll('.sm-chat-user').length,1);assert.equal(f.document.querySelectorAll('.sm-chat-assistant').length,1);assert.match(f.document.querySelector('.sm-chat-assistant').textContent,/First section.*Final section/s);assert.doesNotMatch(f.document.querySelector('.sm-chat-status').textContent,/Continue|limit/);assert.equal(f.micStarts,0);
 f.document.querySelector('textarea').value='Explain the last section.';f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();finishStream();await f.finish();
 assert.equal(f.requests[1].messages.at(-2).content,'First section.\n\nFinal section.');assert.equal(f.requests[1].toolId,'board-work');
});
test('long replies render and remain in follow-up history beyond the old 40k limit',async()=>{
 const long='A complete board explanation. '.repeat(2000);const f=fixture({request:async()=>new Response('data: '+JSON.stringify({type:'delta',text:long})+'\n\n'+'data: '+JSON.stringify({type:'done'})+'\n\n')});
 await f.api.openTool({prompt:'Selected textbook source.',title:'Board Work',toolId:'board-work'});await f.finish();assert.equal(f.document.querySelectorAll('.sm-chat-copy').length,1);assert.ok(f.document.querySelector('.sm-chat-assistant').textContent.length>40000);
 f.document.querySelector('textarea').value='Explain the last rule.';f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();
 assert.equal(f.requests[1].messages.at(-2).content,long);assert.equal(f.requests[1].prompt,'Selected textbook source.');assert.equal(f.micStarts,0);
});
test('API history omits only old complete pairs while keeping visible history, source, current question and hint rules',async()=>{
 const source='Authorised source. '.repeat(3500),long='Detailed teaching response. '.repeat(6000);const f=fixture({request:async()=>new Response('data: '+JSON.stringify({type:'delta',text:long})+'\n\n'+'data: '+JSON.stringify({type:'done'})+'\n\n')});
 await f.api.openTool({prompt:source,title:'Worksheet hint',toolId:'worksheet-student',role:'student',hintOnly:true});await f.finish();
 for(const question of ['Older question','Latest question','Current question']){
  f.document.querySelector('textarea').value=question;f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();
 }
 const last=f.requests.at(-1);assert.equal(last.prompt,source);assert.equal(last.toolId,'worksheet-student');assert.equal(last.hintOnly,true);assert.equal(last.role,'student');assert.equal(last.messages.at(-1).content,'Current question');
 assert.ok(last.messages.length<7);assert.ok(last.prompt.length+last.messages.reduce((n,m)=>n+m.content.length,0)<=400000);assert.equal(last.messages.length%2,1);assert.equal(f.document.querySelectorAll('.sm-chat-user').length,4);assert.equal(f.document.querySelectorAll('.sm-chat-assistant').length,4);
});
test('a genuine usage stop is explained without asking the user to type Continue',async()=>{
 const f=fixture({request:async()=>new Response('data: '+JSON.stringify({type:'delta',text:'Saved section.'})+'\n\n'+'data: '+JSON.stringify({type:'done',incomplete:true,reason:'usage_limit'})+'\n\n')});
 await f.api.openTool({prompt:'Board work.',title:'Board Work'});await f.finish();assert.match(f.document.querySelector('.sm-chat-status').textContent,/usage limit/);assert.doesNotMatch(f.document.querySelector('.sm-chat-status').textContent,/Ask to continue/);assert.equal(f.calls,1);
});

const pngImage={mimeType:'image/png',data:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZklIAAAAASUVORK5CYII='};
function imageReply(caption='This map shows light and food.'){
 return new Response([{type:'status',message:'Creating your image…'},...(caption?[{type:'delta',text:caption}]:[]),{type:'image',...pngImage},{type:'done'}].map(x=>'data: '+JSON.stringify(x)+'\n\n').join(''));
}
test('Mind Map, Infographic and Visual Revision Sheet render a PNG instead of a text-only placeholder',async()=>{
 for(const [toolId,title] of [['mind-map','Mind Map'],['infographic','Infographic'],['visual-revision-sheet','Visual Revision Sheet']]){
  const f=fixture({request:async()=>imageReply()});await f.api.openTool({prompt:'Use only selected plant nutrition textbook facts.',toolId,title});await f.finish();
  assert.equal(f.calls,1);assert.equal(f.requests[0].outputMode,'image');assert.equal(f.requests[0].toolId,toolId);assert.match(f.document.querySelector('.sm-chat-image img').src,/^data:image\/png;base64,iVBOR/);assert.match(f.document.querySelector('.sm-chat-image img').alt,new RegExp(title));assert.equal(f.document.querySelector('.sm-chat-image-actions a').download,'SciMentra-'+toolId+'.png');assert.equal(f.micStarts,0);
  assert.equal(f.document.querySelectorAll('.sm-chat-float').length,1);f.document.querySelector('.sm-chat-image-open').click();assert.ok(f.document.querySelector('.sm-chat-image-preview img'));assert.equal(f.document.querySelector('.sm-chat-float').hidden,false);f.document.querySelector('.sm-chat-image-close').click();assert.equal(f.document.querySelector('.sm-chat-image-preview'),null);assert.equal(f.api.visible,true);
 }
});
test('image-only results complete successfully and remain available after returning to Ariv',async()=>{
 const f=fixture({request:async()=>imageReply('')});await f.api.openTool({prompt:'A source-grounded map.',title:'Mind Map'});await f.finish();assert.equal(f.requests[0].toolId,'mind-map');assert.ok(f.document.querySelector('.sm-chat-image img'));assert.doesNotMatch(f.document.querySelector('.sm-chat-status').textContent,/interrupted/);
 f.api.close();await f.api.open();assert.equal(f.calls,1);assert.ok(f.document.querySelector('.sm-chat-image img'));assert.equal(f.micStarts,0);
});
test('visual follow-ups use the actual latest image without placing base64 in text history or auto-generating another image',async()=>{
 let count=0;const f=fixture({request:async()=>++count===1?imageReply():new Response('data: '+JSON.stringify({type:'delta',text:'The leaf captures sunlight.'})+'\n\n'+'data: '+JSON.stringify({type:'done'})+'\n\n')});
 await f.api.openTool({prompt:'Only selected textbook scope.',title:'Mind Map',toolId:'mind-map'});await f.finish();
 f.document.querySelector('textarea').value='Explain the leaf in this picture.';f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();const request=f.requests[1];
 assert.equal(request.outputMode,'text');assert.deepEqual(request.referenceImage,pngImage);assert.ok(request.messages.every(m=>Object.keys(m).sort().join(',')==='content,role'));assert.doesNotMatch(JSON.stringify(request.messages),/iVBOR/);assert.equal(request.prompt,'Only selected textbook scope.');assert.match(f.api.currentContext().messages.at(-1).text,/leaf/);assert.equal(f.micStarts,0);
});
test('Change image explicitly regenerates from the existing image and keeps original source and both visible results',async()=>{
 const f=fixture({request:async()=>imageReply()});await f.api.openTool({prompt:'Selected Biology source facts.',title:'Infographic',toolId:'infographic'});await f.finish();f.document.querySelector('.sm-chat-image-edit').click();assert.match(f.document.querySelector('textarea').placeholder,/changes/);
 f.document.querySelector('textarea').value='Make the labels larger.';f.document.querySelector('form').dispatchEvent(new f.window.Event('submit',{cancelable:true}));await tick();await f.finish();
 assert.equal(f.requests[1].outputMode,'image');assert.deepEqual(f.requests[1].referenceImage,pngImage);assert.equal(f.requests[1].prompt,'Selected Biology source facts.');assert.equal(f.document.querySelectorAll('.sm-chat-image img').length,2);assert.equal(f.micStarts,0);
});
test('invalid image data and external or script URLs cannot enter the visual answer',async()=>{
 for(const image of [{mimeType:'image/svg+xml',data:'<svg onload=alert(1)>'},{mimeType:'image/png',data:'javascript:alert(1)'},{mimeType:'image/png',data:'https://evil.test/track'}]){
  const f=fixture({request:async()=>new Response([{type:'image',...image},{type:'done'}].map(x=>'data: '+JSON.stringify(x)+'\n\n').join(''))});
  await f.api.openTool({prompt:'A valid selected source.',title:'Mind Map',toolId:'mind-map'});await f.finish();assert.equal(f.document.querySelector('.sm-chat-image'),null);assert.match(f.document.querySelector('.sm-chat-status').textContent,/could not be displayed/);assert.ok(f.document.querySelector('.sm-chat-retry'));assert.equal(f.calls,1);
 }
});
test('an image failure is visible and retries only when the user explicitly asks',async()=>{
 let count=0;const f=fixture({request:async()=>++count===1?new Response(JSON.stringify({error:'Image model access needs attention.'}),{status:502}):imageReply()});
 await f.api.openTool({prompt:'Original source.',title:'Mind Map',toolId:'mind-map'});await f.finish();assert.match(f.document.querySelector('.sm-chat-status').textContent,/access needs attention/);assert.equal(f.calls,1);
 f.document.querySelector('.sm-chat-retry').click();await tick();await f.finish();assert.equal(f.calls,2);assert.equal(f.requests[1].outputMode,'image');assert.equal(f.requests[1].prompt,'Original source.');assert.ok(f.document.querySelector('.sm-chat-image'));
});
test('Clear discards a late image response and never restarts the microphone',async()=>{
 let release;const f=fixture({request:()=>new Promise(resolve=>{release=()=>resolve(imageReply());})});
 await f.api.openTool({prompt:'Selected source.',title:'Mind Map',toolId:'mind-map'});await tick();f.document.querySelector('.sm-chat-clear').click();release();await tick();await tick();assert.equal(f.document.querySelector('.sm-chat-image'),null);assert.equal(f.api.currentContext().error,'No tool chat is open yet.');assert.equal(f.micStarts,0);
});
