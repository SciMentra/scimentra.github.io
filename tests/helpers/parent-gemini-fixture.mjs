export const geminiTestKey='AIza'+'test_parent_key_'.repeat(2);
export function voiceWav(){
  const bytes=new Uint8Array(244),v=new DataView(bytes.buffer),write=(at,text)=>{for(let i=0;i<text.length;i++)bytes[at+i]=text.charCodeAt(i);};
  write(0,'RIFF');v.setUint32(4,bytes.length-8,true);write(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint32(28,48000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);write(36,'data');v.setUint32(40,200,true);for(let i=44;i<bytes.length;i+=2)v.setInt16(i,200,true);return bytes;
}
export const geminiJSON=value=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:typeof value==='string'?value:JSON.stringify(value)}]}}]});
export const geminiTranscript=text=>Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'text',text}]}]});
export const geminiVoice=()=>Response.json({status:'completed',steps:[{type:'model_output',content:[{type:'audio',mime_type:'audio/wav',data:Buffer.from(voiceWav()).toString('base64')}]}]});
export function geminiFetcher(calls=[]){return async(url,init)=>{
  calls.push({url,init});const body=JSON.parse(init.body);
  if(body.response_format?.type==='audio')return geminiVoice();
  if(body.input?.some?.(p=>p.type==='audio'))return geminiTranscript('Why subtract five?');
  return geminiJSON({ok:true});
};}
