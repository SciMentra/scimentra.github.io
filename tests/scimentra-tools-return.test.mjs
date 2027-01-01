import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';

const html = readFileSync(new URL('../scimentra-teacher-ai-tools.html', import.meta.url), 'utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .find(match => match[1].includes('const questionsProjectConfig'))[1];
const chapterURL = 'https://scimentra.github.io/scimentra-teacher-ai-tools.html?' + new URLSearchParams({
  class: '6th Class', board: 'IIT & NEET Foundation', subject: 'Biology NEET',
  chapter: 'Nutrition in Plants', subtopics: 'Photosynthesis\nMineral nutrition', subtopicsFormat: 'lines'
});
const studentProfile = {name: 'Test Student', schoolName: 'Test School'};
const teacherProfile = {name: 'Test Teacher', title: 'Sir'};
const flush = () => new Promise(resolve => setImmediate(resolve));

class Element {
  constructor(id = '') {
    Object.assign(this, {id, style: {}, dataset: {}, value: '', textContent: '', children: [], events: {}});
    const classes = new Set();
    this.classList = {
      add: name => classes.add(name), remove: name => classes.delete(name),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name)
    };
  }
  addEventListener(type, handler) { (this.events[type] ||= []).push(handler); }
  async emit(type) { await Promise.all((this.events[type] || []).map(fn => fn({target: this, preventDefault() {}}))); }
  append(...children) { children.forEach(child => {child.parent = this; this.children.push(child);}); }
  appendChild(child) { this.append(child); }
  querySelectorAll(selector) {
    return this.children.flatMap(child => [child, ...child.querySelectorAll(selector)])
      .filter(child => selector === 'button' ? child.tag === 'button'
        : child.className === 'subtopic-check' && (!selector.endsWith(':checked') || child.checked));
  }
  closest() { return this.parent || new Element(); }
  setAttribute(name, value) { this[name] = value; }
  removeAttribute(name) { delete this[name]; }
  focus() {}
  contains() { return false; }
  scrollIntoView() {}
}

async function page({state = null, url = chapterURL, storage = new Map(), user = null, active = true, blockedHistory = false, bookAccess = async () => {}} = {}) {
  const elements = new Map(), events = {}, checks = [], opened = [], warnings = [], bookConnections = [];
  const el = id => {
    if (!elements.has(id)) elements.set(id, new Element(id));
    return elements.get(id);
  };
  const buttons = Array.from({length: 11}, (_, i) => el('tool-btn-' + (i + 1)));
  const choices = ['Sir', 'Madam'].map(value => Object.assign(new Element(), {tag: 'button', dataset: {value}}));
  el('teacher-title-menu').append(...choices);
  el('main-page').style.display = 'none';
  el('role-gate').style.display = 'flex';
  el('auth-gate').style.display = 'none';
  el('student-profile-gate').style.display = 'none';
  let authChanged;
  const auth = {
    currentUser: user,
    setPersistence: async () => {},
    onAuthStateChanged(callback) { authChanged = callback; },
    async signOut() { this.currentUser = null; authChanged(null); }
  };
  const app = {
    name: 'bookSupportQuestions', auth: () => auth,
    firestore: () => ({collection: () => ({doc: uid => ({get: async () => {
      checks.push(uid);
      return {exists: true, data: () => ({active, schoolName: 'Test School'})};
    }})})})
  };
  const history = {
    state: structuredClone(state),
    replaceState(value) {
      if (blockedHistory) throw Error('Browser history unavailable');
      this.state = structuredClone(value);
    }
  };
  let currentURL = new URL(url);
  const location = {
    get pathname() { return currentURL.pathname; }, get search() { return currentURL.search; },
    get href() { return currentURL.href; }, set href(value) { currentURL = new URL(value, currentURL); }
  };
  const sandbox = {
    URLSearchParams, URL, history, location, scrollY: 0,
    localStorage: {getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key)},
    firebase: {apps: [app], auth: {Auth: {Persistence: {LOCAL: 'local'}}}},
    document: {
      body: new Element(), getElementById: el, createElement: () => new Element(),
      querySelectorAll: selector => selector === '.tool-btn' ? buttons : [], addEventListener() {}
    },
    console: {error: (...args) => warnings.push(args), warn: (...args) => warnings.push(args)},
    setTimeout: () => 1, clearTimeout() {},
    addEventListener: (name, handler) => (events[name] ||= []).push(handler),
    requestAnimationFrame: callback => callback(),
    scrollTo: (x, y) => { sandbox.scrollY = y; },
    SciMentraTextbookTools: {ensureAccess: async options => {bookConnections.push(options);await bookAccess(options);}, disconnect: async () => {}, openChatGPT: async (prompt, options) => {
      opened.push({prompt, role: options.role, subtopics: options.subtopics, state: structuredClone(history.state)});
      sandbox.location.href = 'https://chatgpt.com/';
    }}
  };
  sandbox.window = sandbox;
  const context = createContext(sandbox);
  runInContext(readFileSync(new URL('../scimentra-free-chapters.js', import.meta.url), 'utf8'), context);
  runInContext(readFileSync(new URL('../scimentra-board-work-rules.js',import.meta.url),'utf8'),context);
  runInContext(script, context);
  authChanged(user);
  await flush();
  return {
    el, history, sandbox, storage, checks, opened, warnings, bookConnections,
    value: expression => runInContext(expression, context),
    click: async id => { await el(id).emit('click'); await flush(); },
    event: async (name, event = {}) => { await Promise.all((events[name] || []).map(fn => fn(event))); await flush(); },
    selected: () => el('subtopics-list').querySelectorAll('.subtopic-check:checked').map(input => Number(input.dataset.index))
  };
}

