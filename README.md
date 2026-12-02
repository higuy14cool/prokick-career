# ProKick Career

**Your story. Your club. Your career.**

A free, installable football career game that runs entirely in the browser. Create a player, sign for a club, play league football, then chase the Apex Cup and a cabinet full of trophies.

**[▶ Play ProKick Career](https://higuy14cool.github.io/prokick-career/)**

![ProKick Career landing page](docs/preview.jpg)

Built as a static site — no server, no build step, no dependencies.

## Features

- **Home page** — the stadium hero, all eighteen clubs with their badges and a one-tap start.
- **Player creation** — pick any of the eighteen clubs, choose a position, shirt number and playing style; your overall rating is generated.
- **All thirteen original clubs plus five new arrivals** — FC Chicken Wings, Dragonwolves FC, **Argens**, Bears FC, Apex United, Ironclad FC, Vanguard Strikers, Crimson Athletic, Velocity Rovers, Titan Sporting, Real Sovereign, Phantom XI, Harbor City, Cookers FC, Blackwood Rangers, Golden Bay, Coastline United and Redstone City, each with its own badge, colours and initials.
- **A full career calendar** — four friendlies, the Apex Cup (three group matches, then quarter-final, semi-final and final), a five-match Basel League season, another Apex Cup, more friendlies, the Basel Tournament, more friendlies, another Basel League season, more friendlies and another Apex Cup, repeating forever.
- **Group stages** — every Apex Cup starts with three group matches. Four points guarantees progress; a complete rework of the group logic means an early exit skips only that competition, never the seasons after it.
- **Live 11-a-side matches** — a real 3D ProKick pitch with 22 players, your controlled striker, AI teammates and opponents, passing, shooting, tackling, a 90-minute clock and a full-time report. The green ProKick theme, stadium scenes and floodlights carry into the match.
- **Career hub** — appearances, goals, assists, wins/draws/losses, form, manager feedback, the current fixture list and a trophy cabinet.
- **Trophies** — win a tournament final to lift the trophy; get eliminated and the rest of that cup is skipped while the league continues.
- **Retire into management** — one **RETIRE** button ends the playing career and opens the dugout: pick any of the eighteen clubs, then train players to raise their ratings, release players (keeping at least eleven), and manage a full season with your own stats.
- **Match earnings** — every game pays for appearing, wins, draws, losses, goals scored, clean sheets, cup progress and tournament wins. Your balance follows you into management.
- **Club shop** — spend your money on five touchline outfits, custom outfit colours, a customisable team jersey (your squad wears it on the pitch), and five very different home stadiums.
- **Season & tournament jerseys** — a bespoke £5,000 kit for every new league season and tournament. Buy it before the first match or your squad cannot take the field; once owned, they wear it for that whole competition.
- **Referee side job** — short of cash? Take charge of a match and make five real refereeing calls. Every game pays a fee plus a bonus for each correct decision, with a perfect-game bonus on top.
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
