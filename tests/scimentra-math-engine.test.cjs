const test = require('node:test');
const assert = require('node:assert/strict');
require('../scimentra-handwriting-engine.js');
require('../scimentra-math-engine.js');
require('../scimentra-math-lessons.js');
const M = globalThis.SciMentraMath;
const lessons = globalThis.SciMentraMathLessons;

test('fractions stack numerator and denominator and keep a separate handwritten bar', () => {
  const s = M.strokeExpression('\\frac{1}{2}', 50, 100, { height: 30 });
  const numerator = s.filter(p => p.character === '1');
  const denominator = s.filter(p => p.character === '2');
  const bar = s.find(p => p.character === 'rule');
  const ys = strokes => strokes.flatMap(p => [...p.d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map(m => +m[2]));
  const barY = ys([bar])[0];
  assert.ok(Math.max(...ys(numerator)) < barY);
  assert.ok(Math.min(...ys(denominator)) > barY);
});

test('nested roots, fractions and scripts have finite metrics and readable narration', () => {
  const expression = 'x = \\frac{−b ± \\sqrt{b^{2} − 4ac}}{2a}';
  const metrics = M.measure(expression, { height: 30 });
  assert.ok(Object.values(metrics).every(Number.isFinite));
  assert.ok(metrics.ascent > 30 && metrics.descent > 0);
  assert.match(M.narrate(expression), /square root/);
  assert.match(M.narrate(expression), /over/);
  assert.doesNotMatch(M.narrate(expression), /[\\{}_^]/);
  assert.match(M.narrate('\\sqrt[3]{27}'), /cube root/);
});

test('superscripts rise and subscripts fall relative to the base', () => {
  const top = e => Math.min(...M.strokeExpression(e, 0, 100, { height: 30 }).filter(s => s.character === '2').flatMap(s => [...s.d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map(m => +m[2])));
  assert.ok(top('x^{2}') < top('x2'));
  assert.ok(top('H_{2}') > top('H2'));
});

test('every authored lesson preserves all explanations across board sizes without clipped strokes', () => {
  for (const [key, lesson] of Object.entries(lessons)) for (const height of [24, 30, 38]) {
    const result = M.layoutSteps(lesson.steps, { x: 42, y: 50, width: 876, height: 414 }, { height });
    assert.deepEqual(result.missing, [], key + ' missing glyphs');
    assert.equal(result.pages.flatMap(p => p.steps).length, lesson.steps.length, key + ' split/lost steps at ' + height);
    assert.deepEqual(result.pages.flatMap(p => p.steps).map(s => s.say), lesson.steps.map(s => s.say));
    for (const p of result.pages) {
      let cursor = 0;
      for (const s of p.steps) { assert.equal(s.start, cursor); assert.ok(s.end > s.start); cursor = s.end; }
      assert.equal(cursor, p.strokes.length);
      for (const s of p.strokes) for (const match of s.d.matchAll(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)) {
        const x = +match[1], y = +match[2];
        assert.ok(x >= 26 && x <= 934 && y >= 45 && y <= 468, key + ' size ' + height + ': ' + x + ',' + y);
      }
    }
  }
});

test('wrapped custom content stays mapped to the original teaching step', () => {
  const say = 'A teacher explains a long example without dropping its narration.';
  const result = M.layoutSteps([{ content: 'Consider the fraction \\frac{17}{23} and compare its value with one half.', say }], { x: 42, y: 50, width: 500, height: 414 }, { height: 30 });
  assert.ok(result.lineCount > 1);
  assert.equal(result.pages.length, 1);
  assert.equal(result.pages[0].steps.length, 1);
  assert.equal(result.pages[0].steps[0].say, say);
});

test('very long steps continue across boards, each with its own narration and stroke range', () => {
  const result = M.layoutSteps([{ content: 'Observe the terms and compare their values. '.repeat(30) }], { width: 400, height: 220 }, { height: 30 });
  assert.ok(result.pages.length > 1);
  assert.ok(result.pages.every(p => p.steps.length && p.steps[0].say && p.steps[0].end === p.strokes.length));
});

test('explicit board line breaks stay as separate rows, never unsupported handwriting glyphs', () => {
  const say = 'Subtract five, then divide by two.';
  const result = M.layoutSteps([{ content: '2x + 5 = 17\n2x = 12\nx = 6', say }]);
  assert.equal(result.lineCount, 3);
  assert.equal(result.pages[0].steps[0].say, say);
  assert.ok(result.pages.flatMap(p => p.strokes).every(s => s.character !== '\n' && s.character !== '\r'));
});

test('malformed commands, extreme input and unknown elements fail explicitly', () => {
  for (const value of ['\\frac{1}', '\\sqrt{25', 'x^', '\\unknown{1}', '^2', 'x'.repeat(2001)]) assert.throws(() => M.parse(value));
  assert.throws(() => M.measure({ type: 'script', value: 'alert(1)' }));
  assert.throws(() => M.measure('x', { height: NaN }));
  assert.throws(() => M.layoutSteps([{ content: 'x' }], { width: 0, height: 400 }));
});
