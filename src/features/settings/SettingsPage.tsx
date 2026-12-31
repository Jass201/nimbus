import { useEffect, useRef, useState } from 'react';
import { NavLink, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { format, formatDistanceToNow } from 'date-fns';
import { set as idbSet, del as idbDel, get as idbGet, keys as idbKeys, delMany as idbDelMany } from 'idb-keyval';
import { User, Palette, LayoutDashboard, Bell, Plug, Database, Shield, Cloud, Copy, Check, Download, Upload, Trash2, RotateCcw, ExternalLink, Music2, CloudSun, CalendarDays, LogOut, RefreshCw, Image as ImageIcon, Save, MonitorPause, Square, Sunrise, Waves, Grip, Grid3x3, Layers, Moon, Disc3, PanelsTopLeft, ChevronUp, ChevronDown, PanelLeft, PanelBottom, Minus as MinusIcon } from 'lucide-react';
import { THEMES, STYLES, FONTS, themeById } from '@/app/themes';
import { startStandby } from '@/features/standby/Standby';
import { STANDBY_TILES } from '@/features/standby/StandbyDashboard';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Card, Select, Switch, Segmented, Badge, Spinner, Slider } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useSettings, useStandbySettings, useDockSettings, DOCK_DEFAULTS, ACCENTS, type DockSettings } from '@/stores/settings';
import { NavIcon, DOCK_ITEMS, ITEM_COLORS, type IconTheme } from '@/components/layout/navIcons';
import { NAV } from '@/components/layout/nav';
import { useDashboards } from '@/stores/dashboards';
import { useCalendar } from '@/stores/calendar';
import { cn, downloadFile } from '@/lib/utils';
import { exportBackup, restoreData, listSnapshots, takeSnapshot, deleteSnapshot, type Snapshot } from '@/services/backup';
import { getSupabase, useSupabaseSession } from '@/services/supabase';
import { syncNow, useSyncStatus } from '@/services/sync';
import { login, disconnect, redirectUri, useSpotifyAuth, SCOPES } from '@/features/music/spotify/auth';
import { useSpotifyProfile } from '@/features/music/spotify/hooks';
import { parseICS, toICS } from '@/features/calendar/ics';
import { STORAGE_PREFIX } from '@/stores/persist';
import { usePlayer } from '@/features/music/player';
import { MusicServiceSwitch } from '@/features/music/components';
import { googleLogin, googleLogout, useGoogleStatus } from '@/features/music/youtube/auth';
import { useDynamicColor } from '@/stores/dynamicColor';

const SECTIONS = [
  { id: 'general', label: 'General', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'navigation', label: 'Navigation', icon: PanelsTopLeft },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'standby', label: 'Standby', icon: MonitorPause },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'account', label: 'Account & sync', icon: Cloud },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'privacy', label: 'Privacy', icon: Shield },
] as const;

