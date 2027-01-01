import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const source=await readFile(new URL('../scimentra-explanation-popup.js',import.meta.url),'utf8');
function classes(){const values=new Set();return {toggle(name,on){on?values.add(name):values.delete(name);},contains:name=>values.has(name)};}
function fixture(){
  const listeners=new Map(),doc={fullscreenElement:null,head:{appendChild(){}},createElement:()=>({}),addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:name=>listeners.delete(name)};
  let locked,unlocks=0,exits=0;const changes=[];
  const window={screen:{orientation:{async lock(value){locked=value;},unlock(){unlocks++;}}}};
  runInNewContext(source,{window,document:doc});
  const root={ownerDocument:doc,classList:classes()},shell={classList:classes()};
  const changed=()=>listeners.get('fullscreenchange')?.();
  doc.exitFullscreen=async()=>{exits++;doc.fullscreenElement=null;changed();};
  return {doc,root,shell,window,changed,changes,get locked(){return locked;},get unlocks(){return unlocks;},get exits(){return exits;},create:(options={})=>window.SciMentraExplanationPopup.createFullscreen({root,shell,onChange:state=>changes.push(state),...options})};
}
test('fullscreen includes the entire lesson overlay, hides navigation and locks landscape; browser exit restores the player',async()=>{
  const f=fixture();let options;
  f.root.requestFullscreen=async value=>{options=value;f.doc.fullscreenElement=f.root;f.changed();};
  const player=f.create();await player.enter();
  assert.equal(options.navigationUI,'hide');assert.equal(f.doc.fullscreenElement,f.root);assert.equal(f.locked,'landscape');assert.equal(player.active,true);assert.equal(f.shell.classList.contains('tm-theater'),true);
  f.doc.fullscreenElement=null;f.changed();assert.equal(player.active,false);assert.equal(f.shell.classList.contains('tm-theater'),false);assert.ok(f.unlocks);player.destroy();
});
test('unsupported native fullscreen retains a usable expanded player and can be exited',async()=>{
  const f=fixture();f.root.requestFullscreen=async()=>{throw Error('Unavailable');};
  const player=f.create();await player.enter();assert.equal(player.active,true);assert.equal(f.changes.at(-1).native,false);assert.equal(f.locked,undefined);await player.exit();assert.equal(player.active,false);player.destroy();
});
test('page expansion never requests native fullscreen or landscape locking, even when the browser supports it',async()=>{
  const f=fixture();let requests=0;f.root.requestFullscreen=async()=>{requests++;f.doc.fullscreenElement=f.root;f.changed();};
  const player=f.create({nativeFullscreen:false});await player.enter();
  assert.equal(player.active,true);assert.equal(f.shell.classList.contains('tm-theater'),true);assert.equal(requests,0);assert.equal(f.doc.fullscreenElement,null);assert.equal(f.locked,undefined);assert.equal(f.changes.at(-1).native,false);
  await player.toggle();assert.equal(player.active,false);assert.equal(f.shell.classList.contains('tm-theater'),false);assert.equal(f.exits,0);
  await player.toggle();assert.equal(player.active,true);assert.equal(requests,0);await player.destroy();assert.equal(player.active,false);
});
test('closing while fullscreen permission is pending cannot leave a removed lesson fullscreen',async()=>{
  const f=fixture();let finish;f.root.requestFullscreen=()=>new Promise(resolve=>{finish=()=>{f.doc.fullscreenElement=f.root;resolve();};});
  const player=f.create(),pending=player.enter();await player.destroy();finish();await pending;assert.equal(f.doc.fullscreenElement,null);assert.equal(player.active,false);assert.ok(f.exits);
});
