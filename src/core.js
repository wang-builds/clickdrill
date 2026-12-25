// Shared by the editor's preview and the self-contained learner file.
const DrillCore = (() => {
  'use strict';

  const limit = 20;
  const tolerance = 4 * Number.EPSILON;
  const unit = n => Number.isFinite(n) && n >= 0 && n <= 1;

  function valid(rect) {
    return !!rect && unit(rect.x) && unit(rect.y) &&
      unit(rect.w) && rect.w > 0 && unit(rect.h) && rect.h > 0 &&
      rect.x + rect.w <= 1 + tolerance && rect.y + rect.h <= 1 + tolerance;
  }

  // The screen and the hotspot may be normalized in different operations.
  // Include the four edges, allowing only arithmetic rounding at those edges.
  function hit(rect, x, y) {
    return valid(rect) && unit(x) && unit(y) &&
      x >= rect.x - tolerance && x <= rect.x + rect.w + tolerance &&
      y >= rect.y - tolerance && y <= rect.y + rect.h + tolerance;
  }

  // Keep author-supplied labels on one line. Never serialize a step object,
  // its hint, image, click coordinates or other metadata into a report.
  function label(value) {
    if (typeof value !== 'string') return '';
    return value.replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]+/g, ' ').trim();
  }

  function start(steps, mode = 'test', indices) {
    if (!Array.isArray(steps)) throw new TypeError('Expected a list of steps.');
    if (!['guide', 'test', 'retry'].includes(mode)) throw new RangeError('Unknown practice mode.');
    if (indices === undefined) indices = Array.from(steps.keys());
    if (!Array.isArray(indices)) throw new TypeError('Expected a list of step indices.');
    const seen = new Set();
    // Snapshot targets and order. A later edit or retry cannot change this run.
    const order = Array.from(indices, index => {
      if (!Number.isInteger(index) || index < 0 || index >= steps.length || seen.has(index)) {
        throw new RangeError('Invalid or repeated step index.');
      }
      seen.add(index);
      const step = steps[index];
      if (!valid(step?.target)) throw new RangeError('Invalid target at step ' + (index + 1));
      const {x, y, w, h} = step.target;
      return {index, prompt: label(step.prompt), target: {x, y, w, h}};
    });

    const records = [];
    let points = [];
    let misses = 0;
    let hinted = false;
    const current = () => order[records.length];

    function hint() {
      if (!current()) return false;
      hinted = true;
      return true;
    }

    function attempt(x, y) {
      const step = current();
      if (!step || !unit(x) || !unit(y)) return false;
      if (!hit(step.target, x, y)) {
        misses++;
        if (points.length < limit) points.push({x, y});
        return false;
      }
      const first = mode !== 'guide' && !hinted && misses === 0;
      records.push({index: step.index, misses, hinted, first, points});
      points = [];
      misses = 0;
      hinted = false;
      return true;
    }

    function results() {
      return records.map(r => ({...r, points: r.points.map(p => ({...p}))}));
    }

    function retry() {
      return records.filter(r => r.misses > 0 || r.hinted).map(r => r.index);
    }

    function report(title, source, lang = 'zh') {
      const en = lang === 'en';
      const t = (zh, english) => en ? english : zh;
      const names = {
        guide: t('跟练', 'Guided practice'),
        test: t('独立练习', 'Independent practice'),
        retry: t('重练', 'Retry')
      };
      const yes = t('是', 'Yes'), no = t('否', 'No');
      const lines = [
        label(title) || t('未命名练习', 'Untitled practice'),
        names[mode] + ' · ' + t('本轮完成 ', 'Completed this round ') + records.length + ' / ' + order.length,
        t('本记录仅供练习复盘，不能作为能力认证。', 'Practice review only. This is not a certification.')
      ];
      if (mode === 'guide') {
        lines.push(t('跟练时已显示目标，不计独立首击。', 'Targets were visible. Independent first attempts were not assessed.'));
      }
      records.forEach((r, i) => {
        const name = label(source?.[r.index]?.prompt) || order[i].prompt;
        const first = mode === 'guide' ? t('未评估', 'Not assessed') : r.first ? yes : no;
        lines.push('', t('第 ' + (r.index + 1) + ' 步', 'Step ' + (r.index + 1)) + (name ? ' · ' + name : ''),
          t('独立首击命中 ', 'First hit without hints ') + first +
          t(' · 点错 ', ' · Misses ') + r.misses + t(' 次 · 主动查看提示 ', ' · Hint requested ') + (r.hinted ? yes : no));
      });
      return lines.join('\n') + '\n';
    }

    return Object.freeze({
      mode,
      get index() { return current()?.index ?? -1; },
      get done() { return records.length === order.length; },
      get progress() { return records.length; },
      get total() { return order.length; },
      get hinted() { return hinted; },
      hint, attempt, results, retry, report
    });
  }

  return Object.freeze({hit, start});
})();

if (typeof module !== 'undefined' && module.exports) module.exports = DrillCore;
