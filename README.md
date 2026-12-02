# ProKick Career

**Your story. Your club. Your career.**

A free, installable football career game that runs entirely in the browser. Create a player, sign for a club, play league football, then chase the Apex Cup and a cabinet full of trophies.

**[▶ Play ProKick Career](https://higuy14cool.github.io/prokick-career/)**

![ProKick Career landing page](docs/preview.jpg)

Built as a static site — no server, no build step, no dependencies.

## Features

- **Home page** — the stadium hero, all eighteen clubs with their badges, the league → cup cycle and a one-tap start.
- **Player creation** — pick any of the eighteen clubs, choose a position, shirt number and playing style; your overall rating is generated.
- **All thirteen original clubs plus five new arrivals** — FC Chicken Wings, Dragonwolves FC, **Argens**, Bears FC, Apex United, Ironclad FC, Vanguard Strikers, Crimson Athletic, Velocity Rovers, Titan Sporting, Real Sovereign, Phantom XI, Harbor City, Cookers FC, Blackwood Rangers, Golden Bay, Coastline United and Redstone City, each with its own badge, colours and initials.
- **League → cup cycle** — four league games, then the Apex Cup knockout (quarter-final, semi-final, final). Win or get knocked out, four more league games follow, then the next tournament: Continental Shield, Champions Trophy, World Masters Cup and more, forever.
- **ProKick battle matches** — the classic green ProKick pitch, YOU / 8 / 11 against 4 / 9 / 6, with a scoreboard, match clock and momentum bars. Every PASS, SHOOT, DRIBBLE and DEFEND is a turn answered by the opposition, across 12 turns. Shoot to score; the keeper can save and they can counter.
- **Career hub** — appearances, goals, assists, wins/draws/losses, form, manager feedback, the current fixture list and a trophy cabinet.
- **Trophies** — win a tournament final to lift the trophy; get eliminated and the rest of that cup is skipped while the league continues.
- **Retire into management** — one **RETIRE** button ends the playing career and opens the dugout: pick any of the eighteen clubs, then train players to raise their ratings, release players (keeping at least eleven), and manage a full season with your own stats.
- **Match earnings** — every game pays for appearing, wins, draws, losses, goals scored, clean sheets, cup progress and tournament wins. Your balance follows you into management.
- **Club shop** — spend your money on five touchline outfits, custom outfit colours, a customisable team jersey (your squad wears it on the pitch), and five very different home stadiums.
- **Tournament jerseys** — a bespoke £5,000 kit for every tournament. You must buy each tournament's jersey before its first round; your squad then wears it for every round of that competition.
- **Five stadiums** — Community Ground (day, small crowd), Riverside Park (day, lively), Apex Arena (night, packed), Harbor Dome (indoor night, roaring) and Sunset Bowl (day, 80,000 sell-out), each with its own scene in match.
- **Local accounts** — multiple players per device, salted PBKDF2 password hashes, careers saved in `localStorage`. Delete an account from the career hub or the login screen with its password.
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
index.html              App shell, home page and all views
assets/css/styles.css   ProKick theme and responsive layout
assets/js/data.js       Clubs, tournaments, rewards, outfits, stadiums, match messages
assets/js/app.js        Accounts, routing, dashboard, manager mode, shop, match engine
assets/img/hero-stadium.jpg  Home page hero photo
assets/img/teams/       Club badge SVGs (18)
manifest.webmanifest    PWA metadata
sw.js                   Offline service worker
icons/                  App icons and favicon
```

## How saving works

Accounts and careers live in the browser's `localStorage` on the device you play on. Clearing site data, using private browsing, or switching devices/browsers starts you fresh. There is no server and nothing is uploaded.

Passwords are stored as salted PBKDF2-SHA-256 hashes, never in plain text. This is a local game, not an account system for sensitive data.

## License

MIT — see [LICENSE](LICENSE).
