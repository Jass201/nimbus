import * as React from 'react';
import { cn } from '@/lib/utils';

export const inputClass = 'flex h-9 w-full rounded-md border border-border bg-elevated px-3 text-sm text-text placeholder:text-muted outline-none transition-[border-color,box-shadow,background-color] duration-200 hover:border-[color-mix(in_srgb,var(--border)_60%,var(--text)_20%)] focus:border-primary/70 focus:ring-[3px] focus:ring-[var(--ring)]/25 disabled:opacity-50';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(inputClass, className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(inputClass, 'h-auto min-h-20 py-2 resize-y', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export function Label({ className, ...props }: React.LabelHTMLAttributes<HTMLLabelElement>) {
  return <label className={cn('text-xs font-medium text-muted', className)} {...props} />;
}

/** Labelled form field. Wrapping in <label> associates the text with the control for assistive tech. */
export function Field({ label, error, hint, children, className }: { label: string; error?: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={cn('flex flex-col gap-1.5', className)}>
      <span className="text-xs font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
      {error && <span className="text-xs text-danger" role="alert">{error}</span>}
    </label>
  );
}
