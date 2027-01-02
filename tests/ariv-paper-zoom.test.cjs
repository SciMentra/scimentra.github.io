const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {parseHTML}=require('linkedom');
const source=fs.readFileSync(require.resolve('../ai-mentor/caller.js'),'utf8');
const helper=source.slice(source.indexOf('function createPaperZoom('),source.indexOf('let brochureZoom=null;'));
function fixture(pointer=true){
 const {window,document}=parseHTML('<html><body><div id="paper"><img id="image"></div></body></html>'),viewport=document.getElementById('paper'),picture=document.getElementById('image');
 const dimensions={width:360,height:600,imageWidth:3000,imageHeight:4200},captured=new Set();
 Object.defineProperties(viewport,{clientWidth:{get:()=>dimensions.width},clientHeight:{get:()=>dimensions.height}});
 Object.defineProperties(picture,{naturalWidth:{get:()=>dimensions.imageWidth},naturalHeight:{get:()=>dimensions.imageHeight}});
 viewport.getBoundingClientRect=()=>({left:20,top:80,width:dimensions.width,height:dimensions.height});
 viewport.setPointerCapture=id=>captured.add(id);viewport.releasePointerCapture=id=>captured.delete(id);
 const win={PointerEvent:pointer?function(){}:undefined,addEventListener:window.addEventListener.bind(window),removeEventListener:window.removeEventListener.bind(window)};
 const create=vm.runInNewContext('('+helper+')',{window:win}),api=create(viewport,picture,win);
 function dispatch(type,extra={},target=viewport){const event=new window.Event(type,{bubbles:true,cancelable:true});Object.assign(event,extra);target.dispatchEvent(event);return event;}
 const point=(id,x,y)=>({pointerId:id,pointerType:'touch',button:0,clientX:x+20,clientY:y+80});
 const touch=(id,x,y)=>({identifier:id,clientX:x+20,clientY:y+80});
 return {api,viewport,picture,dimensions,captured,window,dispatch,point,touch};
}
function pinch(f){
 f.dispatch('pointerdown',f.point(1,130,300));f.dispatch('pointerdown',f.point(2,230,300));
 f.dispatch('pointermove',f.point(1,80,300));f.dispatch('pointermove',f.point(2,280,300));
}
test('two fingers zoom the paper around their midpoint, while the Ariv page stays unchanged',()=>{
 const f=fixture(),before=f.api.getState();assert.equal(before.scale,1);assert.equal(before.baseWidth,360);assert.equal(before.y,48);
 pinch(f);const s=f.api.getState();assert.equal(s.scale,2);assert.equal((180-s.x)/s.scale,180);assert.equal((300-s.y)/s.scale,252);assert.ok(f.captured.has(1)&&f.captured.has(2));assert.match(f.picture.style.transform,/scale\(2\)/);assert.ok(f.viewport.classList.contains('is-zoomed'));assert.equal(f.viewport.style.transform,undefined);
});
test('one remaining finger can reach every side of an enlarged page without turning pages or dragging it out of view',()=>{
 const f=fixture();pinch(f);f.dispatch('pointerup',f.point(2,280,300));
 f.dispatch('pointermove',f.point(1,-1000,-1000));let s=f.api.getState();assert.equal(s.x,s.width-s.baseWidth*s.scale);assert.equal(s.y,s.height-s.baseHeight*s.scale);
 f.dispatch('pointermove',f.point(1,1000,1000));s=f.api.getState();assert.equal(s.x,0);assert.equal(s.y,0);
 f.dispatch('pointerup',f.point(1,1000,1000));assert.equal(f.captured.size,0);
});
test('pinch zoom is bounded and resetting fits the complete paper again',()=>{
 const f=fixture();f.dispatch('pointerdown',f.point(1,175,300));f.dispatch('pointerdown',f.point(2,185,300));f.dispatch('pointermove',f.point(1,-1000,300));assert.equal(f.api.getState().scale,6);
 f.dispatch('pointermove',f.point(1,184,300));const s=f.api.getState();assert.equal(s.scale,1);assert.equal(s.x,0);assert.equal(s.y,48);
 pinch(f);f.api.reset();assert.equal(f.api.getState().scale,1);assert.equal(f.captured.size,0);assert.ok(!f.viewport.classList.contains('is-zoomed'));
});
test('browsers without Pointer Events can pinch and drag using touch events',()=>{
 const f=fixture(false);f.dispatch('touchstart',{touches:[f.touch(1,130,300),f.touch(2,230,300)]});
 const event=f.dispatch('touchmove',{touches:[f.touch(1,80,300),f.touch(2,280,300)]});assert.equal(f.api.getState().scale,2);assert.equal(event.defaultPrevented,true);
 f.dispatch('touchend',{touches:[f.touch(1,80,300)]});const y=f.api.getState().y;f.dispatch('touchmove',{touches:[f.touch(1,80,250)]});assert.equal(f.api.getState().y,y-50);
 f.dispatch('touchcancel',{touches:[]});const end=f.api.getState().y;f.dispatch('touchmove',{touches:[]});assert.equal(f.api.getState().y,end);
});
test('mouse, wheel and keyboard controls zoom and pan without needing extra visible buttons',()=>{
 const f=fixture();f.dispatch('dblclick',{clientX:200,clientY:380});assert.equal(f.api.getState().scale,2.5);
 const y=f.api.getState().y;f.dispatch('wheel',{deltaY:40,deltaX:0});assert.equal(f.api.getState().y,y-40);
 f.dispatch('keydown',{key:'+'});assert.equal(f.api.getState().scale,3);const x=f.api.getState().x;f.dispatch('keydown',{key:'ArrowRight'});assert.equal(f.api.getState().x,x-48);
 f.dispatch('keydown',{key:'0'});assert.equal(f.api.getState().scale,1);
 f.dispatch('wheel',{deltaY:-Math.log(2)/.008,deltaX:0,ctrlKey:true,clientX:200,clientY:380});assert.ok(Math.abs(f.api.getState().scale-2)<.0001);
 f.api.destroy();const old=f.picture.style.transform;f.dispatch('keydown',{key:'+'});assert.equal(f.picture.style.transform,old);
});
test('opening another paper or changing phone orientation resets stale zoom and keeps the new image in bounds',()=>{
 const f=fixture();pinch(f);f.dimensions.imageWidth=f.dimensions.imageHeight=2000;f.dispatch('load',{},f.picture);assert.equal(f.api.getState().scale,1);assert.equal(f.api.getState().baseHeight,360);assert.equal(f.api.getState().y,120);
 f.dimensions.width=600;f.dimensions.height=360;f.dispatch('resize',{},f.window);const s=f.api.getState();assert.equal(s.scale,1);assert.equal(s.baseWidth,360);assert.equal(s.x,120);assert.equal(s.y,0);
});
test('the existing paper dialog contains the gesture surface and keeps its Close control',()=>{
 const html=fs.readFileSync(require.resolve('../ai-mentor/index.html'),'utf8'),{document}=parseHTML(html);
 assert.ok(document.querySelector('#brochureZoomViewport #brochureFullImage'));assert.ok(document.querySelector('#brochureDialog #brochureClose'));assert.match(source,/function enlarge\(\)\{openBrochureImage\(imageData,img.alt\);\}/);
 assert.match(html,/caller\.js\?v=20270102-paper-zoom/);
});
