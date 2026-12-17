// Assistant — no API key needed.
//  • Built-in: instant, offline intent engine that can operate the whole dashboard + Wikipedia/dictionary lookups.
//  • Chrome on-device AI: uses the browser's built-in Gemini Nano (Prompt API) where available.
//  • Local LLM: downloads a small open model once and runs it on your GPU with WebLLM (WebGPU). Private, free.
// Commands are always handled by the built-in engine first, so actions work in every mode.
import { $, store, esc, toast, ymd, parseYmd, prompt, emit } from './core.js';
import { settings, set } from './settings.js';
import { parseWhen, calc, fmtNum, convert } from './nlp.js';
import { addTodo, getTodos, clearDone, completeTodo } from './todo.js';
import { addEvent, eventsOn, goToDate } from './calendar.js';
import { getWeatherSnapshot, describe, geocode, fetchWeather } from './weather.js';
import { addWorldClock, findTimeZone, fmtTime } from './clock.js';
import { start as startTimer, stop as stopTimer, setMode, toggleAmbient, AMBIENT } from './focus.js';
import { play, playByName } from './media.js';
import { setVizStyle, VIZ_STYLES } from './visualizer.js';
import { SCENES, setScene, findScene, nextScene } from './scene.js';
import { appendNote } from './extras.js';

let history = store.get('chat', []);
let engine = store.get('aiEngine', 'builtin');
let llm = null; // { kind, ask(messages, onToken) }

/* ---------------- UI ---------------- */
function md(s) {
  let h = esc(s);
  h = h.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const blocks = h.split(/\n{2,}/).map(b => {
    if (/^\s*[-•] /m.test(b)) return '<ul>' + b.split('\n').filter(Boolean).map(l => `<li>${l.replace(/^\s*[-•] /, '')}</li>`).join('') + '</ul>';
    return `<p>${b.replace(/\n/g, '<br>')}</p>`;
  });
  return blocks.join('');
}
function bubble(role, text) {
  const el = document.createElement('div');
  el.className = `msg ${role}`; el.innerHTML = md(text);
  $('#chat').append(el); $('#chat').scrollTop = 1e9; return el;
}
function typing() { const el = document.createElement('div'); el.className = 'msg bot typing'; el.innerHTML = '<span></span><span></span><span></span>'; $('#chat').append(el); $('#chat').scrollTop = 1e9; return el; }
function remember(role, text) { history.push({ role, text }); history = history.slice(-60); store.set('chat', history); }
function say(text) { bubble('bot', text); remember('bot', text); return text; }

