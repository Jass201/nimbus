import { useEffect, useRef, useState } from 'react';
import { NavLink, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { format, formatDistanceToNow } from 'date-fns';
import { set as idbSet, del as idbDel } from 'idb-keyval';
import { User, Palette, LayoutDashboard, Bell, Plug, Database, Shield, Cloud, Copy, Check, Download, Upload, Trash2, RotateCcw, ExternalLink, Music2, CloudSun, CalendarDays, LogOut, RefreshCw, Image as ImageIcon, Save } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/layout/Page';
import { Button } from '@/components/ui/button';
import { Input, Field } from '@/components/ui/input';
import { Card, Select, Switch, Segmented, Badge, Spinner } from '@/components/ui/misc';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { useSettings, ACCENTS } from '@/stores/settings';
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

const SECTIONS = [
  { id: 'general', label: 'General', icon: User },
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'account', label: 'Account & sync', icon: Cloud },
  { id: 'data', label: 'Data', icon: Database },
  { id: 'privacy', label: 'Privacy', icon: Shield },
] as const;

export default function SettingsPage() {
  const { section = 'general' } = useParams();
  return (
    <div>
      <PageHeader title="Settings" subtitle="Changes save automatically on this device." />
      <div className="flex flex-col gap-6 md:flex-row">
        <nav className="flex shrink-0 gap-1 overflow-x-auto md:w-52 md:flex-col" aria-label="Settings sections">
          {SECTIONS.map(s => <NavLink key={s.id} to={`/settings/${s.id}`} className={({ isActive }) => cn('relative flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-muted transition-colors hover:text-text', (isActive || section === s.id) && 'text-text')}>{section === s.id && <motion.span layoutId="settings-nav" className="absolute inset-0 rounded-lg bg-hover" aria-hidden />}<s.icon className="relative size-4" /><span className="relative">{s.label}</span></NavLink>)}
        </nav>
        <div key={section} className="ds-stagger flex min-w-0 max-w-3xl flex-1 flex-col gap-4">
          {section === 'general' && <General />}
          {section === 'appearance' && <Appearance />}
          {section === 'dashboard' && <DashboardSettings />}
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
  return (
    <>
      <Section title="Theme">
        <Row label="Mode"><Segmented value={s.theme} onChange={v => s.set({ theme: v })} options={[{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }, { value: 'system', label: 'System' }]} /></Row>
        <Row label="Accent colour">
          <div className="flex flex-wrap items-center gap-1.5">
            {ACCENTS.map(c => <button key={c} onClick={() => s.set({ accent: c })} className={cn('size-7 rounded-full', s.accent.toLowerCase() === c.toLowerCase() && 'ring-2 ring-text ring-offset-2 ring-offset-card')} style={{ background: c }} aria-label={`Accent ${c}`} />)}
            <input type="color" value={s.accent} onChange={e => s.set({ accent: e.target.value })} className="size-7 cursor-pointer rounded-full border-0 bg-transparent" aria-label="Custom accent colour" />
          </div>
        </Row>
        <Row label="Secondary accent"><input type="color" value={s.secondaryAccent} onChange={e => s.set({ secondaryAccent: e.target.value })} className="h-8 w-12 cursor-pointer rounded-md border border-border bg-elevated" aria-label="Secondary accent" /></Row>
      </Section>
      <Section title="Background">
        <Row label="Style"><Segmented value={s.background} onChange={v => { if (v === 'image') imgRef.current?.click(); else s.set({ background: v }); }} options={[{ value: 'plain', label: 'Plain' }, { value: 'gradient', label: 'Soft gradient' }, { value: 'image', label: 'Image' }]} /></Row>
        {s.background === 'image' && <Row label="Background image" hint="Stored on this device only."><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => imgRef.current?.click()}><ImageIcon /> Change</Button><Button size="sm" variant="ghost" onClick={async () => { await idbDel('background-image'); s.set({ background: 'plain' }); }}>Remove</Button></div></Row>}
        <input ref={imgRef} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 12e6) { toast.error('Please choose an image under 12 MB'); return; } await idbSet('background-image', f); s.set({ background: 'plain' }); setTimeout(() => s.set({ background: 'image' }), 0); e.target.value = ''; }} />
      </Section>
      <Section title="Layout & motion">
        <Row label="Interface density"><Segmented value={s.density} onChange={v => s.set({ density: v })} options={[{ value: 'comfortable', label: 'Comfortable' }, { value: 'compact', label: 'Compact' }]} /></Row>
        <Row label="Sidebar" hint="Auto collapses on smaller screens."><Segmented value={s.sidebar} onChange={v => s.set({ sidebar: v })} options={[{ value: 'expanded', label: 'Expanded' }, { value: 'collapsed', label: 'Collapsed' }, { value: 'auto', label: 'Auto' }]} /></Row>
        <Row label="Animations"><Segmented value={s.animations} onChange={v => s.set({ animations: v })} options={[{ value: 'system', label: 'System' }, { value: 'full', label: 'Full' }, { value: 'reduced', label: 'Reduced' }]} /></Row>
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

function Privacy() {
  const { session } = useSupabaseSession();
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
          <li>Music requests go directly from your browser to Spotify.</li>
          <li>Bookmark icons are fetched from Google's favicon service.</li>
          <li>If you connect Supabase, your data syncs to your own Supabase project, never Spotify tokens.</li>
        </ul>
      </Section>
    </>
  );
}
