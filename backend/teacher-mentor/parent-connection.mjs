// Shared Firebase and D1 infrastructure. Parent connections are self-service;
// teacher permissions, credential tables and encryption remain independent.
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
// Teacher permissions and account suspensions are server-managed. Parent setup
// grants only parent access after a verified account supplies guardian consent.
export async function accountRoles(env,uid){
  if(env.PARENT_ROLE_CHECKS!=='1')return null;
  if(!env.TEACHER_DB)reject(503,'Account permissions are not configured.');
  return await env.TEACHER_DB.prepare('SELECT parent_allowed,teacher_allowed FROM mentor_account_roles WHERE uid=?').bind(uid).first();
}
export async function canUseTeacherAsParent(env, uid, roles) {
  if (roles.parent_allowed === 1) return true;
  // The first Personal Tutor preview recorded both flags as 0 while sign-up was pending.
  // Current registrations use another consent version, so a later suspension still applies.
  const row = await env.TEACHER_DB.prepare(
    "SELECT 1 AS registered FROM parent_self_registrations WHERE uid = ? AND consent_version = 'parent-preview-v1'"
  ).bind(uid).first();
  return row?.registered === 1;
}
export async function requireParentRole(env,uid){
  const roles=await accountRoles(env,uid);
  const state=await registrationState(env,uid,roles);
  if(!state.connectionAvailable)reject(403,'Parent connections are unavailable for this account.');
  return roles;
}
// A guardian declaration enables the parent's own connection without approval.
// It is not independent verification of guardianship and never grants teacher access.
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
  if(!vaultReady(env))return {registered:false,registrationAvailable:false,connectionAvailable:false};
  if(roles?.parent_allowed===1)return {registered:true,registrationAvailable:false,connectionAvailable:true};
  if(!registrationReady(env))return {registered:false,registrationAvailable:false,connectionAvailable:false};
  const db=await registrationTable(env);
  const row=await db.prepare('SELECT consent_version,registered_at FROM parent_self_registrations WHERE uid=?').bind(uid).first();
  // Older self-registrations deliberately stored (0,0) while awaiting approval.
  // Let those parents connect now; a later suspension of a new registration still applies.
  const connectionAvailable=!roles||roles.teacher_allowed===1||row?.consent_version==='parent-preview-v1';
  return {registered:!!row,registrationAvailable:connectionAvailable&&!row,connectionAvailable,guardianVerified:false};
}
export async function registerParent(env,uid,input){
  if(input?.guardianDeclaration!==true||!['parent-preview-v1','parent-tutor-v1'].includes(input?.consentVersion)||Object.keys(input).some(k=>!['guardianDeclaration','consentVersion'].includes(k)))reject(400,'Confirm that you are the parent or legal guardian.');
  const roles=await accountRoles(env,uid);
  if(roles?.parent_allowed===1&&!registrationReady(env))return {registered:true,registrationAvailable:false,connectionAvailable:true};
  const db=await registrationTable(env);
  if(!(await registrationState(env,uid,roles)).connectionAvailable)reject(403,'Parent connections are unavailable for this account.');
  // D1 batch commits parent-only access and the declaration atomically. Preserve
  // existing teacher access, including saved legacy teacher connections. Check
  // eligibility again in SQL so a concurrent explicit suspension is respected.
  await db.batch([
    db.prepare('INSERT INTO mentor_account_roles(uid,parent_allowed,teacher_allowed) VALUES(?,1,CASE WHEN EXISTS(SELECT 1 FROM teacher_gemini WHERE uid=?) THEN 1 ELSE 0 END) ON CONFLICT(uid) DO UPDATE SET parent_allowed=1 WHERE mentor_account_roles.parent_allowed=1 OR mentor_account_roles.teacher_allowed=1 OR EXISTS(SELECT 1 FROM parent_self_registrations WHERE uid=? AND consent_version=?)').bind(uid,uid,uid,'parent-preview-v1'),
    db.prepare('INSERT INTO parent_self_registrations(uid,consent_version,registered_at) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM mentor_account_roles WHERE uid=? AND parent_allowed=1) ON CONFLICT(uid) DO UPDATE SET consent_version=excluded.consent_version').bind(uid,'parent-tutor-v1',new Date().toISOString(),uid)
  ]);
  const state=await registrationState(env,uid,await accountRoles(env,uid));
  if(!state.connectionAvailable)reject(403,'Parent connections are unavailable for this account.');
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
// Vault operations are server-only. Verified parent setup tests the provider and
// obtains guardian consent before saving a credential or issuing a teaching session.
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
