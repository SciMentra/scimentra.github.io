// Teacher-only identity and encrypted Gemini credentials. Never trust a teacher name or a browser-supplied uid.
import { generateText, textModels } from './gemini-api.mjs';
import { accountRoles, hasParentSelfRegistration } from './parent-connection.mjs';
const enc = new TextEncoder();
const dec = new TextDecoder();
export class ConnectionError extends Error { constructor(status, message) { super(message); this.status = status; } }
const reject = (status, message) => { throw new ConnectionError(status, message); };
const base64 = bytes => btoa(String.fromCharCode(...bytes));
const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
export function connectionReady(env) {
  return !!(env.TEACHER_DB && env.TEACHER_KEY_ENCRYPTION && env.TEACHER_FIREBASE_PROJECT_ID && env.TEACHER_FIREBASE_API_KEY && env.GEMINI_MODEL);
}
export async function teacherAccount(request, env, fetcher, authorizeSchool) {
  if (!connectionReady(env)) reject(503, "Personal Gemini connections are not configured yet. Contact SciMentra.");
  const token = request.headers.get("X-Teacher-Token") || "";
  let p;
  try {
    if (token.length > 16384 || token.split(".").length !== 3) throw Error();
    p = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    const now = Date.now()/1000;
    if (typeof p.sub !== "string" || !p.sub || p.sub.length > 128 || p.aud !== env.TEACHER_FIREBASE_PROJECT_ID || p.iss !== "https://securetoken.google.com/" + env.TEACHER_FIREBASE_PROJECT_ID || !(p.exp > now) || !(p.iat <= now+60) || p.firebase?.sign_in_provider !== "google.com") throw Error();
  } catch (_) { reject(401, "Sign in with your personal Google account inside Teacher Mentor."); }
  const response = await fetcher("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=" + encodeURIComponent(env.TEACHER_FIREBASE_API_KEY), {
    method: "POST", headers: {"Content-Type":"application/json"}, body: JSON.stringify({idToken:token}), signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) reject(401, "Your teacher sign-in expired. Sign in again.");
  const account = (await response.json()).users?.[0];
  if (!account || account.localId !== p.sub || account.disabled || account.emailVerified !== true || !account.providerUserInfo?.some(x => x.providerId === "google.com")) reject(403, "A verified Google teacher account is required.");
  const roles=await accountRoles(env,account.localId);
  if (roles && roles.teacher_allowed !== 1) {
    if (roles.parent_allowed !== 1 || !authorizeSchool) {
      reject(403, 'This account is not authorised for Teacher Mentor.');
    }
    if (!request.headers.has('Authorization')) {
      reject(403, 'Use School Login in Teacher AI Tools, then reopen Teacher Mentor with this Google account.');
    }
    if (!(await hasParentSelfRegistration(env, account.localId))) {
      reject(403, 'This account is not authorised for Teacher Mentor.');
    }
    // The approved school verifies teacher access for this request independently of guardian consent.
    await authorizeSchool();
  }
  return account;
}
export async function teacherIdentity(request, env, fetcher, authorizeSchool) {
  return (await teacherAccount(request, env, fetcher, authorizeSchool)).localId;
}
async function cipherKey(env) {
  const raw = bytes(env.TEACHER_KEY_ENCRYPTION);
  if (raw.length !== 32) reject(503, "Teacher credential storage is not configured.");
  return crypto.subtle.importKey("raw",raw,"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(key, uid, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(uid)},await cipherKey(env),enc.encode(key));
  return {iv:base64(iv),ciphertext:base64(new Uint8Array(data))};
}
export async function readTeacherConnection(uid, env) {
  const row = await env.TEACHER_DB.prepare("SELECT iv, ciphertext FROM teacher_gemini WHERE uid = ?").bind(uid).first();
  if (!row) reject(409, "Connect My Gemini before generating a new lesson.");
  try {
    const raw=dec.decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:bytes(row.iv),additionalData:enc.encode(uid)},await cipherKey(env),bytes(row.ciphertext)));
    const value=raw.startsWith('{')?JSON.parse(raw):{apiKey:raw};
    if (typeof value.apiKey!=='string') throw Error();
    return value;
  }
  catch (_) { reject(503, "Your saved connection cannot be read. Change your Gemini key."); }
}
export async function readTeacherKey(uid, env) { return (await readTeacherConnection(uid,env)).apiKey; }
// Use only configured models and the same teacher key. One fallback on explicit
// provider overload, never on authentication, permission, quota or arbitrary input errors.
export async function geminiInteraction(env, fetcher, key, payload, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  const send = model => fetcher("https://generativelanguage.googleapis.com/v1beta/interactions", {
    method:"POST", headers:{"Content-Type":"application/json","x-goog-api-key":key,"Api-Revision":env.GEMINI_API_REVISION || "2026-05-20"},
    body:JSON.stringify({...payload,model,store:false}),signal:AbortSignal.timeout(Math.max(1,deadline-Date.now()))
  });
  const first = await send(env.GEMINI_MODEL);
  const fallback = env.GEMINI_FALLBACK_MODEL;
  if (first.status !== 503 || !fallback || fallback === env.GEMINI_MODEL || deadline-Date.now()<2000) return first;
  // A different model has separate capacity; at most one extra request per interaction.
  await first.body?.cancel().catch(()=>{});
  return send(fallback);
}

