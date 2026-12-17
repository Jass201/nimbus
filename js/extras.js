// Notes scratchpad + quick links.
import { $, store, esc, prompt, download, toast, ymd } from './core.js';

/* ---------- notes ---------- */
export function appendNote(text) {
  const ta = $('#notes');
  ta.value = (ta.value ? ta.value.replace(/\s*$/, '') + '\n' : '') + text;
  ta.dispatchEvent(new Event('input'));
}
export function initNotes() {
  const ta = $('#notes');
  ta.value = store.get('notes', '');
  const meta = () => { const w = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0; $('#notes-meta').textContent = w ? `${w} words` : ''; };
  let t; ta.addEventListener('input', () => { clearTimeout(t); t = setTimeout(() => store.set('notes', ta.value), 300); meta(); });
  meta();
  $('#notes-dl').addEventListener('click', () => download(`nimbus-notes-${ymd(new Date())}.txt`, ta.value));
}

/* ---------- links ---------- */
let links = store.get('links', [
  { name: 'GitHub', url: 'https://github.com' },
  { name: 'Gmail', url: 'https://mail.google.com' },
  { name: 'YouTube', url: 'https://youtube.com' },
  { name: 'Wikipedia', url: 'https://wikipedia.org' },
  { name: 'Reddit', url: 'https://reddit.com' },
  { name: 'Maps', url: 'https://maps.google.com' },
]);
function render() {
  $('#links').innerHTML = links.map((l, i) => {
    let host = ''; try { host = new URL(l.url).hostname; } catch { }
    return `<a class="link" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer" data-name="${esc(l.name)}" aria-label="${esc(l.name)}">
      <img src="https://www.google.com/s2/favicons?domain=${esc(host)}&sz=64" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc(l.name[0] || '?').toUpperCase()}'))">
      <button class="x" data-i="${i}" aria-label="Remove">✕</button></a>`;
  }).join('');
}
export function addLink(name, url) {
  if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
  try { new URL(url); } catch { toast('That doesn’t look like a valid link'); return; }
  links.push({ name: name || new URL(url).hostname.replace(/^www\./, ''), url }); store.set('links', links); render();
}
export function initLinks() {
  render();
  $('#links-add').addEventListener('click', async () => {
    const r = await prompt('Add quick link', [{ name: 'url', label: 'URL', placeholder: 'example.com' }, { name: 'name', label: 'Name (optional)' }], 'Add');
    if (r?.url) addLink(r.name, r.url);
  });
  $('#links').addEventListener('click', e => {
    const x = e.target.closest('.x'); if (!x) return;
    e.preventDefault(); links.splice(+x.dataset.i, 1); store.set('links', links); render();
  });
}