/* ---------------- knowledge (keyless public APIs) ---------------- */
const TO = () => (AbortSignal.timeout ? { signal: AbortSignal.timeout(8000) } : {});
async function wiki(q) {
  const title = q.trim().replace(/\?+$/, '');
  const summary = async t => {
    const r = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(t.replace(/ /g, '_'))}?redirect=true`, TO());
    if (!r.ok) return null; const j = await r.json();
    if (j.type === 'disambiguation' || !j.extract) return null; return j;
  };
  let j = await summary(title);
  if (!j) {
    const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(title)}&format=json&origin=*&srlimit=1`, TO());
    const s = await r.json(); const hit = s.query?.search?.[0];
    if (hit) j = await summary(hit.title);
  }
  if (!j) return null;
  return `**${j.title}** — ${j.extract}\n\n[Read more on Wikipedia](${j.content_urls?.desktop?.page || 'https://en.wikipedia.org'})`;
}
async function define(word) {
  const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`, TO());
  if (!r.ok) return null; const j = await r.json();
  const e = j[0]; if (!e) return null;
  const lines = e.meanings.slice(0, 3).map(m => `- *${m.partOfSpeech}*: ${m.definitions[0].definition}`);
  return `**${e.word}** ${e.phonetic || ''}\n${lines.join('\n').replace(/\*([^*]+)\*/g, '$1')}`;
}
async function currency(amount, from, to) {
  const cache = store.get('fx', null);
  let rates = cache && cache.base === 'USD' && Date.now() - cache.at < 12 * 3600e3 ? cache.rates : null;
  if (!rates) { const r = await fetch('https://open.er-api.com/v6/latest/USD'); const j = await r.json(); rates = j.rates; store.set('fx', { base: 'USD', at: Date.now(), rates }); }
  if (!rates[from] || !rates[to]) return null;
  return amount / rates[from] * rates[to];
}
const SYM = { '$': 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '₹': 'INR', dollar: 'USD', dollars: 'USD', euro: 'EUR', euros: 'EUR', pound: 'GBP', pounds: 'GBP', yen: 'JPY' };

/* ---------------- fun ---------------- */
const JOKES = [
  'I told my computer I needed a break — it said “no problem, I’ll go to sleep.”',
  'Why do programmers prefer dark mode? Because light attracts bugs. 🐛',
  'I would tell you a UDP joke, but you might not get it.',
  'Why did the calendar feel popular? Its days were numbered.',
  'Parallel lines have so much in common. It’s a shame they’ll never meet.',
  'I’m reading a book on anti-gravity. It’s impossible to put down.',
  'Why don’t clouds ever get lonely? They always hang out in groups. ☁️',
  'What do you call a fake noodle? An impasta. 🍝',
];
const QUOTES = [
  ['The secret of getting ahead is getting started.', 'Mark Twain'],
  ['Simplicity is the ultimate sophistication.', 'Leonardo da Vinci'],
  ['It always seems impossible until it’s done.', 'Nelson Mandela'],
  ['Well done is better than well said.', 'Benjamin Franklin'],
  ['Action is the foundational key to all success.', 'Pablo Picasso'],
  ['The best way out is always through.', 'Robert Frost'],
  ['Whether you think you can or you think you can’t, you’re right.', 'Henry Ford'],
];
const pick = a => a[Math.floor(Math.random() * a.length)];

/* ---------------- helpers ---------------- */
const niceDate = d => { const t = ymd(new Date()); const tm = new Date(); tm.setDate(tm.getDate() + 1); return d === t ? 'today' : d === ymd(tm) ? 'tomorrow' : parseYmd(d).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short' }); };
function agenda(days = 1, from = ymd(new Date())) {
  const out = []; const s = parseYmd(from);
  for (let i = 0; i < days; i++) {
    const d = new Date(s); d.setDate(s.getDate() + i); const k = ymd(d);
    eventsOn(k).forEach(e => out.push(`- ${days > 1 ? `${d.toLocaleDateString(undefined, { weekday: 'short' })} ` : ''}${e.start ? `**${e.start}**` : '**All day**'} — ${e.title}`));
  }
  return out;
}
async function weatherReply(city, when) {
  let w, place;
  if (city) {
    const g = (await geocode(city))[0]; if (!g) return `I couldn't find a place called “${city}”.`;
    w = await fetchWeather(g); place = `${g.name}${g.region ? ', ' + g.region.split(', ').pop() : ''}`;
  } else {
    w = getWeatherSnapshot(); place = w?.place;
    if (!w) return 'Set your location in the Weather widget first (or ask “weather in Paris”).';
  }
  const u = '°';
  if (when === 'tomorrow') {
    const i = 1, d = describe(w.daily.weather_code[i]);
    return `Tomorrow in **${place}**: ${d.icon} ${d.text}, ${Math.round(w.daily.temperature_2m_min[i])}${u}–${Math.round(w.daily.temperature_2m_max[i])}${u}, ${w.daily.precipitation_probability_max?.[i] ?? 0}% chance of rain.`;
  }
  const c = w.current, d = describe(c.weather_code, c.is_day), rain = w.daily.precipitation_probability_max?.[0] ?? 0;
  let tip = rain > 50 ? ' Bring an umbrella ☔.' : c.temperature_2m < (settings.units === 'fahrenheit' ? 40 : 5) ? ' Dress warm 🧣.' : '';
  return `Right now in **${place}**: ${d.icon} ${d.text}, **${Math.round(c.temperature_2m)}${u}** (feels like ${Math.round(c.apparent_temperature)}${u}). Today ${Math.round(w.daily.temperature_2m_min[0])}${u}–${Math.round(w.daily.temperature_2m_max[0])}${u}, ${rain}% chance of rain.${tip}`;
}

const HELP = `Here's what I can do — just type naturally:
- **Tasks**: “add buy milk tomorrow”, “show my tasks”, “complete buy milk”, “clear done”
- **Calendar**: “schedule dentist friday at 3pm”, “what's on this week?”, “days until christmas”
- **Weather & time**: “weather”, “weather in Tokyo tomorrow”, “time in New York”, “add clock for Sydney”
- **Focus**: “start focus”, “timer 10 minutes”, “stop timer”, “play rain”, “stop sounds”
- **Music**: “play lofi”, or paste any Spotify / Apple Music / YouTube Music link
- **Look & feel**: “rainy café scene”, “next scene”, “visualizer particles”, “zen mode”, “go to calendar”
- **Maths & units**: “15% of 240”, “sqrt(2)*10”, “5 miles to km”, “100 usd to eur”, “72f to c”
- **Knowledge**: “who is Ada Lovelace?”, “what is a black hole”, “define serendipity”
- **Notes & fun**: “note: call mum”, “flip a coin”, “roll a d20”, “tell me a joke”, “quote”

Switch the brain (top-right of this card) to run a free local AI model for open conversation.`;

/* ---------------- intent engine ---------------- */
const THEME_ALIASES = { apple: 'glass', sleek: 'glass', glass: 'glass', 'lo-fi': 'lofi', lofi: 'lofi', cozy: 'lofi', neon: 'neon', futuristic: 'neon', cyber: 'neon', cyberpunk: 'neon', minimal: 'minimal', clean: 'minimal', sunset: 'sunset', terminal: 'terminal', hacker: 'terminal', retro: 'terminal', paper: 'paper' };

