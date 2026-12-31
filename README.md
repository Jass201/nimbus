# DAYSPACE

**Your day. Your space. Your everything.**

DAYSPACE is a personal dashboard that runs in the browser. It brings together a customisable widget dashboard, a calendar, a task manager, a rich-text notes app, a Spotify player and ten everyday utilities.

Live: **https://jass201.github.io/nimbus/** · Made by [Jass Singh](https://github.com/Jass201)

It is **local-first**: everything works straight away and is saved in your browser. Optionally, connect a free [Supabase](https://supabase.com) project to get an account and sync between devices.

## Features

| Area | What you get |
|---|---|
| **Overview** | Widget dashboard on a 12-column grid. You can drag widgets, resize them (from the corner or with the arrow keys), add, remove, configure and minimise them. There's a library of 21 widgets, including a big clock, countdown, photo, daily quote, time progress and live lyrics, and several layouts (Personal, Work, Entertainment, plus your own), all saved automatically. Each dashboard can have its own accent, background, widget style, title style, spacing and row height. Each widget can have its own title, colour and style (default, tinted, bold, accent bar or transparent). The greeting can be a banner (accent gradient, moving aurora, album colours or your own image). |
| **Calendar** | Day, week, month and agenda views. Create, edit and delete events, and drag or resize them. Supports recurring events (with "this occurrence" or "whole series"), all-day events, colour-coded categories, reminders, descriptions, locations, search and filters. You can also show tasks that have due dates. Exchanges `.ics` files with Google Calendar, Apple Calendar and Outlook. |
| **Tasks** | Inbox, Today, Upcoming, Overdue, Completed, All, and custom projects. Each task can have a priority, due date and time, category, tags, status, subtasks, a repeat rule and a reminder. Sort by dragging, filter, search, group, see completion stats, and turn any task into a calendar event. Typing `!` sets high priority and `#tag` adds a tag. |
| **Notes** | Three-column layout: folders, tags, favourites, recent, archived and recently deleted on the left; searchable note cards (with pinning and a right-click menu) in the middle; a TipTap editor on the right. The editor has headings, bold, italic and underline, lists, checklists, links, code blocks, quotes, images and file attachments, plus Markdown shortcuts and Markdown import/export. Autosave shows a saving / saved / error status. |
| **Music** | Spotify integration using PKCE sign-in (no client secret anywhere). Music home with recently played, playlists, saved albums, liked songs, top artists and tracks, "more from artists you love", search, playlist/album/artist pages and listening history. A mini player stays on every page, and an expanded player shows the queue, synced lyrics (from LRCLIB, an open lyrics database; tap a line to jump to it, or add your own) and details, with colours pulled from the album art. You can switch devices, and with Premium play in the browser via the Web Playback SDK. You can also switch to **YouTube Music** (see below). |
| **Applications** | Weather (hourly and 7-day), world clock, alarms, countdown timer and stopwatch with presets, Pomodoro with session history, a standard and scientific calculator, bookmarks, clipboard snippets, finance (income, expenses, categories, budgets, monthly summaries) and habits (streaks and progress). |
| **Navigation** | Choose a sidebar (collapsible, with hover-to-peek and Ctrl/⌘ + B), a top bar that adapts to the space available, or a **Dock** (a tab bar on phones). The Dock is fully customizable in Settings → Navigation: macOS style (magnifying tiles), Windows style (an edge-to-edge taskbar with a start button and clock) or Minimal; bottom, left or right; auto-hide; five icon themes (colourful, accent, tinted, mono, minimal, also available for the sidebar and top bar); icon size, magnification, labels and page indicator; which items appear and in what order, including your dashboards. Page changes use a **panorama** transition: pages slide in the direction you move, with the background drifting behind for depth (or choose fade or none). |
| **Appearance** | 10 themes (Charcoal, Midnight, Graphite, Pure black, Forest, Ocean, Nord, Mocha, Rosé, Sunset), each with a dark and a light version. Five interface styles (Classic, Minimal, Soft, Studio, Editorial) set the navigation, card look, corners and font in one click, and each option can still be changed on its own. Dynamic colour takes the accent (and optionally a soft tint of the whole interface) from the song that's playing, gliding between songs. Music ambience adds a slowly moving glow in the song's colours over your background, at a strength you choose. Also: accent colours, custom surface colours, sidebar or top-bar navigation, content width, backgrounds (plain, gradient, moving aurora, dots, grid, or your own image with dimming), density and motion. A custom cursor in your accent colour: the dot is the real system cursor, recoloured, so it never lags. Ring adds a ring that follows on a fast spring, stretches as you move and wraps around whatever you hover in its exact shape; Dot lights up clickable things; Glow trails a soft halo. Text fields keep the normal text cursor, and touch screens are unaffected. The background follows the mouse too: a soft light tracks the pointer (dots and grids light up, images show through undimmed), images and moving backgrounds shift slightly for depth, and cards and standby tiles light up along the edge (Settings → Appearance). Motion touches everything: buttons ripple from where you press, switches stretch and spring, numbers count up, progress bars fill in, cards ease in as you scroll, page titles slide in, the bell rings for new notifications and loading placeholders shimmer. Reduced motion turns all of it off. Fonts are self-hosted. |
| **Standby** | By default a **dashboard**: a big clock in the middle with Pulse tiles around it (tasks done, coming up, habits, past 7 days, weekly score, recent activity, a world map with local times, weather, and what's playing). The arrangement adapts to any screen size and shape: a ring on landscape screens, side columns on ultra-wide ones, rows on portrait screens, fewer tiles or just the clock when space is short. Choose which tiles appear and their priority. Or pick the classic layout: a full-screen clock (digital, analog or minimal) that starts after 1–60 minutes without input, or from the top bar or command palette. It can show the date, weather, your next event, what's playing and the lyric line being sung. The background can match the app or be set separately (theme, black, gradient, aurora, your own image with a slow zoom, or album colours), with adjustable brightness. It animates in and out, digits roll as they change and analog hands sweep smoothly (all can be turned off), an optional keep-screen-awake setting and burn-in protection. Moving the mouse shows a toolbar to customize standby live; click empty space or press Esc to return. |
| **Everywhere** | Command palette (`Ctrl/⌘ K`), quick capture (`Q`), notification centre, backups, and a layout that adapts from desktop to tablet to phone. |

### Keyboard shortcuts
`Ctrl/⌘ K` command palette · `Q` quick capture · `Alt 1–7` switch section · `Alt N` new note (in Notes) · `Esc` close · arrow keys move through the sidebar and resize widgets in edit mode.

## Spotify setup (about 2 minutes)

Spotify's rules for Development Mode apps (since February 2026): the app owner needs **Spotify Premium**, each developer gets **one** Development Mode app, and each app allows **up to 5 users**. DAYSPACE is built around these limits.

1. Go to the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) and create an app.
2. Enable **Web API** and **Web Playback SDK**.
3. Add the Redirect URI shown in **DAYSPACE → Settings → Integrations**. For this site that is `https://jass201.github.io/nimbus/`. For local development, also add `http://127.0.0.1:5173/nimbus/`.
4. Copy the **Client ID** into Settings → Integrations, then click **Connect**. You can also bake it into the build by adding a repository variable called `VITE_SPOTIFY_CLIENT_ID`.
5. Under **User Management**, add the Spotify accounts that are allowed to use it.

**How it behaves:**
- With Premium, music can play directly in the browser. Otherwise DAYSPACE acts as a remote control for your phone, desktop app or speaker, and it always shows which device is playing.
- Spotify has no lyrics API for third-party apps, and scraping isn't allowed. You can add lyrics yourself as plain text, or in LRC format (`[01:23.45] line`) for synced highlighting.
- Spotify removed its recommendations endpoint for new apps. "More from artists you love" is built from your top artists instead.
- Search returns up to 10 results per type, which is Spotify's current Development Mode limit.

## YouTube Music (optional)

Switch services under **Music → Spotify / YouTube Music**, or in **Settings → Integrations**.

YouTube Music has no official API for apps, so DAYSPACE uses YouTube's official tools and nothing unofficial:
- **Playback** runs in YouTube's own embedded player. YouTube requires that player to stay visible (at least 200 × 200 px) while it plays, so the video shows in a small card, the Music page panel, the full player or standby. Hiding it pauses playback. Playback happens in this browser only; there's no remote device control like Spotify Connect.
- **Pasting a link works without signing in.** Paste any YouTube or YouTube Music link (song, video or playlist).
- **Signing in with Google** adds your playlists, liked videos and music search. This uses the YouTube Data API with read-only access.

To enable sign-in:
1. In [Google Cloud Console](https://console.cloud.google.com/), create a project and enable **YouTube Data API v3** (search for it in the top bar).
2. In **Google Auth Platform**, fill in **Branding** (app name, your email), and under **Audience** choose External and add yourself as a test user.
3. Under **Clients → Create client**, choose *Web application* and add your site's origin (for example `https://jass201.github.io`) under *Authorized JavaScript origins*. Leave redirect URIs empty.
4. Paste the client ID in **Settings → Integrations → YouTube Music**, or set it as the repository variable `VITE_GOOGLE_CLIENT_ID`. No client secret is used.

Searches use your project's free daily quota (about 100 searches a day). The access token stays in this browser and is never synced.

## Supabase sync (optional)

1. Create a project at supabase.com.
2. In the SQL editor, run [`supabase/migrations/20261218000000_init.sql`](supabase/migrations/20261218000000_init.sql). It creates every table with UUID keys, timestamps, foreign keys, indexes, **Row Level Security** policies (each user can only access their own rows) and a trigger that creates a profile for each new user.
3. In DAYSPACE, go to **Settings → Account & sync**, paste the project URL and the anon (public) key, then sign in or create an account. You can also set these as the repository variables `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.

**How syncing works:**
- Sync is last-write-wins. Deletions are tracked so they reach other devices too.
- Spotify tokens are **never** uploaded; only the connection status is.
- Note attachments and background images stay on the device. Only their metadata syncs.

## Development

```bash
npm install
npm run dev        # http://127.0.0.1:5173/nimbus/
npm run build      # type-check (strict) + production build to dist/
npm run preview
```

**Stack:** React 19, TypeScript (strict), Vite, Tailwind CSS v4, Radix primitives styled the shadcn/ui way, Framer Motion, Lucide, Zustand, TanStack Query, dnd-kit, FullCalendar, TipTap, React Hook Form + Zod, and Supabase.

```
src/
  app/            App, routing (lazy-loaded pages), theme engine
  components/     ui/ (design system) · layout/ (shell, sidebar, palette, quick capture, notifications)
  features/       dashboard · widgets · calendar · tasks · notes · music · apps · settings · notifications
  stores/         Zustand stores persisted to localStorage
  services/       weather (Open-Meteo), Supabase client, sync engine, backups
  types/          shared domain types
supabase/         SQL schema + RLS policies
```

## Deploying

Every push to `main` builds and deploys the site through GitHub Actions (`.github/workflows/pages.yml`). This needs a one-time setting: **Settings → Pages → Source → GitHub Actions**.

## Privacy

There is no DAYSPACE server. Your browser talks directly to these services, and only to them:
- Open-Meteo (weather)
- BigDataCloud (turning your location into a city name)
- Spotify (if connected)
- YouTube and Google (if you use YouTube Music: the embedded player, and the Data API when signed in)
- LRCLIB (song title, artist, album and length, to find lyrics; can be turned off in Settings → Integrations)
- Google's favicon service (bookmark icons)
- your own Supabase project (if configured)

## License

MIT © 2026 [Jass Singh](https://github.com/Jass201)
