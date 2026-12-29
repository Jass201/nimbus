import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/misc';

export function PageHeader({ title, subtitle, actions, className }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <motion.h1 className="text-[1.6rem] font-semibold tracking-tight" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>{title}</motion.h1>
        {subtitle && <motion.p className="mt-0.5 text-sm text-muted" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.06, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>{subtitle}</motion.p>}
      </div>
      {actions && <motion.div className="flex flex-wrap items-center gap-2" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}>{actions}</motion.div>}
    </div>
  );
}

export function PageLoader() {
  return <div className="grid h-[50vh] place-items-center"><Spinner className="size-6" /></div>;
}
