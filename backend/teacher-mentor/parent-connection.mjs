// Shared Firebase and D1 infrastructure. Parent role approval, credential table and encryption are independent.
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=bytes=>btoa(String.fromCharCode(...bytes));
const unb64=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
export class ParentError extends Error {constructor(status,message){super(message);this.status=status;}}
const reject=(status,message)=>{throw new ParentError(status,message);};
export function parentConfig(env){
  const projectId=env.TEACHER_FIREBASE_PROJECT_ID,apiKey=env.TEACHER_FIREBASE_API_KEY;
  if(!projectId||!apiKey)return null;
  return {projectId,apiKey};
}
export function vaultReady(env){
  try{return !!(env.TEACHER_DB&&env.PARENT_ROLE_CHECKS==='1'&&env.PARENT_KEY_ENCRYPTION!==env.TEACHER_KEY_ENCRYPTION&&unb64(env.PARENT_KEY_ENCRYPTION).length===32);}
  catch(_){return false;}
}
export function parentStatus(env){
  const firebase=parentConfig(env);
  return {ownership:'parent',ready:false,authReady:!!firebase,vaultReady:vaultReady(env),roleReady:env.PARENT_ROLE_CHECKS==='1',...(firebase?{firebase}:{}),registrationReady:registrationReady(env),message:'Sign in to register your parent account.'};
}
export async function parentIdentity(request,env,fetcher,requireFresh=false){
  const config=parentConfig(env);if(!config)reject(503,'Parent sign-in is not configured.');
  const token=request.headers.get('X-Parent-Token')||'';let p;
  try{
    if(token.length>16384||token.split('.').length!==3)throw Error();
    const decode=s=>JSON.parse(atob(s.replace(/-/g,'+').replace(/_/g,'/')));
    const header=decode(token.split('.')[0]);p=decode(token.split('.')[1]);const now=Date.now()/1000;
    if(header.alg!=='RS256'||typeof header.kid!=='string'||typeof p.sub!=='string'||!p.sub||p.sub.length>128||p.aud!==config.projectId||p.iss!=='https://securetoken.google.com/'+config.projectId||!(p.exp>now)||!(p.iat<=now+60)||p.firebase?.sign_in_provider!=='google.com')throw Error();
    if(requireFresh&&(!(p.auth_time>now-300)||p.auth_time>now+60))reject(401,'Sign in again to manage the parent connection.');
  }catch(e){if(e instanceof ParentError)throw e;reject(401,'Sign in with your parent account.');}
  const response=await fetcher('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+encodeURIComponent(config.apiKey),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)reject(401,'Your parent sign-in expired. Sign in again.');
  const user=(await response.json()).users?.[0];
  if(!user||user.localId!==p.sub||user.disabled||user.emailVerified!==true||!user.providerUserInfo?.some(x=>x.providerId==='google.com'))reject(403,'A verified parent account is required.');
  return user.localId;
}
// D1 role records are maintained by trusted administrators, never the browser.
export async function accountRoles(env,uid){
  if(env.PARENT_ROLE_CHECKS!=='1')return null;
  if(!env.TEACHER_DB)reject(503,'Account permissions are not configured.');
  return await env.TEACHER_DB.prepare('SELECT parent_allowed,teacher_allowed FROM mentor_account_roles WHERE uid=?').bind(uid).first();
}
export async function requireParentRole(env,uid){
  const roles=await accountRoles(env,uid);
  if(roles?.parent_allowed!==1)reject(403,'Parent access is awaiting administrator approval.');
  return roles;
}
// Registration is a self-declared parent account, not proof of guardianship or AI eligibility.
// Never elevate parent_allowed or teacher_allowed on a public registration request.
const registrationTables=new WeakMap();
export function registrationReady(env){
  return vaultReady(env)&&typeof env.TEACHER_DB.exec==='function'&&typeof env.TEACHER_DB.batch==='function';
}
async function registrationTable(env){
  if(!registrationReady(env))reject(503,'Parent registration is temporarily unavailable.');
  const db=env.TEACHER_DB;
  if(!registrationTables.has(db))registrationTables.set(db,db.exec('CREATE TABLE IF NOT EXISTS parent_self_registrations (uid TEXT PRIMARY KEY, consent_version TEXT NOT NULL, registered_at TEXT NOT NULL)').catch(e=>{registrationTables.delete(db);throw e;}));
  await registrationTables.get(db);
  return db;
}
export async function registrationState(env,uid,roles){
  if(roles?.parent_allowed===1)return {registered:true,registrationAvailable:false};
  if(!registrationReady(env))return {registered:false,registrationAvailable:false};
  const db=await registrationTable(env);
  const row=await db.prepare('SELECT consent_version,registered_at FROM parent_self_registrations WHERE uid=?').bind(uid).first();
  const existingTeacherConnection=!row&&!roles&&!!(await db.prepare('SELECT uid FROM teacher_gemini WHERE uid=?').bind(uid).first());
  return {registered:!!row,registrationAvailable:!row&&!existingTeacherConnection&&(!roles||roles.teacher_allowed===1),guardianVerified:false,existingTeacherConnection};
}
export async function registerParent(env,uid,input){
  if(input?.guardianDeclaration!==true||input?.consentVersion!=='parent-preview-v1'||Object.keys(input).some(k=>!['guardianDeclaration','consentVersion'].includes(k)))reject(400,'Confirm the parent registration statement.');
  const db=await registrationTable(env);
  const roles=await accountRoles(env,uid);
  if(roles?.parent_allowed===1)return {registered:true,registrationAvailable:false};
  // Do not lift an existing explicit deny. Repeat submissions are idempotent.
  // D1 batch commits registration and deny-by-default teacher guard atomically.
  await db.batch([
    db.prepare('INSERT INTO parent_self_registrations(uid,consent_version,registered_at) SELECT ?,?,? WHERE NOT EXISTS (SELECT 1 FROM mentor_account_roles WHERE uid=? AND parent_allowed=0 AND teacher_allowed=0) AND NOT EXISTS (SELECT 1 FROM teacher_gemini WHERE uid=? AND NOT EXISTS (SELECT 1 FROM mentor_account_roles WHERE uid=? AND teacher_allowed=1)) ON CONFLICT(uid) DO NOTHING').bind(uid,'parent-preview-v1',new Date().toISOString(),uid,uid,uid),
    db.prepare('INSERT INTO mentor_account_roles(uid,parent_allowed,teacher_allowed) SELECT ?,0,0 WHERE EXISTS (SELECT 1 FROM parent_self_registrations WHERE uid=?) ON CONFLICT(uid) DO NOTHING').bind(uid,uid)
  ]);
  const state=await registrationState(env,uid,await accountRoles(env,uid));
  if(!state.registered)reject(403,'Registration is not available for this account.');
  return state;
}
async function cipher(env){if(!vaultReady(env))reject(503,'Parent credential storage is not configured.');return crypto.subtle.importKey('raw',unb64(env.PARENT_KEY_ENCRYPTION),'AES-GCM',false,['encrypt','decrypt']);}
function aad(uid,provider){return enc.encode(JSON.stringify(['scimentra-parent-v1',uid,provider]));}
export async function sealParentKey(env,uid,provider,key){
  if(typeof key!=='string'||!key.trim()||key.length>2048||typeof provider!=='string'||!provider||!uid)reject(400,'Invalid parent credential.');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(uid,provider)},await cipher(env),enc.encode(key));
  return {iv:b64(iv),ciphertext:b64(new Uint8Array(data))};
}
export async function openParentKey(env,uid,provider,row){
  try{return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(row.iv),additionalData:aad(uid,provider)},await cipher(env),unb64(row.ciphertext)));}
  catch(_){reject(503,'Parent credential cannot be read. Reconnect the project.');}
}
// Vault operations are server-only. No public key registration or student generation
// endpoint is enabled until a provider adapter and guardian authorisation are approved.
export async function saveParentKey(env,uid,provider,key){
  const sealed=await sealParentKey(env,uid,provider,key);
  await env.TEACHER_DB.prepare('INSERT INTO parent_api_credentials(uid,provider,iv,ciphertext,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET provider=excluded.provider,iv=excluded.iv,ciphertext=excluded.ciphertext,updated_at=excluded.updated_at').bind(uid,provider,sealed.iv,sealed.ciphertext,new Date().toISOString()).run();
}
export async function parentMetadata(env,uid){
  if(!vaultReady(env))return {connected:false,vaultReady:false};
  const row=await env.TEACHER_DB.prepare('SELECT provider,updated_at FROM parent_api_credentials WHERE uid=?').bind(uid).first();
  return {connected:!!row,vaultReady:true,provider:row?.provider||null,updatedAt:row?.updated_at||null};
}
export async function revokeParentKey(env,uid){
  if(!vaultReady(env))reject(503,'Parent credential storage is not configured.');
  await env.TEACHER_DB.prepare('DELETE FROM parent_api_credentials WHERE uid=?').bind(uid).run();
  return {connected:false};
}