test('fresh QR entries still ask Teacher or Student, even with a saved profile', async () => {
  const storage = new Map([['scimentraStudentProfile', JSON.stringify(studentProfile)]]);
  const p = await page({storage});
  assert.equal(p.el('role-gate').style.display, 'flex');
  assert.equal(p.el('main-page').style.display, 'none');
  assert.equal(p.history.state, null);
});

test('Back from a tool restores complimentary teacher tools, chosen subtopics and scroll', async () => {
  const p = await page({state: {otherPageState: 'preserved'}});
  await p.click('role-teacher-btn');
  p.el('subtopics-list').querySelectorAll('.subtopic-check')[1].checked = false;
  p.sandbox.scrollY = 720;
  await p.click('tool-btn-9');
  assert.match(p.sandbox.location.href, /scimentra-interactive-quiz/, p.el('scimentra-toast').textContent);
  const restored = await page({state: p.history.state});
  assert.equal(restored.el('main-page').style.display, 'block');
  assert.equal(restored.el('role-gate').style.display, 'none');
  assert.equal(restored.el('page-title').textContent, 'Teacher AI Tools');
  assert.equal(restored.value('isFreeTeacherAccess'), true);
  assert.deepEqual(restored.selected(), [0]);
  assert.equal(restored.sandbox.scrollY, 720);
  assert.equal(restored.history.state.otherPageState, 'preserved');
});

test('student ChatGPT launch and Back keep the student role and exact topic selection', async () => {
  const storage = new Map([['scimentraStudentProfile', JSON.stringify(studentProfile)]]);
  const p = await page({storage});
  await p.click('role-student-btn');
  p.el('subtopics-list').querySelectorAll('.subtopic-check')[0].checked = false;
  await p.click('tool-btn-1');
  assert.equal(p.opened[0].role, 'student');
  assert.deepEqual([...p.opened[0].subtopics], ['Mineral nutrition']);
  const restored = await page({state: p.history.state, storage});
  assert.equal(restored.el('main-page').style.display, 'block');
  assert.equal(restored.el('page-title').textContent, 'Student AI Learning Tools');
  assert.deepEqual(restored.selected(), [1]);
  assert.equal(restored.value('currentStudentName'), studentProfile.name);
});

