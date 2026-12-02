# ProKick Career

**Your story. Your club. Your career.**

A free, installable football career game that runs entirely in the browser. Create a player, sign for a club, play a six-match league season and watch your stats, ratings and reputation grow.

**[▶ Play ProKick Career](https://higuy14cool.github.io/prokick-career/)**

![ProKick Career landing page](docs/preview.jpg)

Built as a static site — no server, no build step, no dependencies.

## Features

- **Player creation** — pick one of six clubs, choose a position, shirt number and playing style; your overall rating is generated.
- **Six-match season** — home and away fixtures against six different clubs, with results and form tracked.
- **Interactive matches** — pass, shoot, dribble and defend across 90 minutes; every action affects your score and match rating.
- **Career hub** — appearances, goals, assists, average rating, wins/draws/losses and manager feedback.
- **Season summary** — end-of-season report with the option to start a new career.
- **Local accounts** — multiple players per device, salted PBKDF2 password hashes, careers saved in `localStorage`.
- **Installable PWA** — web app manifest, service worker offline caching and home-screen icons for phones and desktop.
- **Responsive** — tested from 320 px phones up to desktop.

## Run locally

The site is pure HTML, CSS and JavaScript, so any static server works:

```bash
# from this folder
python3 -m http.server 8000
# then open http://localhost:8000
```

You can also open `index.html` directly, but the service worker and install prompt need `http://` or `https://` (localhost counts).

## Deploy

Because it is fully static, it deploys anywhere:

- **GitHub Pages** — Settings → Pages → Source: *Deploy from a branch* → `main` / root.
- **Netlify / Vercel / Cloudflare Pages** — drag the folder in, no build command, publish directory `/`.
- **Any web host** — upload the files as they are.

When you change the cached files, bump the `CACHE` version in `sw.js` so returning visitors get the update.

## Project structure

```
index.html              App shell and all views
assets/css/styles.css   Theme and responsive layout
assets/js/data.js       Clubs, fixtures, commentary
assets/js/app.js        Accounts, routing, dashboard, match engine
manifest.webmanifest    PWA metadata
sw.js                   Offline service worker
icons/                  App icons and favicon
```

## How saving works

Accounts and careers live in the browser's `localStorage` on the device you play on. Clearing site data, using private browsing, or switching devices/browsers starts you fresh. There is no server and nothing is uploaded.

Passwords are stored as salted PBKDF2-SHA-256 hashes, never in plain text. This is a local game, not an account system for sensitive data.

## License

MIT — see [LICENSE](LICENSE).
