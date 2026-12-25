'use strict';

const assert = require('node:assert/strict');
const {hit, start} = require('../src/core.js');

function check(name, test) {
  test();
  console.log('ok - ' + name);
}

const rect = {x: 0.1, y: 0.2, w: 0.7, h: 0.4};
const steps = ['Orders', 'Detail', 'Confirm', 'Finish'].map((prompt, i) => ({
  prompt,
  target: {x: i / 4, y: 0.25, w: 0.25, h: 0.5},
  image: 'data:image/png;base64,SECRET',
  hint: 'HIDDEN_HINT',
  name: 'HIDDEN_NAME'
}));

check('closed bounds, rounding, and the corners of the image', () => {
  for (const x of [0.1, 0.8]) for (const y of [0.2, 0.6]) assert.ok(hit(rect, x, y));
  assert.ok(hit({x: 0.3, y: 0.3, w: 0.2, h: 0.2}, 0.1 + 0.2, 0.1 + 0.2));
  assert.ok(hit({x: 0, y: 0, w: 1, h: 1}, 0, 0));
  assert.ok(hit({x: 0, y: 0, w: 1, h: 1}, 1, 1));
  for (const [x, y] of [[0.1 - 1e-12, 0.3], [0.8 + 1e-12, 0.3], [0.2, 0.2 - 1e-12], [0.2, 0.6 + 1e-12]]) {
    assert.equal(hit(rect, x, y), false);
  }
});

check('grid comparison against integer pixel bounds after normalization', () => {
  for (const size of [13, 32, 127]) {
    const target = {x: 3 / size, y: 2 / size, w: (size - 5) / size, h: (size - 3) / size};
    for (let x = 0; x <= size; x++) {
      for (let y = 0; y <= size; y++) {
        assert.equal(hit(target, x / size, y / size), x >= 3 && x <= size - 2 && y >= 2 && y <= size - 1);
      }
    }
  }
});

check('invalid targets, modes and indices are rejected', () => {
  for (const target of [null, {}, {...rect, w: 0}, {...rect, h: -1}, {...rect, x: -0.2},
    {...rect, h: 0.95}, {...rect, w: 0.91}, {...rect, x: NaN}, {...rect, x: '0.1'}]) {
    assert.equal(hit(target, 0.2, 0.3), false);
    assert.throws(() => start([{target}]), RangeError);
  }
  for (const indices of [[-1], [4], [0, 0], [0.5], ['0'], new Array(1)]) {
    assert.throws(() => start(steps, 'test', indices), RangeError);
  }
  assert.throws(() => start(steps, 'unknown'), RangeError);
  assert.throws(() => start(null), TypeError);
  assert.throws(() => start(steps, 'test', null), TypeError);
});

check('invalid clicks ignored, valid misses stay on the step, first 20 miss locations retained', () => {
  const s = start(steps);
  assert.equal(s.index, 0);
  for (const value of [NaN, Infinity, undefined, null, '0.2', -0.01, 1.01]) {
    assert.equal(s.attempt(value, 0.5), false);
    assert.equal(s.attempt(0.1, value), false);
  }
  for (let i = 0; i < 99; i++) {
    assert.equal(s.attempt(i / 100, 0), false);
    assert.equal(s.progress, 0);
    assert.deepEqual(s.results(), []);
    assert.deepEqual(s.retry(), []);
  }
  assert.ok(s.attempt(0.1, 0.5));
  assert.equal(s.index, 1);
  const row = s.results()[0];
  assert.equal(row.misses, 99);
  assert.equal(row.first, false);
  assert.deepEqual(row.points, Array.from({length: 20}, (_, i) => ({x: i / 100, y: 0})));
});

check('guided clicks are never counted as independent attempts', () => {
  const s = start(steps, 'guide', [1, 3]);
  s.attempt(0.3, 0.5);
  s.attempt(0.2, 0.5);
  s.attempt(0.9, 0.5);
  assert.deepEqual(s.results().map(r => r.first), [false, false]);
  assert.deepEqual(s.retry(), [3]);
  assert.match(s.report('Guide', steps, 'en'), /Not assessed/);
  assert.match(s.report('跟练', steps, 'zh'), /不计独立首击/);
});

check('snapshots and results have independent data, hints clear on advance', () => {
  const source = steps.map(s => ({...s, target: {...s.target}}));
  const indices = [2, 0];
  const s = start(source, 'test', indices);
  source[2].target.x = 0;
  indices.reverse();
  assert.equal(s.index, 2);
  assert.equal(s.total, 2);
  assert.ok(s.hint());
  assert.ok(s.hint());
  assert.equal(s.hinted, true);
  assert.equal(s.attempt(0.1, 0.5), false);
  assert.ok(s.attempt(0.6, 0.5));
  assert.equal(s.hinted, false);
  assert.equal(s.index, 0);
  assert.equal(s.progress, 1);
  const changed = s.results();
  changed[0].points[0].x = 0.5;
  changed[0].points.pop();
  changed[0].first = true;
  changed.pop();
  s.retry().pop();
  assert.deepEqual(s.results(), [{index: 2, hinted: true, misses: 1, first: false, points: [{x: 0.1, y: 0.5}]}]);
  assert.deepEqual(s.retry(), [2]);
  assert.ok(s.attempt(0.1, 0.5));
  assert.equal(s.results()[1].first, true);
  assert.equal(s.done, true);
  assert.equal(s.index, -1);
  assert.equal(s.hint(), false);
  assert.equal(s.attempt(0.1, 0.1), false);
  assert.equal(s.progress, 2);
});

check('retry only misses and hints, without changing the original report', () => {
  const s = start(steps);
  s.attempt(0.1, 0.5);
  s.hint();
  s.attempt(0.3, 0.5);
  s.attempt(0.123456, 0.123457);
  s.attempt(0.6, 0.5);
  s.attempt(0.9, 0.5);
  const initial = s.report('Orders', steps, 'en');
  assert.deepEqual(s.results().map(r => r.first), [true, false, false, true]);
  assert.deepEqual(s.retry(), [1, 2]);
  const a = start(steps, 'retry', s.retry());
  assert.equal(a.index, 1);
  a.attempt(0.3, 0.5);
  a.hint();
  a.attempt(0.6, 0.5);
  assert.deepEqual(a.retry(), [2]);
  assert.match(a.report('Title', steps, 'en'), /Step 3 · Confirm/);
  assert.doesNotMatch(a.report('Title', steps, 'en'), /Step [14]/);
  const b = start(steps, 'retry', a.retry());
  b.attempt(0.6, 0.5);
  assert.deepEqual(b.retry(), []);
  assert.equal(start(steps, 'retry', b.retry()).done, true);
  assert.equal(s.report('Orders', steps, 'en'), initial);
  assert.deepEqual(a.retry(), [2]);
  assert.doesNotMatch(initial, /HIDDEN|SECRET|data:image|0\.12345/);
  assert.match(initial, /without hints No · Misses 0 · Hint requested Yes/);
  assert.match(initial, /without hints No · Misses 1 · Hint requested No/);
});

check('partial reports include completed steps only, without control characters', () => {
  const s = start(steps);
  s.attempt(0, 0.5);
  const report = s.report('演练\n记录', [{prompt: '复核\r\n\u2028\u202e记录'}], 'zh');
  assert.match(report, /演练 记录/);
  assert.match(report, /第 1 步 · 复核 记录/);
  assert.match(report, /本轮完成 1 \/ 4/);
  assert.doesNotMatch(report, /Detail|Confirm|Finish|[\r\u2028\u202e]/);
  assert.match(s.report('', undefined, 'en'), /Step 1 · Orders/);
});
