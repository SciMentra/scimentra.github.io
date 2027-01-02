const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const src=fs.readFileSync(require.resolve('../ai-mentor/caller.js'),'utf8');
const start=src.indexOf('function createSamplePaperZoom('),end=src.indexOf('function switchSampleZoom(',start);
const helper=src.slice(start,end);
function fixture(){
 const {window,document}=parseHTML('<html><body><div id="viewport"></div></body></html>');
 const viewport=document.getElementById('viewport');
 Object.defineProperties(viewport,{clientWidth:{value:360},clientHeight:{value:600}});
 viewport.getBoundingClientRect=()=>({left:20,top:80,width:360,height:600});
 let turns=[];const v={viewport,ratio:1.5,zoom:1,page:1,images:['data:image/jpeg;base64,AA==','data:image/jpeg;base64,AQ=='],flip:{},card:{pageCount:2}};
 const make=vm.runInNewContext('('+helper+')',{document,window,turnSample:(_,step)=>turns.push(step),mountPaper:()=>{}});
 const api=make(v);
 const t=(x,y)=>({clientX:x+20,clientY:y+80});
 function send(type,touches,changedTouches=[]){const e=new window.Event(type,{bubbles:true,cancelable:true});Object.assign(e,{touches,changedTouches});viewport.dispatchEvent(e);return e}
 return {v,api,viewport,turns,t,send};
}
test('contents and chapter share the actual zoom-enabled entry point',()=>{
 assert.match(src,/const isContents=card.kind==='contents'\|\|card.key.startsWith\('contents-'\)/);
 assert.match(src,/v\.paperZoom=createSamplePaperZoom\(v\)/);
 assert.match(src,/minus\.onclick=\(\)=>switchSampleZoom\(v,v\.zoom-\.25\)/);
 assert.match(src,/plus\.onclick=\(\)=>switchSampleZoom\(v,v\.zoom\+\.25\)/);
 assert.match(src,/v\.paperZoom\?\.destroy\(\)/);
});
test('pinching zooms the current page, panning stays on it, and pinching back fits it',()=>{
 const f=fixture(),{t,send,v,viewport,turns}=f;
 send('touchstart',[t(130,300)]);send('touchstart',[t(130,300),t(230,300)]);
 const ev=send('touchmove',[t(80,300),t(280,300)]);
 assert.equal(ev.defaultPrevented,true);assert.equal(v.zoom,2);assert.ok(viewport.querySelector('.sample-zoom-layer'));
 send('touchend',[t(80,300)],[t(280,300)]);
 const img=viewport.querySelector('.sample-zoom-layer img'),before=img.style.transform;
 send('touchmove',[t(35,260)]);assert.notEqual(img.style.transform,before);
 send('touchend',[],[t(35,260)]);assert.deepEqual(turns,[]);
 f.api.setZoom(1);assert.equal(v.zoom,1);assert.equal(viewport.querySelector('.sample-zoom-layer'),null);
});
test('normal swipes turn pages; a pinch never triggers a page turn',()=>{
 const {t,send,turns,v,api}=fixture();
 send('touchstart',[t(290,300)]);send('touchend',[],[t(170,300)]);assert.deepEqual(turns,[1]);
 send('touchstart',[t(100,300)]);send('touchstart',[t(100,300),t(260,300)]);
 send('touchmove',[t(140,300),t(220,300)]);send('touchend',[t(140,300)],[t(220,300)]);
 send('touchend',[],[t(140,300)]);assert.deepEqual(turns,[1]);api.destroy();assert.equal(v.zoom,1);
});
test('zoom buttons use the same bounded surface and cleanup removes it',()=>{
 const {api,v,viewport}=fixture();api.setZoom(20);assert.equal(v.zoom,4);
 api.setZoom(1.25);assert.equal(v.zoom,1.25);api.destroy();assert.equal(v.zoom,1);
 assert.equal(viewport.querySelector('.sample-zoom-layer'),null);
});