export default function SettingsPage() {
  const { section = 'general' } = useParams();
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => { navRef.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [section]);
  return (
    <div>
      <PageHeader title="Settings" subtitle="Changes save automatically on this device." />
      <div className="flex flex-col gap-6 md:flex-row">
        <nav ref={navRef} className="flex shrink-0 gap-1 overflow-x-auto md:w-52 md:flex-col" aria-label="Settings sections">
          {SECTIONS.map(s => <NavLink key={s.id} to={`/settings/${s.id}`} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted transition-colors hover:text-text', (isActive || section === s.id) && 'text-text')}>{section === s.id && <motion.span layoutId="settings-nav" className="absolute inset-0 rounded-lg bg-hover" aria-hidden />}<s.icon className="relative size-4" /><span className="relative">{s.label}</span></NavLink>)}
        </nav>
        <div key={section} className="ds-stagger flex min-w-0 max-w-3xl flex-1 flex-col gap-4">
          {section === 'general' && <General />}
          {section === 'appearance' && <Appearance />}
          {section === 'navigation' && <NavigationSettings />}
          {section === 'dashboard' && <DashboardSettings />}
          {section === 'standby' && <StandbySettings />}
          {section === 'notifications' && <Notifications />}
          {section === 'integrations' && <Integrations />}
          {section === 'account' && <Account />}
          {section === 'data' && <DataSettings />}
          {section === 'privacy' && <Privacy />}
        </div>
      </div>
    </div>
  );
}

function Section({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return <Card className="p-5"><h2 className="text-sm font-semibold">{title}</h2>{description && <p className="mt-0.5 text-xs text-muted">{description}</p>}<div className="mt-4 flex flex-col gap-4">{children}</div></Card>;
}
function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0"><p className="text-sm">{label}</p>{hint && <p className="text-xs text-muted">{hint}</p>}</div><div className="shrink-0">{children}</div></div>;
}

function General() {
  const s = useSettings();
  return (
    <>
      <Section title="Profile">
        <div className="flex items-center gap-4">
          <span className="grid size-14 place-items-center rounded-full bg-elevated text-2xl">{s.profileEmoji || (s.profileName ? s.profileName[0].toUpperCase() : '🙂')}</span>
          <div className="grid flex-1 gap-3 sm:grid-cols-2">
            <Field label="Display name"><Input value={s.profileName} onChange={e => s.set({ profileName: e.target.value })} placeholder="Your name" /></Field>
            <Field label="Avatar emoji"><Input value={s.profileEmoji} onChange={e => s.set({ profileEmoji: e.target.value.slice(0, 4) })} placeholder="😀" /></Field>
          </div>
        </div>
      </Section>
      <Section title="Language & region">
        <Row label="Language" hint="More languages are planned."><Select value={s.language} onValueChange={() => undefined} className="w-44" options={[{ value: 'en', label: 'English' }]} ariaLabel="Language" /></Row>
        <Row label="Date format" hint={`Example: ${format(new Date(), s.dateFormat)}`}>
          <Select value={s.dateFormat} onValueChange={v => s.set({ dateFormat: v })} className="w-56" ariaLabel="Date format" options={['EEE, d MMM yyyy', 'd MMM yyyy', 'MMM d, yyyy', 'dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'd-M-yyyy'].map(f => ({ value: f, label: format(new Date(), f) }))} />
        </Row>
        <Row label="Time format"><Segmented value={s.timeFormat} onChange={v => s.set({ timeFormat: v })} options={[{ value: '24h', label: '24-hour' }, { value: '12h', label: '12-hour' }]} /></Row>
        <Row label="Week starts on"><Segmented value={String(s.weekStart)} onChange={v => s.set({ weekStart: Number(v) as 0 | 1 })} options={[{ value: '1', label: 'Monday' }, { value: '0', label: 'Sunday' }]} /></Row>
      </Section>
    </>
  );
}

function Appearance() {
  const s = useSettings();
  const imgRef = useRef<HTMLInputElement>(null);
  const light = s.theme === 'light' || (s.theme === 'system' && matchMedia('(prefers-color-scheme: light)').matches);
  const preset = themeById(s.themePreset);
  const effective = { ...preset[light ? 'light' : 'dark'], ...s.surfaceOverrides };
  const styleActive = (st: (typeof STYLES)[number]) => Object.entries(st.apply).every(([k, v]) => (s as unknown as Record<string, unknown>)[k] === v);
  const bgOptions: { value: typeof s.background; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'plain', label: 'Plain', icon: Square },
    { value: 'gradient', label: 'Gradient', icon: Sunrise },
    { value: 'aurora', label: 'Aurora', icon: Waves },
    { value: 'dots', label: 'Dots', icon: Grip },
    { value: 'grid', label: 'Grid', icon: Grid3x3 },
    { value: 'image', label: 'Image', icon: ImageIcon },
  ];
  return (
    <>
      <Section title="Theme" description="Each theme has a dark and a light version.">
        <Row label="Mode"><Segmented value={s.theme} onChange={v => s.set({ theme: v })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} /></Row>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5" role="radiogroup" aria-label="Theme">
          {THEMES.map(th => {
            const sf = th[light ? 'light' : 'dark'];
            const active = th.id === s.themePreset;
            return (
              <button key={th.id} type="button" role="radio" aria-checked={active} onClick={() => s.set({ themePreset: th.id, accent: th.accent, secondaryAccent: th.secondary, surfaceOverrides: {} })}
                className={cn('group rounded-xl border p-1.5 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5', active ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-muted/60')}>
                <div className="flex h-16 overflow-hidden rounded-lg" style={{ background: sf.bg }}>
                  <div className="w-4 border-r" style={{ background: sf.sidebar, borderColor: sf.border }} />
                  <div className="flex flex-1 flex-col gap-1 p-1.5">
                    <div className="flex flex-1 items-start gap-1 rounded-md border p-1" style={{ background: sf.card, borderColor: sf.border }}>
                      <span className="size-1.5 rounded-full" style={{ background: th.accent }} />
                      <span className="mt-0.5 h-0.5 w-8 rounded-full" style={{ background: sf.muted }} />
                    </div>
                    <div className="flex gap-1"><span className="h-2 flex-1 rounded-sm" style={{ background: th.accent }} /><span className="h-2 flex-1 rounded-sm" style={{ background: th.secondary, opacity: 0.8 }} /></div>
                  </div>
                </div>
                <p className="flex items-center justify-between px-1 pt-1.5 text-xs font-medium">{th.name}{active && <Check className="size-3.5 text-primary" />}</p>
              </button>
            );
          })}
        </div>
        <Row label="Accent colour">
          <div className="flex max-w-[22rem] flex-wrap items-center justify-end gap-1.5">
            {ACCENTS.map(c => <button key={c} type="button" onClick={() => s.set({ accent: c })} className={cn('size-6 rounded-full transition-transform hover:scale-110', s.accent.toLowerCase() === c.toLowerCase() && 'ring-2 ring-text ring-offset-2 ring-offset-card')} style={{ background: c }} aria-label={`Accent ${c}`} />)}
            <input type="color" value={s.accent} onChange={e => s.set({ accent: e.target.value })} className="size-6 cursor-pointer rounded-full border-0 bg-transparent" aria-label="Custom accent colour" />
          </div>
        </Row>
        <Row label="Dynamic colour" hint={s.dynamicColor === 'off' ? 'Match the colours of the album that’s playing on Spotify.' : 'Follows the album that’s playing. Your accent is used when nothing is playing.'}>
          <Segmented value={s.dynamicColor} onChange={v => s.set({ dynamicColor: v })} options={[{ value: 'off', label: 'Off' }, { value: 'accent', label: 'Accent' }, { value: 'tint', label: 'Accent + tint' }]} />
        </Row>
        {s.dynamicColor !== 'off' && <DynamicPreview />}
        <Row label="Secondary accent"><input type="color" value={s.secondaryAccent} onChange={e => s.set({ secondaryAccent: e.target.value })} className="h-8 w-12 cursor-pointer rounded-md border border-border bg-elevated" aria-label="Secondary accent" /></Row>
      </Section>

      <Section title="Interface style" description="A starting point. You can still adjust each option below.">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6" role="radiogroup" aria-label="Interface style">
          {STYLES.map(st => {
            const active = styleActive(st);
            const font = FONTS.find(f => f.id === st.apply.font)!;
            const r = st.apply.radius === 'sharp' ? 3 : st.apply.radius === 'round' ? 9 : 6;
            return (
              <button key={st.id} type="button" role="radio" aria-checked={active} onClick={() => s.set(st.apply)}
                className={cn('rounded-xl border p-2 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5', active ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-muted/60')}>
                <div className="flex h-14 gap-1 rounded-lg bg-bg p-1.5">
                  {st.apply.navLayout === 'sidebar' && <div className="w-3 bg-sidebar" style={{ borderRadius: r / 2 }} />}
                  <div className="flex flex-1 flex-col gap-1">
                    {st.apply.navLayout === 'topbar' && <div className="h-2 bg-sidebar" style={{ borderRadius: r / 2 }} />}
                    <div className="flex flex-1 gap-1">
                      {[0, 1].map(i => <div key={i} className="flex-1 bg-card" style={{ borderRadius: r, border: st.apply.cardStyle === 'bordered' ? '1px solid var(--border)' : st.apply.cardStyle === 'outline' ? '1px solid color-mix(in srgb, var(--text) 22%, transparent)' : undefined, background: st.apply.cardStyle === 'outline' ? 'transparent' : undefined, boxShadow: st.apply.cardStyle === 'elevated' ? '0 4px 10px -4px rgb(0 0 0 / .5)' : undefined }} />)}
                    </div>
                    {st.apply.navLayout === 'dock' && <div className="mx-auto flex h-2.5 w-3/5 items-center justify-center gap-0.5 rounded-full bg-sidebar px-1">{['#8b7cf6', '#ff6b6b', '#4cd38a', '#ffc94d', '#5aa9ff'].map(c => <span key={c} className="size-1.5 rounded-[2px]" style={{ background: c }} />)}</div>}
                  </div>
                </div>
                <p className="mt-2 flex items-center justify-between text-[13px] font-semibold" style={{ fontFamily: font.stack }}>{st.name}{active && <Check className="size-3.5 text-primary" />}</p>
                <p className="text-[11px] leading-snug text-muted">{st.description}</p>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Layout & type">
        <Row label="Navigation, dock & transitions" hint="Sidebar, top bar or dock, icon themes, placement and more."><Button size="sm" variant="secondary" asChild><NavLink to="/settings/navigation">Open</NavLink></Button></Row>
        <Row label="Cards"><Segmented value={s.cardStyle} onChange={v => s.set({ cardStyle: v })} options={[{ value: 'bordered', label: 'Bordered' }, { value: 'flat', label: 'Flat' }, { value: 'elevated', label: 'Raised' }, { value: 'outline', label: 'Outline' }]} /></Row>
        <Row label="Corners"><Segmented value={s.radius} onChange={v => s.set({ radius: v })} options={[{ value: 'sharp', label: 'Sharp' }, { value: 'default', label: 'Default' }, { value: 'round', label: 'Round' }]} /></Row>
        <Row label="Font"><Select value={s.font} onValueChange={v => s.set({ font: v as typeof s.font })} options={FONTS.map(f => ({ value: f.id, label: <span style={{ fontFamily: f.stack }}>{f.name}</span> }))} ariaLabel="Font" className="w-44" /></Row>
        <Row label="Content width"><Segmented value={s.contentWidth} onChange={v => s.set({ contentWidth: v })} options={[{ value: 'normal', label: 'Normal' }, { value: 'wide', label: 'Wide' }, { value: 'full', label: 'Full' }]} /></Row>
        <Row label="Interface density"><Segmented value={s.density} onChange={v => s.set({ density: v })} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} /></Row>
        <Row label="Cursor" hint="Follows your accent colour. Text fields keep the normal text cursor; touch screens are unaffected."><Segmented value={s.cursor} onChange={v => s.set({ cursor: v })} options={[{ value: 'ring', label: 'Ring' }, { value: 'dot', label: 'Dot' }, { value: 'glow', label: 'Glow' }, { value: 'system', label: 'System' }]} /></Row>
        <Row label="Background follows the mouse" hint="A soft light follows the pointer, images and moving backgrounds shift slightly for depth, and cards light up along the edge."><Switch checked={s.bgHover} onCheckedChange={v => s.set({ bgHover: v })} aria-label="Background follows the mouse" /></Row>
        <Row label="Scroll bars" hint="Hidden by default. Scrolling still works with the wheel, trackpad, touch and keyboard."><Switch checked={s.showScrollbars} onCheckedChange={v => s.set({ showScrollbars: v })} aria-label="Show scroll bars" /></Row>
        <Row label="Animations"><Segmented value={s.animations} onChange={v => s.set({ animations: v })} options={[{ value: 'system', label: 'System' }, { value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }]} /></Row>
      </Section>

      <Section title="Background">
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="radiogroup" aria-label="Background style">
          {bgOptions.map(o => (
            <button key={o.value} type="button" role="radio" aria-checked={s.background === o.value}
              onClick={() => { if (o.value === 'image') imgRef.current?.click(); else s.set({ background: o.value }); }}
              className={cn('flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-xs transition-colors', s.background === o.value ? 'border-primary bg-primary/10 text-text' : 'border-border text-muted hover:text-text')}>
              <o.icon className="size-4" />{o.label}
            </button>
          ))}
        </div>
        {s.background === 'aurora' && <p className="text-xs text-muted">Slowly moving colour, based on your accents. Stays still when animations are reduced.</p>}
        <Row label="Music ambience" hint="While music plays, a soft glow in the song’s colours moves over your background. Works with Spotify and YouTube."><Switch checked={s.ambience} onCheckedChange={v => s.set({ ambience: v })} aria-label="Music ambience" /></Row>
        {s.ambience && <Row label="Ambience strength" hint={`${s.ambienceStrength}%`}><Slider value={[s.ambienceStrength]} min={10} max={90} step={5} onValueChange={([v]) => s.set({ ambienceStrength: v })} className="w-44" aria-label="Ambience strength" /></Row>}
        {s.background === 'image' && (
          <>
            <Row label="Background image" hint="Stored on this device only."><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => imgRef.current?.click()}><ImageIcon /> Change</Button><Button size="sm" variant="ghost" onClick={async () => { await idbDel('background-image'); s.set({ background: 'plain' }); }}>Remove</Button></div></Row>
            <Row label="Dim image" hint={`${s.bgDim}%`}><Slider value={[s.bgDim]} min={0} max={85} step={5} onValueChange={([v]) => s.set({ bgDim: v })} className="w-44" aria-label="Dim background image" /></Row>
          </>
        )}
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 12e6) { toast.error('Please choose an image under 12 MB'); return; } await idbSet('background-image', f); s.set({ background: 'plain' }); setTimeout(() => s.set({ background: 'image' }), 0); e.target.value = ''; }} />
      </Section>

      <Section title="Custom colours" description={`Fine-tune the ${preset.name} theme (${light ? 'light' : 'dark'} version).`}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {([['bg', 'Background'], ['sidebar', 'Sidebar'], ['card', 'Cards'], ['elevated', 'Raised surfaces'], ['border', 'Borders'], ['text', 'Text'], ['muted', 'Secondary text']] as const).map(([k, label]) => (
            <label key={k} className="flex items-center gap-2.5 text-[13px]">
              <input type="color" value={effective[k]} onChange={e => s.set({ surfaceOverrides: { ...s.surfaceOverrides, [k]: e.target.value } })} className="h-8 w-10 shrink-0 cursor-pointer rounded-md border border-border bg-elevated" />
              <span className="min-w-0"><span className="block truncate">{label}</span>{s.surfaceOverrides[k] && <span className="text-[11px] text-primary">Custom</span>}</span>
            </label>
          ))}
        </div>
        {Object.keys(s.surfaceOverrides).length > 0 && <div><Button size="sm" variant="ghost" onClick={() => s.set({ surfaceOverrides: {} })}><RotateCcw /> Reset to theme colours</Button></div>}
      </Section>
    </>
  );
}

/** Shows which album the dynamic colour is coming from. */
function DynamicPreview() {
  const player = usePlayer();
  const colors = useDynamicColor(d => d.colors);
  const track = player.state?.track;
  const art = track?.album.images.at(-1)?.url ?? track?.album.images[0]?.url;
  return (
    <div className="flex items-center gap-3 rounded-lg bg-elevated px-3 py-2.5 text-[13px]">
      {track && art ? <img src={art} alt="" className="size-9 rounded-md object-cover" /> : <span className="grid size-9 place-items-center rounded-md bg-card"><Disc3 className="size-4 text-muted" /></span>}
      <div className="min-w-0 flex-1">
        <p className="truncate">{track ? track.name : 'Nothing playing'}</p>
        <p className="truncate text-xs text-muted">{track ? (colors ? 'Colours taken from this cover' : 'Reading colours…') : player.provider === 'youtube' ? 'Play something with YouTube to see it change' : player.connected ? 'Play something on Spotify to see it change' : 'Connect Spotify under Integrations to use this'}</p>
      </div>
      {colors && <div className="flex gap-1">{colors.map((c, i) => <span key={i} className="size-5 rounded-full border border-border" style={{ background: c }} />)}</div>}
    </div>
  );
}

const ICON_THEMES: { value: IconTheme; label: string }[] = [
  { value: 'colorful', label: 'Colourful' }, { value: 'accent', label: 'Accent' }, { value: 'tinted', label: 'Tinted' }, { value: 'mono', label: 'Mono' }, { value: 'minimal', label: 'Minimal' },
];
const SAMPLE = NAV.slice(0, 4);

function IconThemePicker({ value, onChange, label }: { value: IconTheme; onChange: (v: IconTheme) => void; label: string }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-5" role="radiogroup" aria-label={label}>
      {ICON_THEMES.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cn('flex flex-col items-center gap-2 rounded-xl border p-2.5 text-xs transition-[border-color,transform] duration-200 hover:-translate-y-0.5', value === o.value ? 'border-primary bg-primary/5 text-text ring-2 ring-primary/25' : 'border-border text-muted hover:text-text')}>
          <span className="flex gap-1">{SAMPLE.map((n, i) => <NavIcon key={n.to} id={n.to} icon={n.icon} theme={o.value} size={22} active={i === 0} className={o.value === 'minimal' && i !== 0 ? 'text-muted' : undefined} />)}</span>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function LayoutCard({ active, label, onClick, children }: { active: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" role="radio" aria-checked={active} aria-label={label} onClick={onClick}
      className={cn('rounded-xl border p-2 text-left transition-[border-color,transform] duration-200 hover:-translate-y-0.5', active ? 'border-primary ring-2 ring-primary/25' : 'border-border hover:border-muted/60')}>
      <div className="relative h-20 overflow-hidden rounded-lg bg-bg">{children}</div>
      <p className="mt-2 flex items-center justify-between text-[13px] font-semibold">{label}{active && <Check className="size-3.5 text-primary" />}</p>
    </button>
  );
}

const tileColors = ['/', '/calendar', '/tasks', '/notes', '/music'].map(k => ITEM_COLORS[k][0]);

function NavigationSettings() {
  const s = useSettings();
  const dock = useDockSettings();
  const setDock = (p: Partial<DockSettings>) => s.set({ dock: { ...dock, ...p } });
  const usingDock = s.navLayout === 'dock';
  const winBar = (pos: 'bottom' | 'left') => <div className={cn('absolute flex items-center justify-center gap-1 bg-sidebar', pos === 'bottom' ? 'inset-x-0 bottom-0 h-3' : 'inset-y-0 left-0 w-3 flex-col')}>{tileColors.slice(0, 4).map(c => <span key={c} className="size-1.5 rounded-[2px]" style={{ background: c }} />)}</div>;
  return (
    <>
      <Section title="Layout" description="How you move around DAYSPACE. Phones always get a compact version.">
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Navigation layout">
          <LayoutCard active={s.navLayout === 'sidebar'} label="Sidebar" onClick={() => s.set({ navLayout: 'sidebar' })}><div className="absolute inset-y-0 left-0 w-5 bg-sidebar p-1"><div className="flex flex-col gap-1">{tileColors.slice(0, 4).map((c, i) => <span key={c} className={cn('h-1.5 rounded-sm', i === 0 ? 'bg-primary/70' : 'bg-border')} />)}</div></div></LayoutCard>
          <LayoutCard active={s.navLayout === 'topbar'} label="Top bar" onClick={() => s.set({ navLayout: 'topbar' })}><div className="absolute inset-x-0 top-0 flex h-4 items-center gap-1 bg-sidebar px-1.5">{tileColors.slice(0, 4).map((c, i) => <span key={c} className={cn('h-1.5 w-4 rounded-sm', i === 0 ? 'bg-primary/70' : 'bg-border')} />)}</div></LayoutCard>
          <LayoutCard active={usingDock} label="Dock" onClick={() => s.set({ navLayout: 'dock' })}><div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-0.5 rounded-md bg-sidebar p-1">{tileColors.map(c => <span key={c} className="size-2.5 rounded-[3px]" style={{ background: c }} />)}</div></LayoutCard>
        </div>
      </Section>

      {!usingDock && (
        <Section title="Menu icons" description="How the icons in the sidebar and top bar look.">
          <IconThemePicker value={s.menuIcons} onChange={v => s.set({ menuIcons: v })} label="Menu icon theme" />
        </Section>
      )}

      {s.navLayout === 'sidebar' && (
        <Section title="Sidebar">
          <Row label="Behaviour" hint="Auto collapses on narrower windows. Toggle any time with Ctrl/⌘ + B."><Segmented value={s.sidebar} onChange={v => s.set({ sidebar: v, sidebarCollapsed: v === 'collapsed' })} options={[{ value: 'expanded', label: 'Expanded' }, { value: 'collapsed', label: 'Collapsed' }, { value: 'auto', label: 'Auto' }]} /></Row>
          <Row label="Open collapsed sidebar on hover" hint="Rest the pointer on the icons to slide it open over the page."><Switch checked={s.sidebarPeek} onCheckedChange={v => s.set({ sidebarPeek: v })} aria-label="Open collapsed sidebar on hover" /></Row>
        </Section>
      )}

      <Section title="Dock" description={usingDock ? 'Changes show on the dock right away.' : 'These apply when the Dock layout is selected.'}>
        {!usingDock && <div><Button size="sm" onClick={() => s.set({ navLayout: 'dock' })}><PanelBottom /> Use the Dock</Button></div>}
        <div>
          <p className="mb-2 text-sm">Style</p>
          <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Dock style">
            <LayoutCard active={dock.style === 'mac'} label="macOS" onClick={() => setDock({ style: 'mac' })}>
              <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 items-end gap-0.5 rounded-md border border-border bg-sidebar p-1">{tileColors.map((c, i) => <span key={c} className="rounded-[3px]" style={{ background: c, width: i === 2 ? 14 : 10, height: i === 2 ? 14 : 10 }} />)}</div>
            </LayoutCard>
            <LayoutCard active={dock.style === 'windows'} label="Windows" onClick={() => setDock({ style: 'windows' })}>{winBar('bottom')}</LayoutCard>
            <LayoutCard active={dock.style === 'minimal'} label="Minimal" onClick={() => setDock({ style: 'minimal' })}>
              <div className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1 rounded-full border border-border bg-sidebar px-2 py-1">{tileColors.slice(0, 4).map((c, i) => <span key={c} className={cn('size-1.5 rounded-full', i === 0 ? 'bg-primary' : 'bg-muted')} />)}</div>
            </LayoutCard>
          </div>
        </div>
        <Row label="Position"><Segmented value={dock.position} onChange={v => setDock({ position: v })} options={[{ value: 'bottom', label: <span className="flex items-center gap-1.5"><PanelBottom className="size-3.5" />Bottom</span> }, { value: 'left', label: <span className="flex items-center gap-1.5"><PanelLeft className="size-3.5" />Left</span> }, { value: 'right', label: <span className="flex items-center gap-1.5"><PanelLeft className="size-3.5 -scale-x-100" />Right</span> }]} /></Row>
        <Row label="Auto-hide" hint="Tucks the dock away until you move the pointer to that edge of the screen."><Switch checked={dock.autoHide} onCheckedChange={v => setDock({ autoHide: v })} aria-label="Auto-hide dock" /></Row>
        <div><p className="mb-2 text-sm">Icon theme</p><IconThemePicker value={dock.iconTheme} onChange={v => setDock({ iconTheme: v })} label="Dock icon theme" /></div>
        <Row label="Icon size" hint={`${dock.size}px`}><Slider value={[dock.size]} min={32} max={64} step={2} onValueChange={([v]) => setDock({ size: v })} className="w-44" aria-label="Dock icon size" /></Row>
        {dock.style === 'mac' && <Row label="Magnification" hint={dock.magnify ? `${dock.magnify}%` : 'Off'}><Slider value={[dock.magnify]} min={0} max={100} step={5} onValueChange={([v]) => setDock({ magnify: v })} className="w-44" aria-label="Dock magnification" /></Row>}
        {dock.style !== 'windows' && <Row label="Labels"><Segmented value={dock.labels} onChange={v => setDock({ labels: v })} options={[{ value: 'hover', label: 'On hover' }, { value: 'always', label: 'Always' }, { value: 'never', label: 'Never' }]} /></Row>}
        <Row label="Open page indicator"><Segmented value={dock.indicator} onChange={v => setDock({ indicator: v })} options={[{ value: 'dot', label: 'Dot' }, { value: 'line', label: 'Line' }, { value: 'none', label: 'None' }]} /></Row>
        {dock.style === 'windows' && <>
          <Row label="Alignment"><Segmented value={dock.align} onChange={v => setDock({ align: v })} options={[{ value: 'center', label: 'Centre' }, { value: 'start', label: dock.position === 'bottom' ? 'Left' : 'Top' }]} /></Row>
          <Row label="Clock and date"><Switch checked={dock.showClock} onCheckedChange={v => setDock({ showClock: v })} aria-label="Show clock in taskbar" /></Row>
        </>}
        <Row label="Dashboards in the dock" hint="Adds a tile for each dashboard."><Switch checked={dock.dashboards} onCheckedChange={v => setDock({ dashboards: v })} aria-label="Show dashboards in the dock" /></Row>
        <DockItemsEditor dock={dock} setDock={setDock} />
        <div><Button size="sm" variant="ghost" onClick={() => s.set({ dock: DOCK_DEFAULTS })}><RotateCcw /> Reset dock</Button></div>
      </Section>

      <Section title="Page transitions">
        <Row label="When switching pages" hint="Panorama slides pages sideways in the direction you move, with the background drifting behind."><Segmented value={s.pageTransition} onChange={v => s.set({ pageTransition: v })} options={[{ value: 'panorama', label: 'Panorama' }, { value: 'fade', label: 'Fade' }, { value: 'none', label: 'None' }]} /></Row>
      </Section>
    </>
  );
}

function DockItemsEditor({ dock, setDock }: { dock: DockSettings; setDock: (p: Partial<DockSettings>) => void }) {
  const order = dock.items;
  const hidden = [...DOCK_ITEMS.map(i => i.id).filter(id => !order.includes(id)), ...(order.includes('divider') ? [] : ['divider'])];
  const move = (i: number, d: number) => { const n = [...order]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; setDock({ items: n }); };
  const meta = (id: string) => id === 'divider' ? { label: 'Divider', icon: MinusIcon } : DOCK_ITEMS.find(x => x.id === id)!;
  const row = (id: string, i: number | null) => {
    const m = meta(id);
    return (
      <li key={`${id}-${i ?? 'h'}`} className={cn('flex items-center gap-3 rounded-lg px-2 py-1.5', i === null ? 'opacity-60' : 'bg-elevated')}>
        {id === 'divider' ? <span className="grid size-6 place-items-center text-muted"><MinusIcon className="size-4" /></span> : <NavIcon id={id} icon={m.icon} theme={dock.iconTheme} size={24} />}
        <span className="flex-1 text-[13px]">{m.label}</span>
        {i !== null && <>
          <Button size="icon-xs" variant="subtle" aria-label={`Move ${m.label} ${dock.position === 'bottom' ? 'left' : 'up'}`} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp /></Button>
          <Button size="icon-xs" variant="subtle" aria-label={`Move ${m.label} ${dock.position === 'bottom' ? 'right' : 'down'}`} disabled={i === order.length - 1} onClick={() => move(i, 1)}><ChevronDown /></Button>
        </>}
        <Switch checked={i !== null} aria-label={`Show ${m.label} in the dock`} onCheckedChange={v => setDock({ items: v ? [...order, id] : order.filter((_, k) => k !== i) })} />
      </li>
    );
  };
  return (
    <div>
      <p className="mb-1 text-sm">Items</p>
      <p className="mb-2 text-xs text-muted">Turn items on or off and change their order. The first item appears {dock.position === 'bottom' ? 'on the left' : 'at the top'}.</p>
      <ul className="flex flex-col gap-1" aria-label="Dock items">
        {order.map((id, i) => row(id, i))}
        {hidden.map(id => row(id, null))}
      </ul>
    </div>
  );
}

function StandbyTilesEditor({ tiles, onChange }: { tiles: string[]; onChange: (t: string[]) => void }) {
  const hidden = STANDBY_TILES.filter(t => !tiles.includes(t.id));
  const title = (id: string) => STANDBY_TILES.find(t => t.id === id)?.title ?? id;
  const move = (i: number, d: number) => { const n = [...tiles]; const j = i + d; if (j < 0 || j >= n.length) return; [n[i], n[j]] = [n[j], n[i]]; onChange(n); };
  return (
    <div>
      <p className="mb-1 text-sm">Tiles</p>
      <p className="mb-2 text-xs text-muted">Higher tiles get a place first when space is limited. What’s playing is added automatically.</p>
      <ul className="flex flex-col gap-1" aria-label="Standby tiles">
        {tiles.map((id, i) => (
          <li key={id} className="flex items-center gap-2 rounded-lg bg-elevated px-3 py-1.5">
            <span className="w-5 text-xs text-muted tnum">{i + 1}</span>
            <span className="flex-1 text-[13px]">{title(id)}</span>
            <Button size="icon-xs" variant="subtle" aria-label={`Move ${title(id)} up`} disabled={i === 0} onClick={() => move(i, -1)}><ChevronUp /></Button>
            <Button size="icon-xs" variant="subtle" aria-label={`Move ${title(id)} down`} disabled={i === tiles.length - 1} onClick={() => move(i, 1)}><ChevronDown /></Button>
            <Switch checked aria-label={`Show ${title(id)} in standby`} onCheckedChange={() => onChange(tiles.filter(x => x !== id))} />
          </li>
        ))}
        {hidden.map(t => (
          <li key={t.id} className="flex items-center gap-2 rounded-lg px-3 py-1.5 opacity-60">
            <span className="w-5" /><span className="flex-1 text-[13px]">{t.title}</span>
            <Switch checked={false} aria-label={`Show ${t.title} in standby`} onCheckedChange={() => onChange([...tiles, t.id])} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function StandbySettings() {
  const s = useSettings();
  const sb = useStandbySettings();
  const set = (patch: Partial<typeof sb>) => s.set({ standby: { ...sb, ...patch } });
  const imgRef = useRef<HTMLInputElement>(null);
  const [hasImage, setHasImage] = useState(false);
  useEffect(() => { idbGet('standby-image').then(b => setHasImage(!!b)); }, []);
  const appBgLabel = { plain: 'plain', gradient: 'gradient', aurora: 'aurora', dots: 'dots', grid: 'grid', image: 'image' }[s.background];
  const bgOptions: { value: typeof sb.background; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { value: 'app', label: 'Same as app', icon: Layers },
    { value: 'theme', label: 'Theme', icon: Square },
    { value: 'black', label: 'Black', icon: Moon },
    { value: 'gradient', label: 'Gradient', icon: Sunrise },
    { value: 'aurora', label: 'Aurora', icon: Waves },
    { value: 'image', label: 'Image', icon: ImageIcon },
    { value: 'artwork', label: 'Album colours', icon: Disc3 },
  ];
  const wakeSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;
  return (
    <>
      <Section title="Standby" description="A calm full-screen clock that appears when you step away. Move the mouse or press any key to return.">
        <Row label="Start automatically" hint="Only while this tab is visible."><Switch checked={sb.enabled} onCheckedChange={v => set({ enabled: v })} aria-label="Start standby automatically" /></Row>
        <Row label="Start after">
          <Select value={String(sb.idleMinutes)} onValueChange={v => set({ idleMinutes: Number(v) })} ariaLabel="Idle time before standby" className="w-40"
            options={[1, 2, 3, 5, 10, 15, 30, 60].map(m => ({ value: String(m), label: m === 60 ? '1 hour' : `${m} minute${m > 1 ? 's' : ''}` }))} />
        </Row>
        <div><Button size="sm" variant="secondary" onClick={() => setTimeout(startStandby, 50)}><MonitorPause /> Preview standby</Button></div>
      </Section>
      <Section title="Layout" description="Dashboard shows a big clock with tiles around it, arranged to fit any screen size.">
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Standby layout">
          <LayoutCard active={sb.layout === 'dashboard'} label="Dashboard" onClick={() => set({ layout: 'dashboard' })}>
            <div className="absolute inset-1.5 grid grid-cols-[1fr_1.4fr_1fr] grid-rows-3 gap-1">{['a', 'b', 'c', 'd', 'clock', 'e', 'f', 'g', 'h'].map(k => k === 'clock' ? <span key={k} className="grid place-items-center text-[11px] font-semibold tnum">12:00</span> : <span key={k} className="rounded-[3px] bg-[#272559]" />)}</div>
          </LayoutCard>
          <LayoutCard active={sb.layout === 'clock'} label="Clock" onClick={() => set({ layout: 'clock' })}>
            <div className="absolute inset-0 grid place-items-center text-xl font-light tnum">12:00</div>
          </LayoutCard>
        </div>
        {sb.layout === 'dashboard' && <>
          <Row label="Tile colours" hint="Pulse uses its own navy colours in standby only."><Segmented value={sb.tileTheme} onChange={v => set({ tileTheme: v })} options={[{ value: 'pulse', label: 'Pulse' }, { value: 'app', label: 'Same as app' }]} /></Row>
          <StandbyTilesEditor tiles={sb.tiles} onChange={tiles => set({ tiles })} />
        </>}
      </Section>
      <Section title="Look">
        <Row label="Clock"><Segmented value={sb.clock} onChange={v => set({ clock: v })} options={[{ value: 'digital', label: 'Digital' }, { value: 'analog', label: 'Analog' }, { value: 'minimal', label: 'Minimal' }]} /></Row>
        <Row label="Show seconds"><Switch checked={sb.showSeconds} onCheckedChange={v => set({ showSeconds: v })} aria-label="Show seconds" /></Row>
        <div>
          <p className="mb-2 text-sm">Background</p>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-7" role="radiogroup" aria-label="Standby background">
            {bgOptions.map(o => (
              <button key={o.value} type="button" role="radio" aria-checked={sb.background === o.value}
                onClick={() => { if (o.value === 'image' && !hasImage) imgRef.current?.click(); else set({ background: o.value }); }}
                className={cn('flex flex-col items-center gap-1.5 rounded-lg border px-2 py-3 text-center text-xs transition-colors', sb.background === o.value ? 'border-primary bg-primary/10 text-text' : 'border-border text-muted hover:text-text')}>
                <o.icon className="size-4" />{o.label}
              </button>
            ))}
          </div>
          {sb.background === 'app' && <p className="mt-2 text-xs text-muted">Uses your app background ({appBgLabel}). Change it under Appearance.</p>}
          {sb.background === 'artwork' && <p className="mt-2 text-xs text-muted">Colours from the current album cover. Falls back to the theme when nothing is playing.</p>}
        </div>
        {sb.background === 'image' && (
          <>
            <Row label="Standby image" hint="Separate from the app background. Stored on this device only."><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => imgRef.current?.click()}><ImageIcon /> Change</Button><Button size="sm" variant="ghost" onClick={async () => { await idbDel('standby-image'); setHasImage(false); set({ background: 'app' }); }}>Remove</Button></div></Row>
            <Row label="Dim image" hint={`${sb.imageDim}%`}><Slider value={[sb.imageDim]} min={0} max={85} step={5} onValueChange={([v]) => set({ imageDim: v })} className="w-44" aria-label="Dim standby image" /></Row>
          </>
        )}
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 12e6) { toast.error('Please choose an image under 12 MB'); return; } await idbSet('standby-image', f); setHasImage(true); set({ background: 'image' }); e.target.value = ''; }} />
        <Row label="Animations" hint="Entrance, rolling digits and slowly moving backgrounds."><Switch checked={sb.motion} onCheckedChange={v => set({ motion: v })} aria-label="Standby animations" /></Row>
        <Row label="YouTube video" hint="When YouTube is playing. YouTube requires its video to stay visible and undimmed."><Segmented value={sb.video} onChange={v => set({ video: v })} options={[{ value: 'featured', label: 'Next to the clock' }, { value: 'corner', label: 'Small, in a corner' }]} /></Row>
        <Row label="Brightness" hint={`${sb.brightness}%${s.musicProvider === 'youtube' ? ' (doesn’t apply to the YouTube video)' : ''}`}><Slider value={[sb.brightness]} min={20} max={100} step={5} onValueChange={([v]) => set({ brightness: v })} className="w-44" aria-label="Standby brightness" /></Row>
      </Section>
      <Section title="Information">
        <Row label="Date"><Switch checked={sb.showDate} onCheckedChange={v => set({ showDate: v })} aria-label="Show date" /></Row>
        <Row label="Weather" hint={s.weatherLocation ? undefined : 'Set a location in the Weather app first.'}><Switch checked={sb.showWeather} onCheckedChange={v => set({ showWeather: v })} aria-label="Show weather" /></Row>
        <Row label="Next event"><Switch checked={sb.showEvents} onCheckedChange={v => set({ showEvents: v })} aria-label="Show next event" /></Row>
        <Row label="Now playing" hint="When Spotify is connected."><Switch checked={sb.showMusic} onCheckedChange={v => set({ showMusic: v })} aria-label="Show now playing" /></Row>
        <Row label="Live lyrics" hint="The line being sung, when synced lyrics are available."><Switch checked={sb.showLyrics} onCheckedChange={v => set({ showLyrics: v })} aria-label="Show live lyrics" /></Row>
      </Section>
      <Section title="Screen">
        <Row label="Keep screen awake" hint={wakeSupported ? 'Stops the display from sleeping while standby is showing.' : 'Not supported in this browser.'}><Switch checked={sb.keepAwake && wakeSupported} disabled={!wakeSupported} onCheckedChange={v => set({ keepAwake: v })} aria-label="Keep screen awake" /></Row>
        <p className="text-xs text-muted">The content shifts slightly every minute to protect the screen from burn-in.</p>
      </Section>
    </>
  );
}

function DashboardSettings() {
  const { dashboards, rename, remove, duplicate, resetDashboard, setActive } = useDashboards();
  const s = useSettings();
  const navigate = useNavigate();
  return (
    <>
      <Section title="Default dashboard" description="Opened when you start DAYSPACE.">
        <Select value={s.defaultDashboardId ?? dashboards[0].id} onValueChange={v => s.set({ defaultDashboardId: v })} options={dashboards.map(d => ({ value: d.id, label: d.name }))} ariaLabel="Default dashboard" className="max-w-xs" />
      </Section>
      <Section title="Layouts" description="Rename, duplicate, reset or delete dashboards. Widgets are managed on the Overview page.">
        {dashboards.map(d => (
          <div key={d.id} className="flex flex-wrap items-center gap-2">
            <Input defaultValue={d.name} onBlur={e => e.target.value.trim() && rename(d.id, e.target.value.trim())} className="h-8 max-w-56" aria-label={`Name of ${d.name}`} />
            <Badge>{d.widgets.length} widgets</Badge><Badge>{d.kind}</Badge>
            <div className="ml-auto flex gap-1">
              <Button size="xs" variant="ghost" onClick={() => { setActive(d.id); navigate('/'); }}>Open</Button>
              <Button size="xs" variant="ghost" onClick={() => duplicate(d.id)}>Duplicate</Button>
              <Button size="xs" variant="ghost" onClick={() => { resetDashboard(d.id); toast('Layout reset'); }}><RotateCcw /> Reset</Button>
              <Button size="xs" variant="ghost" className="text-danger" disabled={dashboards.length <= 1} onClick={() => remove(d.id)}><Trash2 /></Button>
            </div>
          </div>
        ))}
      </Section>
    </>
  );
}

function Notifications() {
  const s = useSettings();
  const n = s.notify;
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() => ('Notification' in window ? Notification.permission : 'unsupported'));
  const toggleBrowser = async (v: boolean) => {
    if (!v) return s.set({ notify: { ...n, browser: false } });
    if (perm === 'unsupported') return toast.error('This browser does not support notifications');
    // Only ask for permission when the user turns this on
    const p = await Notification.requestPermission(); setPerm(p);
    if (p === 'granted') { s.set({ notify: { ...n, browser: true } }); new Notification('DAYSPACE', { body: 'Desktop notifications are on.' }); }
    else toast.error('Permission was not granted. You can change this in your browser settings.');
  };
  const kinds: [keyof typeof n, string, string][] = [['event', 'Upcoming events', 'Based on each event’s reminder'], ['task', 'Task reminders', 'For tasks with a reminder'], ['overdue', 'Overdue tasks', 'Once a day'], ['habit', 'Habit reminders', 'If habits are still open'], ['timer', 'Timers & focus sessions', 'When they finish'], ['alarm', 'Alarms', 'At the alarm time']];
  return (
    <>
      <Section title="Delivery">
        <Row label="Desktop notifications" hint={perm === 'denied' ? 'Blocked in your browser settings' : 'Show system notifications when DAYSPACE is in the background'}><Switch checked={n.browser && perm === 'granted'} onCheckedChange={toggleBrowser} disabled={perm === 'denied'} /></Row>
        <Row label="Sound"><Switch checked={n.sound} onCheckedChange={v => s.set({ notify: { ...n, sound: v } })} /></Row>
        <p className="text-xs text-muted">Reminders work while DAYSPACE is open in a browser tab.</p>
      </Section>
      <Section title="What to notify me about">
        {kinds.map(([k, label, hint]) => <Row key={k} label={label} hint={hint}><Switch checked={n[k] as boolean} onCheckedChange={v => s.set({ notify: { ...n, [k]: v } })} /></Row>)}
        <Row label="Habit reminder time"><Input type="time" value={n.habitTime} onChange={e => s.set({ notify: { ...n, habitTime: e.target.value } })} className="w-32" /></Row>
      </Section>
    </>
  );
}

function CopyField({ value }: { value: string }) {
  const [ok, setOk] = useState(false);
  return <div className="flex gap-2"><Input readOnly value={value} className="font-mono text-xs" onFocus={e => e.target.select()} /><Button variant="secondary" size="icon" aria-label="Copy" onClick={() => navigator.clipboard.writeText(value).then(() => { setOk(true); setTimeout(() => setOk(false), 1500); })}>{ok ? <Check /> : <Copy />}</Button></div>;
}

function Integrations() {
  const s = useSettings();
  const { tokens, error, expired } = useSpotifyAuth();
  const profile = useSpotifyProfile();
  const [clientId, setClientId] = useState(s.spotifyClientId);
  const icsRef = useRef<HTMLInputElement>(null);
  const { events, importEvents, categories } = useCalendar();
  return (
    <>
      <Section title="Music service" description="Choose which service the player, music widgets, standby and dynamic colour use. You can switch any time.">
        <MusicServiceSwitch />
      </Section>
      <YouTubeSettings />
      <Section title="Spotify" description="DAYSPACE uses Spotify's Authorization Code flow with PKCE. No client secret is ever used, and tokens stay in this browser.">
        <div className="flex items-center gap-3 rounded-lg bg-elevated p-3">
          <Music2 className="size-5 text-[#1DB954]" />
          <div className="min-w-0 flex-1 text-sm">
            {tokens && !expired ? <><p className="font-medium">Connected{profile.data ? ` as ${profile.data.display_name}` : ''}</p><p className="text-xs text-muted">{profile.data?.product === 'premium' ? 'Premium: in-browser playback available' : profile.data ? 'In-browser playback needs Premium; remote control still works' : 'Loading profile…'}</p></>
              : <><p className="font-medium">{expired ? 'Session expired' : 'Not connected'}</p>{error && <p className="text-xs text-danger">{error}</p>}</>}
          </div>
          {tokens && !expired ? <Button size="sm" variant="secondary" onClick={() => { disconnect(); toast('Spotify disconnected'); }}><LogOut /> Disconnect</Button>
            : <Button size="sm" disabled={!s.spotifyClientId} onClick={() => login().catch(e => toast.error((e as Error).message))}>Connect</Button>}
        </div>
        <ol className="list-decimal space-y-1.5 pl-5 text-xs text-muted">
          <li>Open the <a className="text-primary hover:underline" href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener noreferrer">Spotify Developer Dashboard <ExternalLink className="inline size-3" /></a> (requires Spotify Premium) and create an app.</li>
          <li>Tick <b>Web API</b> and <b>Web Playback SDK</b>, and add this exact Redirect URI:</li>
        </ol>
        <CopyField value={redirectUri()} />
        <p className="-mt-2 text-xs text-muted">Using DAYSPACE on another address too (e.g. <code>http://127.0.0.1:5173/nimbus/</code> for local development)? Add that URI as well.</p>
        <ol start={3} className="list-decimal space-y-1.5 pl-5 text-xs text-muted"><li>Copy the app's <b>Client ID</b> and paste it below. Under <b>User Management</b>, add the Spotify accounts allowed to use it (up to 5 in Development Mode).</li></ol>
        <form onSubmit={e => { e.preventDefault(); s.set({ spotifyClientId: clientId.trim() }); toast.success('Client ID saved'); }} className="flex gap-2">
          <Input value={clientId} onChange={e => setClientId(e.target.value)} placeholder="Spotify Client ID" className="font-mono text-xs" aria-label="Spotify Client ID" />
          <Button type="submit" variant="secondary"><Save /> Save</Button>
        </form>
        <details className="text-xs text-muted"><summary className="cursor-pointer">Permissions requested</summary><div className="mt-2 flex flex-wrap gap-1">{SCOPES.map(x => <Badge key={x}>{x}</Badge>)}</div></details>
      </Section>
      <LyricsSettings />
      <Section title="Weather" description="Provided by Open-Meteo, free and without an API key.">
        <Row label="Location" hint={s.weatherLocation?.name ?? 'Not set'}><Button size="sm" variant="secondary" asChild><NavLink to="/apps/weather"><CloudSun /> Change</NavLink></Button></Row>
        <Row label="Units"><Segmented value={s.weatherUnits} onChange={v => s.set({ weatherUnits: v })} options={[{ value: 'celsius', label: '°C' }, { value: 'fahrenheit', label: '°F' }]} /></Row>
      </Section>
      <Section title="Calendars" description="Exchange events with Google Calendar, Apple Calendar or Outlook using .ics files.">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" onClick={() => icsRef.current?.click()}><CalendarDays /> Import .ics</Button>
          <Button size="sm" variant="secondary" disabled={!events.length} onClick={() => downloadFile('dayspace-calendar.ics', toICS(events), 'text/calendar')}><Download /> Export .ics</Button>
        </div>
        <input ref={icsRef} type="file" accept=".ics,text/calendar" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; try { const list = parseICS(await f.text()); importEvents(list.map(x => ({ ...x, categoryId: categories[0]?.id ?? null }))); toast.success(`Imported ${list.length} events`); } catch { toast.error('Could not read that file'); } e.target.value = ''; }} />
        <p className="text-xs text-muted">Live two-way sync with Google or Outlook isn't supported yet.</p>
      </Section>
    </>
  );
}

function Account() {
  const s = useSettings();
  const { session, configured } = useSupabaseSession();
  const sync = useSyncStatus();
  const [url, setUrl] = useState(s.supabaseUrl);
  const [key, setKey] = useState(s.supabaseAnonKey);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const auth = async (mode: 'in' | 'up' | 'magic') => {
    const sb = await getSupabase(); if (!sb) return;
    setBusy(true);
    try {
      if (mode === 'magic') { const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectUri() } }); if (error) throw error; toast.success('Check your email for a sign-in link'); }
      else if (mode === 'up') { const { error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectUri() } }); if (error) throw error; toast.success('Account created. Confirm your email if your project requires it.'); }
      else { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error; toast.success('Signed in'); }
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <>
      <Section title="Storage mode" description="DAYSPACE is local-first: everything works offline and is saved in this browser. Connect Supabase to add an account and sync between devices.">
        <div className="flex items-center gap-2 text-sm">{session ? <Badge color="var(--success)">Syncing with Supabase</Badge> : configured ? <Badge color="var(--warning)">Supabase configured · signed out</Badge> : <Badge>Local only</Badge>}</div>
      </Section>
      <Section title="Supabase project" description="Create a free project at supabase.com, run supabase/migrations/…_init.sql from the repository in its SQL editor, then paste the project URL and anon (public) key. Row Level Security keeps each user's data private.">
        <form onSubmit={e => { e.preventDefault(); s.set({ supabaseUrl: url.trim(), supabaseAnonKey: key.trim() }); toast.success('Supabase settings saved'); }} className="flex flex-col gap-3">
          <Field label="Project URL"><Input value={url} onChange={e => setUrl(e.target.value)} placeholder="https://xyzcompany.supabase.co" /></Field>
          <Field label="Anon public key"><Input value={key} onChange={e => setKey(e.target.value)} placeholder="eyJhbGciOi…" className="font-mono text-xs" /></Field>
          <div className="flex gap-2"><Button type="submit" variant="secondary"><Save /> Save</Button>{configured && <Button type="button" variant="ghost" onClick={() => { s.set({ supabaseUrl: '', supabaseAnonKey: '' }); setUrl(''); setKey(''); }}>Disconnect project</Button>}</div>
        </form>
      </Section>
      {configured && (session ? (
        <Section title="Account">
          <Row label={session.user.email ?? 'Signed in'} hint={`User ID ${session.user.id.slice(0, 8)}…`}><Button size="sm" variant="secondary" onClick={async () => { const sb = await getSupabase(); await sb?.auth.signOut(); toast('Signed out. Your data stays on this device.'); }}><LogOut /> Sign out</Button></Row>
          <Row label="Sync" hint={sync.status === 'error' ? sync.error ?? 'Error' : sync.lastSync ? `Last synced ${formatDistanceToNow(new Date(sync.lastSync), { addSuffix: true })}` : 'Not synced yet'}>
            <Button size="sm" onClick={() => syncNow(true)} disabled={sync.status === 'syncing'}>{sync.status === 'syncing' ? <Spinner className="text-primary-fg" /> : <RefreshCw />} Sync now</Button>
          </Row>
        </Section>
      ) : (
        <Section title="Sign in">
          <form onSubmit={e => { e.preventDefault(); auth('in'); }} className="flex flex-col gap-3">
            <Field label="Email"><Input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></Field>
            <Field label="Password"><Input type="password" value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" minLength={6} /></Field>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !password}>Sign in</Button>
              <Button type="button" variant="secondary" disabled={busy || !password} onClick={() => auth('up')}>Create account</Button>
              <Button type="button" variant="ghost" disabled={busy || !email} onClick={() => auth('magic')}>Email me a link</Button>
            </div>
          </form>
        </Section>
      ))}
    </>
  );
}

function DataSettings() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [snaps, setSnaps] = useState<Snapshot[]>([]);
  const [confirm, setConfirm] = useState<null | 'delete' | { restore: Snapshot }>(null);
  const [typed, setTyped] = useState('');
  const refresh = () => listSnapshots().then(setSnaps);
  useEffect(() => { refresh(); }, []);
  const doRestore = (data: Record<string, unknown>) => { restoreData(data); toast.success('Data restored. Reloading…'); setTimeout(() => location.reload(), 700); };
  return (
    <>
      <Section title="Export & import" description="A JSON file with everything except sign-in tokens.">
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => downloadFile(`dayspace-backup-${format(new Date(), 'yyyy-MM-dd')}.json`, JSON.stringify(exportBackup(), null, 2))}><Download /> Export all data</Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}><Upload /> Import backup</Button>
        </div>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={async e => {
          const f = e.target.files?.[0]; if (!f) return;
          try { const j = JSON.parse(await f.text()); if (j.app !== 'dayspace' || typeof j.data !== 'object') throw new Error(); doRestore(j.data); } catch { toast.error('That is not a DAYSPACE backup file'); }
          e.target.value = '';
        }} />
      </Section>
      <Section title="Automatic backups" description="One snapshot per day is kept on this device for 7 days.">
        <div><Button size="sm" variant="secondary" onClick={async () => { await takeSnapshot(); refresh(); toast.success('Snapshot saved'); }}><Save /> Take snapshot now</Button></div>
        {snaps.length === 0 ? <p className="text-xs text-muted">No snapshots yet.</p> : (
          <ul className="flex flex-col">{snaps.map(sn => (
            <li key={sn.id} className="flex items-center gap-2 border-b border-border py-2 text-sm last:border-0">
              <span className="flex-1">{format(new Date(sn.at), 'EEE d MMM yyyy, HH:mm')} <span className="text-xs text-muted">· {(sn.size / 1024).toFixed(0)} KB</span></span>
              <Button size="xs" variant="ghost" onClick={() => setConfirm({ restore: sn })}><RotateCcw /> Restore</Button>
              <Button size="xs" variant="ghost" onClick={async () => { await deleteSnapshot(sn.id); refresh(); }} aria-label="Delete snapshot"><Trash2 /></Button>
            </li>
          ))}</ul>
        )}
      </Section>
      <Section title="Delete data" description="Removes everything DAYSPACE stored in this browser. If you're signed in to Supabase, remote data is not deleted here; delete your account from your Supabase project.">
        <div><Button variant="danger" onClick={() => { setTyped(''); setConfirm('delete'); }}><Trash2 /> Delete all local data</Button></div>
      </Section>
      <Dialog open={!!confirm} onOpenChange={o => !o && setConfirm(null)}>
        {confirm === 'delete' ? (
          <DialogContent title="Delete all local data?" description="Tasks, notes, events, dashboards, settings, attachments and snapshots on this device will be erased. This cannot be undone. Type DELETE to confirm.">
            <Input value={typed} onChange={e => setTyped(e.target.value)} placeholder="DELETE" aria-label="Type DELETE to confirm" />
            <DialogFooter><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button variant="danger" disabled={typed !== 'DELETE'} onClick={async () => {
              Object.keys(localStorage).filter(k => k.startsWith(STORAGE_PREFIX)).forEach(k => localStorage.removeItem(k));
              indexedDB.deleteDatabase('keyval-store');
              location.reload();
            }}>Delete everything</Button></DialogFooter>
          </DialogContent>
        ) : confirm ? (
          <DialogContent title="Restore this snapshot?" description={`Your current data will be replaced with the snapshot from ${format(new Date(confirm.restore.at), 'd MMM yyyy HH:mm')}.`}>
            <DialogFooter><Button variant="ghost" onClick={() => setConfirm(null)}>Cancel</Button><Button onClick={() => doRestore(confirm.restore.data)}>Restore</Button></DialogFooter>
          </DialogContent>
        ) : <DialogContent title="" />}
      </Dialog>
    </>
  );
}

