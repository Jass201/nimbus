-- Per-dashboard appearance (accent, background, widget style, spacing...). Owner-scoped via existing RLS.
alter table public.dashboards add column if not exists look jsonb not null default '{}'::jsonb;
