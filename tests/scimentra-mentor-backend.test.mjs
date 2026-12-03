import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { handle } from '../backend/teacher-mentor/worker.mjs';
const C = globalThis.SciMentraMentorContract;
const scope = { className: '6th Class', board: 'IIT & NEET Foundation', subject: 'Math IIT', chapter: 'Introduction to Algebra', subtopic: 'Simple Equations' };
const lesson = { title: 'Simple Equations', subtopic: scope.subtopic, stages: [
  { heading: 'Keep both sides balanced', board: '2x + 5 = 17', narration: 'We do the same operation on both sides.', kind: 'concept', diagram: [] },
  { heading: 'Worked solution', board: '2x = 12\nx = 6', narration: 'Subtract five, then divide by two. We obtain six.', kind: 'worked-example', diagram: [] }
] };
const token = () => {
  const encode = x => Buffer.from(JSON.stringify(x)).toString('base64url'), now = Math.floor(Date.now() / 1000);
  return encode({ alg: 'RS256', kid: 'test-key' }) + '.' + encode({ sub: 'test-school', aud: 'test-project', iss: 'https://securetoken.google.com/test-project', iat: now - 10, exp: now + 3600 }) + '.signature-verified-by-google-mock';
};
const request = (body = scope, auth = true, origin = 'https://scimentra.github.io') => new Request('https://mentor.test/lesson', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', ...(auth ? { Authorization: 'Bearer ' + token() } : {}) }, body: JSON.stringify(body) });
function fixture() {
  const storage = new Map(), calls = [];
  const env = { ALLOWED_ORIGINS: 'https://scimentra.github.io', FIREBASE_PROJECT_ID: 'test-project', GEMINI_API_KEY: 'test-only-placeholder', GEMINI_MODEL: 'test-model',
    REQUEST_LIMIT: { limit: async () => ({ success: true }) }, GENERATION_LIMIT: { limit: async () => ({ success: true }) },
    LESSONS: { get: async k => storage.has(k) ? JSON.parse(storage.get(k)) : null, put: async (k, value) => storage.set(k, value) }
  };
  const fetcher = async (url, init) => {
    calls.push({ url, init });
    if (url.startsWith('https://firestore.googleapis.com/')) return Response.json({ fields: { active: { booleanValue: true }, schoolName: { stringValue: 'Test School' } } });
    const output = calls.filter(c => c.url.includes('/interactions')).length === 1 ? { ...lesson, title: 'Unreviewed draft' } : lesson;
    return Response.json({ status: 'completed', steps: [{ type: 'thought', signature: 'not-lesson-content' }, { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(output) }] }] });
  };
  return { env, storage, calls, fetcher };
}
test('new lessons are reviewed before saving; repeated requests reuse the reviewed lesson', async () => {
  const f = fixture();
  const first = await handle(request(), f.env, {}, f.fetcher), result = await first.json();
  assert.equal(first.status, 200); assert.equal(result.lesson.title, lesson.title); assert.equal(result.source, 'generated'); assert.equal(f.storage.size, 1);
  const upstream = f.calls.filter(c => c.url.includes('/interactions'));
  assert.equal(upstream.length, 2); assert.equal(upstream[0].init.headers['x-goog-api-key'], 'test-only-placeholder');
  assert.equal(JSON.parse(upstream[0].init.body).store, false);
  assert.doesNotMatch(upstream.map(c => c.init.body).join(''), /test-school|Test School|signature-verified/);
  const replay = await handle(request(), f.env, {}, f.fetcher);
  assert.equal((await replay.json()).source, 'saved'); assert.equal(f.calls.filter(c => c.url.includes('/interactions')).length, 2);
});
test('missing credentials cannot generate or read cached school lessons', async () => {
  const f = fixture(), response = await handle(request(scope, false), f.env, {}, f.fetcher);
  assert.equal(response.status, 401); assert.equal(f.calls.length, 0); assert.equal(f.storage.size, 0);
});
test('a decoded JWT is not sufficient: rejection by Google prevents generation', async () => {
  const f = fixture(), urls = [];
  const response = await handle(request(), f.env, {}, async url => { urls.push(url); return new Response('', { status: 401 }); });
  assert.equal(response.status, 401); assert.equal(urls.length, 1); assert.match(urls[0], /firestore.googleapis.com/); assert.equal(f.storage.size, 0);
});
test('inactive schools are denied even when their token is accepted by Google', async () => {
  const f = fixture();
  const response = await handle(request(), f.env, {}, async () => Response.json({ fields: { active: { booleanValue: false }, schoolName: { stringValue: 'Test School' } } }));
  assert.equal(response.status, 403); assert.equal(f.storage.size, 0);
});
test('failed academic/format review cannot populate the lesson cache', async () => {
  const f = fixture();
  const fetcher = async (url, init) => url.includes('firestore') ? f.fetcher(url, init) : Response.json({ status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify({ ...lesson, subtopic: 'Unselected subtopic' }) }] }] });
  const response = await handle(request(), f.env, {}, fetcher);
  assert.equal(response.status, 502); assert.equal(f.storage.size, 0);
});
test('unapproved origins and oversized requests are rejected before model calls', async () => {
  const f = fixture();
  assert.equal((await handle(request(scope, true, 'https://unapproved.test'), f.env, {}, f.fetcher)).status, 403);
  assert.equal((await handle(request({ ...scope, extra: 'x'.repeat(9000) }), f.env, {}, f.fetcher)).status, 413);
  assert.equal(f.calls.length, 0);
});
test('rate limits and upstream quota failures return actionable errors without leaking provider data', async () => {
  const f = fixture(); f.env.GENERATION_LIMIT.limit = async () => ({ success: false });
  assert.equal((await handle(request(), f.env, {}, f.fetcher)).status, 429); assert.equal(f.storage.size, 0);
  const g = fixture();
  const response = await handle(request(), g.env, {}, (url, init) => url.includes('firestore') ? g.fetcher(url, init) : new Response('provider-secret-payload', { status: 429 }));
  assert.equal(response.status, 429); assert.doesNotMatch(await response.text(), /provider-secret-payload|test-only-placeholder/);
});
test('unsafe diagram data, invalid paths and unusable formulas are rejected', () => {
  const dirty = diagram => ({ ...lesson, stages: lesson.stages.map((s, i) => i ? s : { ...s, diagram }) });
  assert.throws(() => C.validate(dirty([{ kind: 'path', d: '<svg onload="alert(1)">' }]), scope));
  assert.throws(() => C.validate(dirty([{ kind: 'path', d: 'M1 2 L3' }]), scope));
  assert.throws(() => C.validate(dirty([{ kind: 'line', x1: 0, y1: 0, x2: 999, y2: 10 }]), scope));
  assert.throws(() => C.validate({ ...lesson, stages: lesson.stages.map((s, i) => i ? s : { ...s, board: '\\frac{1}' }) }, scope));
  assert.notEqual(C.key(scope), C.key({ ...scope, className: '9th Class' }));
});
test('teacher entry has one integrated button; legacy teacher activation and redirect are absent', () => {
  const html = readFileSync(new URL('../scimentra-teacher-ai-tools.html', import.meta.url), 'utf8');
  assert.equal((html.match(/data-tool="teacher-mentor"/g) || []).length, 1);
  assert.doesNotMatch(html, /Start Teacher Mentoring|Live ChatGPT Mentor|buildTeacherMentorPrompt|teacher-mentor-live/);
  const branch = html.slice(html.indexOf('if (tool === "teacher-mentor")'), html.indexOf('const prompt = buildPrompt(tool)'));
  assert.match(branch, /SciMentraTeacherMentor.open/); assert.doesNotMatch(branch, /openChatGPT/);
  assert.match(html, /buildPersonalTutorPrompt/);
});