async function handle(raw) {
  const text = raw.trim(); const q = text.toLowerCase().replace(/[!.]+$/, '').trim();
  let m;

  if (/^(help|what can you do|commands|\?|what do you do|features)\b/.test(q)) return HELP;
  if (/^(hi|hello|hey|yo|hiya|howdy|good (morning|afternoon|evening))\b/.test(q) && q.split(' ').length <= 4) {
    const t = getTodos().filter(x => !x.done).length, ev = eventsOn(ymd(new Date())).length;
    return `Hey${settings.name ? ' ' + settings.name : ''}! 👋 You have **${t}** open task${t === 1 ? '' : 's'} and **${ev}** event${ev === 1 ? '' : 's'} today. What can I do for you?`;
  }
  if (/^(thanks|thank you|thx|ty|cheers)\b/.test(q)) return pick(['Anytime! ☁️', 'Happy to help.', 'You got it!']);
  if (/how are you/.test(q)) return 'Running smoothly in your browser and feeling light as a cloud ☁️. How about you?';
  if ((m = q.match(/^(?:call me|my name is) ([a-z][\w' -]{0,30})$/i)) && !/\b(tired|busy|bored|sad|happy|fine|good|ok)\b/.test(q)) {
    const name = text.split(' ').slice(-m[1].split(' ').length).join(' ');
    set('name', name); return `Nice to meet you, **${esc(name)}**! I've updated your greeting.`;
  }

  // ---- tasks
  if ((m = text.match(/^(?:please\s+)?(?:add|put)\s+(.+?)\s+(?:to|on|in)\s+(?:my\s+|the\s+)?(?:to-?do|todos?|tasks?|list)(?:\s+list)?(.*)$/i)) ||
      (m = text.match(/^(?:add (?:a )?(?:task|todo|to-do)|new task|todo|task|remind me to)\s*:?\s+(.+)$/i))) {
    const w = parseWhen(m[1] + (m[2] || ''));
    const t = addTodo(w.rest || m[1], w.date);
    return t ? `✅ Added **${esc(t.text)}**${w.date ? ` (due ${niceDate(w.date)})` : ''} to your list.` : 'What should I add?';
  }
  if (/^add\s+(.+)/i.test(text) && !/\b(event|meeting|clock|link|appointment)\b/i.test(q)) {
    const w = parseWhen(text.replace(/^add\s+/i, ''));
    const t = addTodo(w.rest, w.date);
    if (t) return `✅ Added **${esc(t.text)}**${w.date ? ` (due ${niceDate(w.date)})` : ''} to your to-do list.`;
  }
  if (/\b(show|list|what are|what's on|whats on|read)\b.*\b(to-?dos?|tasks|list)\b/.test(q) || /^(my )?(tasks|todos?)$/.test(q)) {
    const open = getTodos().filter(t => !t.done);
    if (!open.length) return 'Your list is empty — nice work! 🎉';
    return `You have **${open.length}** open task${open.length === 1 ? '' : 's'}:\n${open.slice(0, 12).map(t => `- ${t.prio ? '❗ ' : ''}${t.text}${t.due ? ` _(${niceDate(t.due)})_`.replace(/_/g, '') : ''}`).join('\n')}`;
  }
  if ((m = q.match(/^(?:complete|finish|finished|done with|check off|tick off|mark)\s+(.+?)(?:\s+as\s+(?:done|complete))?$/))) {
    const t = completeTodo(m[1]); return t ? `🎉 Marked **${esc(t.text)}** as done.` : `I couldn't find an open task matching “${esc(m[1])}”.`;
  }
  if (/^(clear|remove|delete) (all )?(done|completed|finished)/.test(q)) { const n = clearDone(); return `🧹 Cleared ${n} completed task${n === 1 ? '' : 's'}.`; }

  // ---- calendar
  if ((m = text.match(/^(?:add|create|new|schedule|book|plan)\s+(?:an?\s+)?(?:event|meeting|appointment|reminder)?\s*:?\s*(.+)$/i)) && /^(schedule|book|plan)|event|meeting|appointment/i.test(text)) {
    const w = parseWhen(m[1]); const date = w.date || ymd(new Date());
    const title = (w.rest || 'Event').replace(/^(an?|the)\s+/i, '');
    let end = null; if (w.time) { const [h, mi] = w.time.split(':').map(Number); end = `${String((h + 1) % 24).padStart(2, '0')}:${String(mi).padStart(2, '0')}`; }
    addEvent({ title: title[0].toUpperCase() + title.slice(1), date, start: w.time, end, color: getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#7c9cff' });
    goToDate(date);
    return `📅 Scheduled **${esc(title)}** for ${niceDate(date)}${w.time ? ` at ${w.time}` : ' (all day)'}.`;
  }
  if ((m = q.match(/^(?:how (?:many|long) )?(?:days |time )?(?:left )?(?:until|till|before|to go until) (.+?)\??$/))) {
    const special = { christmas: '12-25', 'new year': '01-01', "new year's": '01-01', halloween: '10-31', 'valentine': '02-14', "valentine's day": '02-14' };
    let d = null; const key = Object.keys(special).find(k => m[1].includes(k));
    if (key) { const now = new Date(); d = new Date(`${now.getFullYear()}-${special[key]}T00:00`); if (d < new Date(ymd(now) + 'T00:00')) d.setFullYear(d.getFullYear() + 1); d = ymd(d); }
    else d = parseWhen(m[1]).date;
    if (!d) { const ev = getUpcomingByName(m[1]); if (ev) d = ev; }
    if (!d) return 'Which date? Try “days until December 31”.';
    const n = Math.round((parseYmd(d) - parseYmd(ymd(new Date()))) / 864e5);
    return n === 0 ? `That's today! 🎉` : `**${n}** day${n === 1 ? '' : 's'} until ${niceDate(d)}.`;
  }
  if ((/\b(agenda|schedule|calendar|events?|meetings?|plans?|busy|appointments?)\b/.test(q) || /what'?s (on|happening|up)/.test(q)) && !/^(go to|open)\b/.test(q)) {
    if (/week/.test(q)) { const a = agenda(7); return a.length ? `This week:\n${a.join('\n')}` : 'Nothing on the calendar for the next 7 days. 🌤️'; }
    const w = parseWhen(q); const d = w.date || ymd(new Date());
    const a = agenda(1, d); goToDate(d);
    return a.length ? `On ${niceDate(d)}:\n${a.join('\n')}` : `Nothing scheduled ${niceDate(d) === 'today' || niceDate(d) === 'tomorrow' ? niceDate(d) : 'on ' + niceDate(d)}. ✨`;
  }

  // ---- weather / time / date
  if (/\b(weather|temperature|forecast|rain(ing)?|snow(ing)?|sunny|umbrella|how (hot|cold|warm))\b/.test(q) && !/^(play|start|turn on|stop|mute) /.test(q) && !/\b(scene|theme|vibe|background|wallpaper)\b/.test(q)) {
    m = q.match(/\b(?:in|for|at)\s+([a-z][a-z .'-]+?)(?:\s+(?:today|tomorrow|now|right now|this week))?\??$/);
    const city = m && !/^(the )?(morning|evening|afternoon|week)$/.test(m[1]) ? m[1] : null;
    return weatherReply(city, /tomorrow/.test(q) ? 'tomorrow' : 'now');
  }
  if ((m = q.match(/\btime (?:is it )?in ([a-z][a-z _'-]+)\??$/))) {
    const tz = findTimeZone(m[1]); if (!tz) return `I don't know the time zone for “${esc(m[1])}”. Try a big nearby city.`;
    return `🕐 It's **${fmtTime(new Date(), tz)}** in ${tz.split('/').pop().replace(/_/g, ' ')} (${new Date().toLocaleDateString(undefined, { weekday: 'long', timeZone: tz })}).`;
  }
  if ((m = q.match(/^add (?:a )?(?:world )?clock (?:for |in )?([a-z][a-z _'-]+)$/))) {
    const tz = findTimeZone(m[1]); if (!tz) return `Couldn't find a time zone for “${esc(m[1])}”.`;
    addWorldClock(tz); return `🕐 Added a clock for ${tz.split('/').pop().replace(/_/g, ' ')}.`;
  }
  if (/\b(what time|time is it|current time|the time)\b/.test(q)) return `🕐 It's **${fmtTime(new Date())}**.`;
  if (/\b(what'?s the date|what day|today'?s date|which day|what is the date|date today)\b/.test(q))
    return `📆 Today is **${new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}**.`;

  // ---- focus / timer / ambient
  if ((m = q.match(/(?:set |start )?(?:a )?(?:timer|countdown)(?: for)? (\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hours?)\b/)) ||
      (m = q.match(/(\d+(?:\.\d+)?)\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hours?)\s+(?:timer|countdown)/))) {
    const n = +m[1], unit = m[2][0]; const mins = unit === 's' ? n / 60 : unit === 'h' ? n * 60 : n;
    startTimer(mins); return `⏱️ Timer started for **${m[1]} ${m[2]}**. I'll chime when it's done.`;
  }
  if (/\b(start|begin)\b.*\b(focus|pomodoro|work session|deep work)\b|^(focus|pomodoro)$/.test(q)) { setMode('focus', true); return '🎯 Focus session started — 25 minutes. You got this.'; }
  if (/\b(start|take)\b.*\bbreak\b/.test(q)) { setMode(/long/.test(q) ? 'long' : 'short', true); return '☕ Break started. Stretch, hydrate, look away from the screen.'; }
  if (/\b(stop|pause|cancel)\b.*\b(timer|focus|pomodoro|countdown)\b/.test(q)) { stopTimer(); return '⏸️ Timer paused.'; }
  if (/\b(stop|mute|silence|turn off)\b.*\b(sounds?|ambient|noise|rain|waves|fire|drone)\b|^(stop|silence)$/.test(q)) { AMBIENT.forEach(a => toggleAmbient(a.id, false)); return '🔇 Ambient sounds off.'; }
  if ((m = q.match(/\b(?:play|start|turn on)\b.*\b(rain|waves|ocean|sea|brown noise|white noise|fire|fireplace|campfire|drone|ambient)\b/))) {
    const map = { rain: 'rain', waves: 'waves', ocean: 'waves', sea: 'waves', 'brown noise': 'brown', 'white noise': 'white', fire: 'fire', fireplace: 'fire', campfire: 'fire', drone: 'drone', ambient: 'rain' };
    toggleAmbient(map[m[1]], true); return `🎧 Playing ${m[1]} sounds. Say “stop sounds” to turn them off.`;
  }

  // ---- music
  if ((m = text.match(/^(?:play|listen to|open)\s+(https?:\/\/\S+|spotify:\S+)/i)) || (m = text.match(/^(https?:\/\/(?:open\.spotify|music\.apple|music\.youtube|www\.youtube|youtube|youtu\.be)\S+)$/i))) {
    return play(m[1]) ? '🎵 Loaded in the music player.' : 'That link isn’t from Spotify, Apple Music or YouTube Music.';
  }
  if ((m = q.match(/^(?:play|put on|listen to)\s+(?:some\s+)?(.+)$/))) {
    const hit = playByName(m[1]) || (/lo-?fi|chill|study|focus music/.test(m[1]) && playByName('lofi'));
    if (hit) return `🎵 Playing **${esc(hit.name)}**.`;
    const s = encodeURIComponent(m[1]);
    return `I can't search inside the embedded players, but here you go — open one, copy the share link and paste it here:\n- [YouTube Music](https://music.youtube.com/search?q=${s})\n- [Spotify](https://open.spotify.com/search/${s})\n- [Apple Music](https://music.apple.com/search?term=${s})`;
  }

  // ---- look & feel
  if (/\b(dark|light) (mode|theme)\b/.test(q)) return 'Nimbus is designed to glow in the dark 🕯️, but you can upload your own lighter photo under **Settings → Background**.';
  if ((m = q.match(/^(?:go to|open|show(?: me)?)\s+(?:the\s+|my\s+)?(home|focus|tasks?|to-?dos?|calendar|agenda|notes|visuali[sz]er)\b/))) {
    const v = { task: 'tasks', tasks: 'tasks', todo: 'tasks', todos: 'tasks', 'to-do': 'tasks', 'to-dos': 'tasks', agenda: 'calendar', visualiser: 'visualizer' }[m[1]] || m[1];
    emit('navigate', v); return `Opened **${v[0].toUpperCase() + v.slice(1)}**.`;
  }
  if (/\b(scenes?|themes?|backgrounds?|wallpapers?|vibe|mood)\b/.test(q)) {
    if (/\b(next|random|another|different|change|switch)\b/.test(q) && !SCENES.some(s => q.includes(s.id) || q.includes(s.name.toLowerCase()))) { const s = nextScene(); return `🎨 Switched to **${s.name}**: ${s.desc.toLowerCase()}.`; }
    const word = q.replace(/\b(set|switch|change|use|the|to|a|scene|theme|background|wallpaper|vibe|mood|please|make it)\b/g, ' ').trim();
    const s = word && findScene(word);
    if (s) { setScene(s.id); return `🎨 Switched to **${s.name}**: ${s.desc.toLowerCase()}.`; }
    return `Scenes: ${SCENES.map(s => `**${s.name}**`).join(', ')}. Say “fireside scene” or upload your own photo in Settings.`;
  }
  if ((m = q.match(/^(fireside|fire|library|midnight|rain(?:y)?|cafe|café|forest|sakura|cherry|snow(?:y)?|cabin)(?: scene| mode| vibe)?$/))) {
    const s = findScene({ fire: 'fireside', midnight: 'library', rainy: 'rain', cafe: 'rain', café: 'rain', cherry: 'sakura', snow: 'cabin', snowy: 'cabin' }[m[1]] || m[1]);
    if (s) { setScene(s.id); return `🎨 Switched to **${s.name}**.`; }
  }
  if ((m = q.match(/\b(?:visuali[sz]er|viz)\b.*?\b(bars|mirror|wave|radial|particles|orb|rings|terrain|random)\b/)) || (m = q.match(/^(bars|mirror|radial|particles|orb|rings|terrain) (?:visuali[sz]er|viz)/))) {
    const s = m[1] === 'random' ? pick(VIZ_STYLES) : m[1] === 'wave' ? 'mirror' : m[1];
    setVizStyle(s); return `🌈 Visualizer switched to **${s}**.`;
  }
  if (/\bzen( mode)?\b/.test(q)) { document.body.classList.toggle('zen'); return document.body.classList.contains('zen') ? '🧘 Zen mode on. Press Z to exit.' : 'Zen mode off.'; }

  // ---- notes, links, search
  if ((m = text.match(/^(?:note|jot(?: down)?|write down|remember(?: that)?)\s*:?\s+(.+)$/i))) { appendNote('• ' + m[1]); return '📝 Added to your notes.'; }
  if ((m = text.match(/^(?:open|go to|visit)\s+((?:https?:\/\/)?[\w-]+(?:\.[\w-]+)+\S*)$/i))) { const u = /^https?:/.test(m[1]) ? m[1] : 'https://' + m[1]; window.open(u, '_blank', 'noopener'); return `🔗 Opened [${m[1]}](${u}).`; }
  if ((m = text.match(/^(?:search(?: the web)?(?: for)?|google|look up|bing)\s+(.+)$/i))) {
    const u = `https://duckduckgo.com/?q=${encodeURIComponent(m[1])}`; window.open(u, '_blank', 'noopener'); return `🔎 Searching for “${esc(m[1])}”.`;
  }

  // ---- random & fun
  if (/\b(flip|toss) a coin\b|coin flip/.test(q)) return `🪙 **${Math.random() < .5 ? 'Heads' : 'Tails'}**!`;
  if ((m = q.match(/roll (?:a )?(?:(\d+)\s*)?d(\d+)/)) || /roll (a )?dic?e/.test(q)) {
    const n = Math.min(+(m?.[1] || 1), 20), sides = +(m?.[2] || 6);
    const rolls = Array.from({ length: n }, () => 1 + Math.floor(Math.random() * sides));
    return `🎲 ${rolls.join(' + ')}${n > 1 ? ` = **${rolls.reduce((a, b) => a + b, 0)}**` : ''}`.replace(/^🎲 (\d+)$/, '🎲 **$1**');
  }
  if ((m = q.match(/random number(?: between| from)? (-?\d+)(?: and| to|-| -) ?(-?\d+)/))) { const a = +m[1], b = +m[2]; return `🎯 **${Math.floor(Math.min(a, b) + Math.random() * (Math.abs(b - a) + 1))}**`; }
  if ((m = text.match(/^(?:pick|choose|decide)(?: between| from| one of)?:?\s+(.+)$/i))) {
    const opts = m[1].split(/\s*(?:,|\bor\b)\s*/i).filter(Boolean); if (opts.length > 1) return `🤔 I pick… **${pick(opts)}**!`;
  }
  if (/\bjoke\b|make me laugh/.test(q)) return pick(JOKES);
  if (/\b(quote|inspire|motivat)/.test(q)) { const [t, a] = pick(QUOTES); return `“${t}” — *${a}*`.replace(/\*/g, ''); }

  // ---- maths & conversion
  if ((m = q.match(/^(?:what(?:'s| is)\s+)?(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)\??$/))) return `🧮 ${m[1]}% of ${m[2]} = **${fmtNum(+m[1] / 100 * +m[2])}**`;
  if ((m = text.match(/^(?:convert\s+)?([$€£¥₹]?)\s*(-?\d+(?:[.,]\d+)?)\s*([a-zA-Z°/²]+)?\s+(?:to|in|into|as)\s+([a-zA-Z°/²]+)\??$/))) {
    const val = parseFloat(m[2].replace(',', '.'));
    let from = m[1] ? SYM[m[1]] : m[3], to = m[4];
    if (from) {
      const r = convert(val, from, to);
      if (r) { const f = v => (+v.toPrecision(6)).toLocaleString(undefined, { maximumFractionDigits: 4 }); return `📐 ${f(val)} ${r.from.startsWith('°') ? r.from : m[3]} = **${f(r.value)} ${r.to.startsWith('°') || r.to === 'K' ? r.to : m[4]}**`; }
      const F = (SYM[from.toLowerCase()] || from).toUpperCase(), T = (SYM[to.toLowerCase()] || to).toUpperCase();
      if (/^[A-Z]{3}$/.test(F) && /^[A-Z]{3}$/.test(T)) {
        try { const v = await currency(val, F, T); if (v != null) return `💱 ${fmtNum(val)} ${F} ≈ **${v.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${T}** _(live rate, open.er-api.com)_`.replace(/_/g, ''); }
        catch { return 'Couldn’t fetch exchange rates right now.'; }
      }
      return `I can't convert ${esc(from)} to ${esc(to)} — are they the same kind of unit?`;
    }
  }
  const exprSrc = q.replace(/^(?:what(?:'s| is)|calculate|calc|compute|solve|=)\s*/, '').replace(/\?$/, '');
  if (/[\d)]/.test(exprSrc) && /^[\d\s+\-*/^().,%!πx×÷a-z]+$/.test(exprSrc) && /[+\-*/^%!(]|sqrt|sin|cos|tan|log|ln/.test(exprSrc)) {
    const v = calc(exprSrc); if (v != null) return `🧮 ${esc(exprSrc)} = **${fmtNum(v)}**`;
  }

  // ---- knowledge
  if ((m = q.match(/^(?:define|definition of|meaning of|what does (.+?) mean)\s*(.*)$/))) {
    const word = (m[1] || m[2]).replace(/[?"]/g, '').trim();
    if (word && !word.includes(' ')) { const d = await define(word).catch(() => null); if (d) return d; }
    const w = await wiki(word).catch(() => null); if (w) return w;
    return `I couldn't find a definition for “${esc(word)}”.`;
  }
  if ((m = q.match(/^(?:who|what|where)(?:'s| is| are| was| were)\s+(?:a |an |the )?(.+?)\??$/)) || (m = q.match(/^(?:tell me about|explain|info on|information about|wiki)\s+(.+?)\??$/))) {
    if (llm) return null; // let the LLM answer open questions, with its own knowledge
    const w = await wiki(m[1]).catch(() => null); if (w) return w;
  }
  return null; // not handled
}

function getUpcomingByName(name) {
  const now = new Date();
  for (let i = 0; i < 400; i++) { const d = new Date(now); d.setDate(now.getDate() + i); const k = ymd(d); if (eventsOn(k).some(e => e.title.toLowerCase().includes(name.trim()))) return k; }
  return null;
}

/* ---------------- LLM backends ---------------- */
function systemPrompt() {
  const w = getWeatherSnapshot();
  const todos = getTodos().filter(t => !t.done).slice(0, 10).map(t => t.text).join('; ') || 'none';
  const ev = agenda(1).join('; ').replace(/\*\*/g, '') || 'none';
  return `You are Nimbus, a friendly, concise assistant living in the user's personal dashboard. Today is ${new Date().toLocaleString()}. ` +
    `${settings.name ? `The user's name is ${settings.name}. ` : ''}` +
    `${w ? `Weather in ${w.place}: ${Math.round(w.current.temperature_2m)}°, ${describe(w.current.weather_code).text}. ` : ''}` +
    `Open tasks: ${todos}. Today's events: ${ev}. ` +
    `Answer in a few short sentences unless asked for more. Use simple markdown (bold, lists). If you are unsure of a fact, say so.`;
}

async function loadChrome(status) {
  const LM = self.LanguageModel || self.ai?.languageModel;
  if (!LM) throw new Error('Chrome’s built-in AI isn’t available in this browser. It needs desktop Chrome 138+ (or an Origin Trial / flag) — use “Local LLM” instead.');
  const avail = LM.availability ? await LM.availability() : (await LM.capabilities()).available;
  if (avail === 'unavailable' || avail === 'no') throw new Error('Your device doesn’t support Chrome’s on-device model. Try “Local LLM”.');
  status(0, avail === 'available' || avail === 'readily' ? 'Starting on-device model…' : 'Downloading Chrome’s on-device model (one time)…');
  const session = await LM.create({
    initialPrompts: [{ role: 'system', content: systemPrompt() }],
    monitor(mon) { mon.addEventListener('downloadprogress', e => status(e.loaded > 1 ? e.loaded / e.total : e.loaded, 'Downloading on-device model…')); },
  });
  return {
    kind: 'chrome',
    async ask(msgs, onTok) {
      const last = msgs[msgs.length - 1].content;
      let acc = '';
      const stream = session.promptStreaming(last);
      for await (const chunk of stream) { acc = chunk.startsWith(acc) && chunk.length > acc.length && acc ? chunk : acc + chunk; onTok(acc); }
      return acc;
    },
  };
}

const WEBLLM_MODELS = [
  { id: 'Qwen2.5-0.5B-Instruct-q4f16_1-MLC', label: 'Qwen 2.5 0.5B — fastest (~400 MB)' },
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 1B — balanced (~900 MB)' },
  { id: 'gemma-2-2b-it-q4f16_1-MLC', label: 'Gemma 2 2B — smarter (~1.5 GB)' },
  { id: 'Phi-3.5-mini-instruct-q4f16_1-MLC', label: 'Phi 3.5 mini — smartest (~2.2 GB)' },
];
async function loadWebLLM(status) {
  if (!navigator.gpu) throw new Error('Local LLM needs WebGPU (recent Chrome, Edge, or Safari 26+ on a device with a GPU).');
  const choice = await prompt('Download a local AI model', [{ name: 'model', label: 'The model downloads once, is cached by your browser, and runs 100% on your device.', options: WEBLLM_MODELS.map(m => ({ value: m.id, label: m.label })), value: store.get('webllmModel', WEBLLM_MODELS[0].id) }], 'Download & start');
  if (!choice) throw new Error('cancelled');
  status(0, 'Loading WebLLM…');
  const webllm = await import('https://esm.run/@mlc-ai/web-llm');
  const known = webllm.prebuiltAppConfig?.model_list?.map(m => m.model_id) || [];
  let model = choice.model;
  if (known.length && !known.includes(model)) model = known.find(id => /0\.5B|1B/i.test(id) && /q4f16/.test(id)) || known[0];
  store.set('webllmModel', model);
  const eng = await webllm.CreateMLCEngine(model, { initProgressCallback: r => status(r.progress, r.text) });
  return {
    kind: 'webllm',
    async ask(msgs, onTok) {
      const chunks = await eng.chat.completions.create({ messages: [{ role: 'system', content: systemPrompt() }, ...msgs], stream: true, temperature: .7, max_tokens: 600 });
      let acc = ''; for await (const c of chunks) { acc += c.choices[0]?.delta?.content || ''; onTok(acc); }
      return acc;
    },
  };
}

async function setEngine(kind) {
  const sel = $('#ai-engine');
  if (kind === 'builtin') { llm = null; engine = kind; store.set('aiEngine', kind); sel.value = kind; return; }
  const box = $('#ai-status'); box.classList.remove('hidden');
  const status = (p, t) => { $('#ai-progress').style.width = Math.round((p || 0) * 100) + '%'; $('#ai-status-text').textContent = t || ''; };
  try {
    llm = kind === 'chrome' ? await loadChrome(status) : await loadWebLLM(status);
    engine = kind; store.set('aiEngine', kind);
    say(kind === 'chrome' ? '🧠 Chrome on-device AI is ready. Ask me anything — commands still work too.' : '🧠 Local model loaded and running on your GPU. Nothing leaves your device.');
  } catch (e) {
    llm = null; engine = 'builtin'; store.set('aiEngine', 'builtin'); sel.value = 'builtin';
    if (e.message !== 'cancelled') say('⚠️ ' + (e.message || 'Could not start that engine.'));
  } finally { box.classList.add('hidden'); }
}

/* ---------------- main send ---------------- */
let queue = Promise.resolve();
export function send(text) {
  text = text.trim(); if (!text) return;
  queue = queue.then(() => sendNow(text)); return queue;
}
async function sendNow(text) {
  bubble('user', text); remember('user', text);
  const dots = typing();
  try {
    let reply = await handle(text);
    if (reply == null && llm) {
      dots.remove();
      const el = bubble('bot', '…');
      const msgs = history.slice(-10).map(h => ({ role: h.role === 'bot' ? 'assistant' : 'user', content: h.text }));
      reply = await llm.ask(msgs, acc => { el.innerHTML = md(acc); $('#chat').scrollTop = 1e9; });
      remember('bot', reply || '…');
      return;
    }
    if (reply == null) {
      reply = await wiki(text).catch(() => null) ||
        `I'm not sure about that one. Try **“help”** to see what I can do, or switch the brain to a local AI model (top-right) for open-ended chat.`;
    }
    await new Promise(r => setTimeout(r, 250));
    dots.remove(); say(reply);
  } catch (e) {
    console.error(e); dots.remove(); say('⚠️ Something went wrong: ' + (e.message || e));
  }
}

const CHIPS = ['What can you do?', 'Weather today', "What's on this week?", 'Add task: stretch', 'Start focus', 'Play rain', '15% of 240', 'Tell me a joke'];

export function initAssistant() {
  if (history.length) history.slice(-30).forEach(h => bubble(h.role, h.text));
  else say(`Hi${settings.name ? ' ' + settings.name : ''}! I'm your dashboard assistant — I run entirely in your browser, no API key needed. Try “help”.`);
  $('#ai-chips').innerHTML = CHIPS.map(c => `<button class="chip">${esc(c)}</button>`).join('');
  $('#ai-chips').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) send(c.textContent); });
  $('#ai-form').addEventListener('submit', e => { e.preventDefault(); const i = $('#ai-input'); send(i.value); i.value = ''; });
  $('#ai-clear').addEventListener('click', () => { history = []; store.set('chat', []); $('#chat').innerHTML = ''; say('Chat cleared. ✨'); });
  const sel = $('#ai-engine'); sel.value = 'builtin';
  sel.addEventListener('change', () => setEngine(sel.value));
  // Re-enable Chrome AI automatically if chosen before (no download prompt); WebLLM waits for the user.
  if (engine === 'chrome') { sel.value = 'chrome'; setEngine('chrome'); } else { engine = 'builtin'; }
}
export { handle as handleCommand };
