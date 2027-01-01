// Parent-owned lesson preparation only. Gemini remains the voice/interaction provider.
import {ParentError} from './parent-connection.mjs';
export const GROQ_LESSON_MODEL='openai/gpt-oss-120b';
const fail=(status,message)=>{throw new ParentError(status,message);};
export function groqCredential(input){
  const apiKey=typeof input?.apiKey==='string'?input.apiKey.trim():'';
  if(!/^[A-Za-z0-9._~+/=-]{20,1600}$/.test(apiKey))fail(400,'Copy the complete Groq API key from GroqCloud, without quotes, spaces or line breaks.');
  return {provider:'groq',apiKey};
}
export async function groqText(c,system,data,fetcher,{maxTokens=4096,timeout=65000,format='json',reasoning='low'}={}){
  const payload={model:c.model||GROQ_LESSON_MODEL,messages:[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}],
    max_completion_tokens:Math.max(256,Math.min(8192,maxTokens)),temperature:.2,reasoning_effort:reasoning,include_reasoning:false,stream:false,
    ...(format==='json'?{response_format:{type:'json_object'}}:{})};
  let response;
  try{response=await fetcher('https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.apiKey},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout)});}
  catch(error){fail(error.name==='TimeoutError'||error.name==='AbortError'?504:503,'Groq lesson preparation could not finish. Retry to continue from the saved section.');}
  if(response.status>=300&&response.status<400){await response.body?.cancel().catch(()=>{});fail(502,'Groq returned an unexpected redirect. Retry preparation later.');}
  if(!response.ok){await response.body?.cancel().catch(()=>{});fail(response.status===413?429:response.status,'Groq could not prepare this section (HTTP '+response.status+'). '+([401,403].includes(response.status)?'Ask the parent to check their Groq key.':[413,429].includes(response.status)?'The parent’s Groq allowance or rate limit was reached. Completed sections are saved; retry when the allowance is available.':'Completed sections are saved. Please retry.'));}
  let value;
  try{const raw=await response.text();if(raw.length>200000)fail(502,'The Groq lesson response was too large.');value=JSON.parse(raw);}
  catch(error){if(error instanceof ParentError)throw error;fail(502,'Groq returned an incomplete response. Retry the saved preparation.');}
  // Never read or retain a provider's separate reasoning field.
  const choice=value.choices?.[0],text=choice?.message?.content;
  if(typeof text!=='string'||!text.trim())fail(502,'Groq returned no lesson content. Please retry.');
  if(choice.finish_reason==='length'){
    const error=new ParentError(502,'Groq could not finish this teaching section. Retry preparation.');
    error.formatReason='Return a complete, concise response within the output limit.';error.generatedText=text.slice(0,28000);throw error;
  }
  if(format==='text')return text.trim();
  try{return JSON.parse(text.trim().replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,''));}
  catch(_){const error=new ParentError(502,'Groq returned an incomplete lesson format. Retry preparation.');error.formatReason='Return one complete JSON object matching the requested teaching structure.';error.generatedText=text.slice(0,28000);throw error;}
}
