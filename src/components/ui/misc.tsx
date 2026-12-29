import * as React from 'react';
import * as T from '@radix-ui/react-tooltip';
import * as P from '@radix-ui/react-popover';
import * as Tabs from '@radix-ui/react-tabs';
import * as Sw from '@radix-ui/react-switch';
import * as Cb from '@radix-ui/react-checkbox';
import * as Sl from '@radix-ui/react-slider';
import * as S from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

/* Tooltip */
export const TooltipProvider = T.Provider;
export function Tooltip({ content, children, side = 'top', disabled }: { content: React.ReactNode; children: React.ReactNode; side?: T.TooltipContentProps['side']; disabled?: boolean }) {
  if (disabled) return <>{children}</>;
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal><T.Content side={side} sideOffset={6} className="ds-pop z-[60] rounded-md border border-border bg-elevated px-2 py-1 text-xs text-text shadow-lg">{content}</T.Content></T.Portal>
    </T.Root>
  );
}

/* Popover */
export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export const PopoverClose = P.Close;
export function PopoverContent({ className, align = 'end', ...p }: P.PopoverContentProps) {
  return <P.Portal><P.Content align={align} sideOffset={8} className={cn('ds-pop z-50 rounded-xl border border-border bg-elevated p-3 shadow-xl shadow-black/30 focus:outline-none', className)} {...p} /></P.Portal>;
}

/* Tabs */
export const TabsRoot = Tabs.Root;
export const TabsContent = Tabs.Content;
export function TabsList({ className, ...p }: Tabs.TabsListProps) {
  return <Tabs.List className={cn('inline-flex items-center gap-1 rounded-lg bg-elevated p-1', className)} {...p} />;
}
export function TabsTrigger({ className, ...p }: Tabs.TabsTriggerProps) {
  return <Tabs.Trigger className={cn('rounded-md px-3 py-1.5 text-[13px] font-medium text-muted transition-colors hover:text-text data-[state=active]:bg-card data-[state=active]:text-text data-[state=active]:shadow-sm cursor-pointer', className)} {...p} />;
}

/* Segmented control (simple buttons) */
export function Segmented<T extends string>({ value, onChange, options, className, size = 'sm' }: { value: T; onChange: (v: T) => void; options: { value: T; label: React.ReactNode }[]; className?: string; size?: 'xs' | 'sm' }) {
  const id = React.useId();
  return (
    <div role="radiogroup" className={cn('inline-flex items-center gap-0.5 rounded-lg bg-elevated p-0.5 border border-border', className)}>
      {options.map(o => (
        <button type="button" key={o.value} role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('relative rounded-md font-medium transition-colors duration-200 cursor-pointer', size === 'xs' ? 'px-2 py-1 text-xs' : 'px-3 py-1.5 text-[13px]',
            value === o.value ? 'text-primary-fg' : 'text-muted hover:text-text')}>
          {value === o.value && <motion.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-md bg-primary" aria-hidden />}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/* Switch */
export function Switch({ className, ...p }: Sw.SwitchProps) {
  return (
    <Sw.Root className={cn('group/sw relative h-5 w-9 shrink-0 cursor-pointer rounded-full bg-border transition-colors duration-300 data-[state=checked]:bg-primary', className)} {...p}>
      <Sw.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow transition-[transform,width] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] group-active/sw:w-5 data-[state=checked]:translate-x-[18px] data-[state=checked]:group-active/sw:translate-x-[14px]" />
    </Sw.Root>
  );
}

/* Checkbox */
export function Checkbox({ className, ...p }: Cb.CheckboxProps) {
  return (
    <Cb.Root className={cn('peer grid size-[18px] shrink-0 cursor-pointer place-items-center rounded-[5px] border border-[color-mix(in_srgb,var(--muted)_60%,transparent)] transition-colors hover:border-primary data-[state=checked]:border-primary data-[state=checked]:bg-primary', className)} {...p}>
      <Cb.Indicator className="ds-check-pop"><Check className="size-3 text-primary-fg" strokeWidth={3} /></Cb.Indicator>
    </Cb.Root>
  );
}

/* Slider */
export function Slider({ className, ...p }: Sl.SliderProps) {
  return (
    <Sl.Root className={cn('relative flex h-4 w-full touch-none select-none items-center cursor-pointer group', className)} {...p}>
      <Sl.Track className="relative h-1 grow overflow-hidden rounded-full bg-border"><Sl.Range className="absolute h-full bg-primary" /></Sl.Track>
      <Sl.Thumb className="block size-3 rounded-full bg-white shadow opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity focus:outline-none" aria-label="Value" />
    </Sl.Root>
  );
}

/* Select */
export function Select({ value, onValueChange, options, placeholder, className, ariaLabel }: { value: string; onValueChange: (v: string) => void; options: { value: string; label: React.ReactNode }[]; placeholder?: string; className?: string; ariaLabel?: string }) {
  return (
    <S.Root value={value} onValueChange={onValueChange}>
      <S.Trigger aria-label={ariaLabel} className={cn('flex h-9 w-full items-center justify-between gap-2 rounded-md border border-border bg-elevated px-3 text-sm text-text outline-none focus:ring-2 focus:ring-[var(--ring)]/30 cursor-pointer', className)}>
        <S.Value placeholder={placeholder} />
        <S.Icon><ChevronDown className="size-4 text-muted" /></S.Icon>
      </S.Trigger>
      <S.Portal>
        <S.Content position="popper" sideOffset={4} className="ds-pop z-[70] max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-border bg-elevated shadow-xl">
          <S.Viewport className="p-1">
            {options.map(o => (
              <S.Item key={o.value} value={o.value} className="relative flex cursor-pointer select-none items-center rounded-md py-1.5 pl-7 pr-2 text-sm outline-none data-[highlighted]:bg-hover">
                <S.ItemIndicator className="absolute left-2"><Check className="size-3.5 text-primary" /></S.ItemIndicator>
                <S.ItemText>{o.label}</S.ItemText>
              </S.Item>
            ))}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}

/* Card */
export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('ds-card rounded-xl border border-border bg-card', className)} {...p} />;
}

export function Badge({ className, color, ...p }: React.HTMLAttributes<HTMLSpanElement> & { color?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium', !color && 'bg-elevated text-muted', className)}
    style={color ? { background: `color-mix(in srgb, ${color} 18%, transparent)`, color } : undefined} {...p} />;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-border bg-elevated px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted">{children}</kbd>;
}

export function Progress({ value, className, color }: { value: number; className?: string; color?: string }) {
  return (
    <div className={cn('h-1.5 w-full overflow-hidden rounded-full bg-border', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className="ds-bar h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]" style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: color ?? 'var(--primary)' }} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action, className }: { icon: React.ComponentType<{ className?: string }>; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('ds-empty flex flex-col items-center justify-center gap-2 px-6 py-10 text-center', className)}>
      <div className="ds-float grid size-11 place-items-center rounded-xl bg-elevated text-muted"><Icon className="size-5" /></div>
      <p className="text-sm font-medium">{title}</p>
      {description && <p className="max-w-xs text-xs text-muted">{description}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent text-muted', className)} role="status" aria-label="Loading" />;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('ds-shimmer rounded-md bg-elevated', className)} />;
}
