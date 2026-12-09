// Text extraction only. Do not execute PDF JavaScript, render annotations or follow links.
export function pageRange(first,last,total){
  if(!Number.isInteger(first)||!Number.isInteger(last)||first<1||last<first||last>total||last-first>=20)throw Error('Select a valid range of up to 20 PDF pages.');
  return Array.from({length:last-first+1},(_,i)=>first+i);
}
export function pageText(items){
  return items.map(item=>typeof item.str==='string'?item.str+(item.hasEOL?'\n':' '):'').join('').replace(/[ \t]+\n/g,'\n').trim();
}
export async function extractPages(document,first,last,progress=()=>{}){
  const pages=pageRange(first,last,document.numPages),parts=[],empty=[];
  let size=0;
  for(const number of pages){
    const page=await document.getPage(number);
    try{
      const text=pageText((await page.getTextContent()).items);
      if(!text)empty.push(number);
      const part='[PDF page '+number+']\n'+text;
      size+=part.length+2;
      if(size>30000)throw Error('Selected text exceeds 30,000 characters. Choose fewer pages for this subtopic.');
      parts.push(part);
    }finally{page.cleanup?.();}
    progress(number-first+1,pages.length);
  }
  if(empty.length)throw Error('No selectable text on PDF page(s) '+empty.join(', ')+'. Use a text-based PDF or paste verified text manually.');
  return parts.join('\n\n');
}
