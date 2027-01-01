// Parent-owned lesson preparation only. Gemini remains the voice/interaction provider.
import {ParentError} from './parent-connection.mjs';
export const GROQ_LESSON_MODEL='openai/gpt-oss-120b';
const fail=(status,message)=>{throw new ParentError(status,message);};
const positive=value=>{const n=Number(value);return Number.isFinite(n)&&n>=0?n:null;};
function resetSeconds(value){
  if(typeof value!=='string'||value.length>80)return null;
  if(/^\d+(?:\.\d+)?$/.test(value))return Number(value);
  let total=0,end=0;const pattern=/(\d+(?:\.\d+)?)(ms|s|m|h|d)/g;let match;
  while((match=pattern.exec(value))){if(match.index!==end)return null;total+=Number(match[1])*({ms:.001,s:1,m:60,h:3600,d:86400}[match[2]]);end=pattern.lastIndex;}
  return end===value.length&&end?total:null;
}
export function groqRateLimits(response){
  const h=response.headers;
  return {remainingTokens:h.has('x-ratelimit-remaining-tokens')?positive(h.get('x-ratelimit-remaining-tokens')):null,
    remainingRequests:h.has('x-ratelimit-remaining-requests')?positive(h.get('x-ratelimit-remaining-requests')):null,
    resetTokensSeconds:resetSeconds(h.get('x-ratelimit-reset-tokens')),
    resetRequestsSeconds:resetSeconds(h.get('x-ratelimit-reset-requests'))};
}
export function groqErrorDetails(error){
  if(!(error instanceof ParentError)||error.provider!=='groq')return {};
  return {provider:'groq',limitType:error.limitType||'unknown',retryable:error.retryable===true,
    ...(Number.isInteger(error.retryAfterSeconds)&&error.retryAfterSeconds>0&&error.retryAfterSeconds<=86400?{retryAfterSeconds:error.retryAfterSeconds}:{}),
    ...(error.requestTooLarge===true?{requestTooLarge:true}:{})};
}
async function rateError(response){
  // Read only bounded diagnostic text to classify the limit. Never return or
  // log the provider's message, organization id, prompt, or supplied key.
  let message='';try{const raw=await response.text();if(raw.length<=16384){const value=JSON.parse(raw);if(typeof value.error?.message==='string')message=value.error.message;}}catch(_){}
  let kind=/\bTPD\b|tokens per day/i.test(message)?'daily_tokens':/\bRPD\b|requests per day/i.test(message)?'daily_requests':/\bTPM\b|tokens per minute/i.test(message)?'minute_tokens':/\bRPM\b|requests per minute/i.test(message)?'minute_requests':'unknown';
  const limit=Number(/\bLimit\s*[:=]?\s*([\d,]+)/i.exec(message)?.[1]?.replaceAll(',','')),
    requested=Number(/\bRequested\s*[:=]?\s*([\d,]+)/i.exec(message)?.[1]?.replaceAll(',',''));
  const tooLarge=response.status===413||/request (?:is )?too large|reduce (?:the )?size|reduce.*(?:input tokens|message size|request size)/i.test(message)||kind==='minute_tokens'&&limit>0&&requested>limit;
  const limits=groqRateLimits(response);if(kind==='unknown'&&limits.remainingRequests===0)kind='daily_requests';
  const daily=kind.startsWith('daily_');
  const seconds=resetSeconds(response.headers.get('retry-after'))??(daily?limits.resetRequestsSeconds:limits.resetTokensSeconds)??60;
  const retryAfterSeconds=Math.max(1,Math.min(86400,Math.ceil(seconds)+1));
  const text=tooLarge?'Groq rejected a preparation request because it is too large for the account limit. This can happen on first use; it does not mean the daily allowance was used up. Completed sections are saved.':daily?'Groq reports a daily limit on this Groq account. Completed lesson sections are saved. Check the account limits before resuming.':'Groq needs a short pause before the next preparation section. This is a rate limit and does not establish that the daily allowance was used up. Completed sections are saved.';
  return Object.assign(new ParentError(response.status,text),{provider:'groq',limitType:tooLarge?'request_size':kind,requestTooLarge:tooLarge,retryable:!tooLarge&&!daily&&retryAfterSeconds<=120,retryAfterSeconds});
}
export function groqCredential(input){
  const apiKey=typeof input?.apiKey==='string'?input.apiKey.trim():'';
  if(!/^[A-Za-z0-9._~+/=-]{20,1600}$/.test(apiKey))fail(400,'Copy the complete Groq API key from GroqCloud, without quotes, spaces or line breaks.');
  return {provider:'groq',apiKey};
}
export async function groqText(c,system,data,fetcher,{maxTokens=4096,timeout=65000,format='json',reasoning='low',onLimits}={}){
  const messages=[{role:'system',content:system},{role:'user',content:JSON.stringify(data)}];
  // Reserve headroom below the public 8K TPM allowance. This is a conservative
  // estimate, not a tokenizer or a replacement for the account's actual limits.
  const promptEstimate=Math.ceil(new TextEncoder().encode(JSON.stringify(messages)).length/3)+200;
  const outputBudget=Math.min(maxTokens,7000-promptEstimate);
  if(outputBudget<Math.min(1024,maxTokens))throw Object.assign(new ParentError(413,'This preparation section needs to be divided into smaller requests. Your Groq allowance has not been checked or spent by this request.'),{provider:'groq',limitType:'request_size',requestTooLarge:true,retryable:false});
  const payload={model:c.model||GROQ_LESSON_MODEL,messages,
    max_completion_tokens:Math.max(256,Math.min(4096,outputBudget)),temperature:.2,reasoning_effort:reasoning,include_reasoning:false,stream:false,
    ...(format==='json'?{response_format:{type:'json_object'}}:{})};
  let response;
  try{response=await fetcher('https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/json',Authorization:'Bearer '+c.apiKey},body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout)});}
  catch(error){fail(error.name==='TimeoutError'||error.name==='AbortError'?504:503,'Groq lesson preparation could not finish. Retry to continue from the saved section.');}
  if(response.status>=300&&response.status<400){await response.body?.cancel().catch(()=>{});fail(502,'Groq returned an unexpected redirect. Retry preparation later.');}
  if(response.status===413||response.status===429){const error=await rateError(response);if(error.retryable)await onLimits?.({...groqRateLimits(response),retryAfterSeconds:error.retryAfterSeconds});throw error;}
  if(!response.ok){await response.body?.cancel().catch(()=>{});fail(response.status,'Groq could not prepare this section (HTTP '+response.status+'). '+([401,403].includes(response.status)?'Ask the parent to check their Groq key.':'Completed sections are saved. Please retry.'));}
  await onLimits?.(groqRateLimits(response));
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
