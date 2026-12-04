/* Stroke-based handwriting and diagrams; chalk traces actual paths. */
(function(global){
  'use strict';
  const ns='http://www.w3.org/2000/svg', colors={white:'#fff8e5',yellow:'#ffda82',green:'#a9edc7'};
  
  const el=(name,attrs={},text)=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!==undefined)n.textContent=text;return n;};
  function mathBox(node,size,measure){
    const combine=parts=>({width:Math.max(0,...parts.map(p=>p.x+p.box.width)),ascent:Math.max(0,...parts.map(p=>p.box.ascent-p.y)),descent:Math.max(0,...parts.map(p=>p.box.descent+p.y)),items:parts.flatMap(p=>p.box.items.map(i=>({...i,x:(i.x||0)+p.x,y:(i.y||0)+p.y,x2:i.x2===undefined?undefined:i.x2+p.x,y2:i.y2===undefined?undefined:i.y2+p.y})))});
    const child=(n,s=size)=>mathBox(n,s,measure);
    if(node.type==='text')return {width:measure(node.value,size),ascent:size*.83,descent:size*.24,items:[{type:'text',text:node.value,size,x:0,y:0}]};
    if(node.type==='row'){let x=0;return combine(node.children.map(n=>{const box=child(n),p={box,x,y:0};x+=box.width;return p;}));}
    if(node.type==='fraction'){
      const a=child(node.numerator,size*.78),b=child(node.denominator,size*.78),width=Math.max(a.width,b.width)+size*.4,axis=-size*.3;
      return combine([{box:a,x:(width-a.width)/2,y:axis-size*.12-a.descent},{box:{width,ascent:-axis,descent:0,items:[{type:'line',x:0,y:axis,x2:width,y2:axis}]},x:0,y:0},{box:b,x:(width-b.width)/2,y:axis+size*.12+b.ascent}]);
    }
    if(node.type==='scripts'){
      const b=child(node.base),parts=[{box:b,x:0,y:0}];
      if(node.sup)parts.push({box:child(node.sup,size*.65),x:b.width+size*.03,y:-size*.6});
      if(node.sub)parts.push({box:child(node.sub,size*.65),x:b.width+size*.03,y:size*.32});
      return combine(parts);
    }
    if(node.type==='root'){
      const b=child(node.radicand),lead=size*.85,top=-b.ascent-size*.12;
      const parts=[{box:{width:lead,ascent:size*.9,descent:0,items:[{type:'text',text:'√',size:size*1.1,x:0,y:0}]},x:0,y:0},{box:b,x:lead,y:0},{box:{width:lead+b.width,ascent:-top,descent:0,items:[{type:'line',x:lead*.75,y:top,x2:lead+b.width,y2:top}]},x:0,y:0}];
      if(node.index)parts.push({box:child(node.index,size*.45),x:0,y:-size*.75});
      return combine(parts);
    }
    throw Error('Unsupported mathematical notation.');
  }
  function tokens(line){
    const out=[];let text='',depth=0;
    for(const c of line){if(c==='{')depth++;if(c==='}')depth--;if(/\s/.test(c)&&depth===0){if(text)out.push(text);text='';}else text+=c;}
    if(text)out.push(text);return out;
  }
  function pages(stage,measure){
    const width=stage.diagram?.length||stage.illustrationPrompt?470:876, rows=[];
    for(const [lineIndex,line] of stage.board.split('\n').entries()){
      let row='',current=null;
      for(const token of tokens(line)){
        const trial=row?row+' '+token:token,box=mathBox(global.SciMentraMath.parse(trial),26,measure);
        if(row && box.width>width){rows.push({...current,lineIndex});row=token;current=mathBox(global.SciMentraMath.parse(row),26,measure);}
        else {row=trial;current=box;}
      }
      if(current){if(current.width>width){const factor=width/current.width;if(factor<.65)throw Error('This formula needs a shorter teaching step.');current=mathBox(global.SciMentraMath.parse(row),26*factor,measure);}rows.push({...current,lineIndex});}
    }
    const result=[];let used=0,part=[];
    for(const row of rows){const h=row.ascent+row.descent+18;if(used+h>365 && part.length){result.push(part);part=[];used=0;}part.push({...row,baseline:110+used+row.ascent});used+=h;}
    if(part.length)result.push(part);return result.length?result:[[]];
  }
  function create(svg){
    const ink=svg.querySelector('[data-tm="ink"]'),pen=svg.querySelector('[data-tm="pen"]');
    const canvas=document.createElement('canvas'),context=canvas.getContext('2d');
    const H=global.SciMentraHandwriting;
    const handOptions=(size,color=colors.white)=>({height:Math.max(8,size*.75),slant:.04,spacing:.65,weight:.085,color});
    const canWrite=value=>H&&!H.unsupported(value).length;
    const measure=(value,size)=>{if(canWrite(value))return H.measure(value,handOptions(size));context.font=size+'px system-ui, sans-serif';return context.measureText(value).width;};
    let drawing=[],cancelled=0,group='';
    const add=item=>drawing.push({...item,group});
    function shape(item,parent){
      const s=item.trusted?item:global.SciMentraMentorContract.shape(item),color=colors[s.color]||colors.white;
      let node;
      if(s.kind==='label')node=el('text',{x:s.x,y:s.y+17,'font-size':18,fill:color},s.text);
      else if(s.kind==='path')node=el('path',{d:s.d});
      else if(s.kind==='line'||s.kind==='arrow'){
        node=el('g');node.appendChild(el('line',{x1:s.x1,y1:s.y1,x2:s.x2,y2:s.y2}));
        if(s.kind==='arrow'){const a=Math.atan2(s.y2-s.y1,s.x2-s.x1),r=10;node.appendChild(el('path',{d:'M'+(s.x2-r*Math.cos(a-.45))+' '+(s.y2-r*Math.sin(a-.45))+' L'+s.x2+' '+s.y2+' L'+(s.x2-r*Math.cos(a+.45))+' '+(s.y2-r*Math.sin(a+.45))}));}
      }else if(s.kind==='ellipse')node=el('ellipse',{cx:s.cx,cy:s.cy,rx:s.rx,ry:s.ry});
      else node=el('circle',{cx:s.cx,cy:s.cy,r:s.r});
      if(s.kind!=='label'){node.setAttribute('stroke',color);node.setAttribute('stroke-width','2.3');node.setAttribute('fill',s.kind==='dot'?color:s.shade?'#73c69d40':'none');node.setAttribute('stroke-linecap','round');node.setAttribute('stroke-linejoin','round');}
      parent.appendChild(node);return node;
    }
    function trace(node){
      let length=0;try{length=node.getTotalLength();}catch(_){}
      if(!Number.isFinite(length)||length<=0){add({node,weight:1});return;}
      add({node,path:node,length,weight:Math.max(1,length/18)});
    }
    function write(parent,value,x,y,size,color=colors.white){
      if(canWrite(value)){
        const opts=handOptions(size,color);
        for(const stroke of H.strokeLine(value,x,y-opts.height,opts)){
          const path=el('path',{d:stroke.d,fill:'none',stroke:color,'stroke-width':stroke.width,'stroke-linecap':'round','stroke-linejoin':'round'});
          parent.appendChild(path);trace(path);
        }
      }else{
        const text=el('text',{x,y,'font-size':size,fill:color,'xml:space':'preserve'},value);parent.appendChild(text);
        add({node:text,weight:Math.max(1,measure(value,size)/18)});
      }
    }
    function chalkAt(path,length){
      try{const point=path.getPointAtLength(length),p=svg.createSVGPoint();p.x=point.x;p.y=point.y;
        const at=p.matrixTransform(path.getCTM()).matrixTransform(pen.parentNode.getCTM().inverse());
        pen.setAttribute('transform','translate('+at.x+' '+at.y+')');pen.setAttribute('visibility','visible');
      }catch(_){}
    }
    function prepare(stage,page=0,image){
      cancelled++;drawing=[];group='image';ink.replaceChildren();pen.setAttribute('visibility','hidden');
      
      if(image && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(image)){
        const n=el('image',{x:540,y:126,width:365,height:280,href:image,preserveAspectRatio:'xMidYMid meet'});ink.appendChild(n);add({node:n,weight:3});
      } else if(stage.diagram?.length){
        const g=el('g',{transform:'translate(550 150) scale(.96)'});ink.appendChild(g);
        for(const [i,s] of stage.diagram.entries()){
          group='d:'+i;
          if(s.kind==='label'){const item=s.trusted?s:global.SciMentraMentorContract.shape(s);write(g,item.text,item.x,item.y+17,18,colors[item.color]||colors.white);continue;}
          const node=shape(s,g);
          if(s.kind==='dot'){add({node,weight:1});continue;}
          if(node.tagName.toLowerCase()==='g')for(const child of node.children)trace(child);else trace(node);
        }
      } else if(stage.illustrationPrompt){
        const note=el('text',{x:548,y:220,'font-size':17,fill:'#b9dbc6'},'Biology illustration');ink.appendChild(note);
        const note2=el('text',{x:548,y:250,'font-size':15,fill:'#b9dbc6'},'Use Generate illustration below.');ink.appendChild(note2);
      }
      const all=pages(stage,measure);
      for(const row of all[Math.min(page,all.length-1)]){
        group='l:'+row.lineIndex;
        const g=el('g',{transform:'translate(42 '+row.baseline+')',fill:colors.white});
        ink.appendChild(g);
        for(const item of row.items){
          if(item.type==='line'){const line=el('line',{x1:item.x,y1:item.y,x2:item.x2,y2:item.y2,stroke:colors.white,'stroke-width':1.7,'stroke-linecap':'round'});g.appendChild(line);trace(line);}
          else write(g,item.text,item.x,item.y,item.size);
        }
      }
      paint(0);return all.length;
    }
    function paintEntry(d,f){
      f=Math.min(1,Math.max(0,f));
      if(d.last!==f){
        d.node.setAttribute('opacity',f>0?1:0);
        if(d.path){d.path.style.strokeDasharray=String(d.length);d.path.style.strokeDashoffset=String(d.length*(1-f));if(d.path.getAttribute('fill')!=='none')d.path.style.fillOpacity=f>=1?'1':'0';}
        d.last=f;
      }
      if(d.path&&f>0&&f<1)chalkAt(d.path,d.length*f);
    }
    function paintSequence(items,progress){
      const total=items.reduce((n,d)=>n+d.weight,0);let used=0;
      for(const d of items){paintEntry(d,(progress*total-used)/d.weight);used+=d.weight;}
    }
    function paint(progress){
      pen.setAttribute('visibility','hidden');paintSequence(drawing,progress);
    }
    function paintTargets(completed,targets,progress){
      pen.setAttribute('visibility','hidden');
      const done=new Set(completed),active=new Set(targets);
      // Earlier actions remain visible and later actions remain hidden, including on rewind.
      for(const d of drawing)if(!active.has(d.group))paintEntry(d,done.has(d.group)?1:0);
      const ordered=targets.flatMap(id=>drawing.filter(d=>d.group===id));
      paintSequence(ordered,progress);
    }
    function animate(seconds){const ticket=++cancelled,start=performance.now();return new Promise(resolve=>{function tick(now){if(ticket!==cancelled){resolve(false);return;}const f=Math.min(1,(now-start)/(Math.max(1,seconds)*1000));paint(f);if(f<1)requestAnimationFrame(tick);else resolve(true);}requestAnimationFrame(tick);});}
    return {prepare,paint,paintTargets,animate,stop(){cancelled++;},clear(){cancelled++;drawing=[];ink.replaceChildren();pen.setAttribute('visibility','hidden');},finish(){cancelled++;paint(1);},measure,pages:stage=>pages(stage,measure).length};
  }
  global.SciMentraChalkBoard=Object.freeze({create,mathBox,tokens});
})(typeof window!=='undefined'?window:globalThis);
