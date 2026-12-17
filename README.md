# ☁️ Nimbus — an open-source dashboard for everyone

**Live demo:** https://jass201.github.io/nimbus/ · Made by [Jass Singh](https://github.com/Jass201)

Nimbus is a free, themeable personal dashboard that runs entirely in the browser.
No accounts, no backend, no API keys. Your data stays on your device (localStorage + IndexedDB).
It's plain HTML/CSS/JavaScript modules with **no build step**, so it deploys straight to GitHub Pages.

## Layout

Nimbus is built to stay calm. The **time, date and weather** sit in the middle of the screen. Your **to-do list and agenda** are in a sidebar on the left. Everything else lives behind small tabs in a **dock at the bottom centre**: Music, Visualizer, Assistant, Focus, Notes and Links. Open one at a time with a click or the keys `1`–`6`.

## Features

| Widget | What it does |
|---|---|
| **Clock** | Big clock, greeting with your name, date, and as many world clocks as you like |
| **Weather** | Current conditions and a 5-day forecast from [Open-Meteo](https://open-meteo.com) (free, no key). Uses geolocation or a city search |
| **Music** | Official embeds for **Spotify**, **Apple Music** and **YouTube Music**: paste a share link and it plays. Save favourites to a library. There's also a **Local** player for your own audio files |
| **Visualizer** | 7 animation styles (bars, mirror wave, radial, particles, liquid orb, rings, terrain). Reacts to local music, ambient sounds, the microphone, or **captured tab audio** |
| **To-do** | Priorities (`!task`), due dates, filters, double-click to edit |
| **Calendar** | Month view, recurring events, reminders, and **.ics import & export** (works with Google Calendar, Apple Calendar and Outlook files) |
| **Assistant** | An AI assistant that needs **no API key**. More below |
| **Focus** | Pomodoro timer with a progress ring, plus a generative **ambient sound mixer** (rain, waves, fireplace, brown/white noise, drone) |
| **Notes** | Auto-saving scratchpad, downloadable as .txt |
| **Quick links** | Your favourite sites, with favicons |

You also get:

- **7 themes**: Glass (sleek, Apple-inspired), Lo-Fi, Neon (futuristic), Minimal, Sunset, Terminal and Paper. Each one supports light/dark where it makes sense, and you can pick a custom accent colour.
- **Backgrounds**: gradient presets, your own uploaded image, or an image URL, with dim, blur and slow drift animation.
- A **command palette** (`Ctrl/⌘ K`), a web search bar with your choice of engine, and **Zen mode**.
- Show or hide any widget or dock tab in Settings.
- Backup export/import as JSON.

### Keyboard shortcuts
`1`–`6` open dock apps · `/` search · `Ctrl/⌘ K` commands · `T` next theme · `Z` zen mode · `F` visualizer fullscreen · `,` settings · `Esc` close

## The assistant (no API needed)

You can switch between three "brains" in the assistant card:

1. **Built-in (default)**: an instant, offline intent engine that can operate the whole dashboard.
   Try: *"add buy milk tomorrow"*, *"schedule dentist friday at 3pm"*, *"what's on this week?"*, *"weather in Tokyo"*,
   *"timer 10 minutes"*, *"play rain"*, *"neon theme"*, *"5 miles to km"*, *"100 usd to eur"*, *"who is Ada Lovelace?"*, *"define serendipity"*.
   Knowledge answers come from the public Wikipedia and Free Dictionary APIs.
2. **Chrome on-device AI**: uses the browser's built-in model through the Prompt API, where your Chrome version and device support it.
3. **Local LLM (WebGPU)**: downloads a small open model once (Qwen 2.5 0.5B up to Phi 3.5 mini) via [WebLLM](https://github.com/mlc-ai/web-llm) and runs it on your GPU. It's private and free after the first download. You'll need a browser with WebGPU (recent Chrome/Edge, or Safari on supported devices).

Dashboard commands always go to the built-in engine first, so they work in every mode. Open-ended questions go to the LLM if one is loaded.

## Deploy to GitHub Pages (2 minutes)

1. Create a new repository on GitHub, e.g. `nimbus`.
2. Upload every file in this folder (keep the `css/` and `js/` folders and the `.nojekyll` file).
   With git:
   ```bash
   git init && git add . && git commit -m "Nimbus dashboard"
   git branch -M main
   git remote add origin https://github.com/Jass201/nimbus.git
   git push -u origin main
   ```
3. In the repo go to **Settings → Pages** and set **Source: GitHub Actions** (one time only). The included workflow (`.github/workflows/pages.yml`) then deploys automatically on every push to `main`.
4. After a minute your dashboard is live at `https://<you>.github.io/nimbus/`. You can set it as your browser's home page or new tab page.

**Run it locally:** ES modules need a web server, so opening the file directly won't work. Run `python3 -m http.server` in this folder and open http://localhost:8000.

## Notes on the music services

- **Spotify:** the embed plays full tracks if you're logged in to Spotify in the same browser. Otherwise it plays 30-second previews.
- **Apple Music:** sign in inside the player for full playback. Without signing in you get previews.
- **YouTube Music:** these links play through YouTube's privacy-enhanced embed. Some tracks are blocked from embedding by their rights holders.
- Browsers don't let pages read audio from cross-site players. To make the visualizer react to Spotify/Apple/YouTube, choose **Source → Capture tab audio**, pick *this tab*, and tick *Share tab audio*. This works in Chrome and Edge.

## Customising

- **Add a theme:** copy a `[data-theme="…"]` block in `css/styles.css`, rename it, and add an entry to `THEMES` in `js/settings.js`.
- **Add a background preset:** add to `PRESETS` in `js/background.js`.
- **Add a visualizer style:** add a function to `STYLES` in `js/visualizer.js`. It receives the time `t` and can read `freq` and `wave`.
- **Teach the assistant a command:** add a regex block inside `handle()` in `js/assistant.js`.

## Project structure

```
index.html          markup for all widgets
css/styles.css      themes (CSS variables), layout and animations
js/app.js           bootstrap, layout, settings, command palette, shortcuts
js/core.js          storage, event bus, helpers
js/settings.js      settings + theme list
js/theme.js         theme switching (View Transitions reveal)
js/background.js    backgrounds
js/clock.js         clock & world clocks
js/weather.js       Open-Meteo weather
js/media.js         Spotify / Apple Music / YouTube Music embeds + local player
js/audio.js         shared Web Audio graph
js/visualizer.js    canvas visualizer
js/focus.js         Pomodoro + ambient sound synth
js/todo.js          to-do list
js/calendar.js      calendar, recurrence, .ics import/export
js/nlp.js           date parsing, safe calculator, unit conversion
js/assistant.js     the assistant
js/extras.js        notes & quick links
```

## Privacy

Nimbus has no server. These are the only network requests it makes:
Open-Meteo (weather), BigDataCloud (turning your coordinates into a city name), Wikipedia, Free Dictionary and open.er-api.com (only when you ask the assistant something that needs them), Google's favicon service (link icons), Google Fonts, the music embeds you choose, and the model files if you enable the local LLM.

## License

MIT © 2026 [Jass Singh](https://github.com/Jass201). Fork it, theme it, make it yours. Pull requests are welcome.
