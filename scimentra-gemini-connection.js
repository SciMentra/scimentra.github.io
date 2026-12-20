(function (global) {
  "use strict";
  let auth = null;
  function getAuth() {
    const config = global.SciMentraMentorConfig?.teacherFirebase;
    if (!config?.apiKey || !config?.projectId || !config?.authDomain || !config?.appId) throw Error("Personal teacher sign-in has not been configured by SciMentra.");
    if (!auth) {
      const app = global.firebase.apps.find(x=>x.name==="scimentraMentorTeacher") || global.firebase.initializeApp(config,"scimentraMentorTeacher");
      auth = app.auth();
    }
    return auth;
  }
  function endpoint(path) {
    const raw = global.SciMentraMentorConfig?.endpoint;
    if (!raw) throw Error("The Gemini backend is not deployed yet. Contact SciMentra.");
    const url = new URL(raw);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash || url.pathname !== "/") throw Error("The Gemini backend configuration is invalid.");
    return url.origin + path;
  }
  async function token() {
    const a = getAuth();
    if (!a.currentUser) throw Error("Sign in with your personal Google account inside Teacher Mentor.");
    return a.currentUser.getIdToken();
  }
  function transportError(){
    const offline=global.navigator?.onLine===false;
    const error=Error(offline?'Your device is offline. Reconnect to update Teacher Mentor.':'The Teacher Mentor service could not be reached. Please retry.');
    error.network=true;error.offline=offline;error.retryable=true;return error;
  }
  async function request(method, data, profile) {
    let response;
    try {
      const teacherToken = await token();
      const schoolToken = await profile.getIdToken?.();
      response = await fetch(endpoint("/connection"), {
        method,
        headers: {
          "X-Teacher-Token": teacherToken,
          ...(schoolToken ? {Authorization: "Bearer " + schoolToken} : {}),
          ...(data ? {"Content-Type": "application/json"} : {})
        },
        ...(data ? {body: JSON.stringify(data)} : {}),
        cache: "no-store",
        signal: AbortSignal.timeout(65000)
      });
    }
    catch(cause){if(cause instanceof TypeError||cause.code==='auth/network-request-failed')throw transportError();throw cause;}
    const result = await response.json();
    if (!response.ok) throw Error(result.message || "Gemini connection failed.");
    return result;
  }
  function mount(host, profile = {}) {
    const requestConnection = (method, data) => request(method, data, profile);
    host.innerHTML = '<section aria-label="Connect My Gemini" class="tm-gemini"><strong>Connect My Gemini</strong><p>Use your own Google AI Studio project. Your key is encrypted on the server. The connection test and new lessons use your project quota and may incur charges on paid projects.</p><p data-gm="status" role="status">Checking connection…</p><p data-gm="account"></p><div class="tm-gemini-controls"><button type="button" data-gm="signin">Sign in with Google</button><button type="button" data-gm="signout" hidden>Sign out</button><button type="button" data-gm="change" hidden>Change Key</button><button type="button" data-gm="disconnect" hidden>Disconnect</button></div><div data-gm="form" hidden><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Open Google AI Studio</a><label>Gemini API key <input data-gm="key" type="password" autocomplete="off" spellcheck="false" autocapitalize="off" maxlength="512"></label><button type="button" data-gm="test">Test Connection &amp; Save</button> <button type="button" data-gm="check">Check API key only</button> <button type="button" data-gm="alternative">Test alternative API</button> <button type="button" data-gm="flashlite">Test Flash-Lite</button></div></section>';
    const q = k=>host.querySelector('[data-gm="'+k+'"]');
    let alive = true, unsubscribe = ()=>{}, version = 0, busy = false;
    const status = s=>{if(alive)q("status").textContent=s;};
    function render(user, connected=false, editing=false) {
      if(!alive)return;
      q("account").textContent=user?.email || "";
      q("signin").hidden=!!user; q("signout").hidden=!user;
      q("change").hidden=!user||!connected; q("disconnect").hidden=!user||!connected;
      q("form").hidden=!user||(connected&&!editing);
    }
    async function refresh(user) {
      const ticket=++version;
      q("key").value="";
      render(user);
      host.dispatchEvent(new CustomEvent('gemini-identity',{bubbles:true,detail:{uid:user?.uid || 'local'}}));
      if(!user){status("Not connected. Sign in with your personal Google account.");return;}
      try {
        status("Checking your saved connection…");
        const result=await requestConnection("GET");
        if(!alive||ticket!==version)return;
        render(user,result.connected);
        status(result.connected?"Connected — your own Gemini project"+(result.model?' · '+result.model:''):"Not connected. Enter your Gemini API key.");
        host.dispatchEvent(new CustomEvent('gemini-connection',{bubbles:true,detail:{connected:result.connected,uid:user.uid,updatedAt:result.updatedAt}}));
      }catch(e){if(alive&&ticket===version)status(e.message);}
    }
    async function action(fn) {
      if(busy||!alive)return;
      busy=true;
      const buttons=Array.from(host.querySelectorAll("button"));buttons.forEach(b=>b.disabled=true);
      try{await fn();}catch(e){status(e.message||"Connection failed.");}
      finally{busy=false;if(alive)buttons.forEach(b=>b.disabled=false);}
    }
    q("signin").onclick=()=>action(async()=>{const a=getAuth();await a.setPersistence(global.firebase.auth.Auth.Persistence.LOCAL);const provider=new global.firebase.auth.GoogleAuthProvider();provider.setCustomParameters({prompt:"select_account"});await a.signInWithPopup(provider);});
    q("signout").onclick=()=>action(async()=>{q("key").value="";await getAuth().signOut();});
    q("change").onclick=()=>{q("form").hidden=false;q("key").focus();};
    q("disconnect").onclick=()=>action(async()=>{await requestConnection("DELETE");await refresh(getAuth().currentUser);});
    q("flashlite").onclick=()=>action(async()=>{let key=q("key").value.trim();q("key").value="";if(!key)throw Error("Enter your Gemini API key.");status("Testing Gemini 3.5 Flash-Lite through GenerateContent…");try{const result=await requestConnection("POST",{apiKey:key,generateContentCheck:true,flashLiteCheck:true});status(result.checked===true && result.message.includes("gemini-3.5-flash-lite")?result.message:"Flash-Lite diagnostic unavailable on this backend version.");}finally{key="";}});
    q("alternative").onclick=()=>action(async()=>{let key=q("key").value.trim();q("key").value="";if(!key)throw Error("Enter your Gemini API key.");status("Testing GenerateContent with one short text request…");try{const result=await requestConnection("POST",{apiKey:key,generateContentCheck:true});status(result.checked===true?result.message:"Alternative diagnostic unavailable on this backend version.");}finally{key="";}});
    q("check").onclick=()=>action(async()=>{let key=q("key").value.trim();q("key").value="";if(!key)throw Error("Enter your Gemini API key.");status("Checking Google model access without generating content…");try{const result=await requestConnection("POST",{apiKey:key,checkOnly:true});status(result.checked===true?result.message:"The key-only diagnostic is not available on this backend version.");}finally{key="";}});
    q("test").onclick=()=>action(async()=>{let key=q("key").value.trim();q("key").value="";if(!key)throw Error("Enter your Gemini API key.");status("Testing your Gemini project…");try{await requestConnection("POST",{apiKey:key});}finally{key="";}await refresh(getAuth().currentUser);});
    try {endpoint("/connection");unsubscribe=getAuth().onAuthStateChanged(refresh,e=>status(e.message));}
    catch(e){status(e.message);q("signin").disabled=true;}
    return ()=>{alive=false;version++;q("key").value="";unsubscribe();};
  }
  const style=document.createElement("style");
  style.textContent=".tm-gemini{background:#fff;border:1px solid #b4c9bd;border-radius:10px;padding:12px;margin:12px 0}.tm-gemini p{font-size:14px;margin:5px 0}.tm-gemini-controls{display:flex;gap:8px;flex-wrap:wrap}.tm-gemini label{display:block;font-size:14px;margin:8px 0}.tm-gemini input{display:block;width:min(100%,420px);padding:10px;font:16px system-ui;border:1px solid #b4c9bd;border-radius:7px;margin-top:4px}.tm-gemini a{display:inline-block;margin-top:8px;color:#17644f}";
  document.head.appendChild(style);
  async function call(path,data,profile={},method='POST',externalSignal){
    const isLesson=['/lesson','/question','/admin/preview'].includes(path)&&method==='POST';
    const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(new DOMException('Request deadline exceeded','TimeoutError')),isLesson?310000:65000);
    const cancel=()=>controller.abort(new DOMException('Request cancelled','AbortError'));
    if(externalSignal?.aborted)cancel();else externalSignal?.addEventListener('abort',cancel,{once:true});
    const signal=controller.signal;
    let onAbort;
    const aborted=new Promise((_,reject)=>{onAbort=()=>reject(signal.reason);if(signal.aborted)onAbort();else signal.addEventListener('abort',onAbort,{once:true});});
    const run=async()=>{
      const school=typeof profile.getIdToken==='function'?await profile.getIdToken():null;
      const teacherToken=await token();if(signal.aborted)throw signal.reason;
      const response=await fetch(endpoint(path),{method,headers:{'X-Teacher-Token':teacherToken,...(profile.adminPreview?{'X-Mentor-Preview':'1'}:{}),...(school?{Authorization:'Bearer '+school}:{}),...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),cache:'no-store',signal});
      let result;try{result=await response.json();}catch(cause){if(signal.aborted)throw signal.reason;const error=Error('Teacher Mentor returned an unreadable response (HTTP '+response.status+').');error.status=response.status;error.retryable=response.ok||[408,429,500,502,503,504].includes(response.status);throw error;}
      if(!response.ok){const error=Error(result.message||'Teacher Mentor could not complete this request.');error.status=response.status;error.retryable=[408,429,500,502,503,504].includes(response.status);throw error;}return result;
    };
    try{return await Promise.race([run(),aborted]);}
    catch(cause){if(signal.aborted){const timedOut=signal.reason?.name==='TimeoutError';const error=Error(timedOut?(isLesson?'Lesson preparation exceeded its time limit. Try again later.':'Teacher Mentor did not respond in time. Please retry.'):'Preparation cancelled.');error.cancelled=!timedOut;error.retryable=timedOut;throw error;}if(cause instanceof TypeError||cause.code==='auth/network-request-failed')throw transportError();throw cause;}
    finally{clearTimeout(timeout);externalSignal?.removeEventListener('abort',cancel);signal.removeEventListener('abort',onAbort);}
  }
  function videoURL(id,secret,download=false){if(!/^[a-f0-9]{32}$/.test(id)||!/^[a-f0-9]{64}$/.test(secret))throw Error('The saved video link is invalid.');return endpoint('/videos/'+id+'/media')+'?token='+secret+(download?'&download=1':'');}
  global.SciMentraGeminiConnection=Object.freeze({mount,token,call,videoURL,uid:()=>getAuth().currentUser?.uid || 'local'});
})(window);
