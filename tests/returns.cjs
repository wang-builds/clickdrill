'use strict';
const assert = require('node:assert/strict');
if (!globalThis.crypto) globalThis.crypto = require('node:crypto').webcrypto;
const {start} = require('../src/core.js');
const {id, create, aggregate} = require('../src/returns.js');

const lesson = 'ab'.repeat(12);
const other = 'ef'.repeat(12);
const good = {misses: 0, hinted: false};
const steps = [0, 1, 2].map(() => ({
  target: {x: 0, y: 0, w: 0.5, h: 0.5},
  image: 'secret-screenshot', hint: 'secret-hint', prompt: 'secret-task'
}));
const ids = new Set(Array.from({length: 128}, id));
assert.equal(ids.size, 128);
for (const value of ids) assert.match(value, /^[0-9a-f]{24}$/);

// Test out of order. The return must still follow the original lesson.
const session = start(steps, 'test', [1, 2, 0]);
session.hint();
session.attempt(0.25, 0.25);
assert.throws(() => create(lesson, session));
session.attempt(0.9123, 0.8123);
session.attempt(0.9, 0.8);
session.attempt(0.25, 0.25);
session.attempt(0.25, 0.25);
const first = create(lesson, session);
assert.match(first.attemptId, /^[0-9a-f]{24}$/);
assert.deepEqual(JSON.parse(JSON.stringify(first)), {
  schema: 'clickdrill-return-1', lessonId: lesson, attemptId: first.attemptId,
  answers: [good, {misses: 0, hinted: true}, {misses: 2, hinted: false}]
});
assert.deepEqual(create(lesson, session), first);
const copy = create(lesson, session);
copy.answers[0].misses = 99;
assert.deepEqual(create(lesson, session), first);
for (const mode of ['guide', 'retry']) {
  const s = start(steps, mode);
  for (let i = 0; i < 3; i++) s.attempt(0, 0);
  assert.throws(() => create(lesson, s));
}
assert.throws(() => create(lesson, start([])));
for (const rows of [[{index: 1, ...good}], [{index: 0, ...good}, {index: 0, ...good}], [null], []]) {
  assert.throws(() => create(lesson, {mode:'test', done:true, total:rows.length || 1, results:() => rows}));
}
console.log('ok - challenge-only return, original order, minimal fields and stable repeat downloads');

const newSession = start(steps);
newSession.hint();
newSession.attempt(0.99, 0.99);
for (let i = 0; i < 3; i++) newSession.attempt(0, 0);
const second = create(lesson.toUpperCase(), newSession);
assert.notEqual(first.attemptId, second.attemptId);
const repeated = {...copy, attemptId: copy.attemptId.toUpperCase()};
const priorVersion = {...first, lessonId:other, answers:[good]};
const malformed = {...second, answers:[good]};
assert.deepEqual(aggregate(lesson, 3, [malformed, priorVersion, first, repeated, second, second]), {
  accepted:2, duplicate:2, invalid:1, other:1,
  steps:[
    {first:1, misses:1, hints:1, needsHelp:1},
    {first:1, misses:0, hints:1, needsHelp:1},
    {first:1, misses:2, hints:0, needsHelp:1}
  ]
});
assert.equal(aggregate(lesson, 3, [repeated, first]).steps[0].misses, 99);
assert.equal(aggregate(lesson, 3, [first, second]).accepted, 2);
console.log('ok - first valid copy wins, versions stay separate, hint and miss count as one assisted return');

const invalid = [
  null, undefined, [], false, 3, 'bad-json', {}, {...first, schema: 'v2'},
  {...first, name:'no'}, {...first, ['__proto__']:{}}, {...first, answers:[]},
  {...first, answers: new Array(3)}, {...first, answers:{length:3}}, {...first, answers:Array(25).fill(good)}
];
for (const value of ['', 42, 'a'.repeat(23), 'a'.repeat(25), 'g'.repeat(24), lesson + '\n', null]) {
  invalid.push({...first, lessonId:value}, {...first, attemptId:value});
  assert.throws(() => create(value, session));
  assert.throws(() => aggregate(value, 1, []));
}
for (const value of [null, '', false, 1, {misses:0}, {hinted:true}, {...good, x:0.55}, {...good, hinted:1},
  ...[-1, 0.5, null, '0', true, NaN, Infinity, 1000001, Number.MAX_SAFE_INTEGER].map(misses => ({...good, misses}))]) {
  invalid.push({...first, answers:[{misses:90,hinted:true}, good, value]});
}
const bad = aggregate(lesson, 3, invalid);
assert.equal(bad.invalid, invalid.length);
assert.deepEqual({...bad,invalid:0}, aggregate(lesson, 3, []));
assert.equal(aggregate(lesson, 3, [...invalid,first]).accepted, 1);
console.log('ok - ' + invalid.length + ' malformed records rejected without partial updates or reserved IDs');

for (const count of [0, -1, 1.5, 25, null, '3']) assert.throws(() => aggregate(lesson, count, []));
assert.throws(() => aggregate(lesson, 1, null));
for (const count of [1,24]) {
  const answers=Array(count).fill({misses:1000000, hinted:false});
  const result=aggregate(lesson, count, [{...first,answers}]);
  assert.equal(result.accepted, 1);
  assert.equal(result.steps.length, count);
  assert.equal(result.steps[count - 1].misses, 1000000);
}
console.log('ok - range boundaries and empty groups');

const {toCode,fromCode} = require('../src/returns.js');
const example = {schema:'clickdrill-return-1',lessonId:lesson,attemptId:id(),answers:[good,{misses:1000000,hinted:true}]};
const code = toCode(example);
assert.deepEqual(fromCode(code),example);
assert.deepEqual(fromCode('  '+code+' '),example);
assert.equal(aggregate(lesson,2,[example,fromCode(code)]).duplicate,1);
assert.deepEqual(fromCode(toCode({...example,answers:Array(24).fill(good)})).answers,Array(24).fill(good));
for(const v of [code+'/',code+'.',code+'h',code+'.1e4','',null,code.replace('CD1','CD2'),code.replace('1000000','1000001'),code+'.0'.repeat(23),'x'.repeat(450)]){
  assert.equal(fromCode(v),null);
}
console.log('ok - copied return matches the file, duplicates and malformed codes rejected');
