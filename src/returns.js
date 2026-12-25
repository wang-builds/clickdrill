// Optional, anonymous practice returns. IDs distinguish versions and attempts,
// not people. A JSON return is editable and cannot prove who completed a drill.
const DrillReturns = (() => {
  'use strict';
  const schema = 'clickdrill-return-1';
  const attempts = new WeakMap();
  const validId = value => typeof value === 'string' && /^[0-9a-f]{24}$/i.test(value);
  const size = n => Number.isInteger(n) && n >= 1 && n <= 24;
  const validAnswer = a => Number.isInteger(a.misses) && a.misses >= 0 &&
    a.misses <= 1000000 && typeof a.hinted === 'boolean';

  function id() {
    const bytes = globalThis.crypto.getRandomValues(new Uint8Array(12));
    return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
  }

  function create(lessonId, session) {
    if (!validId(lessonId)) throw new TypeError('Invalid lesson ID.');
    if (session?.mode !== 'test' || session.done !== true || !size(session.total)) {
      throw new RangeError('Finish an independent challenge first.');
    }
    const rows = session.results();
    if (!Array.isArray(rows) || rows.length !== session.total) {
      throw new RangeError('Incomplete challenge results.');
    }
    const answers = new Array(rows.length);
    for (const row of rows) {
      const i = row?.index;
      if (!Number.isInteger(i) || i < 0 || i >= answers.length || answers[i] || !validAnswer(row)) {
        throw new RangeError('Invalid challenge result.');
      }
      answers[i] = {misses: row.misses, hinted: row.hinted};
    }
    // Two downloads from the same challenge count once, even after a retry.
    if (!attempts.has(session)) attempts.set(session, id());
    return {schema, lessonId, attemptId: attempts.get(session), answers};
  }

  function exact(value, fields) {
    return !!value && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === fields.length &&
      fields.every(key => Object.prototype.hasOwnProperty.call(value, key));
  }

  // Validate a whole JSON record before incrementing any step or using its ID.
  function validRecord(r) {
    if (!exact(r, ['schema', 'lessonId', 'attemptId', 'answers']) ||
        r.schema !== schema || !validId(r.lessonId) || !validId(r.attemptId) ||
        !Array.isArray(r.answers) || !size(r.answers.length)) return false;
    for (const a of r.answers) {
      if (!exact(a, ['misses', 'hinted']) || !validAnswer(a)) return false;
    }
    return true;
  }

  function aggregate(lessonId, count, records) {
    if (!validId(lessonId)) throw new TypeError('Invalid lesson ID.');
    if (!size(count)) throw new RangeError('Expected 1 to 24 steps.');
    if (!Array.isArray(records)) throw new TypeError('Expected a list of returns.');
    const steps = Array.from({length: count}, () => ({first: 0, misses: 0, hints: 0, needsHelp: 0}));
    const summary = {accepted: 0, duplicate: 0, invalid: 0, other: 0, steps};
    const seen = new Set();
    for (const r of records) {
      if (!validRecord(r)) { summary.invalid++; continue; }
      if (r.lessonId.toLowerCase() !== lessonId.toLowerCase()) { summary.other++; continue; }
      if (r.answers.length !== count) { summary.invalid++; continue; }
      const key = r.attemptId.toLowerCase();
      if (seen.has(key)) { summary.duplicate++; continue; }
      seen.add(key);
      summary.accepted++;
      for (let i = 0; i < count; i++) {
        const a = r.answers[i], s = steps[i];
        s.misses += a.misses;
        if (a.hinted) s.hints++;
        if (a.hinted || a.misses > 0) s.needsHelp++;
        else s.first++;
      }
    }
    return summary;
  }
  // A plain text representation of the same return, suitable for a chat.
  // It contains neither an answer key nor a link, and requires no lookup.
  function toCode(value) {
    if (!validRecord(value)) throw new TypeError('Invalid return');
    const marks = value.answers.map(a => String(a.misses) + (a.hinted ? 'h' : ''));
    return ['CD1', value.lessonId, value.attemptId, marks.join('.')].join('/');
  }

  function fromCode(line) {
    if (typeof line !== 'string' || line.length > 300) return null;
    const parts = line.trim().split('/');
    if (parts.length !== 4 || parts[0] !== 'CD1') return null;
    const [,lessonId,attemptId,body] = parts;
    const answers = body.split('.').map(part => {
      if (!/^(0|[1-9]\d{0,6})h?$/.test(part)) return null;
      return {misses: parseInt(part, 10), hinted: part.endsWith('h')};
    });
    const record = {schema, lessonId, attemptId, answers};
    return validRecord(record) ? record : null;
  }
  return Object.freeze({id, create, aggregate, toCode, fromCode});
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DrillReturns;
