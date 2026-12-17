// Match official printed QR scopes to book heading lines. Never execute or fetch a QR URL.
const norm=value=>String(value??'').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const strip=value=>String(value).trim().replace(/^(?:chapter\s+)?\d+(?:\.\d+)*(?:[.)\-:]\s*|\s+)/i,'').replace(/^(?:[-*•]\s+)/,'');
const identity=scope=>JSON.stringify(['className','board','subject','chapter','subtopic'].map(k=>String(scope[k]||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase()));
export function parseQR(raw){
 let url;try{url=new URL(raw);}catch(_){return [];}
 if(url.origin!=='https://scimentra.github.io'||!/^\/(?:scimentra-teacher-ai-tools\.html|scimentra-ai-foundation-tools\.html|scimentra-book-learning-support\.html|scimentra-interactive-quiz\.html|teacher-mentor-v2\/(?:index\.html)?)(?:\/)?$/.test(url.pathname))return [];
 const first=(keys,fallback='')=>keys.map(k=>url.searchParams.get(k)?.trim()).find(Boolean)||fallback;
 const scope={className:first(['class','className','c']),board:first(['board','b'],url.pathname.includes('ai-foundation-tools')?'AI Foundation':'IIT & NEET Foundation'),subject:first(['subject','sub','s'],url.pathname.includes('ai-foundation-tools')?'Artificial Intelligence':''),chapter:first(['displayChapter','chapter','ch'])};
 if(Object.values(scope).some(x=>!x))return [];
 const rawTopics=first(['subtopics','subtopic']).replace(/\\r\\n|\\n|\\r/g,'\n').replace(/\r\n?/g,'\n').replace(/<br\s*\/?>/gi,'\n').replace(/\s*(?:\||;|•|●|▪)\s*/g,'\n').replace(/,\s*(?=\d{1,2}[.)]\s+)/g,'\n');
 if(!rawTopics.trim())return [{...scope,subtopic:scope.chapter}];
 let items=rawTopics.split(/\n+/).map(x=>x.trim()).filter(Boolean);
 if(items.length===1&&items[0].includes(','))items=items[0].split(/\s*,\s*/);
 return items.map(x=>x.replace(/^(?:\d{1,2}[.)]\s*|[-*]\s+)/,'').trim()).filter(Boolean).map(subtopic=>({...scope,subtopic}));
}
export function collectScopes(links,book){
 const expected=['className','board','subject'].map(k=>String(book[k]||'').normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase());
 const unique=new Map();
 for(const link of links)for(const scope of parseQR(link)){
  if(['className','board','subject'].every((k,i)=>String(scope[k]).normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase()===expected[i]))unique.set(identity(scope),scope);
 }
 return [...unique.values()];
}
export function parsePreparedBook(data){
 const invalid=()=>{throw Error('The file does not contain a complete prepared textbook mapping.');};
 if(!data||data.version!==1||typeof data.title!=='string'||!data.title.trim()||data.title.length>200)invalid();
 const scope=Object.fromEntries([['className',80],['board',120],['subject',120]].map(([key,max])=>{
  const value=data.scope?.[key];
  if(typeof value!=='string'||!value.trim()||value.length>max)invalid();
  return [key,value.trim()];
 }));
 const {pageCount,firstTheoryPage,links,entries}=data;
 if(!Number.isInteger(pageCount)||pageCount<1||pageCount>600||!Number.isInteger(firstTheoryPage)||firstTheoryPage<1||firstTheoryPage>pageCount)invalid();
 if(!Array.isArray(links)||!links.length||links.length>500||!links.every(link=>typeof link==='string'&&link.length<=12000&&collectScopes([link],scope).length))invalid();
 const scopes=collectScopes(links,scope);
 if(!scopes.length||scopes.length>500||!Array.isArray(entries)||entries.length!==scopes.length)invalid();
 const byScope=new Map(scopes.map(value=>[identity(value),value])),rows=new Map();
 let total=0;
 for(const entry of entries){
  if(!entry||typeof entry.chapter!=='string'||typeof entry.subtopic!=='string'||typeof entry.text!=='string')invalid();
  const id=identity({...scope,chapter:entry.chapter,subtopic:entry.subtopic});
  const exact=byScope.get(id),text=entry.text.trim(),{first,last}=entry;
  if(!exact||exact.chapter.length>220||exact.subtopic.length>240||rows.has(id)||text.length<30||text.length>30000||!Number.isInteger(first)||!Number.isInteger(last)||first<firstTheoryPage||last<first||last>pageCount||last-first>=20)invalid();
  total+=text.length;
  if(total>2000000)invalid();
  rows.set(id,{scope:exact,text,first,last,reason:'Prepared from the textbook',verified:false,prepared:true});
 }
 return {scope,title:data.title.trim(),links,firstTheoryPage,rows:scopes.map(value=>rows.get(identity(value)))};
}
export function mapBook(pages,scopes,startPage=1){
 const lines=[];
 for(const page of pages){if(page.number<startPage)continue;for(const raw of page.text.split(/\n/)){const text=raw.trim();if(text)lines.push({page:page.number,text,heading:norm(strip(text)),rawHeading:norm(text)});}}
 const matches=new Map();
 for(const s of scopes){const key=norm(s.subtopic),hits=[];for(let i=0;i<lines.length;i++)if(key&&(lines[i].heading===key||lines[i].rawHeading===key))hits.push(i);matches.set(identity(s),hits);}
 const boundaries=new Set();
 for(const hits of matches.values())for(const i of hits)boundaries.add(i);
 for(const s of scopes){const chapter=norm(s.chapter.replace(/\s*[:(]\s*Assimilation\s*\d+.*$/i,''));for(let i=0;i<lines.length;i++)if(chapter&&(lines[i].heading===chapter||lines[i].rawHeading===chapter))boundaries.add(i);}
 // Stop at recognised exercise headings, so worksheets do not silently become theory.
 for(let i=0;i<lines.length;i++)if(/^(?:worksheet|worksheets|exercise|exercises|foundation concepts|foundation mains|foundation advance|foundation advanced|answer key)(?:\s+\d+)?$/i.test(lines[i].heading))boundaries.add(i);
 const sorted=[...boundaries].sort((a,b)=>a-b);
 return scopes.map(scope=>{
  const hits=matches.get(identity(scope))||[];
  if(hits.length!==1)return {scope,text:'',first:null,last:null,reason:hits.length?'Ambiguous heading on pages '+[...new Set(hits.map(i=>lines[i].page))].join(', '):'Heading not found',verified:false};
  const at=hits[0],end=sorted.find(i=>i>at)??lines.length;
  const section=lines.slice(at,end),first=section[0].page,last=section.at(-1).page,text=section.map(x=>x.text).join('\n');
  if(text.length<30||text.length>30000)return {scope,text:'',first,last,reason:'Section is too short or too long; select pages manually.',verified:false};
  return {scope,text,first,last,reason:'Suggested match — verify against PDF',verified:false};
 });
}
export function selectText(pages,first,last){
 if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last-first>=20)throw Error('Select up to 20 valid pages for one subtopic.');
 const selected=pages.filter(p=>p.number>=first&&p.number<=last);
 if(selected.length!==last-first+1||selected.some(p=>!p.text.trim()))throw Error('Missing selectable text in this range. Paste verified text instead.');
 const text=selected.map(p=>'[PDF page '+p.number+']\n'+p.text).join('\n\n');
 if(text.length>30000)throw Error('Select fewer pages or paste the relevant text only.');
 return text;
}