export async function connection(request, env, uid, fetcher, parseBody) {
  const db = env.TEACHER_DB;
  if (request.method === "GET") {
    const row = await db.prepare("SELECT updated_at FROM teacher_gemini WHERE uid = ?").bind(uid).first();
    const saved=row?await readTeacherConnection(uid,env):null;
    return {connected:!!row, updatedAt:row?.updated_at || null, model:saved?.route?.model || null, api:saved?.route?.api || null};
  }
  if (request.method === "DELETE") {
    await db.prepare("DELETE FROM teacher_gemini WHERE uid = ?").bind(uid).run();
    return {connected:false};
  }
  if (request.method !== "POST") reject(405,"Unsupported connection operation.");
  const data = await parseBody(request);
  const key = typeof data?.apiKey === "string" ? data.apiKey.trim() : "";
  if (!/^(?:[A-Za-z0-9_-]{20,512}|AQ\.[A-Za-z0-9_-]{17,509})$/.test(key)) reject(400,"Enter a valid Gemini API key from Google AI Studio.");
  // A metadata-only probe distinguishes API access from generation capacity.
  // Never save a key or label it connected based only on model metadata.
  if (data?.checkOnly === true) {
    const model = encodeURIComponent(env.GEMINI_MODEL);
    const response = await fetcher("https://generativelanguage.googleapis.com/v1beta/models/" + model, {
      method:"GET",headers:{"x-goog-api-key":key},signal:AbortSignal.timeout(12000)
    });
    if (!response.ok) reject(response.status===429?429:response.status>=500?503:400,"Gemini model access check returned Google HTTP " + response.status + ". Key not saved.");
    const info = await response.json();
    if (info.name !== "models/" + env.GEMINI_MODEL) reject(502,"Unexpected model access response. Key not saved.");
    return {checked:true,message:"Google accepted your key for model metadata (HTTP 200). Text generation is not yet verified. Key not saved."};
  }
  // Independent minimal GenerateContent diagnostic. Never persist on this path.
  if (data?.generateContentCheck === true) {
    const model = data.flashLiteCheck === true ? "gemini-3.5-flash-lite" : env.GEMINI_MODEL;
    const result = await fetcher("https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(model) + ":generateContent", {
      method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
      body:JSON.stringify({contents:[{parts:[{text:"Reply with OK only."}]}]}),
      signal:AbortSignal.timeout(20000)
    });
    if (!result.ok) reject(result.status===429?429:result.status>=500?503:400,"GenerateContent ("+model+") returned Google HTTP "+result.status+". Key not saved.");
    const generated = await result.json();
    const output = (generated.candidates || []).flatMap(c=>c.content?.parts || []).filter(p=>!p.thought && typeof p.text==="string").map(p=>p.text).join("").trim();
    if (!output) reject(502,"GenerateContent returned no answer. Key not saved.");
    return {checked:true,message:"GenerateContent ("+model+") succeeded (HTTP 200) and returned text. Key not saved. The alternative API works."};
  }
  // Test the configured model with the teacher's key; this is a small billable/quota-consuming request if their project is paid.
  let verifiedRoute=null, response;
  if (textModels.includes(env.GEMINI_MODEL) || env.GEMINI_API_ROUTE === 'generateContent') {
    try { verifiedRoute=(await generateText(env,fetcher,key,{input:'Reply with OK only.',maxOutputTokens:1024},null,55000)).route; }
    catch(error) { reject(error.status===429?429:error.status>=500?503:400,error.message); }
  } else response = await geminiInteraction(env,fetcher,key,{input:"Reply with OK only."},20000);
  if (response && !response.ok) {
    // Only disclose fixed diagnostic codes; upstream messages may contain credentials or identifiers.
    const upstream = await response.json().catch(() => null);
    const error = upstream?.error;
    const allowed = new Set(["ACCESS_TOKEN_TYPE_UNSUPPORTED","API_KEY_INVALID","API_KEY_SERVICE_BLOCKED","API_KEY_HTTP_REFERRER_BLOCKED","API_KEY_IP_ADDRESS_BLOCKED","API_KEY_ANDROID_APP_BLOCKED","API_KEY_IOS_APP_BLOCKED","SERVICE_DISABLED","BILLING_DISABLED","CONSUMER_INVALID","PERMISSION_DENIED","UNAUTHENTICATED","RESOURCE_EXHAUSTED","INVALID_ARGUMENT","NOT_FOUND","FAILED_PRECONDITION","UNAVAILABLE","INTERNAL","invalid_request","authentication_error","permission_error","rate_limit_error","not_found_error","server_error"]);
    const details = Array.isArray(error?.details) ? error.details : [];
    const candidates = [...details.map(d=>d?.reason), error?.reason, error?.status, error?.code, error?.type];
    const reason = candidates.find(c=>allowed.has(c));
    const status = response.status;
    const diagnostic = " (Google HTTP " + status + (reason ? " / " + reason : "") + ")";
    let message = "Google rejected the connection request. Check your AI Studio project and API access.";
    if (status===401 || reason==="API_KEY_INVALID" || reason==="ACCESS_TOKEN_TYPE_UNSUPPORTED") message="Google could not authenticate this Gemini key. Check the key and its AI Studio project.";
    else if (status===403) message="Google denied API access. Check the project's API enablement and key restrictions.";
    else if (status===404) message="The configured Gemini model or API endpoint is unavailable for this project.";
    else if (status===429) message="Your Gemini project quota or rate limit has been reached.";
    else if (status>=500) message="Google's Gemini service is temporarily unavailable.";
    reject(status===429?429:status>=500?503:400,message+diagnostic);
  }
  if (response && (await response.json()).status !== "completed") reject(502,"Gemini did not complete the connection test.");
  const encrypted=await seal(verifiedRoute?JSON.stringify({apiKey:key,route:verifiedRoute}):key,uid,env), updatedAt=new Date().toISOString();
  await db.prepare("INSERT INTO teacher_gemini(uid,iv,ciphertext,updated_at) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET iv=excluded.iv,ciphertext=excluded.ciphertext,updated_at=excluded.updated_at").bind(uid,encrypted.iv,encrypted.ciphertext,updatedAt).run();
  return {connected:true,updatedAt,model:verifiedRoute?.model || env.GEMINI_MODEL,api:verifiedRoute?.api || 'interactions'};
}
