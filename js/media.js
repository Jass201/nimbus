// Media player: Spotify, Apple Music and YouTube Music via their official embeds, plus a local file player.
import { $, store, esc, toast, prompt, uid } from './core.js';
import { audio, setLive } from './audio.js';

const COLORS = { spotify: '#1db954', apple: '#fa2d48', youtube: '#ff0033', local: '#8b8bff' };
let svc = store.get('mediaSvc', 'youtube');
let library = store.get('mediaLib', [
  { id: uid(), svc: 'youtube', name: 'lofi hip hop radio', url: 'https://www.youtube.com/watch?v=jfKfPfyJRdk' },
  { id: uid(), svc: 'spotify', name: 'Lofi Beats', url: 'https://open.spotify.com/playlist/37i9dQZF1DWWQRwui0ExPn' },
]);
let current = store.get('mediaNow', null);

/** Turn any supported share link into an embeddable URL. */
export function toEmbed(input) {
  const raw = input.trim();
  // Spotify URI: spotify:track:ID
  let m = raw.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]+)/);
  if (m) return { svc: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=nimbus`, kind: m[1] };
  let u; try { u = new URL(raw); } catch { return null; }
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'open.spotify.com') {
    m = u.pathname.match(/(?:\/intl-[a-z-]+)?\/(?:embed\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]+)/);
    if (m) return { svc: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}?utm_source=nimbus`, kind: m[1] };
  }
  if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
    return { svc: 'apple', src: `https://embed.music.apple.com${u.pathname}${u.search}`, kind: u.searchParams.get('i') || /\/song\//.test(u.pathname) ? 'song' : 'album' };
  }
  if (['music.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be', 'youtube-nocookie.com'].includes(host)) {
    const list = u.searchParams.get('list');
    let v = u.searchParams.get('v');
    if (host === 'youtu.be') v = u.pathname.slice(1);
    const em = u.pathname.match(/\/(?:embed|live|shorts)\/([\w-]{11})/); if (em) v = em[1];
    if (v) return { svc: 'youtube', src: `https://www.youtube-nocookie.com/embed/${v}?rel=0${list ? '&list=' + list : ''}`, kind: 'video' };
    if (list) return { svc: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, kind: 'playlist' };
  }
  return null;
}

function renderFrame() {
  const frame = $('#media-frame');
  frame.className = 'media-frame';
  if (svc === 'local') { frame.classList.add('hidden'); return; }
  if (!current || current.svc !== svc) {
    const hints = {
      spotify: 'Paste a Spotify track, album or playlist link.<br><small>Log in to Spotify in this browser for full tracks (otherwise 30s previews).</small>',
      apple: 'Paste an Apple Music song, album or playlist link.<br><small>Sign in to Apple Music in the player for full playback.</small>',
      youtube: 'Paste a YouTube Music (or YouTube) song or playlist link.',
    };
    frame.innerHTML = `<div class="empty">${hints[svc]}</div>`; return;
  }
  const h = svc === 'spotify' ? (current.kind === 'track' || current.kind === 'episode' ? 152 : 352) : svc === 'apple' ? (current.kind === 'song' ? 175 : 450) : null;
  if (svc === 'youtube') frame.classList.add('yt');
  frame.innerHTML = `<iframe src="${esc(current.src)}" ${h ? `height="${h}"` : ''} loading="lazy"
    allow="autoplay *; encrypted-media *; clipboard-write; fullscreen *; picture-in-picture"
    ${svc === 'apple' ? 'sandbox="allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation"' : ''}
    title="${svc} player"></iframe>`;
}

function renderLibrary() {
  const items = library.filter(i => i.svc === svc);
  $('#media-library').innerHTML = items.map(i => `<span class="lib-item" data-id="${i.id}" title="${esc(i.url)}"><i class="dot" style="background:${COLORS[i.svc]}"></i><span>${esc(i.name)}</span><button data-del="${i.id}" aria-label="Remove">✕</button></span>`).join('');
}

