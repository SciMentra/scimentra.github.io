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
