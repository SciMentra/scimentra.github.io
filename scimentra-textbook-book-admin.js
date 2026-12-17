/* Whole-book admin only; source PDFs are not sent to the server. */
(function(){
'use strict';
const q=id=>document.getElementById('bk-'+id),G=window.SciMentraGeminiConnection;
if(!q('read'))return;
const fields=['className','board','subject'];
const scope=()=>Object.fromEntries(fields.map(k=>[k,q(k).value.trim()]));
const signature=()=>JSON.stringify(scope());
let pages=[],links=[],rows=[],mapper=null,stored=null,storedScope='',busy=false,cancelRead=null,mappedScope='',mappedInputs='';
const report=message=>q('status').textContent=message;
const published=message=>q('published').textContent=message;
function inputs(){return JSON.stringify([scope(),q('links').value,q('first').value]);}
function buttons(){
 const mapped=mappedScope===signature()&&mappedInputs===inputs(),reviewed=rows.length>0&&rows.every(row=>(row.verified||row.prepared)&&row.text.trim().length>=30&&row.text.length<=30000);
 q('prepared').disabled=busy;q('read').disabled=busy;q('cancel').disabled=!cancelRead;q('map').disabled=busy||!pages.length;q('load').disabled=busy;
 q('save').disabled=busy||!mapped||!reviewed||!q('title').value.trim()||!q('confirm').checked;
 q('approve').disabled=busy||!stored?.draft||storedScope!==signature()||!q('confirm').checked;
 q('withdraw').disabled=busy||!stored?.approved||storedScope!==signature();
}
function describe(data){
 stored=data;storedScope=signature();
 published('Draft: '+(data.draft?data.draft.title+' ('+data.draft.count+' subtopics)':'none')+' · Approved: '+(data.approved?data.approved.title+' ('+data.approved.count+' subtopics)':'none'));
}
function scopeValid(){return fields.every(k=>scope()[k]);}
function clearMap(){rows=[];mappedScope='';mappedInputs='';q('rows').replaceChildren();q('coverage').textContent='';q('confirm').checked=false;}
function readBook(bytes,scanQR,progress){
 return new Promise((resolve,reject)=>{
  const frame=document.createElement('iframe'),id=crypto.randomUUID();frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.src='scimentra-textbook-pdf-frame.html?v=2';
  let sent=false,finished=false;
  const timer=setTimeout(()=>finish(Error('Reading timed out. Disable QR image scanning and try again.')),900000);
  function finish(error,result){if(finished)return;finished=true;clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();cancelRead=null;error?reject(error):resolve(result);}
  cancelRead=()=>finish(Error('Reading cancelled.'));buttons();
  function receive(event){
   if(event.source!==frame.contentWindow||event.origin!=='null')return;const data=event.data;
   if(data?.type==='scimentra-pdf-ready'&&!sent){sent=true;frame.contentWindow.postMessage({type:'scimentra-pdf-extract',id,bytes,wholeBook:true,scanQR},'*',[bytes]);return;}
   if(data?.type!=='scimentra-pdf-result'||data.id!==id)return;
   if(typeof data.error==='string'){finish(Error(data.error));return;}
   if(Number.isInteger(data.progress)&&Number.isInteger(data.total)){progress(data.progress,data.total);return;}
   if(Array.isArray(data.bookPages)&&data.bookPages.length<=600&&data.bookPages.every((p,i)=>p.number===i+1&&typeof p.text==='string')&&Array.isArray(data.links)&&data.links.length<=500){finish(null,data);return;}
   finish(Error('Invalid whole-book result.'));
  }
  window.addEventListener('message',receive);document.body.appendChild(frame);
 });
}
q('read').onclick=async()=>{
 if(busy)return;const file=q('file').files[0];
 if(!file||!/\.pdf$/i.test(file.name)||file.size>100*1024*1024){report('Choose a PDF of up to 100 MB.');return;}
 if(!scopeValid()){report('Enter class, board and subject exactly as used by the QR codes.');return;}
 if(rows.length&&!window.confirm('Replace the current unsaved mapping? Approved references are not changed.'))return;
 clearMap();pages=[];links=[];busy=true;buttons();report('Reading textbook on this device…');
 try{
  mapper=await import('./scimentra-textbook-book-map.mjs?v=3');
  const result=await readBook(await file.arrayBuffer(),q('scan').checked,(done,total)=>report('Reading PDF page '+done+' of '+total+'…'));
  pages=result.bookPages;links=result.links;
  if(!q('title').value.trim())q('title').value=file.name.replace(/\.pdf$/i,'').slice(0,200);
  const empty=pages.filter(p=>!p.text.trim()).length;
  report('Read '+pages.length+' pages. Found '+links.length+' QR URLs. '+(empty?empty+' pages have no selectable text. ':'')+(result.qrScanAvailable?'QR image scan supported; '+result.scanFailures+' scan errors. ':'QR image scan unavailable or disabled. ')+'Set first theory page and match syllabus. Add missing QR links if needed.');
 }catch(error){report(error.message);}
 finally{busy=false;buttons();}
};
q('cancel').onclick=()=>cancelRead?.();
q('prepared').onchange=async event=>{
 const input=event.currentTarget,file=input.files[0];input.value='';
 if(!file||busy)return;
 busy=true;buttons();
 try{
  if(file.size>10*1024*1024)throw Error('Choose a prepared textbook JSON file of up to 10 MB.');
  mapper=await import('./scimentra-textbook-book-map.mjs?v=3');
  const book=mapper.parsePreparedBook(JSON.parse(await file.text()));
  if(rows.length&&!window.confirm('Replace the unsaved matches with the prepared book?'))return;
  clearMap();pages=[];links=[];q('file').value='';
  for(const key of fields)q(key).value=book.scope[key];
  q('title').value=book.title;q('links').value=book.links.join('\n');q('first').value=book.firstTheoryPage;
  rows=book.rows;mappedScope=signature();mappedInputs=inputs();
  stored=null;storedScope='';published('');
  render();report('Loaded '+rows.length+' prepared matches. Review the book and use the confirmation below to save the draft.');
 }catch(error){report('Could not import prepared matches. '+error.message);}
 finally{busy=false;buttons();}
};
function render(){
 q('rows').replaceChildren();
 for(const row of rows){
  const card=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('p'),range=document.createElement('div'),first=document.createElement('input'),last=document.createElement('input'),use=document.createElement('button'),textarea=document.createElement('textarea'),label=document.createElement('label'),check=document.createElement('input');
  card.style.cssText='border:1px solid #bfd2c5;border-radius:8px;padding:12px;margin:8px 0';
  summary.textContent=row.scope.chapter+' · '+row.scope.subtopic;card.append(summary);note.textContent=row.reason+(row.first?' · PDF pages '+row.first+'–'+row.last:'');card.append(note);
  range.className='row';first.type=last.type='number';first.min=last.min='1';first.max=last.max=String(pages.length);first.value=row.first||'';last.value=row.last||'';first.style.width=last.style.width='90px';first.setAttribute('aria-label','First PDF page');last.setAttribute('aria-label','Last PDF page');use.type='button';use.textContent='Use page range';range.append(first,last,use);if(pages.length)card.append(range);
  textarea.rows=8;textarea.maxLength=30000;textarea.value=row.text;textarea.setAttribute('aria-label','Reviewed reference for '+row.scope.subtopic);card.append(textarea);
  check.type='checkbox';check.checked=row.verified;label.append(check,document.createTextNode(' Reviewed against PDF; exact QR subtopic and theory are correct'));card.append(label);
  function changed(){row.prepared=false;row.verified=false;check.checked=false;q('confirm').checked=false;coverage();buttons();}
  textarea.oninput=()=>{row.text=textarea.value;changed();};
  first.oninput=last.oninput=()=>{row.first=Number(first.value)||null;row.last=Number(last.value)||null;changed();};
  use.onclick=()=>{try{row.first=Number(first.value);row.last=Number(last.value);row.text=mapper.selectText(pages,row.first,row.last);textarea.value=row.text;note.textContent='Selected pages — remove unrelated sections and review.';changed();}catch(error){note.textContent=error.message;}};
  check.onchange=()=>{row.verified=check.checked&&row.text.trim().length>=30&&row.text.length<=30000;check.checked=row.verified;q('confirm').checked=false;coverage();buttons();};
  if(!row.text)card.open=true;
  q('rows').append(card);
 }
 coverage();
}
function coverage(){const n=rows.filter(x=>x.verified).length,m=rows.filter(x=>x.text.trim().length>=30).length;const prepared=rows.filter(row=>row.prepared&&!row.verified).length;q('coverage').textContent=rows.length+' QR subtopics found · '+m+' with text · '+n+' individually verified'+(prepared?' · '+prepared+' prepared for whole-book confirmation':'')+'. Check the count against the complete book syllabus.';}
q('map').onclick=()=>{
 if(busy||!mapper||!scopeValid()||!pages.length)return;
 const first=Number(q('first').value);
 if(!Number.isInteger(first)||first<1||first>pages.length){report('Enter the first valid theory PDF page.');return;}
 if(rows.length&&!window.confirm('Rebuild suggested mappings and discard unsaved edits?'))return;
 const scopes=mapper.collectScopes([...links,...q('links').value.split(/\s+/).filter(Boolean)],scope());
 if(!scopes.length){report('No matching QR syllabus found. Paste all original chapter QR links and check exact class, board and subject labels.');return;}
 if(scopes.length>500){report('More than 500 QR subtopics. Split the reference into a smaller book edition.');return;}
 clearMap();rows=mapper.mapBook(pages,scopes,first);mappedScope=signature();mappedInputs=inputs();render();report('Review the suggested matches and fill unresolved entries using the PDF page range or verified text.');buttons();
};
async function call(action,extra={}){
 if(busy||!scopeValid()){report('Enter class, board and subject.');return;}
 const target=signature();busy=true;buttons();
 try{const data=await G.call('/admin/textbook-book',{scope:scope(),action,...extra},{adminPreview:true});if(target!==signature()){stored=null;report('Book scope changed; check the selected book again.');return;}describe(data);q('confirm').checked=false;report(action==='draft'?'Book draft saved. Confirm and approve it to activate.':action==='approve'?'Book approved for all teacher and student AI tools.':action==='withdraw'?'Whole-book reference withdrawn.':'Stored book status loaded.');}
 catch(error){report(error.message);stored=null;}
 finally{busy=false;buttons();}
}
q('load').onclick=()=>call('get');
q('save').onclick=()=>{
 if(q('save').disabled)return;
 const title=q('title').value.trim();
 const entries=rows.map(row=>({scope:row.scope,verified:row.verified||row.prepared===true,text:row.text,title:(title+' | '+(row.first?'PDF pages '+row.first+'–'+row.last:'Reviewed subtopic')).slice(0,200)}));
 if(entries.reduce((n,e)=>n+e.text.length,0)>2000000){report('Mapped text exceeds 2 million characters. Remove duplicated/unrelated text.');return;}
 if(!window.confirm('Save all '+entries.length+' reviewed references as one draft? The currently approved book will remain active.'))return;
 call('draft',{title,entries});
};
q('approve').onclick=()=>{if(!q('approve').disabled&&window.confirm('Approve '+stored.draft.count+' subtopics and replace the previous whole-book reference?'))call('approve',{confirm:true,revision:stored.draft.revision});};
q('withdraw').onclick=()=>{if(!q('withdraw').disabled&&window.confirm('Withdraw this book from future lesson generation?'))call('withdraw',{confirm:true});};
for(const k of [...fields,'links','first','title'])q(k).addEventListener('input',()=>{q('confirm').checked=false;if(fields.includes(k)){stored=null;published('');}buttons();});
q('confirm').onchange=buttons;buttons();
})();
