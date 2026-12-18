import { useCallback, useEffect, useState } from 'react';
import { Delete, History } from 'lucide-react';
import { Card, Segmented } from '@/components/ui/misc';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/* Safe expression evaluator (recursive descent, no eval). Supports + − × ÷ ^ % ( ) ! and functions. */
type Angle = 'deg' | 'rad';
export function evaluate(expr: string, angle: Angle = 'deg'): number {
  const src = expr.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/π/g, 'pi').replace(/√/g, 'sqrt').replace(/\s+/g, '');
  const toks = src.match(/\d*\.?\d+(?:e[+-]?\d+)?|[a-z]+|[-+*/^%()!]/gi);
  if (!toks || toks.join('') !== src) throw new Error('Invalid expression');
  let i = 0;
  const peek = () => toks[i], next = () => toks[i++];
  const toRad = (x: number) => (angle === 'deg' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (angle === 'deg' ? (x * 180) / Math.PI : x);
  const FN: Record<string, (x: number) => number> = {
    sin: x => Math.sin(toRad(x)), cos: x => Math.cos(toRad(x)), tan: x => Math.tan(toRad(x)),
    asin: x => fromRad(Math.asin(x)), acos: x => fromRad(Math.acos(x)), atan: x => fromRad(Math.atan(x)),
    sqrt: Math.sqrt, log: Math.log10, ln: Math.log, abs: Math.abs, exp: Math.exp,
  };
  const fact = (n: number) => { if (n < 0 || n > 170 || !Number.isInteger(n)) throw new Error('Invalid factorial'); let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; };
  function primary(): number {
    const t = next();
    if (t === undefined) throw new Error('Incomplete expression');
    if (t === '(') { const v = add(); if (next() !== ')') throw new Error('Missing )'); return v; }
    if (t === '-') return -power();
    if (t === '+') return power();
    if (/^\d|^\./.test(t)) return parseFloat(t);
    if (t === 'pi') return Math.PI;
    if (t === 'e') return Math.E;
    if (FN[t]) return FN[t](primary());
    throw new Error(`Unknown “${t}”`);
  }
  function postfix(): number { let v = primary(); while (peek() === '!' || peek() === '%') v = next() === '!' ? fact(v) : v / 100; return v; }
  function power(): number { const b = postfix(); if (peek() === '^') { next(); return Math.pow(b, power()); } return b; }
  function mul(): number { let v = power(); while (peek() === '*' || peek() === '/' || (peek() && /^[\d(a-z.]/i.test(peek()!))) { const op = /^[*/]$/.test(peek()!) ? next() : '*'; const r = power(); v = op === '*' ? v * r : v / r; } return v; }
  function add(): number { let v = mul(); while (peek() === '+' || peek() === '-') { const op = next(); const r = mul(); v = op === '+' ? v + r : v - r; } return v; }
  const v = add();
  if (i !== toks.length) throw new Error('Unexpected input');
  if (!Number.isFinite(v)) throw new Error('Not a number');
  return v;
}
const fmt = (v: number) => (Math.abs(v) >= 1e15 || (Math.abs(v) < 1e-9 && v !== 0) ? v.toExponential(8) : String(+v.toPrecision(12)));

export default function CalculatorApp() {
  const [mode, setMode] = useState<'standard' | 'scientific'>('standard');
  const [angle, setAngle] = useState<Angle>('deg');
  const [expr, setExpr] = useState('');
  const [error, setError] = useState('');
  const [history, setHistory] = useState<{ expr: string; result: string }[]>([]);
  let preview = '';
  try { preview = expr && !/[-+×÷*/^(]$/.test(expr) ? fmt(evaluate(expr, angle)) : ''; } catch { preview = ''; }

  const press = useCallback((k: string) => {
    setError('');
    if (k === 'C') return setExpr('');
    if (k === '⌫') return setExpr(e => e.slice(0, -1));
    if (k === '=') {
      setExpr(e => {
        if (!e) return e;
        try { const r = fmt(evaluate(e, angle)); setHistory(h => [{ expr: e, result: r }, ...h].slice(0, 30)); return r; }
        catch (err) { setError((err as Error).message); return e; }
      });
      return;
    }
    if (k === '±') return setExpr(e => (e.startsWith('-(') && e.endsWith(')') ? e.slice(2, -1) : e ? `-(${e})` : '-'));
    const fn = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'log', 'ln', '√'];
    setExpr(e => e + (fn.includes(k) ? `${k}(` : k === 'xʸ' ? '^' : k === 'x²' ? '^2' : k));
  }, [angle]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'INPUT' || e.ctrlKey || e.metaKey) return;
      const map: Record<string, string> = { Enter: '=', '=': '=', Backspace: '⌫', Escape: 'C', '*': '×', '/': '÷' };
      const k = map[e.key] ?? (/^[\d.+\-()^%!]$/.test(e.key) ? e.key : null);
      if (k) { e.preventDefault(); press(k); }
    };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, [press]);

  const std = [['C', '(', ')', '÷'], ['7', '8', '9', '×'], ['4', '5', '6', '-'], ['1', '2', '3', '+'], ['±', '0', '.', '=']];
  const sci = [['sin', 'cos', 'tan', 'π'], ['asin', 'acos', 'atan', 'e'], ['ln', 'log', '√', 'xʸ'], ['x²', '!', '%', '⌫']];
  const keyCls = (k: string) => cn('h-14 rounded-xl text-lg font-medium transition-colors', k === '=' ? 'bg-primary text-primary-fg hover:brightness-110' : /[÷×+\-]/.test(k) && k.length === 1 ? 'bg-elevated text-primary hover:bg-hover' : 'bg-elevated hover:bg-hover', k.length > 2 && 'text-sm');

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)]">
      <Card className="p-4">
        <div className="mb-3 flex items-center justify-between">
          <Segmented size="xs" value={mode} onChange={setMode} options={[{ value: 'standard', label: 'Standard' }, { value: 'scientific', label: 'Scientific' }]} />
          {mode === 'scientific' && <Segmented size="xs" value={angle} onChange={setAngle} options={[{ value: 'deg', label: 'DEG' }, { value: 'rad', label: 'RAD' }]} />}
        </div>
        <div className="mb-3 rounded-xl bg-bg p-4 text-right" aria-live="polite">
          <input value={expr} onChange={e => { setExpr(e.target.value); setError(''); }} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); press('='); } }} className="w-full bg-transparent text-right text-3xl font-semibold outline-none tnum" placeholder="0" aria-label="Expression" />
          <p className={cn('h-5 text-sm tnum', error ? 'text-danger' : 'text-muted')}>{error || (preview && preview !== expr ? `= ${preview}` : '')}</p>
        </div>
        {mode === 'scientific' && <div className="mb-2 grid grid-cols-4 gap-2">{sci.flat().map(k => <button key={k} onClick={() => press(k)} className={keyCls(k)} aria-label={k}>{k === '⌫' ? <Delete className="mx-auto size-5" /> : k}</button>)}</div>}
        <div className="grid grid-cols-4 gap-2">{std.flat().map(k => <button key={k} onClick={() => press(k)} className={keyCls(k)}>{k}</button>)}</div>
      </Card>
      <Card className="p-4">
        <div className="mb-2 flex items-center justify-between"><p className="flex items-center gap-2 text-sm font-semibold"><History className="size-4 text-muted" /> History</p>{history.length > 0 && <Button size="xs" variant="ghost" onClick={() => setHistory([])}>Clear</Button>}</div>
        {history.length === 0 ? <p className="text-xs text-muted">Results appear here. Click one to reuse it. Keyboard input works too.</p> : (
          <ul>{history.map((h, i) => <li key={i}><button onClick={() => setExpr(h.result)} className="w-full rounded-lg px-2 py-2 text-right hover:bg-hover"><span className="block text-xs text-muted tnum">{h.expr} =</span><span className="text-lg font-medium tnum">{h.result}</span></button></li>)}</ul>
        )}
      </Card>
    </div>
  );
}
