// One voice engine/profile for saved classes and live clarification.
export const VOICE_REVISION=3;
export const VOICE_NAME='Charon';
export function voiceProfile(env={}){return {revision:VOICE_REVISION,engine:'gemini-live',voice:VOICE_NAME,model:env.GEMINI_LIVE_MODEL||'gemini-3.8-live',pace:'unhurried-classroom',targetWpm:130};}
export function speechConfig(language='English'){return {languageCode:language==='Telugu'?'te-IN':'en-IN',voiceConfig:{prebuiltVoiceConfig:{voiceName:VOICE_NAME}}};}
export class TeacherVoiceError extends Error{constructor(status,message){super(message);this.status=status;}}
const failed=(status,message)=>{throw new TeacherVoiceError(status,message);};
const decode=value=>{const text=atob(value),out=new Uint8Array(text.length);for(let i=0;i<text.length;i++)out[i]=text.charCodeAt(i);return out;};

// Waveform-similarity overlap/add: change duration while retaining vocal pitch.
// Search near the expected analysis position, then crossfade matching waveforms.
export function stretchPCM(pcm,rate,tempo){
  if(!Number.isFinite(tempo)||tempo<.7||tempo>1)throw Error('Unsupported teaching tempo.');
  if(tempo===1)return pcm.slice();
  const view=new DataView(pcm.buffer,pcm.byteOffset,pcm.byteLength),n=pcm.length/2;
  const input=new Float32Array(n);for(let i=0;i<n;i++)input[i]=view.getInt16(i*2,true)/32768;
  const length=Math.round(n/tempo),out=new Float32Array(length),hop=Math.max(32,Math.round(rate*.02)),window=hop*2,search=Math.round(rate*.008);
  if(n<window)return pcm.slice();
  out.set(input.subarray(0,Math.min(window,length)));
  const score=(at,candidate)=>{let dot=0,a=0,b=0;for(let i=0;i<hop&&at+i<length;i+=4){const x=out[at+i],y=input[candidate+i]||0;dot+=x*y;a+=x*x;b+=y*y;}return a*b<1e-12?-2:dot/Math.sqrt(a*b);};
  for(let at=hop;at<length;at+=hop){
    const expected=Math.min(n-window,Math.max(0,Math.round(at*tempo))),low=Math.max(0,expected-search),high=Math.min(n-window,expected+search);let best=expected,bestScore=score(at,best);
    for(let candidate=low;candidate<=high;candidate+=8){const value=score(at,candidate);if(value>bestScore){best=candidate;bestScore=value;}}
    const coarse=best;for(let candidate=Math.max(low,coarse-7);candidate<=Math.min(high,coarse+7);candidate++){const value=score(at,candidate);if(value>bestScore){best=candidate;bestScore=value;}}
    for(let i=0;i<window&&at+i<length;i++){const value=input[Math.min(n-1,best+i)];if(i<hop){const mix=i/hop;out[at+i]=out[at+i]*(1-mix)+value*mix;}else out[at+i]=value;}
  }
  const bytes=new Uint8Array(length*2),result=new DataView(bytes.buffer);for(let i=0;i<length;i++)result.setInt16(i*2,Math.max(-32768,Math.min(32767,Math.round(out[i]*32768))),true);return bytes;
}

export function classroomPCM(pcm,rate,wordCount){
  const wpm=wordCount/(pcm.length/(2*rate))*60;
  if(wpm>400)failed(502,'The teacher narration was incomplete or too fast. Retry this section.');
  let tempo=Math.min(1,130/Math.max(1,wpm));
  while(tempo<.7){pcm=stretchPCM(pcm,rate,.7);tempo/=.7;}
  return tempo<1?stretchPCM(pcm,rate,tempo):pcm;
}

