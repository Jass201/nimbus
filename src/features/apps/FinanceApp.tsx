import { useMemo, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { addMonths, format, subMonths } from 'date-fns';
import { Plus, Trash2, ChevronLeft, ChevronRight, Wallet, ArrowDownLeft, ArrowUpRight, Target } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Card, EmptyState, Segmented, Select, Progress } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useFinance, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/stores/utilities';
import { todayYmd, fmtDate } from '@/lib/date';
import { cn } from '@/lib/utils';

const schema = z.object({
  type: z.enum(['income', 'expense']),
  amount: z.coerce.number().positive('Enter an amount above 0').max(1e9),
  category: z.string().min(1),
  note: z.string().max(200),
  date: z.string().min(1, 'Pick a date'),
});
type Values = z.input<typeof schema>;
const COLORS = ['#9585F5', '#729CF5', '#75C99A', '#E8B66D', '#E87979', '#E079C4', '#5EC4D6', '#E88E6D', '#9295A3'];

export default function FinanceApp() {
  const { transactions, budgets, currency, add, remove, setBudget, setCurrency } = useFinance();
  const [month, setMonth] = useState(() => new Date());
  const [open, setOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const key = format(month, 'yyyy-MM');
  const money = (n: number) => new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n);
  const inMonth = transactions.filter(t => t.date.startsWith(key)).sort((a, b) => b.date.localeCompare(a.date));
  const income = inMonth.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0);
  const spent = inMonth.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
  const byCat = useMemo(() => {
    const m = new Map<string, number>();
    inMonth.filter(t => t.type === 'expense').forEach(t => m.set(t.category, (m.get(t.category) ?? 0) + t.amount));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [inMonth]);
  const last6 = Array.from({ length: 6 }, (_, i) => subMonths(month, 5 - i)).map(d => {
    const k = format(d, 'yyyy-MM'); const list = transactions.filter(t => t.date.startsWith(k));
    return { label: format(d, 'MMM'), spent: list.filter(t => t.type === 'expense').reduce((a, t) => a + t.amount, 0), income: list.filter(t => t.type === 'income').reduce((a, t) => a + t.amount, 0) };
  });
  const max = Math.max(1, ...last6.flatMap(x => [x.spent, x.income]));

  const { register, handleSubmit, control, watch, reset, setValue, formState: { errors } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { type: 'expense', amount: '' as unknown as number, category: EXPENSE_CATEGORIES[0], note: '', date: todayYmd() } });
  const type = watch('type');

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center"><Button variant="subtle" size="icon-sm" onClick={() => setMonth(subMonths(month, 1))} aria-label="Previous month"><ChevronLeft /></Button><span className="w-36 text-center font-semibold">{format(month, 'MMMM yyyy')}</span><Button variant="subtle" size="icon-sm" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><ChevronRight /></Button></div>
        <div className="ml-auto flex gap-2">
          <Select value={currency} onValueChange={setCurrency} className="w-24" ariaLabel="Currency" options={['EUR', 'USD', 'GBP', 'INR', 'JPY', 'CAD', 'AUD', 'CHF'].map(c => ({ value: c, label: c }))} />
          <Button variant="secondary" onClick={() => setBudgetOpen(true)}><Target /> Budgets</Button>
          <Button onClick={() => { reset({ type: 'expense', amount: '' as unknown as number, category: EXPENSE_CATEGORIES[0], note: '', date: todayYmd() }); setOpen(true); }}><Plus /> Add transaction</Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="flex items-center gap-1.5 text-xs text-muted"><ArrowDownLeft className="size-3.5 text-success" /> Income</p><p className="mt-1 text-2xl font-semibold text-success tnum">{money(income)}</p></Card>
        <Card className="p-4"><p className="flex items-center gap-1.5 text-xs text-muted"><ArrowUpRight className="size-3.5 text-danger" /> Expenses</p><p className="mt-1 text-2xl font-semibold tnum">{money(spent)}</p></Card>
        <Card className="p-4"><p className="text-xs text-muted">Balance</p><p className={cn('mt-1 text-2xl font-semibold tnum', income - spent < 0 && 'text-danger')}>{money(income - spent)}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-4">
          <p className="mb-3 text-sm font-semibold">Transactions</p>
          {inMonth.length === 0 ? <EmptyState icon={Wallet} title="No transactions this month" /> : (
            <ul>{inMonth.map(t => (
              <li key={t.id} className="group flex items-center gap-3 border-b border-border py-2.5 last:border-0">
                <span className={cn('grid size-8 place-items-center rounded-lg', t.type === 'income' ? 'bg-success/15 text-success' : 'bg-elevated text-muted')}>{t.type === 'income' ? <ArrowDownLeft className="size-4" /> : <ArrowUpRight className="size-4" />}</span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm">{t.note || t.category}</span><span className="block text-xs text-muted">{t.category} · {fmtDate(t.date, { relative: true })}</span></span>
                <span className={cn('font-medium tnum', t.type === 'income' && 'text-success')}>{t.type === 'income' ? '+' : '−'}{money(t.amount)}</span>
                <Button variant="subtle" size="icon-xs" className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => remove(t.id)} aria-label="Delete transaction"><Trash2 /></Button>
              </li>
            ))}</ul>
          )}
        </Card>
        <div className="flex flex-col gap-4">
          <Card className="p-4">
            <p className="mb-3 text-sm font-semibold">Spending by category</p>
            {byCat.length === 0 ? <p className="text-xs text-muted">No expenses yet.</p> : (
              <>
                <div className="mb-3 flex h-3 overflow-hidden rounded-full">{byCat.map(([c, v], i) => <div key={c} style={{ width: `${(v / spent) * 100}%`, background: COLORS[i % COLORS.length] }} title={c} />)}</div>
                <ul className="flex flex-col gap-2.5">{byCat.map(([c, v], i) => {
                  const b = budgets.find(x => x.category === c);
                  return (
                    <li key={c} className="text-sm">
                      <div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} /><span className="flex-1">{c}</span><span className="tnum">{money(v)}</span>{b && <span className="text-xs text-muted">/ {money(b.limit)}</span>}</div>
                      {b && <Progress value={(v / b.limit) * 100} className="mt-1.5" color={v > b.limit ? 'var(--danger)' : v > b.limit * 0.8 ? 'var(--warning)' : 'var(--success)'} />}
                    </li>
                  );
                })}</ul>
              </>
            )}
          </Card>
          <Card className="p-4">
            <p className="mb-3 text-sm font-semibold">Last 6 months</p>
            <div className="flex h-32 items-end gap-2" role="img" aria-label="Income and expenses over the last six months">
              {last6.map(m => (
                <div key={m.label} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-24 w-full items-end justify-center gap-0.5"><div className="w-1/2 rounded-t bg-success/70" style={{ height: `${(m.income / max) * 100}%` }} title={`Income ${money(m.income)}`} /><div className="w-1/2 rounded-t bg-primary/80" style={{ height: `${(m.spent / max) * 100}%` }} title={`Spent ${money(m.spent)}`} /></div>
                  <span className="text-[10px] text-muted">{m.label}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Add transaction">
          <form onSubmit={handleSubmit(v => { const p = schema.parse(v); add(p); setOpen(false); })} className="flex flex-col gap-4">
            <Controller control={control} name="type" render={({ field }) => <Segmented value={field.value} onChange={x => { field.onChange(x); setValue('category', x === 'income' ? INCOME_CATEGORIES[0] : EXPENSE_CATEGORIES[0]); }} options={[{ value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }]} className="self-start" />} />
            <Field label={`Amount (${currency})`} error={errors.amount?.message}><Input type="number" step="0.01" min="0" autoFocus {...register('amount')} placeholder="0.00" /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category"><Controller control={control} name="category" render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={(type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES).map(c => ({ value: c, label: c }))} />} /></Field>
              <Field label="Date" error={errors.date?.message}><Input type="date" {...register('date')} /></Field>
            </div>
            <Field label="Note"><Input {...register('note')} placeholder="Weekly groceries" /></Field>
            <DialogFooter><Button type="submit">Add</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
        <DialogContent title="Monthly budgets" description="Set a limit per category. Leave empty or 0 for no limit.">
          <div className="flex max-h-[60vh] flex-col gap-2 overflow-y-auto">
            {EXPENSE_CATEGORIES.map(c => (
              <label key={c} className="flex items-center gap-3 text-sm"><span className="flex-1">{c}</span><Input type="number" min={0} defaultValue={budgets.find(b => b.category === c)?.limit ?? ''} onBlur={e => setBudget(c, Number(e.target.value) || 0)} className="h-8 w-32" aria-label={`${c} budget`} placeholder="No limit" /></label>
            ))}
          </div>
          <DialogFooter><Button onClick={() => setBudgetOpen(false)}>Done</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
