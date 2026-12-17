// Tiny natural-language helpers used by the assistant: dates, maths and unit conversion. No network needed.
import { ymd, pad } from './core.js';

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/** Pull a date and/or time out of free text. Returns {date, time, rest, found}. */
export function parseWhen(text, base = new Date()) {
  let s = ' ' + text + ' ', date = null, time = null;
  const cut = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
  const d0 = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const addDays = n => { const d = new Date(d0); d.setDate(d.getDate() + n); return d; };
  let m;

  if ((m = cut(/\b(\d{4})-(\d{2})-(\d{2})\b/))) date = new Date(+m[1], +m[2] - 1, +m[3]);
  else if (cut(/\bday after tomorrow\b/i)) date = addDays(2);
  else if (cut(/\b(?:tomorrow|tmrw|tmr)\b/i)) date = addDays(1);
  else if (cut(/\btonight\b/i)) { date = d0; time = '20:00'; }
  else if (cut(/\btoday\b/i)) date = d0;
  else if ((m = cut(/\bin (\d+|a|an|one|two|three) (day|week|month)s?\b/i))) {
    const n = { a: 1, an: 1, one: 1, two: 2, three: 3 }[m[1].toLowerCase()] ?? +m[1];
    date = m[2].toLowerCase() === 'day' ? addDays(n) : m[2].toLowerCase() === 'week' ? addDays(7 * n) : new Date(d0.getFullYear(), d0.getMonth() + n, d0.getDate());
  }
  else if (cut(/\bnext week\b/i)) date = addDays(7);
  else if ((m = cut(new RegExp(`\\b(?:on |this |next )?(${WEEKDAYS.join('|')}|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\\b`, 'i')))) {
    const w = m[1].toLowerCase().slice(0, 3);
    const idx = WEEKDAYS.findIndex(d => d.startsWith(w));
    let diff = (idx - d0.getDay() + 7) % 7; if (diff === 0) diff = 7;
    if (/next/i.test(m[0]) && diff < 7) diff += 0; // "next friday" ≈ upcoming friday
    date = addDays(diff);
  }
  else if ((m = cut(new RegExp(`\\b(?:on )?(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTHS.join('|')})[a-z]*\\.?(?:\\s+(\\d{4}))?\\b`, 'i'))) ||
           (m = cut(new RegExp(`\\b(?:on )?(${MONTHS.join('|')})[a-z]*\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, 'i')))) {
    const isDayFirst = /^\d/.test(m[1]);
    const day = +(isDayFirst ? m[1] : m[2]);
    const mon = MONTHS.indexOf((isDayFirst ? m[2] : m[1]).toLowerCase().slice(0, 3));
    let y = m[3] ? +m[3] : d0.getFullYear();
    date = new Date(y, mon, day);
    if (!m[3] && date < d0) date.setFullYear(y + 1);
  }

  if ((m = cut(/\b(?:at |@ ?)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i))) {
    let h = +m[1] % 12; if (/p/i.test(m[3])) h += 12; time = `${pad(h)}:${m[2] || '00'}`;
  } else if ((m = cut(/\b(?:at |@ ?)?([01]?\d|2[0-3]):([0-5]\d)\b/))) time = `${pad(+m[1])}:${m[2]}`;
  else if (cut(/\b(?:at )?noon\b/i)) time = '12:00';
  else if (cut(/\b(?:at )?midnight\b/i)) time = '00:00';
  else if ((m = cut(/\bat (\d{1,2})\b/i))) { let h = +m[1]; if (h < 7) h += 12; time = `${pad(h)}:00`; }

  const rest = s.replace(/\s+/g, ' ').replace(/\s+(on|at|for|by)\s*$/i, '').trim();
  return { date: date ? ymd(date) : null, time, rest, found: !!(date || time) };
}

/* ---------------- safe maths (no eval) ---------------- */
const FN = { sqrt: Math.sqrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, log: Math.log10, ln: Math.log, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp };
export function calc(expr) {
  const src = expr.toLowerCase().replace(/×|x(?=\s*[\d(])/g, '*').replace(/÷/g, '/').replace(/π/g, 'pi').replace(/,/g, '').replace(/\*\*/g, '^');
  const toks = src.match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[-+*/^%()!]/g);
  if (!toks || toks.join('') !== src.replace(/\s+/g, '')) return null;
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  function primary() {
    const t = next();
    if (t === '(') { const v = add(); if (next() !== ')') throw 0; return v; }
    if (t === '-') return -power();
    if (t === '+') return power();
    if (/^\d|^\./.test(t)) return parseFloat(t);
    if (t === 'pi') return Math.PI;
    if (t === 'e') return Math.E;
    if (FN[t]) { const v = primary(); return FN[t](v); }
    throw 0;
  }
  function postfix() { let v = primary(); while (peek() === '!' || peek() === '%') { const o = next(); v = o === '!' ? fact(v) : v / 100; } return v; }
  const fact = n => { if (n < 0 || n > 170 || n % 1) throw 0; let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  function power() { const b = postfix(); if (peek() === '^') { next(); return Math.pow(b, power()); } return b; }
  function mul() { let v = power(); while (peek() === '*' || peek() === '/' || (peek() && /^[\d(a-z]/.test(peek()))) { const o = /^[*/]$/.test(peek()) ? next() : '*'; const r = power(); v = o === '*' ? v * r : v / r; } return v; }
  function add() { let v = mul(); while (peek() === '+' || peek() === '-') { const o = next(); const r = mul(); v = o === '+' ? v + r : v - r; } return v; }
  try { const v = add(); if (i !== toks.length || !isFinite(v)) return null; return v; } catch { return null; }
}
export const fmtNum = v => Math.abs(v) >= 1e15 || (Math.abs(v) < 1e-6 && v !== 0) ? v.toExponential(4) : (+v.toPrecision(12)).toLocaleString(undefined, { maximumFractionDigits: 8 });

/* ---------------- unit conversion ---------------- */
const U = {
  // length (m)
  mm: ['len', .001], cm: ['len', .01], m: ['len', 1], meter: ['len', 1], metre: ['len', 1], km: ['len', 1000], kilometer: ['len', 1000], kilometre: ['len', 1000],
  in: ['len', .0254], inch: ['len', .0254], inches: ['len', .0254], ft: ['len', .3048], foot: ['len', .3048], feet: ['len', .3048], yd: ['len', .9144], yard: ['len', .9144],
  mi: ['len', 1609.344], mile: ['len', 1609.344], nmi: ['len', 1852],
  // mass (kg)
  mg: ['mass', 1e-6], g: ['mass', .001], gram: ['mass', .001], kg: ['mass', 1], kilo: ['mass', 1], kilogram: ['mass', 1], t: ['mass', 1000], tonne: ['mass', 1000],
  oz: ['mass', .0283495], ounce: ['mass', .0283495], lb: ['mass', .453592], lbs: ['mass', .453592], pound: ['mass', .453592], st: ['mass', 6.35029], stone: ['mass', 6.35029],
  // volume (l)
  ml: ['vol', .001], cl: ['vol', .01], dl: ['vol', .1], l: ['vol', 1], liter: ['vol', 1], litre: ['vol', 1], tsp: ['vol', .00492892], tbsp: ['vol', .0147868],
  floz: ['vol', .0295735], cup: ['vol', .24], pint: ['vol', .473176], quart: ['vol', .946353], gal: ['vol', 3.78541], gallon: ['vol', 3.78541],
  // speed (m/s)
  'm/s': ['spd', 1], kmh: ['spd', 1 / 3.6], 'km/h': ['spd', 1 / 3.6], kph: ['spd', 1 / 3.6], mph: ['spd', .44704], knot: ['spd', .514444], kn: ['spd', .514444],
  // data (bytes)
  b: ['data', 1], byte: ['data', 1], kb: ['data', 1e3], mb: ['data', 1e6], gb: ['data', 1e9], tb: ['data', 1e12], kib: ['data', 1024], mib: ['data', 1048576], gib: ['data', 1073741824],
  // time (s)
  ms: ['time', .001], s: ['time', 1], sec: ['time', 1], second: ['time', 1], min: ['time', 60], minute: ['time', 60], h: ['time', 3600], hr: ['time', 3600], hour: ['time', 3600],
  day: ['time', 86400], week: ['time', 604800], year: ['time', 31557600],
  // area (m²)
  m2: ['area', 1], sqm: ['area', 1], km2: ['area', 1e6], ha: ['area', 1e4], hectare: ['area', 1e4], acre: ['area', 4046.86], sqft: ['area', .092903], ft2: ['area', .092903],
};
const TEMP = { c: 'c', celsius: 'c', '°c': 'c', f: 'f', fahrenheit: 'f', '°f': 'f', k: 'k', kelvin: 'k' };
const norm = u => { u = u.toLowerCase().replace(/\.$/, ''); if (U[u] || TEMP[u]) return u; if (u.endsWith('es') && U[u.slice(0, -2)]) return u.slice(0, -2); if (u.endsWith('s') && U[u.slice(0, -1)]) return u.slice(0, -1); return u; };

export function convert(value, from, to) {
  from = norm(from); to = norm(to);
  if (TEMP[from] && TEMP[to]) {
    const f = TEMP[from], t = TEMP[to];
    const c = f === 'c' ? value : f === 'f' ? (value - 32) * 5 / 9 : value - 273.15;
    const r = t === 'c' ? c : t === 'f' ? c * 9 / 5 + 32 : c + 273.15;
    return { value: r, from: '°' + f.toUpperCase(), to: t === 'k' ? 'K' : '°' + t.toUpperCase() };
  }
  const a = U[from], b = U[to];
  if (!a || !b || a[0] !== b[0]) return null;
  return { value: value * a[1] / b[1], from, to };
}
