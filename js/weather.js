// Weather via Open-Meteo (free, no API key). Location via browser geolocation or city search.
import { $, store, esc, toast, emit } from './core.js';
import { settings } from './settings.js';

const CODES = {
  0: ['Clear', 'sun', 'moon'], 1: ['Mostly clear', 'sun', 'moon'], 2: ['Partly cloudy', 'partly', 'cloud'], 3: ['Overcast', 'cloud'],
  45: ['Foggy', 'fog'], 48: ['Foggy', 'fog'], 51: ['Light drizzle', 'rain'], 53: ['Drizzle', 'rain'], 55: ['Heavy drizzle', 'rain'],
  56: ['Freezing drizzle', 'rain'], 57: ['Freezing drizzle', 'rain'], 61: ['Light rain', 'rain'], 63: ['Rainy', 'rain'], 65: ['Heavy rain', 'rain'],
  66: ['Freezing rain', 'rain'], 67: ['Freezing rain', 'rain'], 71: ['Light snow', 'snow'], 73: ['Snowy', 'snow'], 75: ['Heavy snow', 'snow'],
  77: ['Snow grains', 'snow'], 80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Heavy showers', 'storm'],
  85: ['Snow showers', 'snow'], 86: ['Snow showers', 'snow'], 95: ['Thunderstorm', 'storm'], 96: ['Thunderstorm', 'storm'], 99: ['Thunderstorm', 'storm'],
};
const EMOJI = { sun: '☀️', moon: '🌙', partly: '⛅', cloud: '☁️', fog: '🌫️', rain: '🌧️', snow: '🌨️', storm: '⛈️' };
/** {text, key (svg id suffix), icon (emoji, for chat)} */
export const describe = (code, day = 1) => { const c = CODES[code] || ['Unknown', 'cloud']; const key = (!day && c[2]) || c[1]; return { text: c[0], key, icon: EMOJI[key] }; };
export const wxIcon = (key, cls = 'i') => `<svg class="${cls}"><use href="#wx-${key}"/></svg>`;

let loc = store.get('wxLoc', null); // {lat, lon, name}
let last = null;

export async function geocode(q) {
  const r = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
  const j = await r.json();
  return (j.results || []).map(x => ({ lat: x.latitude, lon: x.longitude, name: x.name, region: [x.admin1, x.country].filter(Boolean).join(', ') }));
}

export async function fetchWeather(l, units = settings.units) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}` +
    `&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset` +
    `&timezone=auto&forecast_days=6&temperature_unit=${units}&wind_speed_unit=${units === 'fahrenheit' ? 'mph' : 'kmh'}`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('weather ' + r.status);
  return r.json();
}

function render(data) {
  const c = data.current, d = data.daily, w = describe(c.weather_code, c.is_day);
  const wind = data.current_units?.wind_speed_10m || '';
  $('#wx-now').innerHTML = `
    <div class="wx-icon">${wxIcon(w.key)}</div>
    <div><div class="wx-temp">${Math.round(c.temperature_2m)}°</div><div class="wx-desc">${w.text}</div></div>`;
  $('#wx-days').innerHTML = `<div class="wx-meta" style="grid-column:1/-1">
      <span>High <b>${Math.round(d.temperature_2m_max[0])}°</b> · Low <b>${Math.round(d.temperature_2m_min[0])}°</b></span>
      <span>Feels like <b>${Math.round(c.apparent_temperature)}°</b></span>
      <span><svg class="i"><use href="#i-wind"/></svg>${Math.round(c.wind_speed_10m)} ${esc(wind)}</span>
      <span><svg class="i"><use href="#i-drop"/></svg>${d.precipitation_probability_max?.[0] ?? 0}%</span></div>` +
    d.time.slice(1, 6).map((t, i) => `<div class="wx-day">${new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' })}
      ${wxIcon(describe(d.weather_code[i + 1]).key)}<b>${Math.round(d.temperature_2m_max[i + 1])}°</b> ${Math.round(d.temperature_2m_min[i + 1])}°</div>`).join('');
  $('#wx-place').textContent = loc?.name || 'Here';
}

export async function refreshWeather(force = false) {
  if (!loc) return;
  const cache = store.get('wxCache', null);
  if (!force && cache && cache.key === `${loc.lat},${loc.lon},${settings.units}` && Date.now() - cache.at < 15 * 60e3) {
    last = cache.data; render(last); emit('weather', last); return;
  }
  try {
    last = await fetchWeather(loc);
    store.set('wxCache', { key: `${loc.lat},${loc.lon},${settings.units}`, at: Date.now(), data: last });
    render(last); emit('weather', last);
  } catch (e) {
    console.warn(e);
    $('#wx-now').innerHTML = `<p class="muted">Couldn't load the weather right now.</p>`;
  }
}

export function getWeatherSnapshot() { return last && loc ? { ...last, place: loc.name } : null; }

function setLoc(l) { loc = l; store.set('wxLoc', l); $('#wx-search').classList.add('hidden'); refreshWeather(true); }

function useGeolocation() {
  if (!navigator.geolocation) return toast('Geolocation not available');
  $('#wx-now').innerHTML = '<p class="muted">Locating…</p>';
  navigator.geolocation.getCurrentPosition(async p => {
    const l = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'My location' };
    try { // free reverse geocoding (no key)
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${l.lat}&longitude=${l.lon}&localityLanguage=en`);
      const j = await r.json(); l.name = j.city || j.locality || j.principalSubdivision || l.name;
    } catch { }
    setLoc(l);
  }, () => {
    $('#wx-now').innerHTML = '<p class="muted">Location blocked. Search for your city instead.</p>';
    $('#wx-search').classList.remove('hidden'); $('#wx-q').focus();
  }, { timeout: 10000 });
}

export function initWeather() {
  $('#wx-loc').addEventListener('click', () => { $('#wx-search').classList.toggle('hidden'); $('#wx-q').focus(); });
  $('#wx-geo').addEventListener('click', useGeolocation);
  let t, results = [];
  $('#wx-q').addEventListener('input', e => {
    clearTimeout(t);
    const q = e.target.value.trim();
    if (q.length < 2) { $('#wx-suggest').innerHTML = ''; return; }
    t = setTimeout(async () => {
      try { results = await geocode(q); } catch { results = []; }
      $('#wx-suggest').innerHTML = results.map((r, i) => `<li data-i="${i}">${esc(r.name)} <span class="muted">${esc(r.region)}</span></li>`).join('');
    }, 250);
  });
  $('#wx-suggest').addEventListener('click', e => {
    const li = e.target.closest('li'); if (!li) return;
    const r = results[+li.dataset.i]; $('#wx-suggest').innerHTML = ''; $('#wx-q').value = '';
    setLoc({ lat: r.lat, lon: r.lon, name: r.name });
  });
  $('#wx-search').addEventListener('submit', e => { e.preventDefault(); $('#wx-suggest li')?.click(); });

  if (loc) refreshWeather(); else { $('#wx-search').classList.remove('hidden'); }
  setInterval(() => refreshWeather(), 15 * 60e3);
}
export { setLoc as setWeatherLocation };
export const hasLocation = () => !!loc;
export function openLocationSearch() { $('#wx-search').classList.remove('hidden'); $('#wx-q').focus(); }
