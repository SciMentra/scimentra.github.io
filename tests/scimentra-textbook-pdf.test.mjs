import test from 'node:test';
import assert from 'node:assert/strict';
import {pageRange,pageText,extractPages} from '../scimentra-textbook-pdf-core.mjs';
test('PDF page bounds are enforced',()=>{
 assert.deepEqual(pageRange(2,4,6),[2,3,4]);
 for(const args of [[0,1,6],[4,2,6],[1,7,6],[1,21,25],[1.5,2,6]])assert.throws(()=>pageRange(...args));
});
test('extraction retains page labels, text and line endings',async()=>{
 let cleaned=0;const doc={numPages:5,getPage:async n=>({getTextContent:async()=>({items:[{str:'Page '+n,hasEOL:true},{str:'a² + 2ab + b²'}]}),cleanup:()=>cleaned++})};
 assert.equal(await extractPages(doc,2,3),'[PDF page 2]\nPage 2\na² + 2ab + b²\n\n[PDF page 3]\nPage 3\na² + 2ab + b²');
 assert.equal(cleaned,2);assert.equal(pageText([{str:'abc'},{str:'def',hasEOL:true},{str:'x'}]),'abc def\nx');
});
test('empty pages and oversized extracts are rejected',async()=>{
 const doc=text=>({numPages:1,getPage:async()=>({getTextContent:async()=>({items:[{str:text}]}),cleanup(){}})});
 await assert.rejects(extractPages(doc(''),1,1),/No selectable text/);
 await assert.rejects(extractPages(doc('a'.repeat(30001)),1,1),/30,000/);
});
