import * as React from 'react';
import * as DM from '@radix-ui/react-dropdown-menu';
import * as CM from '@radix-ui/react-context-menu';
import { cn } from '@/lib/utils';

const content = 'ds-pop z-50 min-w-44 overflow-hidden rounded-lg border border-border bg-elevated p-1 text-sm shadow-xl shadow-black/30';
const item = 'relative flex cursor-pointer select-none items-center gap-2 rounded-md px-2 py-1.5 outline-none data-[highlighted]:bg-hover data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:text-muted';

export const DropdownMenu = DM.Root;
export const DropdownMenuTrigger = DM.Trigger;
export function DropdownMenuContent({ className, align = 'end', ...p }: DM.DropdownMenuContentProps) {
  return <DM.Portal><DM.Content align={align} sideOffset={6} className={cn(content, className)} {...p} /></DM.Portal>;
}
export function DropdownMenuItem({ className, danger, ...p }: DM.DropdownMenuItemProps & { danger?: boolean }) {
  return <DM.Item className={cn(item, danger && 'text-danger [&_svg]:text-danger', className)} {...p} />;
}
export const DropdownMenuSeparator = () => <DM.Separator className="my-1 h-px bg-border" />;
export const DropdownMenuLabel = ({ children }: { children: React.ReactNode }) => <DM.Label className="px-2 py-1 text-xs text-muted">{children}</DM.Label>;
export const DropdownMenuSub = DM.Sub;
export function DropdownMenuSubTrigger({ className, ...p }: DM.DropdownMenuSubTriggerProps) { return <DM.SubTrigger className={cn(item, className)} {...p} />; }
export function DropdownMenuSubContent({ className, ...p }: DM.DropdownMenuSubContentProps) { return <DM.Portal><DM.SubContent className={cn(content, className)} {...p} /></DM.Portal>; }

export const ContextMenu = CM.Root;
export const ContextMenuTrigger = CM.Trigger;
export function ContextMenuContent({ className, ...p }: CM.ContextMenuContentProps) { return <CM.Portal><CM.Content className={cn(content, className)} {...p} /></CM.Portal>; }
export function ContextMenuItem({ className, danger, ...p }: CM.ContextMenuItemProps & { danger?: boolean }) { return <CM.Item className={cn(item, danger && 'text-danger [&_svg]:text-danger', className)} {...p} />; }
export const ContextMenuSeparator = () => <CM.Separator className="my-1 h-px bg-border" />;
export const ContextMenuSub = CM.Sub;
export function ContextMenuSubTrigger({ className, ...p }: CM.ContextMenuSubTriggerProps) { return <CM.SubTrigger className={cn(item, className)} {...p} />; }
export function ContextMenuSubContent({ className, ...p }: CM.ContextMenuSubContentProps) { return <CM.Portal><CM.SubContent className={cn(content, className)} {...p} /></CM.Portal>; }