function YouTubeSettings() {
  const s = useSettings();
  const status = useGoogleStatus();
  const [cid, setCid] = useState(s.googleClientId);
  const [busy, setBusy] = useState(false);
  const envId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const origin = location.origin;
  return (
    <Section title="YouTube Music" description="Music plays with YouTube’s official embedded player, shown in a small video card while it plays (YouTube requires it to stay visible). Signing in with Google is optional: it adds your playlists, liked videos and search.">
      <div className="flex items-center gap-3 rounded-lg bg-elevated p-3">
        <span className="grid size-9 place-items-center rounded-lg bg-[#ff0033]/15 text-[#ff0033]"><Music2 className="size-4" /></span>
        <div className="min-w-0 flex-1 text-sm"><p className="font-medium">{status === 'connected' ? 'Signed in with Google' : status === 'expired' ? 'Google session ended' : 'Not signed in'}</p><p className="text-xs text-muted">{status === 'connected' ? 'Read-only access to your YouTube playlists' : 'Links play without signing in'}</p></div>
        {status === 'none'
          ? <Button size="sm" disabled={busy || !(cid || envId)} onClick={async () => { setBusy(true); try { await googleLogin(); toast.success('Signed in to YouTube'); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }}>Sign in</Button>
          : <div className="flex gap-1">{status === 'expired' && <Button size="sm" onClick={() => googleLogin().catch(e => toast.error((e as Error).message))}>Sign in again</Button>}<Button size="sm" variant="secondary" onClick={() => { googleLogout(); toast('Signed out of Google'); }}><LogOut /> Sign out</Button></div>}
      </div>
      <Field label="Google OAuth client ID" hint={envId ? 'A client ID is already configured for this site. Enter one here only to override it.' : undefined}>
        <div className="flex gap-2"><Input value={cid} onChange={e => setCid(e.target.value)} placeholder="1234567890-abc.apps.googleusercontent.com" className="font-mono text-xs" /><Button variant="secondary" onClick={() => { s.set({ googleClientId: cid.trim() }); toast.success('Saved'); }} disabled={cid.trim() === s.googleClientId}><Save /> Save</Button></div>
      </Field>
      <details className="rounded-lg bg-elevated p-3 text-xs text-muted [&_li]:mt-1">
        <summary className="cursor-pointer text-[13px] font-medium text-text">How to get a client ID (about 5 minutes)</summary>
        <ol className="mt-2 list-decimal pl-5">
          <li>Open <a className="text-primary hover:underline" href="https://console.cloud.google.com/projectcreate" target="_blank" rel="noopener noreferrer">Google Cloud Console</a> and create a project (or use an existing one).</li>
          <li>Search for <b>YouTube Data API v3</b> in the top search bar, open it and click <b>Enable</b>.</li>
          <li>Open <a className="text-primary hover:underline" href="https://console.cloud.google.com/auth/overview" target="_blank" rel="noopener noreferrer">Google Auth Platform</a>. Under <b>Branding</b>, enter an app name and your email, then save.</li>
          <li>Under <b>Audience</b>, choose External if asked, then add your Google account under <b>Test users</b>.</li>
          <li>Under <b>Clients → Create client</b>, choose <b>Web application</b>. Under “Authorized JavaScript origins”, add this exact address (leave redirect URIs empty):<div className="mt-1 flex items-center gap-2"><code className="rounded bg-card px-2 py-1 text-text">{origin}</code><Button size="icon-xs" variant="subtle" aria-label="Copy origin" onClick={() => { navigator.clipboard.writeText(origin); toast('Copied'); }}><Copy /></Button></div></li>
          <li>Click Create, copy the <b>Client ID</b> (it ends in .apps.googleusercontent.com) and paste it above. Ignore the client secret; it must never go in the app.</li>
          <li>When you sign in, Google may say the app isn’t verified. That’s normal for a personal app in testing: click Continue. A new client can take 5–10 minutes before Google accepts it.</li>
        </ol>
        <p className="mt-2">Searches use your project’s free daily YouTube quota (about 100 searches a day). Browsing playlists uses very little.</p>
      </details>
    </Section>
  );
}

function LyricsSettings() {
  const s = useSettings();
  const [cleared, setCleared] = useState(false);
  return (
    <Section title="Lyrics" description="Spotify doesn’t share lyrics with other apps, so DAYSPACE looks them up on LRCLIB, a free and open lyrics database.">
      <Row label="Online lyrics" hint="Sends the song title, artist, album and length to lrclib.net."><Switch checked={s.onlineLyrics} onCheckedChange={v => s.set({ onlineLyrics: v })} aria-label="Online lyrics" /></Row>
      <Row label="Saved lyrics" hint="Lyrics found online are kept on this device so they load instantly next time.">
        <Button size="xs" variant="secondary" disabled={cleared} onClick={async () => { const ks = (await idbKeys()).filter(k => String(k).startsWith('lyrics-cache:')); await idbDelMany(ks); setCleared(true); toast(`Cleared ${ks.length} saved lyric${ks.length === 1 ? '' : 's'}`); }}>{cleared ? 'Cleared' : 'Clear'}</Button>
      </Row>
    </Section>
  );
}

function Privacy() {
  const { session } = useSupabaseSession();
  const googleSignedIn = useGoogleStatus() !== 'none';
  const { tokens } = useSpotifyAuth();
  const profile = useSpotifyProfile();
  const [perms, setPerms] = useState<Record<string, string>>({});
  useEffect(() => {
    const names = ['notifications', 'geolocation', 'clipboard-read'];
    Promise.all(names.map(n => navigator.permissions?.query({ name: n as PermissionName }).then(r => [n, r.state] as const).catch(() => [n, 'unsupported'] as const))).then(r => setPerms(Object.fromEntries(r.filter(Boolean) as [string, string][])));
  }, []);
  return (
    <>
      <Section title="Sessions">
        <Row label="This browser" hint={navigator.userAgent.split(') ')[0].replace('(', '· ') + ')'}><Badge color="var(--success)">Current</Badge></Row>
        <Row label="Supabase account" hint={session ? `${session.user.email} · expires ${session.expires_at ? formatDistanceToNow(new Date(session.expires_at * 1000), { addSuffix: true }) : 'unknown'}` : 'Not signed in'}>{session && <Button size="xs" variant="secondary" onClick={async () => (await getSupabase())?.auth.signOut()}>Sign out</Button>}</Row>
      </Section>
      <Section title="Connected applications">
        <Row label="Spotify" hint={tokens ? `${profile.data?.display_name ?? 'Connected'} · ${tokens.scope.split(' ').length} permissions` : 'Not connected'}>{tokens && <Button size="xs" variant="secondary" onClick={() => { disconnect(); toast('Spotify disconnected'); }}>Revoke</Button>}</Row>
        <Row label="Google (YouTube)" hint={googleSignedIn ? 'Read-only access to your YouTube playlists' : 'Not signed in'}>{googleSignedIn && <Button size="xs" variant="secondary" onClick={() => { googleLogout(); toast('Signed out of Google'); }}>Revoke</Button>}</Row>
        {tokens && <p className="text-xs text-muted">To fully revoke access, also remove DAYSPACE under <a className="text-primary hover:underline" href="https://www.spotify.com/account/apps/" target="_blank" rel="noopener noreferrer">Spotify → Manage apps</a>.</p>}
      </Section>
      <Section title="Browser permissions" description="DAYSPACE only asks for a permission when you use a feature that needs it.">
        {[['notifications', 'Notifications', 'Desktop reminders'], ['geolocation', 'Location', 'Local weather'], ['clipboard-read', 'Clipboard', 'Saving snippets from your clipboard']].map(([k, label, why]) => (
          <Row key={k} label={label} hint={why}><Badge color={perms[k] === 'granted' ? 'var(--success)' : perms[k] === 'denied' ? 'var(--danger)' : undefined}>{perms[k] ?? '…'}</Badge></Row>
        ))}
      </Section>
      <Section title="What leaves this device">
        <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
          <li>Weather lookups (coordinates) go to Open-Meteo; city names for your location come from BigDataCloud.</li>
          <li>Music requests go directly from your browser to Spotify, or to YouTube and Google if you use YouTube Music. YouTube’s player is loaded from youtube.com and follows Google’s privacy policy.</li>
          <li>With online lyrics on, the title, artist, album and length of the song you play are sent to LRCLIB to find lyrics.</li>
          <li>Bookmark icons are fetched from Google's favicon service.</li>
          <li>If you connect Supabase, your data syncs to your own Supabase project, never Spotify tokens.</li>
        </ul>
      </Section>
    </>
  );
}
