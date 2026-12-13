// The same pure functions run in the browser and in the Node test suite.
const GPA = (() => {
  'use strict';
  const EPS = 1e-10;
  const number = (value, min, max, digits = 2) => {
    if (!['string', 'number'].includes(typeof value) || !/^\d+(\.\d+)?$/.test(value)) return null;
    const n = Number(value);
    return n >= min && n <= max && (String(value).split('.')[1] || '').length <= digits ? n : null;
  };
  const point = score => score < 60 ? 0 : Math.min(4, (score - 50) / 10);
  const grade = row => {
    const direct = row.unit === 'gp';
    const val = number(row.value, 0, direct ? 4 : 100, direct ? 2 : 0);
    return val === null ? null : direct ? val : point(val);
  };
  const credit = row => number(row.credit, 0.01, 999);
  function summary(rows) {
    let credits = 0, sum = 0, count = 0, pending = 0, invalid = 0;
    for (const row of rows) {
      if (!row.on) continue;
      const c = credit(row), p = grade(row);
      if (c === null || p === null) {
        if ((c === null && row.credit !== '') || (p === null && row.value !== '')) invalid++;
        else pending++;
        continue;
      }
      credits += c;
      sum += c * p;
      count++;
    }
    credits = +credits.toFixed(2);
    return { credits, sum, count, pending, invalid, avg: credits ? sum / credits : null };
  }
  function forecast(rows, index, target) {
    const row = rows[index];
    if (!row || !row.on || credit(row) === null || target === null) return null;
    const rest = summary(rows.filter((_, i) => i !== index));
    const c = credit(row);
    const average = p => (rest.sum + c * p) / (rest.credits + c);
    const max = average(4);
    let needed = null;
    if (max + EPS >= target) {
      if (row.unit === 'gp') {
        needed = Math.max(0, Math.min(400, Math.ceil(((target * (rest.credits + c) - rest.sum) / c) * 100 - EPS))) / 100;
      } else {
        for (let s = 60; s <= 90; s++) {
          if (average(point(s)) + EPS >= target) { needed = s; break; }
        }
      }
    }
    return { needed, max, weight: c / (rest.credits + c) };
  }
  function cumulative(stats, credits, avg) {
    const c = number(credits, 0, 9999), a = number(avg, 0, 4, 4);
    if (c === null || (c > 0 && a === null) || c + stats.credits === 0) return null;
    return (stats.sum + c * (a || 0)) / (stats.credits + c);
  }
  function parseBackup(raw) {
    const data = JSON.parse(raw);
    if (data?.version !== 1 || !Array.isArray(data.rows) || data.rows.length > 300) throw Error('无效备份');
    const field = v => {
      if (typeof v !== 'string' || v.length > 12 || !/^\d*\.?\d*$/.test(v)) throw Error('无效数字');
      return v;
    };
    const rows = data.rows.map(({ name, credit, value, unit, on }) => {
      if (typeof name !== 'string' || name.length > 48 || !['score','gp'].includes(unit) || typeof on !== 'boolean') throw Error('无效课程');
      return { name, credit: field(credit), value: field(value), unit, on };
    });
    return { version: 1, rows, target: field(data.target), past: field(data.past), old: field(data.old), demo: false };
  }
  return { number, point, grade, credit, summary, forecast, cumulative, parseBackup, EPS };
})();
if (typeof module !== 'undefined') module.exports = GPA;
