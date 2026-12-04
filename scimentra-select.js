/* Custom accessible dropdowns; native selects remain only as hidden form values. */
(function(global){
  'use strict';
  const controls=new Map();let nextId=0;
  function enhance(root=document){
    for(const select of root.querySelectorAll('select')){
      if(controls.has(select))continue;
      const label=select.getAttribute('aria-label') || (select.labels?.[0]?Array.from(select.labels[0].childNodes).filter(n=>n.nodeType===3).map(n=>n.textContent).join(' ').trim():'') || 'Select an option';
      const wrapper=document.createElement('span');wrapper.className='sm-picker';
      const trigger=document.createElement('button');trigger.type='button';trigger.className='sm-trigger';trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-label',label);trigger.setAttribute('aria-expanded','false');
      const value=document.createElement('span'),chevron=document.createElement('span');chevron.className='sm-chevron';chevron.setAttribute('aria-hidden','true');chevron.textContent='⌄';trigger.append(value,chevron);
      const menu=document.createElement('span');menu.className='sm-menu';menu.id='sm-options-'+(++nextId);menu.setAttribute('role','listbox');menu.setAttribute('aria-label',label);menu.hidden=true;trigger.setAttribute('aria-controls',menu.id);
      wrapper.append(trigger,menu);select.after(wrapper);select.hidden=true;select.tabIndex=-1;select.classList.add('sm-native');
      let options=[];
      function sync(){
        value.textContent=select.selectedOptions[0]?.textContent || 'Select an option';trigger.disabled=select.disabled;trigger.setAttribute('aria-valuetext',value.textContent);
        const entries=Array.from(select.options);
        if(options.length!==entries.length){menu.replaceChildren();options=entries.map(option=>{const b=document.createElement('button');b.type='button';b.className='sm-option';b.setAttribute('role','option');b.value=option.value;b.textContent=option.textContent;b.onclick=()=>{select.value=b.value;trigger.removeAttribute('aria-invalid');sync();close();trigger.focus();select.dispatchEvent(new Event('change',{bubbles:true}));};menu.appendChild(b);return b;});}
        options.forEach((b,i)=>{b.disabled=entries[i].disabled;b.setAttribute('aria-selected',String(entries[i].value===select.value));});
      }
      function position(){if(menu.hidden)return;const r=trigger.getBoundingClientRect(),below=global.innerHeight-r.bottom-12,above=r.top-12,height=Math.min(280,Math.max(below,above));menu.style.width=Math.min(r.width,global.innerWidth-20)+'px';menu.style.left=Math.max(10,Math.min(r.left,global.innerWidth-r.width-10))+'px';menu.style.maxHeight=height+'px';menu.style.top=(below>=Math.min(200,above)?r.bottom+5:Math.max(10,r.top-Math.min(menu.scrollHeight,height)-5))+'px';}
      function close(){menu.hidden=true;trigger.setAttribute('aria-expanded','false');}
      function show(){for(const c of controls.values())c.close();sync();menu.hidden=false;trigger.setAttribute('aria-expanded','true');position();(options.find(b=>b.value===select.value&&!b.disabled)||options.find(b=>!b.disabled))?.focus();}
      trigger.onclick=()=>menu.hidden?show():close();
      trigger.onkeydown=e=>{if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();show();}};
      menu.onkeydown=e=>{const enabled=options.filter(b=>!b.disabled),at=enabled.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();e.stopPropagation();close();trigger.focus();}else if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();const i=e.key==='Home'?0:e.key==='End'?enabled.length-1:(at+(e.key==='ArrowDown'?1:-1)+enabled.length)%enabled.length;enabled[i]?.focus();}else if(e.key==='Tab')close();};
      const invalid=e=>{e.preventDefault();trigger.setAttribute('aria-invalid','true');trigger.focus();show();};
      const reset=()=>setTimeout(sync,0);
      select.addEventListener('change',sync);select.addEventListener('invalid',invalid);select.form?.addEventListener('reset',reset);
      controls.set(select,{wrapper,close,sync,position,dispose(){select.removeEventListener('change',sync);select.removeEventListener('invalid',invalid);select.form?.removeEventListener('reset',reset);controls.delete(select);}});sync();
    }
  }
  function sync(root=document){for(const [s,c] of controls)if(root.contains(s))c.sync();}
  function closeAll(){for(const c of controls.values())c.close();}
  function dispose(root){for(const [s,c] of Array.from(controls))if(root.contains(s))c.dispose();}
  if(typeof document!=='undefined'){
    const style=document.createElement('style');style.textContent='.sm-native{display:none!important}.sm-picker{display:inline-block;position:relative;min-width:150px;max-width:100%;vertical-align:middle}.sm-picker .sm-trigger{display:flex;align-items:center;justify-content:space-between;gap:18px;width:100%;min-height:46px;border:1px solid #acc6b6;border-radius:11px;background:#fff;color:#174e3a;padding:11px 14px;font:600 15px system-ui;text-align:left;cursor:pointer}.sm-trigger[aria-expanded=true]{border-color:#216b4c;box-shadow:0 0 0 3px #216b4c18}.sm-trigger[aria-invalid=true]{border-color:#b33}.sm-trigger:focus-visible,.sm-option:focus-visible{outline:3px solid #d5aa48;outline-offset:2px}.sm-chevron{font-size:20px;line-height:1;color:#216b4c}.sm-menu{position:fixed;z-index:100010;display:block;overflow:auto;overscroll-behavior:contain;padding:6px;background:#fff;border:1px solid #b9cfc1;border-radius:12px;box-shadow:0 14px 35px #10352630;box-sizing:border-box}.sm-menu[hidden]{display:none!important}.sm-menu .sm-option{display:block;width:100%;border:0;border-radius:8px;background:#fff;color:#174e3a;padding:12px;text-align:left;font:500 15px system-ui;cursor:pointer;min-height:46px;box-sizing:border-box}.sm-option:hover,.sm-option[aria-selected=true]{background:#e1f0e6}.sm-option:disabled{opacity:.45}.sm-menu button:focus{background:#edf5ef}.sm-trigger:disabled{opacity:.5;cursor:default}';document.head.appendChild(style);
    document.addEventListener('pointerdown',e=>{for(const c of controls.values())if(!c.wrapper.contains(e.target))c.close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape')closeAll();});
    global.addEventListener('resize',()=>{for(const c of controls.values())c.position();});
    global.addEventListener('scroll',()=>{for(const c of controls.values())c.position();},true);
  }
  global.SciMentraSelect=Object.freeze({enhance,sync,dispose,closeAll});
})(typeof window!=='undefined'?window:globalThis);
