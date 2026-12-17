// Core helpers: storage, events, DOM, toasts, dialogs.
const PREFIX = 'nimbus:';

export const store = {
  get(key, fallback) {
    try { const v = localStorage.getItem(PREFIX + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); }
    catch (e) { console.warn(e); toast('⚠️ Browser storage is full'); }
  },
  remove(key) { localStorage.removeItem(PREFIX + key); },
  dump() {
    const out = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith(PREFIX)) out[k.slice(PREFIX.length)] = JSON.parse(localStorage.getItem(k));
    }
    return out;
  },
  load(obj) { Object.entries(obj).forEach(([k, v]) => this.set(k, v)); },
  clear() { Object.keys(localStorage).filter(k => k.startsWith(PREFIX)).forEach(k => localStorage.removeItem(k)); },
};

// Tiny IndexedDB key/value store for large blobs (background images)
const idb = () => new Promise((res, rej) => {
  const r = indexedDB.open('nimbus', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
export async function blobSet(key, val) {
  const db = await idb();
  return new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}
export async function blobGet(key) {
  const db = await idb();
  return new Promise((res) => { const r = db.transaction('kv').objectStore('kv').get(key); r.onsuccess = () => res(r.result); r.onerror = () => res(undefined); });
}

// Event bus so widgets (and the assistant) can talk to each other
export const bus = new EventTarget();
export const emit = (name, detail) => bus.dispatchEvent(new CustomEvent(name, { detail }));
export const on = (name, fn) => bus.addEventListener(name, e => fn(e.detail));

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseYmd = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

export function toast(msg) {
  const el = document.createElement('div');
  el.className = 'toast'; el.textContent = msg;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3300);
}

export function download(filename, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** Small promise-based form dialog. fields: [{name,label,type,value,placeholder,options}] */
export function prompt(title, fields, okText = 'OK') {
  const dlg = $('#modal');
  $('#modal-title').textContent = title;
  $('#modal-ok').textContent = okText;
  const body = $('#modal-body');
  body.innerHTML = '';
  fields.forEach(f => {
    const lab = document.createElement('label'); lab.className = 'field';
    lab.innerHTML = `<span>${esc(f.label || '')}</span>`;
    let input;
    if (f.options) {
      input = document.createElement('select');
      f.options.forEach(o => { const op = document.createElement('option'); op.value = o.value ?? o; op.textContent = o.label ?? o; input.append(op); });
    } else { input = document.createElement('input'); input.type = f.type || 'text'; }
    input.name = f.name; input.value = f.value ?? ''; if (f.placeholder) input.placeholder = f.placeholder;
    if (f.list) input.setAttribute('list', f.list);
    lab.append(input); body.append(lab);
  });
  dlg.showModal();
  setTimeout(() => body.querySelector('input,select')?.focus(), 50);
  return new Promise(res => {
    dlg.addEventListener('close', () => {
      if (dlg.returnValue !== 'ok') return res(null);
      const out = {}; $$('input,select', body).forEach(i => out[i.name] = i.value.trim());
      res(out);
    }, { once: true });
  });
}

export const prefersReduced = () => document.body.classList.contains('reduce-motion') || matchMedia('(prefers-reduced-motion: reduce)').matches;
