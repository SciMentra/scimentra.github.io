import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source = readFileSync(new URL('../scimentra-tools-app.js', import.meta.url), 'utf8');

class Element {
  constructor(id, textContent = '') {
    Object.assign(this, {id, textContent, style: {}, value: '', hidden: false, dataset: {}, attrs: {}, events: {}, checked: false});
    const classes = new Set();
    this.classList = {toggle: (name, on) => on ? classes.add(name) : classes.delete(name)};
  }
  addEventListener(name, handler) { (this.events[name] ||= []).push(handler); }
  async emit(name) { for (const handler of this.events[name] || []) await handler({target: this}); }
  setAttribute(name, value) { this.attrs[name] = value; }
  removeAttribute(name) { delete this.attrs[name]; }
  scrollIntoView(options) { this.scrollOptions = options; }
  focus(options) { this.focusOptions = options; }
}

function fixture({fullscreen = 'supported', checks = [true, true], topic = ''} = {}) {
  const nodes = new Map(), observers = [], globalEvents = {}, docEvents = {};
  const el = id => {
    if (!nodes.has(id)) nodes.set(id, new Element(id));
    return nodes.get(id);
  };
  const cards = [new Element('board', 'Board Work Generator'), new Element('mentor', 'Teacher Mentor'), new Element('tutor', 'Personal Tutor')];
  cards[2].style.display = 'none';
  const checkboxes = checks.map(checked => Object.assign(new Element(), {checked}));
  const nav = ['chapter-panel', 'tools-panel'].map(id => Object.assign(new Element(), {dataset: {appSection: id}}));
  const page = el('main-page'); page.style.display = 'block';
  page.querySelectorAll = selector => ({'.tool-card': cards, '.subtopic-check': checkboxes, '[data-app-section]': nav})[selector] || [];
  page.querySelector = selector => selector === '.tools-app-header' ? {getBoundingClientRect: () => ({bottom: 100})} : el('grid');
  el('tools-panel').getBoundingClientRect = () => ({top: 500});
  el('topic-input').value = topic;
  const doc = {
    documentElement: el('html'), body: el('body'), fullscreenElement: null, fullscreenEnabled: fullscreen !== 'unsupported',
    getElementById: el,
    addEventListener: (name, handler) => { docEvents[name] = handler; }
  };
  let fullscreenOptions, requests = 0, exits = 0, historyChanges = 0;
  if (fullscreen !== 'unsupported') doc.documentElement.requestFullscreen = async options => {
    requests++; fullscreenOptions = options;
    if (fullscreen === 'rejected') throw Error('Fullscreen unavailable');
    doc.fullscreenElement = doc.documentElement;
    docEvents.fullscreenchange();
  };
  doc.exitFullscreen = async () => { exits++; doc.fullscreenElement = null; docEvents.fullscreenchange(); };
  const window = {
    document: doc, clearTimeout() {}, setTimeout: () => 1, requestAnimationFrame: fn => fn(),
    matchMedia: () => ({matches: true}),
    addEventListener: (name, handler) => { globalEvents[name] = handler; },
    MutationObserver: class { constructor(callback) { this.callback = callback; observers.push(this); } observe() {} },
    history: {pushState() { historyChanges++; }, replaceState() { historyChanges++; }}
  };
  runInNewContext(source, {window});
  return {el, cards, nav, doc, checkboxes, observers, globalEvents,
    get fullscreenOptions() { return fullscreenOptions; }, get requests() { return requests; },
    get exits() { return exits; }, get historyChanges() { return historyChanges; },
    escapeFullscreen() { doc.fullscreenElement = null; docEvents.fullscreenchange(); }
  };
}