function setSvc(s) {
  svc = s; store.set('mediaSvc', s);
  document.querySelectorAll('#media-tabs .tab').forEach(t => t.classList.toggle('active', t.dataset.svc === s));
  $('#media-local').classList.toggle('hidden', s !== 'local');
  $('#media-form').classList.toggle('hidden', s === 'local');
  $('#media-frame').classList.toggle('hidden', s === 'local');
  renderFrame(); renderLibrary();
}

export function play(url) {
  const e = toEmbed(url);
  if (!e) { toast('That link isn’t a Spotify, Apple Music or YouTube Music link'); return false; }
  current = { ...e, url }; store.set('mediaNow', current);
  setSvc(e.svc); return true;
}
export function playByName(q) {
  q = q.toLowerCase();
  const hit = library.find(i => i.name.toLowerCase().includes(q));
  if (hit) { play(hit.url); return hit; }
  return null;
}

/* ---------------- local player ---------------- */
let tracks = [], idx = -1, srcNode;
function loadTrack(i) {
  if (!tracks[i]) return;
  idx = i; const a = $('#local-audio');
  a.src = tracks[i].url; a.play().catch(() => { });
  document.querySelectorAll('#local-list li').forEach((li, j) => li.classList.toggle('on', j === i));
}
function addFiles(files) {
  const list = [...files].filter(f => f.type.startsWith('audio/'));
  if (!list.length) return;
  list.forEach(f => tracks.push({ name: f.name.replace(/\.[^.]+$/, ''), url: URL.createObjectURL(f) }));
  $('#local-list').innerHTML = tracks.map(t => `<li>${esc(t.name)}</li>`).join('');
  if (idx < 0) loadTrack(0);
}

export function initMedia() {
  if (!current) { const u = library[0]?.url || 'https://www.youtube.com/watch?v=jfKfPfyJRdk'; current = { ...toEmbed(u), url: u }; }
  setSvc(svc);
  $('#media-tabs').addEventListener('click', e => { const b = e.target.closest('.tab'); if (b) setSvc(b.dataset.svc); });
  $('#media-form').addEventListener('submit', e => { e.preventDefault(); if (play($('#media-url').value)) $('#media-url').value = ''; });
  $('#media-save').addEventListener('click', async () => {
    const urlIn = $('#media-url').value.trim() || current?.url;
    if (!urlIn || !toEmbed(urlIn)) return toast('Paste a link first, then press ★');
    const r = await prompt('Save to library', [{ name: 'name', label: 'Name', placeholder: 'e.g. Morning focus' }], 'Save');
    if (!r) return;
    const e = toEmbed(urlIn);
    library.push({ id: uid(), svc: e.svc, name: r.name || 'Untitled', url: urlIn });
    store.set('mediaLib', library); renderLibrary(); toast('★ Saved');
  });
  $('#media-library').addEventListener('click', e => {
    const del = e.target.closest('[data-del]');
    if (del) { library = library.filter(i => i.id !== del.dataset.del); store.set('mediaLib', library); renderLibrary(); return; }
    const it = e.target.closest('.lib-item'); if (it) play(library.find(i => i.id === it.dataset.id).url);
  });

  const a = $('#local-audio');
  a.addEventListener('play', () => {
    const { ctx, out } = audio();
    if (!srcNode) { srcNode = ctx.createMediaElementSource(a); srcNode.connect(out); }
    setLive('local', true);
  });
  a.addEventListener('pause', () => setLive('local', false));
  a.addEventListener('ended', () => { setLive('local', false); if (idx + 1 < tracks.length) loadTrack(idx + 1); });
  $('#local-files').addEventListener('change', e => addFiles(e.target.files));
  $('#local-list').addEventListener('click', e => { const li = e.target.closest('li'); if (li) loadTrack([...li.parentNode.children].indexOf(li)); });
  const drop = $('#local-drop');
  ['dragenter', 'dragover'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => addFiles(e.dataTransfer.files));
}
export { setSvc as setMediaService };
