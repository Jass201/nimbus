import { useEffect, useState } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import { useSettings } from '@/stores/settings';

let client: SupabaseClient | null = null;
let clientKey = '';

/** Lazily creates the Supabase client from Settings (or VITE_ env). Returns null in local-only mode. */
export async function getSupabase(): Promise<SupabaseClient | null> {
  const { supabaseUrl, supabaseAnonKey } = useSettings.getState();
  if (!supabaseUrl || !supabaseAnonKey) return null;
  const key = supabaseUrl + supabaseAnonKey;
  if (client && clientKey === key) return client;
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(supabaseUrl, supabaseAnonKey, { auth: { persistSession: true, storageKey: 'dayspace:supabase-auth', detectSessionInUrl: false, flowType: 'pkce' } });
  clientKey = key;
  return client;
}

export function useSupabaseSession() {
  const url = useSettings(s => s.supabaseUrl);
  const key = useSettings(s => s.supabaseAnonKey);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let unsub: (() => void) | undefined;
    let alive = true;
    getSupabase().then(sb => {
      if (!alive) return;
      if (!sb) { setSession(null); setReady(true); return; }
      sb.auth.getSession().then(({ data }) => { if (alive) { setSession(data.session); setReady(true); } });
      const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s));
      unsub = () => data.subscription.unsubscribe();
    });
    return () => { alive = false; unsub?.(); };
  }, [url, key]);
  return { session, ready, configured: !!(url && key) };
}