test('tool search never reveals cards hidden by the teacher/student role', async () => {
  const f = fixture();
  f.el('app-tool-search').value = 'TUTOR'; await f.el('app-tool-search').emit('input');
  assert.ok(f.cards.every(card => card.hidden));
  assert.equal(f.el('app-no-tools').hidden, false);
  assert.equal(f.el('app-tool-count').textContent, '0 of 2 tools');
  f.el('app-tool-search').value = ''; await f.el('app-tool-search').emit('input');
  assert.deepEqual(f.cards.map(card => card.hidden), [false, false, true]);
  assert.equal(f.el('app-no-tools').hidden, true);
  f.el('app-tool-search').value = ' board '; await f.el('app-tool-search').emit('input');
  assert.deepEqual(f.cards.map(card => card.hidden), [false, true, true]);
});

test('search follows a role change without restoring a teacher-only card', async () => {
  const f = fixture(); f.el('app-tool-search').value = 'tutor';
  f.cards[1].style.display = 'none'; f.cards[2].style.display = 'flex';
  f.observers[0].callback();
  assert.deepEqual(f.cards.map(card => card.hidden), [true, true, false]);
  assert.equal(f.el('app-tool-count').textContent, '1 of 2 tools');
});

test('chapter/tools navigation moves focus without adding a browser history entry', async () => {
  const f = fixture(); await f.nav[1].emit('click');
  assert.equal(f.el('tools-panel').scrollOptions.block, 'start');
  assert.equal(f.el('tools-panel').scrollOptions.behavior, 'instant');
  assert.equal(f.el('tools-panel').focusOptions.preventScroll, true);
  assert.equal(f.historyChanges, 0);
});

test('fullscreen requests the whole document and follows both button and browser exits', async () => {
  const f = fixture(), button = f.el('app-fullscreen-button');
  assert.equal(button.hidden, false);
  await button.emit('click');
  assert.equal(f.fullscreenOptions.navigationUI, 'hide');
  assert.equal(f.doc.fullscreenElement, f.doc.documentElement);
  assert.equal(f.el('app-fullscreen-label').textContent, 'Exit full screen');
  f.escapeFullscreen();
  assert.equal(button.attrs['aria-pressed'], 'false');
  await button.emit('click'); await button.emit('click');
  assert.equal(f.exits, 1);
  assert.equal(f.doc.fullscreenElement, null);
});

test('unsupported or rejected fullscreen leaves the tools usable; hiding the tools exits owned fullscreen', async () => {
  assert.equal(fixture({fullscreen: 'unsupported'}).el('app-fullscreen-button').hidden, true);
  const denied = fixture({fullscreen: 'rejected'}); await denied.el('app-fullscreen-button').emit('click');
  assert.equal(denied.el('app-live-message').hidden, false);
  assert.match(denied.el('app-live-message').textContent, /keep using all the tools/);
  assert.equal(denied.el('app-fullscreen-button').attrs['aria-pressed'], 'false');
  assert.equal(denied.cards[0].hidden, false);
  const f = fixture(); await f.el('app-fullscreen-button').emit('click');
  f.el('main-page').style.display = 'none'; f.observers[1].callback();
  assert.equal(f.exits, 1);
});

test('collapsed lesson scope reports selected subtopics or a custom topic accurately', async () => {
  const f = fixture(); assert.equal(f.el('app-scope-summary').textContent, 'All 2 subheadings');
  f.checkboxes[0].checked = false; await f.el('main-page').emit('change');
  assert.equal(f.el('app-scope-summary').textContent, '1 of 2 selected');
  f.checkboxes[1].checked = false; f.observers[2].callback();
  assert.equal(f.el('app-scope-summary').textContent, '0 of 2 selected');
  f.checkboxes.forEach(check => { check.checked = true; }); f.observers[2].callback();
  assert.equal(f.el('app-scope-summary').textContent, 'All 2 subheadings');
  const custom = fixture({checks: [], topic: 'Stomata'});
  assert.equal(custom.el('app-scope-summary').textContent, 'Custom topic');
  custom.el('topic-input').value = ''; await custom.el('topic-input').emit('input');
  assert.equal(custom.el('app-scope-summary').textContent, 'Whole chapter');
});
