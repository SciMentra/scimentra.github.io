// Provider responses are parsed here so connection tests and lessons use the same route.
const root = 'https://generativelanguage.googleapis.com/v1beta';
export const textModels = ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite'];
export class ProviderError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export function routes(env, preferred, connectionCheck = false) {
  const models = [...new Set([preferred?.model, env.GEMINI_MODEL, env.GEMINI_FALLBACK_MODEL, ...(String(env.GEMINI_EXTRA_MODELS || (textModels.includes(env.GEMINI_MODEL)?'gemini-3.5-flash-lite':'')).split(','))].filter(Boolean))];
  const choices = models.flatMap(model => [{model, api:'generateContent'}, ...(model.includes('flash-lite') ? [] : [{model,api:'interactions'}])]);
  // Probe each model once before retesting a model on another API.
  if (connectionCheck) choices.sort((a, b) => Number(a.api === 'interactions') - Number(b.api === 'interactions'));
  if (preferred && ['generateContent','interactions'].includes(preferred.api) && models.includes(preferred.model)) choices.unshift(preferred);
  return choices.filter((r,i,a) => a.findIndex(x=>x.model===r.model && x.api===r.api)===i).slice(0,6);
}
export function extractText(result, api) {
  if (api === 'generateContent') {
    const candidate = result.candidates?.[0];
    if (candidate?.finishReason && candidate.finishReason !== 'STOP') throw new ProviderError(502, 'Gemini did not complete the answer (' + (['MAX_TOKENS','SAFETY','RECITATION'].includes(candidate.finishReason) ? candidate.finishReason : 'incomplete') + ').');
    return (candidate?.content?.parts || []).filter(p=>!p.thought && typeof p.text==='string').map(p=>p.text).join('').trim();
  }
  if (result.status !== 'completed') throw new ProviderError(502, 'Gemini did not complete the answer.');
  return (result.steps || []).filter(s=>s.type==='model_output').flatMap(s=>s.content || []).filter(p=>p.type==='text').map(p=>p.text).join('').trim() || result.output_text || '';
}
export async function callRoute(env, fetcher, key, route, {input, system='', schema, maxOutputTokens=12000, connectionCheck=false,thinkingLevel:requestedThinking}, timeout=30000) {
  const headers={'Content-Type':'application/json','x-goog-api-key':key};
  const thinkingLevel=(connectionCheck||requestedThinking)&&textModels.includes(route.model)?(route.model==='gemini-3.8-flash'?requestedThinking||'low':'minimal'):null;
  let url, payload;
  if (route.api==='generateContent') {
    url=root+'/models/'+encodeURIComponent(route.model)+':generateContent';
    payload={contents:[{role:'user',parts:[{text:input}]}], ...(system?{systemInstruction:{parts:[{text:system}]}}:{}),generationConfig:{maxOutputTokens,...(thinkingLevel?{thinkingConfig:{thinkingLevel}}:{}),...(schema?{responseMimeType:'application/json',responseJsonSchema:schema}:{})}};
  } else {
    url=root+'/interactions'; headers['Api-Revision']=env.GEMINI_API_REVISION || '2026-05-20';
    payload={model:route.model,input,store:false,...(thinkingLevel?{generation_config:{thinking_level:thinkingLevel}}:{}),...(system?{system_instruction:system}:{}),...(schema?{response_format:{type:'text',mime_type:'application/json',schema}}:{})};
  }
  let response;
  try { response=await fetcher(url,{method:'POST',redirect:'manual',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(timeout)}); }
  catch (cause) { const timedOut=cause?.name==='TimeoutError'||cause?.name==='AbortError';const error=new ProviderError(503,timedOut?'The Gemini request exceeded its time limit.':'The Gemini connection could not be established.');error.timedOut=timedOut;throw error; }
  if (!response.ok) {
    await response.body?.cancel().catch(()=>{});
    if(response.status>=300&&response.status<400){const error=new ProviderError(502,'Gemini returned an unexpected redirect.');error.nonRetryable=true;throw error;}
    throw new ProviderError(response.status, 'Google HTTP '+response.status+' — '+({400:'check the model and request settings',401:'check the API key',402:'the project requires credits',403:'check project verification, permissions and API restrictions',404:'this model or API is unavailable',429:'the project quota or rate limit was reached',503:'the service is temporarily unavailable'}[response.status] || 'the request failed')+'.');
  }
  let data; try { data=await response.json(); } catch (_) { throw new ProviderError(502,'Google returned an unreadable answer.'); }
  const text=extractText(data,route.api);
  if (!text || text.length>180000) throw new ProviderError(502,'Google returned an empty or oversized answer.');
  return {text,route};
}
export async function generateText(env, fetcher, key, options, preferred, budget=60000) {
  const end=Date.now()+budget; let last;const attempts=[];
  const choices=routes(env,preferred,options.connectionCheck);
  const shortTimeout=options.connectionCheck?15000:20000;
  for (let i=0;i<choices.length && Date.now()<end;i++) {
    // A structured visual lesson is much larger than the short connection probe.
    // Long structured lessons need a meaningful per-attempt budget. Do not start
    // another large request with only a few seconds left.
    const remaining=end-Date.now();if(i>0&&options.schema&&remaining<20000)break;
    const routeTimeout=options.schema?90000:shortTimeout;
    try { return await callRoute(env,fetcher,key,choices[i],options,Math.min(routeTimeout,Math.max(1,end-Date.now()))); }
    catch(error) {
      last=error;
      if(error.nonRetryable)throw error;
      attempts.push(choices[i].model+' '+choices[i].api+': '+(error.timedOut?'timed out':error.status));
      // Credential, permission and quota errors need a teacher/project decision, never a model loop.
      if ([401,402,403,429].includes(error.status)) throw error;
      if (![400,404,408,500,502,503,504].includes(error.status)) throw error;
      // Retry a proven teacher route once after a quick transient failure, before
      // moving to models that this project has not yet successfully generated with.
      if(i===0 && !error.timedOut && preferred && choices[0].model===preferred.model && choices[0].api===preferred.api && [408,500,503,504].includes(error.status) && end-Date.now()>10000)choices.splice(1,0,{...choices[0]});
      if (i+1<choices.length && [408,500,503,504].includes(error.status)) await new Promise(resolve=>setTimeout(resolve,Math.min(1000,150*2**i)+Math.floor(Math.random()*100)));
    }
  }
  if(last && attempts.length>1)throw new ProviderError(last.status,'Gemini could not complete the answer ('+attempts.join('; ')+'). '+last.message);
  throw last || new ProviderError(503,'No Gemini generation route is configured.');
}