export async function captureNarration(env,apiKey,text,{fetcher=fetch,signal,quotaError,connectTimeoutMs=20000}={}){
  const profile=voiceProfile(env),setup={model:'models/'+profile.model,outputAudioTranscription:{},generationConfig:{responseModalities:['AUDIO'],speechConfig:speechConfig(env.voiceLanguage)},systemInstruction:{parts:[{text:'You are the same warm male classroom teacher used for spoken clarification. Read the supplied NARRATE text faithfully and completely in '+(env.voiceLanguage||'English')+'. Use natural Indian English pronunciation for English narration. Speak at a normal, unhurried classroom pace, approximately 115 to 130 words per minute. Give students time to follow each equation and worked step; pause naturally after sentences. Keep the natural voice, not a robotic or exaggerated performance. Never add an introduction, summary, new example or question. Do not say NARRATE. Read mathematics in natural spoken form. No tools or board commands; the prepared board is synchronized separately.'}]}};
  if(env.studentVideoVoice)setup.systemInstruction.parts[0].text='You are a warm male Indian school teacher. Read the supplied NARRATE text faithfully and completely in clear Indian English, at a normal classroom pace of approximately 120 to 135 words per minute. Every supplied board line and heading must be read, including formulae, units, numbers and diagram labels. Pause naturally between the short written steps so the student can follow. Use natural mathematical pronunciation and a natural Indian accent. Keep the same calm voice for lesson narration and explanations. Never skip words, rush, add new content, give a self-check answer, or announce NARRATE. The app synchronizes the board separately.';
  if(signal?.aborted)throw signal.reason;
  const now=Date.now();
  const auth=await fetcher('https://generativelanguage.googleapis.com/v1beta/auth_tokens',{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':apiKey},body:JSON.stringify({uses:1,expireTime:new Date(now+5*60000).toISOString(),newSessionExpireTime:new Date(now+60000).toISOString(),bidiGenerateContentSetup:setup}),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
  if(!auth.ok){if(auth.status===429&&quotaError)throw await quotaError(auth);await auth.body?.cancel().catch(()=>{});failed(auth.status===429?429:auth.status>=500?503:auth.status,'The teacher voice could not connect to your Gemini project (Google HTTP '+auth.status+').');}
  let token=(await auth.json()).name;if(typeof token!=='string'||!token.startsWith('auth_tokens/')||token.length>4096)failed(502,'The teacher voice returned an invalid session.');
  // The handshake deadline must end with the upgrade. An AbortSignal.timeout
  // left attached to fetch also closes an already connected WebSocket.
  const handshake=new AbortController(),cancelHandshake=()=>handshake.abort(signal.reason),deadline=setTimeout(()=>handshake.abort(new DOMException('Voice connection timed out','TimeoutError')),connectTimeoutMs);
  signal?.addEventListener('abort',cancelHandshake,{once:true});if(signal?.aborted)cancelHandshake();let response;
  try{response=await fetcher('https://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token='+encodeURIComponent(token),{headers:{Upgrade:'websocket'},signal:handshake.signal});}
  finally{clearTimeout(deadline);signal?.removeEventListener('abort',cancelHandshake);token='';}
  const socket=response.webSocket;if(!socket){await response.body?.cancel().catch(()=>{});failed(response.status===429?429:503,'The teacher voice connection could not start. Retry to continue.');}
  socket.binaryType='arraybuffer';socket.accept();
  return await new Promise((resolve,reject)=>{
    let ended=false,ready=false,bytes=0,rate=24000,transcript='',chain=Promise.resolve();const chunks=[];
    const finish=(error,result)=>{if(ended)return;ended=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);socket.removeEventListener('message',message);socket.removeEventListener('close',closed);socket.removeEventListener('error',broken);try{socket.close(1000);}catch(_){}error?reject(error):resolve(result);};
    const abort=()=>finish(signal.reason||new DOMException('Voice generation cancelled','AbortError'));
    const timer=setTimeout(()=>finish(new TeacherVoiceError(504,'The teacher voice took too long. Completed narration is saved; retry to continue.')),180000);
    const process=async event=>{
      if(ended)return;let value;try{value=JSON.parse(typeof event.data==='string'?event.data:new TextDecoder().decode(event.data instanceof ArrayBuffer?event.data:await event.data.arrayBuffer()));}catch(_){failed(502,'The teacher voice returned an unreadable response.');}
      if(value.error){if(quotaError&&[8,429].includes(Number(value.error.code)))throw await quotaError(Response.json({error:value.error},{status:429}));const code=Number(value.error.code),status=({8:429,7:403,16:401})[code]||code||503;failed(status,status===429?'Your Gemini live-voice quota or rate limit was reached. Completed narration is saved.':[401,403].includes(status)?'Reconnect your Gemini project to use the teacher voice.':'The teacher voice could not complete this section.');}
      if(value.setupComplete&&!ready){ready=true;socket.send(JSON.stringify({clientContent:{turns:[{role:'user',parts:[{text:'NARRATE: '+text}]}],turnComplete:true}}));}
      const content=value.serverContent;if(!content)return;if(content.interrupted)failed(502,'The teacher voice was interrupted. Retry this section.');
      if(content.outputTranscription?.text)transcript+=content.outputTranscription.text;
      for(const part of content.modelTurn?.parts||[]){const audio=part.inlineData;if(!audio?.data)continue;if(!/^audio\/pcm(?:;|$)/i.test(audio.mimeType||''))failed(502,'The teacher voice returned an unsupported audio format.');const nextRate=Number(/rate=(\d+)/.exec(audio.mimeType)?.[1]||24000);if(chunks.length&&nextRate!==rate)failed(502,'The teacher voice changed audio format mid-section.');rate=nextRate;const chunk=decode(audio.data);if(chunk.length%2)failed(502,'The teacher voice returned incomplete audio.');bytes+=chunk.length;if(bytes>12000000)failed(502,'This voice section is too large.');chunks.push(chunk);}
      if(content.turnComplete){
        if(!bytes)failed(502,'The teacher voice returned no playable narration.');
        const expected=text.trim().split(/\s+/).length,spoken=transcript.trim().split(/\s+/).filter(Boolean).length;
        if(expected>35&&spoken<expected*.65)failed(502,'The teacher voice did not read the complete section. Retry to continue.');
        const pcm=new Uint8Array(bytes);let offset=0;for(const chunk of chunks){pcm.set(chunk,offset);offset+=chunk.length;}
        finish(null,{pcm,rate,transcript,profile});
      }
    };
    const message=event=>{chain=chain.then(()=>process(event)).catch(error=>finish(error));};
    const closed=()=>{if(!ended)finish(new TeacherVoiceError(503,'The teacher voice connection ended before narration completed.'));};
    const broken=()=>finish(new TeacherVoiceError(503,'The teacher voice connection was interrupted.'));
    socket.addEventListener('message',message);socket.addEventListener('close',closed);socket.addEventListener('error',broken);signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted){abort();return;}try{socket.send(JSON.stringify({setup}));}catch(_){broken();}
  });
}