test('typed topics and deliberately cleared subtopics survive reload', async () => {
  const p = await page();
  await p.click('role-teacher-btn');
  await p.click('subtopics-clear-all');
  const restored = await page({state: p.history.state});
  assert.deepEqual(restored.selected(), []);
  const url = new URL(chapterURL); url.searchParams.delete('subtopics');
  const typed = await page({url: url.href});
  await typed.click('role-teacher-btn');
  typed.el('topic-input').value = 'Explain chlorophyll';
  await typed.el('main-page').emit('input');
  const reloaded = await page({state: typed.history.state, url: url.href});
  assert.equal(reloaded.el('topic-input').value, 'Explain chlorophyll');
});

test('returning school teachers wait for Firebase and recheck current school approval', async () => {
  const storage = new Map([['scimentraTeacherProfile_school-one', JSON.stringify(teacherProfile)]]);
  const user = {uid: 'school-one'};
  const p = await page({storage, user});
  await p.click('role-teacher-btn');
  assert.deepEqual(p.checks, ['school-one']);
  const restored = await page({state: p.history.state, storage, user});
  assert.deepEqual(restored.checks, ['school-one']);
  assert.equal(restored.el('main-page').style.display, 'block');
  assert.equal(restored.value('isFreeTeacherAccess'), false);
  assert.equal(restored.value('currentTeacherName'), teacherProfile.name);
  assert.doesNotMatch(JSON.stringify(p.history.state), /Test Teacher|password|token|school-one/);
  const rejected = await page({state: p.history.state, storage, user, active: false});
  assert.equal(rejected.el('main-page').style.display, 'none');
  assert.equal(rejected.el('auth-gate').style.display, 'flex');
  assert.equal(rejected.history.state.scimentraTools, undefined);
  const signedOut = await page({state: p.history.state, storage});
  assert.equal(signedOut.el('main-page').style.display, 'none');
  assert.equal(signedOut.el('auth-gate').style.display, 'flex');
});

test('a stored complimentary choice cannot unlock a non-free chapter', async () => {
  const url = new URL(chapterURL); url.searchParams.set('chapter', 'Respiration in Animals');
  const state = {scimentraTools: {version: 1, scope: url.pathname + url.search, role: 'teacher', access: 'complimentary'}};
  const p = await page({state, url: url.href});
  assert.equal(p.el('main-page').style.display, 'none');
  assert.equal(p.el('auth-gate').style.display, 'flex');
  assert.equal(p.history.state.scimentraTools, undefined);
});

test('fresh chapters and malformed return state do not inherit another tools session', async () => {
  const p = await page(); await p.click('role-teacher-btn');
  const url = new URL(chapterURL); url.searchParams.set('chapter', 'Living World');
  for (const state of [p.history.state, {scimentraTools: null}, {scimentraTools: {version: 1, scope: 'wrong', role: 'teacher'}}]) {
    const fresh = await page({state, url: url.href});
    assert.equal(fresh.el('role-gate').style.display, 'flex');
    assert.equal(fresh.el('main-page').style.display, 'none');
  }
});

test('logout, School Login and Change Details clear return state', async () => {
  const free = await page(); await free.click('role-teacher-btn'); await free.click('teacher-logout-btn');
  assert.equal(free.history.state.scimentraTools, undefined);
  const storage = new Map([['scimentraTeacherProfile_school-one', JSON.stringify(teacherProfile)]]);
  const school = await page({storage, user: {uid: 'school-one'}});
  await school.click('role-teacher-btn'); await school.click('teacher-logout-btn');
  assert.equal(school.history.state.scimentraTools, undefined);
  assert.equal(school.el('role-gate').style.display, 'flex');
  storage.set('scimentraStudentProfile', JSON.stringify(studentProfile));
  const student = await page({storage}); await student.click('role-student-btn');
  await student.click('teacher-logout-btn');
  assert.equal(student.history.state.scimentraTools, undefined);
  const reloaded = await page({state: student.history.state, storage});
  assert.equal(reloaded.el('main-page').style.display, 'none');
});

