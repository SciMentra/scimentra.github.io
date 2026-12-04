import { textModels } from './gemini-api.mjs';
export const subject = name => /math|algebra|geometry/i.test(name)?'mathematics':/physics|physical/i.test(name)?'physics':/chem/i.test(name)?'chemistry':/bio|botany|zoology/i.test(name)?'biology':'general';
const tables=new WeakMap();
async function analyticsDB(env){
  const db=env.TEACHER_DB;if(!db?.exec)return null;
  if(!tables.has(db))tables.set(db,db.exec(`CREATE TABLE IF NOT EXISTS mentor_usage (uid TEXT NOT NULL, day TEXT NOT NULL, generatedLessons INTEGER NOT NULL DEFAULT 0, questions INTEGER NOT NULL DEFAULT 0, liveSessions INTEGER NOT NULL DEFAULT 0, savedPlayback INTEGER NOT NULL DEFAULT 0, failedRequests INTEGER NOT NULL DEFAULT 0, illustrations INTEGER NOT NULL DEFAULT 0, lastStatus INTEGER, updatedAt TEXT, PRIMARY KEY(uid,day)); CREATE TABLE IF NOT EXISTS mentor_failures (id TEXT PRIMARY KEY, time TEXT NOT NULL, event TEXT NOT NULL, status INTEGER NOT NULL);`));
  await tables.get(db);return db;
}
export async function settings(env) {
  const saved=await env.LESSONS.get('mentor:settings:v2','json') || {};
  return {model:env.GEMINI_MODEL, fallback:env.GEMINI_FALLBACK_MODEL, liveModel:env.GEMINI_LIVE_MODEL || 'gemini-3.8-live', prompt:'', subjects:{mathematics:true,physics:true,chemistry:true,biology:true,general:true}, imagesEnabled:false, ...saved};
}
export function validateSettings(value) {
  if (!value || !textModels.includes(value.model) || (value.fallback && !textModels.includes(value.fallback))) throw Error('Choose a supported lesson model.');
  if (value.liveModel && value.liveModel!=='gemini-3.8-live') throw Error('Choose the configured live voice model.');
  if (typeof value.prompt!=='string' || value.prompt.length>3000) throw Error('Use up to 3,000 characters for teaching guidance.');
  return {model:value.model,fallback:value.fallback || '',liveModel:'gemini-3.8-live',prompt:value.prompt,subjects:Object.fromEntries(['mathematics','physics','chemistry','biology','general'].map(s=>[s,value.subjects?.[s]!==false])),imagesEnabled:value.imagesEnabled===true};
}
export async function usage(env, uid, event, status=200) {
  try {
  const day=new Date().toISOString().slice(0,10), key='usage:v2:'+day+':'+uid;
  const db=await analyticsDB(env);
  if(db){
    if(!['generatedLessons','questions','liveSessions','savedPlayback','failedRequests','illustrations'].includes(event))return;
    const now=new Date().toISOString();
    await db.prepare('INSERT INTO mentor_usage (uid,day,'+event+',lastStatus,updatedAt) VALUES(?,?,1,?,?) ON CONFLICT(uid,day) DO UPDATE SET '+event+'='+event+'+1,lastStatus=excluded.lastStatus,updatedAt=excluded.updatedAt').bind(uid,day,status,now).run();
    if(status>=400)await db.prepare('INSERT INTO mentor_failures (id,time,event,status) VALUES(?,?,?,?)').bind(crypto.randomUUID(),now,event,status).run();
    // Retention cleanup is sampled to keep routine sessions inexpensive.
    if(Math.random()<.02){await db.prepare('DELETE FROM mentor_failures WHERE time < ?').bind(new Date(Date.now()-7*86400000).toISOString()).run();await db.prepare('DELETE FROM mentor_usage WHERE day < ?').bind(new Date(Date.now()-35*86400000).toISOString().slice(0,10)).run();}
    return;
  }
  const previous=await env.LESSONS.get(key,'json') || {};
  const counts={...previous,[event]:(previous[event] || 0)+1,lastStatus:status,updatedAt:new Date().toISOString()};
  // KV counters are approximate during concurrent sessions; they never enforce billing or quota.
  await env.LESSONS.put(key,JSON.stringify(counts),{expirationTtl:35*86400});
  if (status>=400) {
    const logKey='failure:v2:'+Date.now()+':'+crypto.randomUUID();
    await env.LESSONS.put(logKey,JSON.stringify({time:counts.updatedAt,event,status}),{expirationTtl:7*86400});
  }
  } catch(_) { /* Analytics must never turn a successful lesson into a failed request. */ }
}
export async function ownUsage(env,uid) {const day=new Date().toISOString().slice(0,10),db=await analyticsDB(env);if(db)return await db.prepare('SELECT generatedLessons,questions,liveSessions,savedPlayback,failedRequests,illustrations,lastStatus,updatedAt FROM mentor_usage WHERE uid=? AND day=?').bind(uid,day).first() || {};return await env.LESSONS.get('usage:v2:'+day+':'+uid,'json') || {}; }
export async function lessonKey(C,scope) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(C.key(scope)));
  return 'lesson:v2:'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function savedLessons(env,cursor,includeArchived=false) {
  if (!env.LESSONS.list) return {lessons:[],cursor:null};
  const listed=await env.LESSONS.list({prefix:'lesson:v2:',limit:50,...(cursor?{cursor}:{})});
  const lessons=(await Promise.all(listed.keys.map(async item=>{
    const data=await env.LESSONS.get(item.name,'json');
    return data && (includeArchived || !data.archived) ? {id:item.name,scope:data.scope,title:data.lesson?.title,reviewedAt:data.reviewedAt,model:data.model,archived:!!data.archived} : null;
  }))).filter(Boolean);
  return {lessons,cursor:listed.list_complete?null:listed.cursor};
}
export async function failures(env) {
  const db=await analyticsDB(env);if(db)return (await db.prepare('SELECT time,event,status FROM mentor_failures ORDER BY time DESC LIMIT 50').all()).results || [];
  if (!env.LESSONS.list) return [];
  const listed=await env.LESSONS.list({prefix:'failure:v2:',limit:100});
  return (await Promise.all(listed.keys.map(k=>env.LESSONS.get(k.name,'json')))).filter(Boolean).sort((a,b)=>b.time.localeCompare(a.time)).slice(0,50);
}
export const subjectGuidance = {
  mathematics:'Explain why each rule works. Show each algebraic operation on its own line. Check answers by substitution where applicable. Use exact fractions, powers and roots. Draw accurate geometry and label points, axes and units. In algebra, a variable is a symbol representing a quantity that may vary or be unknown; a constant has a fixed value. Distinguish a coefficient relative to a chosen factor from the numerical coefficient: in -11xy, the coefficient of x is -11y, while the numerical coefficient of the term is -11. A coefficient need not be numerical. Keep definitions, worked steps and recap consistent with this distinction. Check symbolic coefficients by multiplying the factor back, not just by assigning every variable the value one.',
  physics:'Show the physical situation before formulas. Label quantities and SI units. Use correct ray directions, circuit connections and force arrows. State assumptions, show substitution and calculations, then check units and physical plausibility.',
  chemistry:'Balance every chemical equation. Distinguish atoms, molecules and ions. Show correct charges, valencies, subscripts, state symbols and units. Use accurate apparatus and particle diagrams. Never suggest unsafe classroom experiments.',
  biology:'Use realistic generated scientific illustrations for anatomy and cells; do not represent organs with geometric primitives. Supply an illustrationPrompt for the stages that need an illustration, with accurate structure and English labels. Explain functions and processes with complete examples. Do not claim an illustration is visible until the application supplies it.',
  general:'Teach the selected topic using concise board notes, appropriate diagrams, complete examples and common misconceptions.'
};
