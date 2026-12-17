// Weather via Open-Meteo (free, no API key). Location via browser geolocation or city search.
import { $, store, esc, toast, emit } from './core.js';
import { settings } from './settings.js';

const CODES = {
  0: ['Clear sky', '☀️', '🌙'], 1: ['Mainly clear', '🌤️', '🌙'], 2: ['Partly cloudy', '⛅', '☁️'], 3: ['Overcast', '☁️', '☁️'],
  45: ['Fog', '🌫️'], 48: ['Rime fog', '🌫️'], 51: ['Light drizzle', '🌦️'], 53: ['Drizzle', '🌦️'], 55: ['Heavy drizzle', '🌧️'],
  56: ['Freezing drizzle', '🌧️'], 57: ['Freezing drizzle', '🌧️'], 61: ['Light rain', '🌦️'], 63: ['Rain', '🌧️'], 65: ['Heavy rain', '🌧️'],
  66: ['Freezing rain', '🌧️'], 67: ['Freezing rain', '🌧️'], 71: ['Light snow', '🌨️'], 73: ['Snow', '🌨️'], 75: ['Heavy snow', '❄️'],
  77: ['Snow grains', '🌨️'], 80: ['Rain showers', '🌦️'], 81: ['Rain showers', '🌧️'], 82: ['Violent showers', '⛈️'],
  85: ['Snow showers', '🌨️'], 86: ['Snow showers', '❄️'], 95: ['Thunderstorm', '⛈️'], 96: ['Thunderstorm & hail', '⛈️'], 99: ['Thunderstorm & hail', '⛈️'],
};
export const describe = (code, day = 1) => { const c = CODES[code] || ['Unknown', '🌡️']; return { text: c[0], icon: (!day && c[2]) || c[1] }; };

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
    `&timezone=auto&forecast_days=5&temperature_unit=${units}&wind_speed_unit=${units === 'fahrenheit' ? 'mph' : 'kmh'}`;
  const r = await fetch(u);
  if (!r.ok) throw new Error('weather ' + r.status);
  return r.json();
}

function render(data) {
  const c = data.current, d = data.daily, deg = '°';
  const w = describe(c.weather_code, c.is_day);
  const wind = data.current_units?.wind_speed_10m || '';
  $('#wx-now').innerHTML = `
    <div class="wx-icon">${w.icon}</div>
    <div><div class="wx-temp">${Math.round(c.temperature_2m)}${deg}</div>
      <div class="wx-desc">${w.text}</div>
      <div class="wx-meta">Feels ${Math.round(c.apparent_temperature)}${deg} · 💧 ${c.relative_humidity_2m}% · 💨 ${Math.round(c.wind_speed_10m)} ${esc(wind)}</div>
      <div class="wx-meta">H ${Math.round(d.temperature_2m_max[0])}${deg} · L ${Math.round(d.temperature_2m_min[0])}${deg} · ☔ ${d.precipitation_probability_max?.[0] ?? 0}%</div>
    </div>`;
  $('#wx-days').innerHTML = d.time.map((t, i) => {
    const day = i === 0 ? 'Today' : new Date(t + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' });
    return `<div class="wx-day"><div class="muted">${day}</div><span class="i">${describe(d.weather_code[i]).icon}</span>
      ${Math.round(d.temperature_2m_max[i])}° <span class="muted">${Math.round(d.temperature_2m_min[i])}°</span></div>`;
  }).join('');
  $('#wx-place').textContent = loc?.name || 'Here';
}

export async function refreshWeather(force = false) {
  if (!loc) return;
  const cache = store.get('wxCache', null);
  if (!force && cache && cache.key === `${loc.lat},${loc.lon},${settings.units}` && Date.now() - cache.at < 15 * 60e3) {
    last = cache.data; render(last); return;
  }
  try {
    last = await fetchWeather(loc);
    store.set('wxCache', { key: `${loc.lat},${loc.lon},${settings.units}`, at: Date.now(), data: last });
    render(last); emit('weather', last);
  } catch (e) {
    console.warn(e);
    $('#wx-now').innerHTML = `<div class="muted">Couldn't load weather. Check your connection.</div>`;
  }
}

export function getWeatherSnapshot() { return last && loc ? { ...last, place: loc.name } : null; }

function setLoc(l) { loc = l; store.set('wxLoc', l); $('#wx-search').classList.add('hidden'); refreshWeather(true); }

function useGeolocation() {
  if (!navigator.geolocation) return toast('Geolocation not available');
  $('#wx-now').innerHTML = '<div class="muted">Locating…</div>';
  navigator.geolocation.getCurrentPosition(async p => {
    const l = { lat: +p.coords.latitude.toFixed(3), lon: +p.coords.longitude.toFixed(3), name: 'My location' };
    try { // free reverse geocoding (no key)
      const r = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${l.lat}&longitude=${l.lon}&localityLanguage=en`);
      const j = await r.json(); l.name = j.city || j.locality || j.principalSubdivision || l.name;
    } catch { }
    setLoc(l);
  }, () => {
    $('#wx-now').innerHTML = '<div class="muted">Location blocked — search for your city instead.</div>';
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
