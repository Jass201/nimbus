# ☁️ Nimbus — an open-source dashboard for everyone

**Live demo:** https://jass201.github.io/nimbus/ · Made by [Jass Singh](https://github.com/Jass201)

Nimbus is a free, themeable personal dashboard that runs entirely in the browser.
No accounts, no backend, no API keys. Your data stays on your device (localStorage + IndexedDB).
It's plain HTML/CSS/JavaScript modules with **no build step**, so it deploys straight to GitHub Pages.

## Design

Nimbus looks like a cozy evening: an atmospheric, softly animated **scene** in the background (candles, embers, rain on glass…), warm accent colours and calm typography.

- **Home** greets you by name and writes a short story of your day: your tasks, your next event, the weather outside, and a gentle suggestion (rain outside? → a focus session with rain sounds). Below it sit three cards: **Your day**, **Today’s weather** and **Focus**, followed by an **Ask / Search** bar.
- A **player bar** at the bottom shows what's playing and gives quick access to music, soundscapes, the assistant and the visualizer.
- The top navigation switches between **Home, Focus, Tasks, Calendar, Notes and Visualizer** (keys `1`–`6`).

## Features

| Section | What it does |
|---|---|
| **Scenes** | 6 procedurally painted scenes: Fireside, Midnight library, Rainy café, Forest dusk, Sakura evening and Snowy cabin. Each has its own accent colour, twinkling lights and floating particles (embers, dust, rain, fireflies, petals, snow). You can also pick a custom accent |
| **Live wallpapers** | Upload a **video (.mp4/.webm)**, an **animated GIF** or a photo, or paste a link to one. Videos loop silently like a live wallpaper. Backgrounds slowly drift and follow your mouse (choose under Settings → Background → Motion) |
| **Weather** | Current conditions and a 5-day forecast from [Open-Meteo](https://open-meteo.com) (free, no key) |
| **Focus** | A big Pomodoro timer with focus/short/long modes, a “what are you focusing on?” line, session dots, a **daily streak**, a quote of the day, and a generative **soundscape mixer** (rain, waves, fireplace, brown/white noise, drone) |
| **Music** | Official embeds for **Spotify**, **Apple Music** and **YouTube Music**: paste a share link and it plays. Save favourites, step through them with the player bar, or play your own audio files |
| **Tasks** | Priorities (`!task`), due dates, filters, double-click to edit |
| **Calendar** | Month view, recurring events, reminders, and **.ics import & export** |
| **Notes** | An auto-saving notepad, downloadable as .txt |
| **Visualizer** | 7 animation styles. Reacts to local music, soundscapes, your microphone, or captured tab audio |
| **Assistant** | No API key needed (see below) |

Also included: a command palette (`Ctrl/⌘ K`), quick links, Zen mode, and backup export/import.

### Keyboard shortcuts
`1`–`6` sections · `/` ask · `Ctrl/⌘ K` commands · `Space` start/pause focus · `S` next scene · `Z` zen · `F` visualizer fullscreen · `,` settings · `Esc` close

## The assistant (no API needed)

You can switch between three "brains" in the assistant card:

1. **Built-in (default)**: an instant, offline intent engine that can operate the whole dashboard.
   Try: *"add buy milk tomorrow"*, *"schedule dentist friday at 3pm"*, *"what's on this week?"*, *"weather in Tokyo"*,
   *"timer 10 minutes"*, *"play rain"*, *"rainy café scene"*, *"5 miles to km"*, *"100 usd to eur"*, *"who is Ada Lovelace?"*, *"define serendipity"*.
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

- **Add a scene:** add an entry to `SCENES` in `js/scene.js`: base colours, light glows, bokeh, accent and a particle type (from `js/fx.js`).
- **Add a visualizer style:** add a function to `STYLES` in `js/visualizer.js`. It receives the time `t` and can read `freq` and `wave`.
- **Teach the assistant a command:** add a regex block inside `handle()` in `js/assistant.js`.

## Project structure

```
index.html          markup for all widgets
css/styles.css      design system, layout and animations
js/app.js           bootstrap, layout, settings, command palette, shortcuts
js/core.js          storage, event bus, helpers
js/settings.js      settings
js/scene.js         scenes: painted backgrounds, accents, custom photos
js/fx.js            floating particles
js/home.js          greeting, day story and home cards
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
