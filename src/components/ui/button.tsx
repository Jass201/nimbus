import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-[color,background-color,border-color,filter,transform] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] cursor-pointer select-none',
  {
    variants: {
      variant: {
        default: 'bg-primary text-primary-fg hover:brightness-110',
        secondary: 'bg-elevated text-text border border-border hover:bg-[color-mix(in_srgb,var(--elevated)_80%,var(--text)_6%)]',
        outline: 'border border-border bg-transparent hover:bg-hover',
        ghost: 'hover:bg-hover text-text',
        subtle: 'text-muted hover:text-text hover:bg-hover',
        danger: 'bg-danger text-white hover:brightness-110',
        link: 'text-primary underline-offset-4 hover:underline px-0',
      },
      size: {
        default: 'h-9 px-4',
        sm: 'h-8 px-3 text-[13px]',
        xs: 'h-7 px-2 text-xs rounded-sm',
        lg: 'h-10 px-5',
        icon: 'size-9',
        'icon-sm': 'size-8',
        'icon-xs': 'size-7 rounded-sm',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> { asChild?: boolean; }

/** A soft ripple from where you pressed. Drawn in its own clipped layer so badges on the button aren't cut off. */
function ripple(e: React.PointerEvent<HTMLElement>) {
  if (document.documentElement.classList.contains('reduce-motion') || e.button !== 0) return;
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  let host = el.querySelector<HTMLSpanElement>(':scope > .ds-ripple-host');
  if (!host) { host = document.createElement('span'); host.className = 'ds-ripple-host'; el.appendChild(host); }
  const s = document.createElement('span');
  const size = Math.max(r.width, r.height) * 2.2;
  s.className = 'ds-ripple';
  Object.assign(s.style, { width: `${size}px`, height: `${size}px`, left: `${e.clientX - r.left - size / 2}px`, top: `${e.clientY - r.top - size / 2}px` });
  host.appendChild(s);
  s.addEventListener('animationend', () => s.remove(), { once: true });
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, onPointerDown, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button';
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} onPointerDown={(e: React.PointerEvent<HTMLButtonElement>) => { if (variant !== 'link') ripple(e); onPointerDown?.(e); }} {...props} />;
});
Button.displayName = 'Button';