test('cache returns re-read student details removed in another page', async () => {
  const storage = new Map([['scimentraStudentProfile', JSON.stringify(studentProfile)]]);
  const p = await page({storage}); await p.click('role-student-btn');
  storage.delete('scimentraStudentProfile');
  await p.event('pageshow', {persisted: true});
  assert.equal(p.el('main-page').style.display, 'none');
  assert.equal(p.el('student-profile-gate').style.display, 'flex');
});

test('history-storage failures leave the existing tool launch usable', async () => {
  const p = await page({blockedHistory: true});
  await p.click('role-teacher-btn');
  await p.click('tool-btn-1');
  assert.equal(p.el('main-page').style.display, 'block');
  assert.equal(p.opened.length, 1);
  assert.ok(p.warnings.length > 0);
});

test('free and school tools wait for textbook sign-in before opening either an internal or external tool', async () => {
  for (const school of [false, true]) {
    let connect;
    const storage = new Map([['scimentraTeacherProfile_school-one', JSON.stringify(teacherProfile)]]);
    const p = await page({storage, user: school ? {uid: 'school-one'} : null, bookAccess: () => new Promise(resolve => {connect = resolve;})});
    await p.click('role-teacher-btn');
    const opening = p.click(school ? 'tool-btn-1' : 'tool-btn-9');
    await flush();
    assert.equal(p.bookConnections[0].access, school ? 'school' : 'complimentary');
    assert.equal(p.bookConnections[0].context.chapter, 'Nutrition in Plants');
    assert.equal(p.opened.length, 0);
    assert.match(p.sandbox.location.href, /scimentra-teacher-ai-tools/);
    connect();await opening;
    if (school) assert.equal(p.opened.length, 1);
    else assert.match(p.sandbox.location.href, /scimentra-interactive-quiz/);
  }
});

test('cancelling the textbook connection keeps the same tools page and draft', async () => {
  const p = await page({bookAccess: async () => {throw Object.assign(Error('Cancelled'), {cancelled: true});}});
  await p.click('role-teacher-btn');
  await p.click('tool-btn-1');
  assert.equal(p.opened.length, 0);
  assert.equal(p.el('main-page').style.display, 'block');
  assert.equal(p.history.state.scimentraTools.role, 'teacher');
  assert.equal(p.el('scimentra-toast').textContent, '');
});

test('Personal Tutor opens the board before textbook sign-in; other tools keep the gate', async () => {
  const storage = new Map([['scimentraStudentProfile', JSON.stringify(studentProfile)]]);
  const p = await page({storage, bookAccess: async () => {throw Object.assign(Error('Sign-in required'), {cancelled:true});}});
  const tutorOpens=[];
  p.sandbox.SciMentraPersonalTutor={open:(context,subtopics,topic,profile)=>tutorOpens.push({context,subtopics,topic,profile})};
  p.el('tool-btn-11').dataset.tool='personal-tutor';
  await p.click('role-student-btn');
  await p.click('tool-btn-11');
  assert.equal(tutorOpens.length,1);
  assert.equal(tutorOpens[0].context.chapter,'Nutrition in Plants');
  assert.deepEqual([...tutorOpens[0].subtopics],['Photosynthesis','Mineral nutrition']);
  assert.equal(tutorOpens[0].profile.displayName,studentProfile.name);
  assert.equal(p.bookConnections.length,0,'Parent connection belongs inside Personal Tutor');
  await p.click('tool-btn-1');
  assert.equal(p.bookConnections.length,1,'Other student tools retain their textbook access check');
  assert.equal(tutorOpens.length,1);
});
