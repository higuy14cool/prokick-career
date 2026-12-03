/* ProKick Career — app logic */
(function () {
  "use strict";

  const D = window.PK_DATA;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const VIEWS = ["home", "signup", "login", "setup", "dashboard", "manager", "shop", "locker", "game", "ref"];
  const USERS_KEY = "prokick.users.v1";
  const SESSION_KEY = "prokick.session.v1";
  const FORMAT = 3;
  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const fmtMoney = (n) => "£" + Math.max(0, Math.round(Number(n) || 0)).toLocaleString("en-GB");
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const readableOn = (hex) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
    if (!m) return "#071321";
    const v = parseInt(m[1], 16);
    const r = (v >> 16) & 255, g = (v >> 8) & 255, b = v & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#071321" : "#f4f8ff";
  };

  /* ---------------- storage & auth ---------------- */

  function readUsers() {
    try {
      const raw = JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (err) {
      console.warn("Could not read saved users; starting fresh.", err);
      return {};
    }
  }
  function writeUsers(users) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch (err) {
      toast("Storage is full — your progress could not be saved.");
      throw err;
    }
  }
  function getSession() {
    try {
      return localStorage.getItem(SESSION_KEY) || null;
    } catch (err) {
      return null;
    }
  }
  function setSession(name) {
    if (name) localStorage.setItem(SESSION_KEY, name);
    else localStorage.removeItem(SESSION_KEY);
  }
  function currentUser() {
    const name = getSession();
    return name ? readUsers()[name] || null : null;
  }
  function loadUser() {
    const key = getSession();
    if (!key) return null;
    const users = readUsers();
    const user = users[key];
    if (!user) return null;
    if (user.career) {
      user.career = migrateCareer(user.career);
      users[key] = user;
      writeUsers(users);
    }
    return user;
  }
  function randomSalt() {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  function fallbackHash(text) {
    // Only used on insecure origins where Web Crypto is unavailable.
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 2654435761);
      h2 = Math.imul(h2 ^ c, 1597334677);
    }
    return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16);
  }
  const toHex = (buffer) =>
    Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");

  async function hashPassword(password, salt) {
    const text = salt + ":" + password;
    if (window.crypto && crypto.subtle && crypto.subtle.importKey) {
      try {
        const key = await crypto.subtle.importKey(
          "raw",
          new TextEncoder().encode(password),
          "PBKDF2",
          false,
          ["deriveBits"]
        );
        const bits = await crypto.subtle.deriveBits(
          { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 120000, hash: "SHA-256" },
          key,
          256
        );
        return "pbkdf2:120000:" + toHex(bits);
      } catch (err) {
        console.warn("PBKDF2 unavailable, using a simple hash instead.", err);
      }
    }
    return "fallback:" + fallbackHash(text);
  }
  function deleteUserRecord(key) {
    const users = readUsers();
    delete users[key];
    writeUsers(users);
  }
  async function passwordMatches(record, password) {
    if (!record || !password) return false;
    return (await hashPassword(password, record.salt)) === record.hash;
  }

  /* ---------------- ui helpers ---------------- */

  const escapeHtml = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

  let toastTimer = null;
  function toast(message, ms = 2600) {
    const el = $("toast");
    el.textContent = message;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), ms);
  }

  let modalConfirmAction = null;
  function openModal(title, bodyHtml, confirmLabel, onConfirm) {
    $("modalTitle").textContent = title;
    $("modalBody").innerHTML = bodyHtml;
    const confirm = $("modalConfirm");
    modalConfirmAction = onConfirm || null;
    confirm.classList.toggle("hidden", !onConfirm);
    if (onConfirm) confirm.textContent = confirmLabel || "CONFIRM";
    $("modal").classList.remove("hidden");
    $("modalOk").focus();
  }
  function closeModal() {
    $("modal").classList.add("hidden");
    modalConfirmAction = null;
  }

  /* ---------------- dates ---------------- */

  function toISO(date) {
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
  }
  function addDays(iso, days) {
    const d = new Date(iso + "T12:00:00");
    d.setDate(d.getDate() + days);
    return toISO(d);
  }
  function dateLabel(iso) {
    const d = new Date(iso + "T12:00:00");
    if (isNaN(d.getTime())) return iso || "";
    return String(d.getDate()).padStart(2, "0") + " " + MONTHS[d.getMonth()];
  }
  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function teamByName(name) {
    return D.teams.find((t) => t.name === name) || {
      name,
      abbr: name.replace(/[^A-Z]/gi, "").slice(0, 3).toUpperCase() || "CLB",
      crest: (name[0] || "?").toUpperCase(),
      color: "#4db7ff",
      logo: "icons/favicon.svg"
    };
  }

  // Every club in the game can be an opponent, except the club you manage.
  function opponentPool(c) {
    return D.teams.filter((t) => t.name !== c.team).map((t) => t.name);
  }

  const BASEL_CLUBS = ["FC Chicken Wings", "Dragonwolves FC", "Bears FC"];

  // The Basel competitions are built around the three founder clubs. A career
  // at one of those clubs gives the exact three-team field; any other club is
  // the fourth invite so the player always has a team in the table.
  function baselTeams(c) {
    const teams = BASEL_CLUBS.slice();
    if (c && c.team && !teams.includes(c.team)) teams.push(c.team);
    return teams;
  }

  function isTableStage(f) {
    return Boolean(f && (f.stage === "league" || f.stage === "basel"));
  }

  function hashText(text) {
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededRandom(seed) {
    let t = seed >>> 0;
    return () => {
      t += 0x6d2b79f5;
      let r = Math.imul(t ^ (t >>> 15), 1 | t);
      r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  function baselStrength(name) {
    const ratings = { "FC Chicken Wings": 79, "Dragonwolves FC": 77, "Bears FC": 74 };
    return ratings[name] || 70;
  }

  // Deterministic AI-vs-AI results: the same block always produces the same
  // table, even after a reload.
  function simulatedBaselScore(home, away, seed) {
    const rnd = seededRandom(seed);
    const edge = (baselStrength(home) - baselStrength(away)) / 18;
    const homeGoals = Math.max(0, Math.round(1.15 + edge + (rnd() - 0.5) * 2.6));
    const awayGoals = Math.max(0, Math.round(1.05 - edge + (rnd() - 0.5) * 2.6));
    return [homeGoals, awayGoals];
  }

  function baselTable(c, block) {
    const fixtures = c.fixtures.filter((f) => f.block === block);
    const groupFixtures = fixtures.filter((f) => f.stage === "basel" || f.stage === "league");
    const comp = groupFixtures.length ? groupFixtures[0].comp : (fixtures[0] ? fixtures[0].comp : "Basel");
    const teams = baselTeams(c);
    const rows = new Map(teams.map((name) => [name, {
      team: name, played: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, points: 0, isPlayer: name === c.team
    }]));
    const playerFixtures = groupFixtures.filter((f) => f.opponent && f.opponent !== "To be decided");
    const used = new Set();
    const double = comp === "Basel League";

    const play = (home, away, homeGoals, awayGoals) => {
      const h = rows.get(home);
      const a = rows.get(away);
      if (!h || !a) return;
      h.played += 1; a.played += 1;
      h.goalsFor += homeGoals; h.goalsAgainst += awayGoals;
      a.goalsFor += awayGoals; a.goalsAgainst += homeGoals;
      if (homeGoals > awayGoals) { h.wins += 1; a.losses += 1; h.points += 3; }
      else if (homeGoals < awayGoals) { a.wins += 1; h.losses += 1; a.points += 3; }
      else { h.draws += 1; a.draws += 1; h.points += 1; a.points += 1; }
    };

    for (let i = 0; i < teams.length; i++) {
      for (let j = i + 1; j < teams.length; j++) {
        const legs = double ? [[teams[i], teams[j]], [teams[j], teams[i]]] : [[teams[i], teams[j]]];
        legs.forEach(([home, away]) => {
          let fixture = null;
          if (home === c.team || away === c.team) {
            const opponent = home === c.team ? away : home;
            fixture = playerFixtures.find((f) => !used.has(f) && f.opponent === opponent && Boolean(f.home) === (home === c.team)) ||
              playerFixtures.find((f) => !used.has(f) && f.opponent === opponent);
            if (fixture) used.add(fixture);
          }
          if (fixture) {
            if (!fixture.done || fixture.skipped) return;
            play(home, away, Number(fixture.scoreFor) || 0, Number(fixture.scoreAgainst) || 0);
          } else {
            const [homeGoals, awayGoals] = simulatedBaselScore(home, away, hashText(block + ":" + home + ":" + away));
            play(home, away, homeGoals, awayGoals);
          }
        });
      }
    }

    groupFixtures.forEach((f) => used.add(f));
    const table = Array.from(rows.values())
      .map((r) => Object.assign(r, { goalDiff: r.goalsFor - r.goalsAgainst }))
      .sort((a, b) => b.points - a.points || b.goalDiff - a.goalDiff || b.goalsFor - a.goalsFor || a.team.localeCompare(b.team));
    table.forEach((row, i) => { row.place = i + 1; });
    const complete = playerFixtures.length > 0 && playerFixtures.every((f) => f.done || f.skipped);
    return { comp, table, player: table.find((r) => r.team === c.team) || null, complete };
  }

  /* ---------------- career & competition cycle ---------------- */

  function defaultKit(c) {
    const team = teamByName(c.team);
    return { primary: team.color, secondary: "#ffffff", shorts: "#0d1726", designed: false };
  }

  function createSquad() {
    const first = shuffle(D.squadFirst);
    const last = shuffle(D.squadLast);
    return D.squadPositions.map((pos, i) => ({
      id: "p" + i + "-" + Math.random().toString(36).slice(2, 7),
      name: first[i % first.length] + " " + last[(i * 3) % last.length],
      pos,
      ovr: (pos === "GK" ? 62 : 57) + Math.floor(Math.random() * 21),
      trained: 0
    }));
  }

  function squadAverage(c) {
    const squad = c.manager && Array.isArray(c.manager.squad) ? c.manager.squad : [];
    if (!squad.length) return 0;
    return Math.round(squad.reduce((sum, p) => sum + p.ovr, 0) / squad.length);
  }

  function trainingCost(player) {
    return D.rewards.trainingBase + Math.max(0, Number(player.ovr) - 55) * 35;
  }

  function getStadium(id) {
    return D.stadiums.find((s) => s.id === id) || D.stadiums[0];
  }

  function eventKitForRelease(release) {
    if (release === null || release === undefined) return null;
    return D.eventKits[Math.abs(Number(release)) % D.eventKits.length] || null;
  }

  function ownsEventKit(c, release) {
    return Boolean(eventKitForRelease(release) && Array.isArray(c.ownedEventKits) && c.ownedEventKits.includes(Number(release)));
  }

  function kitForFixture(c, fixture) {
    if (fixture && fixture.kitRelease !== null && fixture.kitRelease !== undefined && ownsEventKit(c, fixture.kitRelease)) {
      const kit = eventKitForRelease(fixture.kitRelease);
      return { primary: kit.primary, secondary: kit.secondary, shorts: kit.shorts, designed: true, event: kit };
    }
    return c.kit;
  }

  function currentBlockFixtures(c) {
    const i = nextFixtureIndex(c);
    const block = i >= 0 ? c.fixtures[i].block : blockOf(c);
    return c.fixtures.filter((f) => f.block === block);
  }

  function nextGatedEvent(c) {
    const list = currentBlockFixtures(c);
    return list.find((f) => f.kitRelease !== null && f.kitRelease !== undefined) || null;
  }

  function upcomingKitEvents(c) {
    const events = [];
    const gated = nextGatedEvent(c);
    if (gated) events.push({ release: Number(gated.kitRelease), comp: gated.comp, current: true });
    let step = Number(c.cycleStep) || 0;
    let release = Number(c.kitRelease) || 0;
    for (let guard = 0; events.length < 3 && guard < 40; guard++) {
      const spec = D.competitionCycle[step % D.competitionCycle.length];
      if (spec.type !== "friendlies") {
        events.push({ release, comp: spec.name, current: false });
        release += 1;
      }
      step += 1;
    }
    return events;
  }

  function applyStadiumScene(c, fixture) {
    const stadium = getStadium(c.stadiumId);
    const scene = $("stadiumScene");
    if (!scene) return;
    scene.className = "stadium-scene stadium-" + stadium.id;
    $("stadiumName").textContent = stadium.name;
    $("stadiumMeta").textContent = stadium.time + " · " + stadium.crowd + " · " + stadium.capacity;
    const kit = kitForFixture(c, fixture);
    const pitch = $("pitch");
    pitch.style.setProperty("--kit", kit.primary);
    pitch.style.setProperty("--trim", kit.secondary);
    pitch.style.setProperty("--ink", readableOn(kit.primary));
  }

  function getOutfit(id) {
    return D.outfits.find((o) => o.id === id) || D.outfits[0];
  }

  function ensureCareerDefaults(c) {
    if (!Array.isArray(c.trophies)) c.trophies = [];
    c.trophies = c.trophies.map((t) => {
      if (typeof t === "string") return { name: t, comp: t, place: 1, year: new Date().getFullYear() };
      const item = Object.assign({}, t || {});
      item.name = item.name || item.comp || "Honour";
      item.comp = item.comp || item.name;
      item.place = Number(item.place) || 1;
      item.year = Number(item.year) || new Date().getFullYear();
      return item;
    });

    if (!c.kit || typeof c.kit !== "object") c.kit = defaultKit(c);
    c.kit = Object.assign(defaultKit(c), c.kit);
    c.kit.primary = c.kit.primary || "#4aa8e0";
    c.kit.secondary = c.kit.secondary || "#ffffff";
    c.kit.shorts = c.kit.shorts || "#0d1726";
    c.kit.designed = Boolean(c.kit.designed);

    const baseOutfit = D.outfits[0];
    if (!Array.isArray(c.ownedOutfits)) c.ownedOutfits = [baseOutfit.id];
    if (!c.ownedOutfits.includes(baseOutfit.id)) c.ownedOutfits.unshift(baseOutfit.id);
    c.ownedOutfits = c.ownedOutfits.filter((id) => D.outfits.some((o) => o.id === id));
    if (!D.outfits.some((o) => o.id === c.outfitId)) c.outfitId = baseOutfit.id;
    const chosen = getOutfit(c.outfitId);
    c.outfit = Object.assign(
      { jacket: chosen.jacket, shirt: chosen.shirt, trousers: chosen.trousers },
      c.outfit && typeof c.outfit === "object" ? c.outfit : {}
    );

    if (!Array.isArray(c.ownedEventKits)) c.ownedEventKits = [];
    c.ownedEventKits = Array.from(new Set(c.ownedEventKits.map(Number).filter((n) => Number.isFinite(n) && n >= 0)));
    if (typeof c.kitRelease !== "number") c.kitRelease = 0;
    if (typeof c.cycleStep !== "number") c.cycleStep = 0;
    if (typeof c.refGames !== "number") c.refGames = 0;
    if (typeof c.refCorrect !== "number") c.refCorrect = 0;
    if (!c.lastRefEarnings || typeof c.lastRefEarnings.total !== "number") c.lastRefEarnings = null;
    if (!c.teamKits || typeof c.teamKits !== "object") c.teamKits = {};

    if (!Array.isArray(c.ownedStadiums) || !c.ownedStadiums.length) c.ownedStadiums = ["community"];
    c.ownedStadiums = c.ownedStadiums.filter((id) => D.stadiums.some((st) => st.id === id));
    if (!c.ownedStadiums.includes("community")) c.ownedStadiums.unshift("community");
    if (!D.stadiums.some((st) => st.id === c.stadiumId) || !c.ownedStadiums.includes(c.stadiumId)) {
      c.stadiumId = "community";
    }

    if (typeof c.money !== "number" || !isFinite(c.money)) c.money = 750;
    if (typeof c.moneyEarned !== "number") c.moneyEarned = c.money;
    if (typeof c.moneySpent !== "number") c.moneySpent = 0;
    if (!c.lastEarnings || typeof c.lastEarnings.total !== "number") c.lastEarnings = null;
    if (!["player", "retired", "manager"].includes(c.mode)) c.mode = "player";
    if (!c.managerStats) {
      c.managerStats = { games: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, trophies: 0 };
    }
    if (c.mode === "manager" && (!c.manager || !Array.isArray(c.manager.squad) || !c.manager.squad.length)) {
      c.manager = { team: c.team, teamIndex: c.teamIndex, squad: createSquad(), started: toISO(new Date()) };
    }
    return c;
  }

  function newCareer(teamIndex, player, position, shirt, style) {
    const team = D.teams[teamIndex];
    const career = {
      format: FORMAT,
      team: team.name,
      teamIndex,
      player,
      position,
      shirt,
      style,
      ovr: 68 + Math.floor(Math.random() * 7),
      fixtures: [],
      stats: { apps: 0, goals: 0, assists: 0 },
      trophies: [],
      blockIndex: 0,
      cycleStep: 0,
      kitRelease: 0,
      refGames: 0,
      refCorrect: 0,
      lastRefEarnings: null,
      nextDate: toISO(new Date()),
      mode: "player",
      money: 500,
      moneyEarned: 500,
      moneySpent: 0,
      lastEarnings: null,
      kit: defaultKit({ team: team.name }),
      outfitId: D.outfits[0].id,
      outfit: { jacket: D.outfits[0].jacket, shirt: D.outfits[0].shirt, trousers: D.outfits[0].trousers },
      ownedOutfits: [D.outfits[0].id],
      ownedStadiums: ["community"],
      ownedEventKits: [],
      teamKits: {},
      stadiumId: "community",
      manager: null,
      managerStats: { games: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, trophies: 0 }
    };
    return ensureCareerDefaults(career);
  }

  function pushFixture(c, opts) {
    c.fixtures.push({
      block: c.blockIndex,
      comp: opts.comp,
      stage: opts.stage,
      round: opts.round || "",
      opponent: opts.opponent,
      date: dateLabel(c.nextDate),
      home: Boolean(opts.home),
      kitRelease: opts.kitRelease === undefined ? null : opts.kitRelease,
      done: false,
      skipped: false,
      scoreFor: null,
      scoreAgainst: null,
      goals: 0,
      assists: 0,
      pens: null
    });
    c.nextDate = addDays(c.nextDate, 7);
  }

  // Blocks follow the career calendar. A gated block (league or tournament) gets
  // one fresh jersey release for its whole run.
  function appendBlock(c) {
    const spec = D.competitionCycle[c.cycleStep % D.competitionCycle.length];
    const index = c.blockIndex;
    const pool = shuffle(opponentPool(c));
    let release = null;
    if (spec.type !== "friendlies") {
      release = Number(c.kitRelease) || 0;
      c.kitRelease = release + 1;
    }
    const add = (opts) => pushFixture(c, Object.assign({ kitRelease: release }, opts));

    if (spec.type === "friendlies") {
      for (let i = 0; i < spec.count; i++) {
        add({ comp: "Friendly", stage: "friendly", round: "Friendly", opponent: pool[i], home: i % 2 === 0 });
      }
    } else if (spec.type === "league" && spec.basel) {
      const rivals = baselTeams(c).filter((name) => name !== c.team);
      let matchday = 1;
      rivals.forEach((opponent) => {
        add({ comp: spec.name, stage: "basel", round: "Matchday " + matchday++, opponent, home: true });
        add({ comp: spec.name, stage: "basel", round: "Matchday " + matchday++, opponent, home: false });
      });
    } else if (spec.type === "tournament" && spec.basel) {
      const rivals = baselTeams(c).filter((name) => name !== c.team);
      rivals.forEach((opponent, i) => {
        add({ comp: spec.name, stage: "basel", round: "Table match " + (i + 1), opponent, home: i % 2 === 0 });
      });
      add({ comp: spec.name, stage: "cup", round: "Final", opponent: "To be decided", home: true });
    } else if (spec.type === "league") {
      for (let i = 0; i < spec.count; i++) {
        add({ comp: spec.name, stage: "league", round: "Matchday " + (i + 1), opponent: pool[i], home: i % 2 === 0 });
      }
    } else if (spec.type === "apex") {
      for (let i = 0; i < spec.group; i++) {
        add({ comp: spec.name, stage: "group", round: "Group match " + (i + 1), opponent: pool[i], home: i % 2 === 0 });
      }
      spec.rounds.forEach((round, i) => {
        add({ comp: spec.name, stage: "cup", round, opponent: pool[spec.group + i], home: i !== 1 });
      });
    } else {
      spec.rounds.forEach((round, i) => {
        add({ comp: spec.name, stage: "cup", round, opponent: pool[i], home: i !== 1 });
      });
    }
    c.blockIndex = index + 1;
    c.cycleStep = (Number(c.cycleStep) || 0) + 1;
  }

  function refreshSchedule(c) {
    let appended = false;
    let guard = 0;
    while (guard++ < 200) {
      if (c.fixtures.some((f) => !f.done && !f.skipped)) break;
      appendBlock(c);
      appended = true;
    }
    return appended;
  }

  function migrateCareer(c) {
    if (!c) return c;
    if (c.format !== FORMAT) {
      // Preserve completed history, retire the unfinished old schedule and
      // start the new calendar with a pre-season friendly block.
      const old = Array.isArray(c.fixtures) ? c.fixtures : [];
      const maxBlock = old.reduce((m, f) => Math.max(m, Number(f.block) || 0), -1);
      c.fixtures = old.map((f) => ({
        block: Number(f.block) || 0,
        comp: String(f.comp || "League"),
        stage: String(f.stage || "league"),
        round: String(f.round || ""),
        opponent: String(f.opponent || "Opponent"),
        date: String(f.date || ""),
        home: Boolean(f.home),
        kitRelease: f.kitRelease === undefined ? null : f.kitRelease,
        done: Boolean(f.done),
        skipped: !f.done,
        scoreFor: f.done ? Number(f.scoreFor) || 0 : null,
        scoreAgainst: f.done ? Number(f.scoreAgainst) || 0 : null,
        goals: Number(f.goals) || 0,
        assists: Number(f.assists) || 0,
        pens: f.pens || null
      }));
      c.format = FORMAT;
      c.stats = {
        apps: Number(c.stats && c.stats.apps) || 0,
        goals: Number(c.stats && c.stats.goals) || 0,
        assists: Number(c.stats && c.stats.assists) || 0
      };
      c.blockIndex = maxBlock + 1;
      c.cycleStep = 0;
      c.kitRelease = 0;
      c.ownedEventKits = [];
      c.teamKits = {};
      c.nextDate = toISO(new Date());
    }
    if (!Array.isArray(c.fixtures)) c.fixtures = [];
    if (!Array.isArray(c.trophies)) c.trophies = [];
    if (!c.stats) c.stats = { apps: 0, goals: 0, assists: 0 };
    if (typeof c.blockIndex !== "number") c.blockIndex = 0;
    if (!c.nextDate) c.nextDate = toISO(new Date());
    ensureCareerDefaults(c);
    if (c.mode !== "retired") refreshSchedule(c);
    return c;
  }

  function saveCareer(career) {
    const users = readUsers();
    const key = getSession();
    if (!users[key]) return;
    users[key].career = career;
    writeUsers(users);
  }

  function resultOf(f) {
    if (!f.done) return null;
    if (f.scoreFor > f.scoreAgainst) return "W";
    if (f.scoreFor < f.scoreAgainst) return "L";
    return "D";
  }

  function groupStatus(c, block) {
    const games = c.fixtures.filter((f) => f.block === block && f.stage === "group");
    const points = games.reduce((sum, f) => {
      if (!f.done) return sum;
      return sum + (f.scoreFor > f.scoreAgainst ? 3 : f.scoreFor === f.scoreAgainst ? 1 : 0);
    }, 0);
    const goalDiff = games.reduce((sum, f) => sum + (f.done ? f.scoreFor - f.scoreAgainst : 0), 0);
    const complete = games.length > 0 && games.every((f) => f.done);
    return { games, points, goalDiff, complete, qualified: complete && (points >= 4 || (points === 3 && goalDiff >= 0)) };
  }

  function stageLabel(f) {
    if (f.stage === "friendly") return "Friendly";
    if (f.stage === "league" || f.stage === "basel") return f.comp + " · " + f.round;
    if (f.stage === "group") return f.comp + " · " + f.round;
    if (f.stage === "cup") return f.comp + " · " + f.round;
    return f.comp || "Match";
  }

  // Every fixture belongs to one of the three ProKick match types.
  function matchMode(f) {
    if (!f || f.stage === "friendly") return "friendly";
    if (f.stage === "league" || (f.stage === "basel" && f.comp === "Basel League")) return "season";
    return "tournament";
  }

  function matchModeStage(f) {
    return { friendly: "FRIENDLY", season: "SEASON", tournament: "TOURNAMENT" }[matchMode(f)];
  }

  function matchModeKicker(f) {
    const mode = matchMode(f);
    if (mode === "friendly") return "FRIENDLY MATCH";
    if (mode === "season") return "SEASON · " + String(f.round || "MATCH").toUpperCase();
    return "TOURNAMENT · " + String(f.round || "MATCH").toUpperCase();
  }

  function matchCompetitionLine(f) {
    const mode = matchMode(f);
    if (mode === "friendly") return "PROKICK · 11-A-SIDE";
    if (mode === "season") return String(f.comp || "Basel League").toUpperCase() + " · SEASON";
    if (f.stage === "group") return String(f.comp || "Apex Cup").toUpperCase() + " · GROUP STAGE";
    if (f.stage === "basel") return String(f.comp || "Basel Tournament").toUpperCase() + " · TABLE";
    return String(f.comp || "Apex Cup").toUpperCase() + " · KNOCKOUT";
  }

  function matchKickoffLine(f, stadium) {
    const mode = matchMode(f);
    if (mode === "friendly") return "Friendly at " + stadium.name + ". No points at stake — every goal still pays.";
    if (mode === "season") return "Season football at " + stadium.name + ". Three points on the line.";
    if (f.stage === "group") return "Group stage at " + stadium.name + ". Three points get you out of this group.";
    return "Knockout football at " + stadium.name + ". Win or go home.";
  }

  function isCupStage(f) {
    return Boolean(f && (f.stage === "group" || f.stage === "cup"));
  }

  function matchPayout(f) {
    const R = D.rewards;
    const lines = [];
    const add = (label, amount) => {
      if (amount > 0) lines.push({ label, amount });
    };
    add("Appearance", R.appearance);
    const res = resultOf(f);
    if (res === "W") add("Win bonus", R.win);
    else if (res === "D") add("Draw bonus", R.draw);
    else add("Loss bonus", R.loss);
    add("Goals scored ×" + f.scoreFor, f.scoreFor * R.goal);
    if (f.scoreAgainst === 0) add("Clean sheet", R.cleanSheet);
    if (f.stage === "cup" && f.won) {
      add("Cup progression", R.cupProgress);
      if (f.round === "Final") add("Tournament won", R.trophy);
    }
    const total = lines.reduce((sum, line) => sum + line.amount, 0);
    return { total, lines, result: res };
  }

  function awardMatchMoney(c, f) {
    const payout = matchPayout(f);
    c.money = Math.max(0, Number(c.money) || 0) + payout.total;
    c.moneyEarned = (Number(c.moneyEarned) || 0) + payout.total;
    c.lastEarnings = Object.assign({}, payout, { fixture: f.opponent, date: f.date });
    return payout;
  }

  function placeLabel(place) {
    const p = Number(place);
    return p === 1 ? "1st place" : p === 2 ? "2nd place" : p === 3 ? "3rd place" : "";
  }

  function honourIcon(place) {
    const p = Number(place);
    return p === 1 ? "🏆" : p === 2 ? "🥈" : "🥉";
  }

  // One honour per competition, per block: a first place is a trophy, second
  // and third are medals. The key keeps a reload or a repeated final from
  // awarding the same placement twice.
  function awardHonour(c, comp, place, meta) {
    const p = Number(place);
    const info = meta || {};
    if (!comp || (p !== 1 && p !== 2 && p !== 3)) return false;
    if (!Array.isArray(c.trophies)) c.trophies = [];
    const year = info.year || new Date().getFullYear();
    const key = info.key || comp + ":" + year + ":" + (info.block === undefined ? "" : info.block) + ":" + p;
    if (c.trophies.some((t) => t && t.key === key)) return false;
    c.trophies.push({
      key, name: comp, comp, place: p, year,
      date: toISO(new Date()),
      block: info.block === undefined ? null : info.block
    });
    if (p === 1 && c.mode === "manager" && c.managerStats) c.managerStats.trophies += 1;
    return true;
  }

  function honourMarkup(t, compact) {
    const place = Number(t && t.place) || 1;
    const name = (t && (t.name || t.comp)) || "Honour";
    const year = t && t.year ? " · " + t.year : "";
    return `<div class="honour-card place-${place}${compact ? " compact" : ""}">` +
      `<span class="honour-icon" aria-hidden="true">${honourIcon(place)}</span>` +
      `<span class="honour-text"><b>${escapeHtml(placeLabel(place))}</b><small>${escapeHtml(name)}${escapeHtml(year)}</small></span></div>`;
  }

  function nextFixtureIndex(c) {
    return c.fixtures.findIndex((f) => !f.done && !f.skipped);
  }

  function blockOf(c) {
    const i = nextFixtureIndex(c);
    if (i >= 0) return c.fixtures[i].block;
    return c.fixtures.length ? c.fixtures[c.fixtures.length - 1].block : 0;
  }

  /* ---------------- routing ---------------- */

  let currentView = "home";
  let gameActive = false;
  let scheduleFilter = "all";

  function go(view) {
    if (!VIEWS.includes(view)) view = "home";
    const user = loadUser();
    const career = user && user.career;
    if (["dashboard", "game", "shop", "locker", "manager", "ref"].includes(view) && !user) view = "login";
    if (view === "dashboard" && user && !career) view = "setup";
    if (view === "dashboard" && career && career.mode === "retired") view = "manager";
    if (view === "manager" && (!career || career.mode !== "retired")) view = career ? "dashboard" : "login";
    if (view === "game" && (!career || !match)) view = "dashboard";
    if (view === "setup" && (!user || career)) view = career ? "dashboard" : "home";
    if (view === "shop" && (!user || !career)) view = user ? "setup" : "login";
    if (view === "locker" && (!user || !career)) view = user ? "setup" : "login";

    currentView = view;
    VIEWS.forEach((v) => $("view-" + v).classList.toggle("hidden", v !== view));

    const signedIn = Boolean(user);
    $("userPill").classList.toggle("hidden", !signedIn);
    $("logoutBtn").classList.toggle("hidden", !signedIn);
    $("walletPill").classList.toggle("hidden", !career);
    if (signedIn) {
      const role = career && career.mode === "manager" ? "MANAGER" : "PLAYER";
      $("userPill").textContent = role + " · " + user.username.toUpperCase();
    }
    if (career) $("walletPill").textContent = fmtMoney(career.money);

    if (view === "dashboard") renderDashboard();
    if (view === "manager") renderManager();
    if (view === "shop") renderShop();
    if (view === "locker") renderLocker();
    if (view === "setup") { selectedTeam = null; renderTeams(); }
    if (view === "ref") renderRefHome();
    if (location.hash !== "#/" + view) {
      history.replaceState(null, "", "#/" + view);
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function routeFromHash() {
    const view = location.hash.replace(/^#\/?/, "");
    go(VIEWS.includes(view) ? view : "home");
  }

  /* ---------------- landing / auth ---------------- */

  function wireGlobal() {
    document.addEventListener("click", (e) => {
      const goBtn = e.target.closest("[data-go]");
      if (goBtn) {
        e.preventDefault();
        go(goBtn.dataset.go);
      }
    });
    $("logoutBtn").addEventListener("click", logout);
    $("cancelSetup").addEventListener("click", logout);
    $("modalOk").addEventListener("click", closeModal);
    $("modalConfirm").addEventListener("click", () => {
      const action = modalConfirmAction;
      closeModal();
      if (action) action();
    });
    $("modal").addEventListener("click", (e) => {
      if (e.target === $("modal")) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !$("modal").classList.contains("hidden")) closeModal();
    });
    $("year").textContent = new Date().getFullYear();
    window.addEventListener("hashchange", routeFromHash);
  }

  function logout() {
    setSession(null);
    if (gameActive) resetMatchState();
    toast("Logged out. Your career is saved on this device.");
    go("home");
  }

  function wireAuth() {
    $("signupForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const error = $("signupError");
      error.textContent = "";
      const username = $("newUser").value.trim();
      const pass = $("newPass").value;
      const confirm = $("confirmPass").value;

      if (!/^[a-zA-Z0-9_]{3,18}$/.test(username)) {
        error.textContent = "Username must be 3–18 letters, numbers or underscores.";
        return;
      }
      if (pass.length < 4) { error.textContent = "Password must be at least 4 characters."; return; }
      if (pass !== confirm) { error.textContent = "Passwords do not match."; return; }

      const users = readUsers();
      const key = username.toLowerCase();
      if (users[key]) { error.textContent = "That username is already taken on this device."; return; }

      const salt = randomSalt();
      users[key] = { username, salt, hash: await hashPassword(pass, salt), career: null, created: Date.now() };
      writeUsers(users);
      setSession(key);
      e.target.reset();
      toast("Account created. Now build your player.");
      go("setup");
    });

    $("loginForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const error = $("loginError");
      error.textContent = "";
      const key = $("loginUser").value.trim().toLowerCase();
      const pass = $("loginPass").value;
      const record = readUsers()[key];
      if (!(await passwordMatches(record, pass))) {
        error.textContent = "Incorrect username or password.";
        return;
      }
      setSession(key);
      e.target.reset();
      go(record.career ? "dashboard" : "setup");
    });

    // Delete any local account from the login screen (password required).
    $("deleteAccountLink").addEventListener("click", () => {
      openModal(
        "Delete an account",
        `<p>Enter the username and password of the local account you want to remove. This cannot be undone.</p>
         <div class="form-grid">
           <div class="field"><label for="delUser">USERNAME</label><input id="delUser" autocomplete="off" placeholder="Username"></div>
           <div class="field"><label for="delPass">PASSWORD</label><input id="delPass" type="password" autocomplete="current-password" placeholder="Password"></div>
         </div>`,
        "DELETE ACCOUNT",
        async () => {
          const key = ($("delUser") && $("delUser").value.trim().toLowerCase()) || "";
          const pass = ($("delPass") && $("delPass").value) || "";
          if (!(await passwordMatches(readUsers()[key], pass))) {
            toast("Username or password incorrect — account not deleted.");
            return;
          }
          deleteUserRecord(key);
          if (getSession() === key) setSession(null);
          toast("Account deleted.");
        }
      );
    });
  }

  /* ---------------- player setup ---------------- */

  let selectedTeam = null;

  function renderTeams() {
    $("teams").innerHTML = D.teams
      .map(
        (t, i) =>
          `<button type="button" class="team${selectedTeam === i ? " selected" : ""}" role="radio" aria-checked="${selectedTeam === i}" data-team="${i}">` +
          `<img class="team-logo" src="${t.logo}" alt="${escapeHtml(t.name)} badge" loading="lazy">` +
          `<b>${t.name}</b><small>${t.abbr}</small></button>`
      )
      .join("");
  }

  function renderHomeTeams() {
    const grid = $("homeTeams");
    if (!grid) return;
    grid.innerHTML = D.teams
      .map(
        (t) =>
          `<article class="club-card" style="--club:${t.color}">` +
          `<img class="club-logo" src="${t.logo}" alt="${escapeHtml(t.name)} badge" loading="lazy">` +
          `<b>${t.name}</b><span>${t.abbr} · PLAYABLE CLUB</span></article>`
      )
      .join("");
  }

  function wireSetup() {
    $("teams").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-team]");
      if (!btn) return;
      selectedTeam = Number(btn.dataset.team);
      $("setupError").textContent = "";
      renderTeams();
    });

    $("startCareerBtn").addEventListener("click", () => {
      const error = $("setupError");
      error.textContent = "";
      const name = $("playerName").value.trim();
      if (selectedTeam === null) { error.textContent = "Choose a club before continuing."; return; }
      if (name.length < 2) { error.textContent = "Enter your player's name (2+ characters)."; return; }

      const shirt = Math.min(99, Math.max(1, parseInt($("shirt").value, 10) || 9));
      const team = D.teams[selectedTeam];
      const users = readUsers();
      const key = getSession();
      if (!users[key]) { go("login"); return; }

      const career = newCareer(selectedTeam, name, $("position").value, shirt, $("style").value);
      refreshSchedule(career);
      users[key].career = career;
      writeUsers(users);
      toast("Contract signed! Welcome to " + team.name + ".");
      go("dashboard");
    });
  }


  /* ---------------- dashboard ---------------- */

  function renderDashboard() {
    const user = loadUser();
    if (!user || !user.career) { go("setup"); return; }
    const c = user.career;
    if (c.mode === "retired") { go("manager"); return; }
    if (refreshSchedule(c)) saveCareer(c);

    const isManager = c.mode === "manager";
    const ms = c.managerStats || {};
    const nextIndex = nextFixtureIndex(c);
    const block = blockOf(c);
    const list = c.fixtures.filter((f) => f.block === block);
    const next = nextIndex >= 0 ? c.fixtures[nextIndex] : null;
    const played = c.fixtures.filter((f) => f.done);
    const wins = isManager ? Number(ms.wins) || 0 : played.filter((f) => resultOf(f) === "W").length;
    const draws = isManager ? Number(ms.draws) || 0 : played.filter((f) => resultOf(f) === "D").length;
    const losses = isManager ? Number(ms.losses) || 0 : played.filter((f) => resultOf(f) === "L").length;
    const playedInBlock = list.filter((f) => f.done).length;
    const stadium = getStadium(c.stadiumId);

    $("dashTitle").textContent = c.team + (isManager ? " Manager Career" : " Career");
    $("dashUser").textContent = "SIGNED IN: " + user.username.toUpperCase();
    if (isManager) {
      $("apps").textContent = Number(ms.games) || 0;
      $("goals").textContent = Number(ms.goalsFor) || 0;
      $("assists").textContent = Number(ms.goalsAgainst) || 0;
      $("statAppsLabel").textContent = "Games";
      $("statGoalsLabel").textContent = "Goals for";
      $("statAssistsLabel").textContent = "Goals against";
      $("profileOvr").textContent = squadAverage(c);
      $("profileOvrLabel").textContent = "SQUAD";
    } else {
      $("apps").textContent = c.stats.apps;
      $("goals").textContent = c.stats.goals;
      $("assists").textContent = c.stats.assists;
      $("statAppsLabel").textContent = "Appearances";
      $("statGoalsLabel").textContent = "Goals";
      $("statAssistsLabel").textContent = "Assists";
      $("profileOvr").textContent = c.ovr;
      $("profileOvrLabel").textContent = "OVR";
    }
    $("trophies").textContent = c.trophies.length;
    $("profileInitial").textContent = c.player.charAt(0).toUpperCase();
    $("profileName").textContent = c.player;
    $("profileMeta").textContent = isManager ? "Manager · " + c.team : c.position + " · #" + c.shirt + " · " + c.style;
    $("profileClub").textContent = isManager ? "Coach · " + c.team : "Club: " + c.team;
    $("wins").textContent = wins;
    $("draws").textContent = draws;
    $("losses").textContent = losses;
    $("walletBalance").textContent = fmtMoney(c.money);
    $("lastEarnings").textContent = c.lastEarnings
      ? "Last payout +" + fmtMoney(c.lastEarnings.total)
      : "No match earnings yet";
    $("currentStadium").textContent = stadium.name;
    $("currentStadiumMeta").textContent = stadium.time + " · " + stadium.capacity;
    $("resetCareerBtn").classList.toggle("hidden", isManager);

    const gated = nextGatedEvent(c);
    const eventKit = gated ? eventKitForRelease(gated.kitRelease) : null;
    const needsJersey = Boolean(eventKit && !ownsEventKit(c, gated.kitRelease));
    if (next) {
      const isCup = isCupStage(next);
      const isGroup = next.stage === "group";
      const isFriendly = next.stage === "friendly";
      const isBaselTable = next.stage === "basel";
      const baselList = list.filter((f) => f.stage === "basel");
      const baselIndex = baselList.indexOf(next) + 1;
      const matchday = list.filter((f) => f.stage === "league").indexOf(next) + 1;
      const groupMatch = list.filter((f) => f.stage === "group").indexOf(next) + 1;
      const nextHome = teamByName(next.home ? c.team : next.opponent);
      const nextAway = teamByName(next.home ? next.opponent : c.team);
      $("dashSub").textContent = (isManager ? "Manager · " : "") + (isFriendly
        ? "Pre-season friendlies — " + playedInBlock + " of " + list.length + " played."
        : isGroup
          ? next.comp + " group stage — " + groupMatch + " of 3. Top two go through."
          : isBaselTable
            ? next.comp + " — " + baselIndex + " of " + baselList.length + ". " + (next.comp === "Basel Tournament" ? "Top two reach the final." : "Top team wins the season.")
            : isCup
              ? next.comp + " · " + next.round + ". Win or you are out."
              : next.comp + " — matchday " + matchday + " of " + list.filter((f) => f.stage === "league").length + ".");
      $("nextClubs").innerHTML =
        `<img src="${nextHome.logo}" alt="${escapeHtml(nextHome.name)} badge" loading="lazy">` +
        `<span>VS</span>` +
        `<img src="${nextAway.logo}" alt="${escapeHtml(nextAway.name)} badge" loading="lazy">`;
      $("nextMatchText").textContent = next.home ? c.team + " vs " + next.opponent : next.opponent + " vs " + c.team;
      $("nextModeTag").textContent = matchModeStage(next);
      $("nextModeTag").className = "mode-tag " + matchMode(next);
      $("nextModeTag").classList.remove("hidden");
      const meta = isFriendly
        ? "FRIENDLY · " + (next.home ? "HOME" : "AWAY")
        : next.stage === "league"
          ? next.comp.toUpperCase() + " · MATCHDAY " + matchday + " · " + (next.home ? "HOME" : "AWAY")
          : next.comp.toUpperCase() + " · " + next.round.toUpperCase() + " · " + (next.home ? "HOME" : "AWAY");
      $("nextMatchMeta").textContent =
        next.date + " · " + meta +
        (eventKit ? " · " + (needsJersey ? "KIT NEEDED: " + eventKit.name.toUpperCase() : "WEARING " + eventKit.name.toUpperCase()) : "");
      $("playNextBtn").textContent = needsJersey
        ? "GET " + eventKit.name.toUpperCase() + " · " + fmtMoney(eventKit.price)
        : isGroup ? "PLAY GROUP MATCH " + groupMatch + " →" : isBaselTable ? "PLAY " + next.round.toUpperCase() + " →" : "PLAY " + (isCup ? next.round.toUpperCase() : "NEXT MATCH") + " →";
      $("playNextBtn").disabled = false;
    } else {
      $("dashSub").textContent = (isManager ? "Manager · " : "") + "Your next fixtures are being scheduled.";
      $("nextClubs").innerHTML = "";
      $("nextMatchText").textContent = "No fixture scheduled";
      $("nextModeTag").classList.add("hidden");
      $("nextMatchMeta").textContent = "Check back in a moment.";
      $("playNextBtn").textContent = "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = true;
    }

    $("seasonTag").textContent = next
      ? isCupStage(next)
        ? next.comp + " · " + next.round
        : next.stage === "friendly"
          ? "Pre-season friendly"
          : next.comp + " · " + next.round
      : "Season complete";

    renderTournamentPanel(c, list, next);

    const last = played[played.length - 1];
    let note = D.notes.start;
    if (last) {
      const res = resultOf(last);
      note = res === "W" ? D.notes.win : res === "D" ? D.notes.draw : D.notes.loss;
      if (last.stage === "cup") {
        if (last.won === false) note = D.notes.cupOut;
        else if (last.round === "Final" && last.won) note = D.notes.cupWin;
      }
      if (last.stage === "group") note = D.notes.start;
    }
    $("managerNote").textContent = note;

    $("formBars").innerHTML = played.length
      ? played.slice(-6).map((f) => `<i class="${resultOf(f).toLowerCase()}">${resultOf(f)}</i>`).join("")
      : '<i style="width:auto;padding:0 10px">No matches played yet</i>';

    $("trophyList").innerHTML = c.trophies.length
      ? c.trophies.slice(-6).map((t) => honourMarkup(t, true)).join("")
      : '<span class="trophy empty">No trophies or medals yet — finish in the top three to fill the cabinet.</span>';

    $("fixtureTag").textContent = next ? stageLabel(next) : "Season complete";

    $("squadPanel").classList.toggle("hidden", !isManager);
    if (isManager) renderSquad(c);

    renderSchedule(c, list, next);
  }

  function renderSchedule(c, list, next) {
    const modes = ["all", "friendly", "season", "tournament"];
    const counts = { all: list.length, friendly: 0, season: 0, tournament: 0 };
    list.forEach((f) => { counts[matchMode(f)] += 1; });
    const filter = modes.includes(scheduleFilter) ? scheduleFilter : "all";
    const shown = filter === "all" ? list : list.filter((f) => matchMode(f) === filter);
    const filterLabels = { all: "ALL", friendly: "FRIENDLY", season: "SEASON", tournament: "TOURNAMENT" };

    $("fixtureFilters").innerHTML = modes
      .map((mode) => `<button type="button" class="filter-chip${filter === mode ? " active" : ""}" data-schedule-filter="${mode}" aria-pressed="${filter === mode}">${filterLabels[mode]} <b>${counts[mode]}</b></button>`)
      .join("");

    $("schedule").innerHTML = shown.length
      ? shown
        .map((f) => {
          const isNext = next && f === next;
          const res = resultOf(f);
          let status;
          if (f.done) {
            status = "FINAL · " + res + (f.pens ? " · PENS " + f.pens : "");
          } else if (f.skipped) {
            status = "ELIMINATED";
          } else if (isNext) {
            status = "NEXT";
          } else {
            status = "SCHEDULED";
          }
          const mode = matchMode(f);
          const mark = f.done ? f.scoreFor + "–" + f.scoreAgainst : isNext ? "▶" : "—";
          const rowHome = teamByName(f.home ? c.team : f.opponent);
          const rowAway = teamByName(f.home ? f.opponent : c.team);
          return (
            `<div class="match mode-${mode} ${f.done ? "done" : isNext ? "next" : f.skipped ? "skipped" : ""}">` +
            `<div class="date">${f.date}<br><span>${f.home ? "HOME" : "AWAY"}</span></div>` +
            `<div><b><img class="row-logo" src="${rowHome.logo}" alt="" loading="lazy">${escapeHtml(rowHome.name)} <em class="vs">vs</em> <img class="row-logo" src="${rowAway.logo}" alt="" loading="lazy">${escapeHtml(rowAway.name)}</b>` +
            `<div class="status"><span class="mode-tag ${mode}">${matchModeStage(f)}</span>${stageLabel(f)} · ${status}</div></div>` +
            `<div class="mark">${mark}</div></div>`
          );
        })
        .join("")
      : '<p class="muted-text schedule-empty">No ' + filterLabels[filter].toLowerCase() + ' matches in this block.</p>';
  }

  function renderSquad(c) {
    const squad = c.manager && Array.isArray(c.manager.squad) ? c.manager.squad : [];
    $("squadTag").textContent = squad.length + " players";
    $("squadOvr").textContent = squadAverage(c);
    $("squadList").innerHTML = squad
      .map((p) => {
        const cost = trainingCost(p);
        const cannotRelease = squad.length <= 11;
        return (
          `<div class="squad-row" data-squad-player="${p.id}">` +
          `<span class="squad-pos">${escapeHtml(p.pos)}</span>` +
          `<div class="squad-name"><b>${escapeHtml(p.name)}</b><small>${p.trained ? p.trained + " training sessions" : "Academy graduate"}</small></div>` +
          `<strong class="squad-ovr">${p.ovr}</strong>` +
          `<div class="squad-actions">` +
          `<button class="btn btn-primary btn-small" type="button" data-train="${p.id}">TRAIN · ${fmtMoney(cost)}</button>` +
          `<button class="btn btn-danger-ghost btn-small" type="button" data-release="${p.id}"${cannotRelease ? " disabled" : ""}>RELEASE</button>` +
          `</div></div>`
        );
      })
      .join("");
  }

  function trainSquadPlayer(id) {
    const user = loadUser();
    if (!user || !user.career || !user.career.manager) return;
    const c = user.career;
    const player = c.manager.squad.find((p) => p.id === id);
    if (!player) return;
    if (player.ovr >= 99) { toast(player.name + " is already at the maximum rating."); return; }
    const cost = trainingCost(player);
    if (c.money < cost) { toast("Not enough funds to train " + player.name + ". Cost: " + fmtMoney(cost) + "."); return; }
    c.money -= cost;
    c.moneySpent = (Number(c.moneySpent) || 0) + cost;
    const gain = Math.random() < 0.25 ? 2 : 1;
    player.ovr = Math.min(99, player.ovr + gain);
    player.trained = (Number(player.trained) || 0) + 1;
    saveCareer(c);
    renderDashboard();
    toast(player.name + " trained to " + player.ovr + " OVR. −" + fmtMoney(cost) + ".");
  }

  function releaseSquadPlayer(id) {
    const user = loadUser();
    if (!user || !user.career || !user.career.manager) return;
    const c = user.career;
    const squad = c.manager.squad;
    if (squad.length <= 11) { toast("The board requires at least 11 players in the squad."); return; }
    const player = squad.find((p) => p.id === id);
    if (!player) return;
    openModal(
      "Release " + player.name + "?",
      `<p>This removes <b>${escapeHtml(player.name)}</b> (${player.pos}, ${player.ovr} OVR) from your squad. There is no fee and no way to bring them back.</p>`,
      "RELEASE PLAYER",
      () => {
        const latest = loadUser();
        if (!latest || !latest.career || !latest.career.manager) return;
        const career = latest.career;
        if (career.manager.squad.length <= 11) { toast("The board requires at least 11 players."); return; }
        career.manager.squad = career.manager.squad.filter((p) => p.id !== id);
        saveCareer(career);
        renderDashboard();
        toast(player.name + " has left the club.");
      }
    );
  }

  const HOW_TO_PLAY = `<ul>
      <li>Choose a club, then create your player and sign your contract.</li>
      <li>Play four league matches. Then comes the <b>Apex Cup</b>: quarter-final, semi-final and final.</li>
      <li>Win the final to lift the trophy. Lose any round and you are eliminated — the rest of that cup is over.</li>
      <li>Either way, four more league games follow, then the next tournament. The cycle keeps going.</li>
      <li>Matches are turn-based battles: <b>Shoot</b> to attack the goal (the keeper can save), <b>pass</b> to build momentum, <b>dribble</b> to beat your marker and <b>defend</b> to win the ball back.</li>
      <li>Each action is answered by an opponent turn. Fill the momentum bar to improve your shooting, and watch the clock — 12 turns decide the match.</li>
      <li>Every tournament has its own jersey. Buy the <b>£5,000</b> kit in the <b>Club Shop</b> before that tournament, and your squad wears it for every round.</li>
      <li>Every match pays appearance, result, goals, clean-sheet and cup money. Win tournaments for the biggest cheques.</li>
      <li>Spend your funds in the <b>Club Shop</b> on touchline outfits, a custom team jersey, tournament jerseys and five very different stadiums.</li>
      <li>When you retire as a player you become a <b>manager</b>. Pick a club, then train, release and rebuild the squad.</li>
      <li>Hit <b>END MATCH &amp; SAVE RESULT</b> to bank the scoreline. Everything is stored in this browser only.</li>
      <li>You can delete your account at any time from the career hub or the login screen.</li>
    </ul>`;

  function retirePlayerCareer() {
    const user = loadUser();
    if (!user || !user.career) return;
    const c = user.career;
    if (c.mode !== "player") return;
    openModal(
      "Retire as a player?",
      `<p>This ends your playing career and starts your life in the dugout. You keep every goal, assist and trophy, and your <b>${fmtMoney(c.money)}</b> follows you into management.</p>
       <p>Next you will choose a club to manage. There is no way back to your playing career.</p>`,
      "RETIRE → BECOME MANAGER",
      () => {
        const users = readUsers();
        const key = getSession();
        if (!users[key] || !users[key].career) return;
        const career = users[key].career;
        if (career.mode !== "player") return;
        career.mode = "retired";
        career.retiredAt = toISO(new Date());
        career.playerClub = career.team;
        writeUsers(users);
        selectedManagerTeam = null;
        toast("Playing days over. The board wants you in the dugout.");
        go("manager");
      }
    );
  }

  function wireDashboard() {
    $("playNextBtn").addEventListener("click", () => {
      const user = loadUser();
      if (!user || !user.career) { go("login"); return; }
      const index = nextFixtureIndex(user.career);
      if (index >= 0) beginFixture(index);
    });
    $("howToBtn").addEventListener("click", () => openModal("How to play", HOW_TO_PLAY));
    $("resetCareerBtn").addEventListener("click", retirePlayerCareer);
    $("shopBtn").addEventListener("click", () => go("shop"));
    $("shopBtn2").addEventListener("click", () => go("shop"));
    $("lockerBtn").addEventListener("click", () => go("locker"));
    $("lockerBtn2").addEventListener("click", () => go("locker"));
    $("lockerBackBtn").addEventListener("click", () => go("dashboard"));
    $("fixtureFilters").addEventListener("click", (e) => {
      const chip = e.target.closest("[data-schedule-filter]");
      if (!chip) return;
      scheduleFilter = chip.dataset.scheduleFilter;
      renderDashboard();
    });
    $("squadList").addEventListener("click", (e) => {
      const train = e.target.closest("[data-train]");
      if (train) { trainSquadPlayer(train.dataset.train); return; }
      const release = e.target.closest("[data-release]");
      if (release && !release.disabled) releaseSquadPlayer(release.dataset.release);
    });

    $("deleteAccountBtn").addEventListener("click", () => {
      const user = loadUser();
      if (!user) return;
      openModal(
        "Delete your account?",
        `<p>This permanently removes <b>${escapeHtml(user.username)}</b> and its whole career from this device. This cannot be undone.</p>
         <div class="field"><label for="deletePass">CONFIRM YOUR PASSWORD</label><input id="deletePass" type="password" autocomplete="current-password" placeholder="Your password"></div>`,
        "DELETE ACCOUNT",
        async () => {
          const key = getSession();
          const pass = ($("deletePass") && $("deletePass").value) || "";
          if (!(await passwordMatches(readUsers()[key], pass))) {
            toast("Password incorrect — account not deleted.");
            return;
          }
          deleteUserRecord(key);
          setSession(null);
          if (gameActive) resetMatchState();
          toast("Account deleted.");
          go("home");
        }
      );
    });
  }


  /* ---------------- manager appointment ---------------- */

  let selectedManagerTeam = null;
  let activeShopTab = "wardrobe";

  function renderManagerTeams() {
    $("managerTeams").innerHTML = D.teams
      .map(
        (t, i) =>
          `<button type="button" class="team${selectedManagerTeam === i ? " selected" : ""}" role="radio" aria-checked="${selectedManagerTeam === i}" data-manager-team="${i}">` +
          `<img class="team-logo" src="${t.logo}" alt="${escapeHtml(t.name)} badge" loading="lazy">` +
          `<b>${t.name}</b><small>${t.abbr}</small></button>`
      )
      .join("");
  }

  function renderManager() {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    if (c.mode !== "retired") { go("dashboard"); return; }
    $("retirementSummary").innerHTML =
      `<div><span>Playing career</span><b>${escapeHtml(c.playerClub || c.team)}</b></div>` +
      `<div><span>Appearances</span><b>${c.stats.apps}</b></div>` +
      `<div><span>Goals</span><b>${c.stats.goals}</b></div>` +
      `<div><span>Trophies</span><b>${c.trophies.length}</b></div>` +
      `<div><span>Funds available</span><b>${fmtMoney(c.money)}</b></div>`;
    renderManagerTeams();
  }

  function wireManager() {
    $("managerTeams").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-manager-team]");
      if (!btn) return;
      selectedManagerTeam = Number(btn.dataset.managerTeam);
      $("managerError").textContent = "";
      renderManagerTeams();
    });
    $("managerLogout").addEventListener("click", logout);
    $("takeChargeBtn").addEventListener("click", () => {
      const error = $("managerError");
      error.textContent = "";
      if (selectedManagerTeam === null) { error.textContent = "Choose a club to manage."; return; }
      const user = loadUser();
      if (!user || !user.career || user.career.mode !== "retired") { go("dashboard"); return; }
      const c = user.career;
      const team = D.teams[selectedManagerTeam];
      c.playerClub = c.playerClub || c.team;
      c.team = team.name;
      c.teamIndex = selectedManagerTeam;
      c.mode = "manager";
      c.manager = { team: team.name, teamIndex: selectedManagerTeam, squad: createSquad(), started: toISO(new Date()) };
      c.managerStats = { games: 0, wins: 0, draws: 0, losses: 0, goalsFor: 0, goalsAgainst: 0, trophies: 0 };
      if (!c.kit.designed) c.kit = defaultKit(c);
      c.fixtures = [];
      c.blockIndex = 0;
      c.cycleStep = 0;
      c.kitRelease = 0;
      c.ownedEventKits = [];
      c.nextDate = toISO(new Date());
      refreshSchedule(c);
      saveCareer(c);
      toast("You are the new manager of " + team.name + ".");
      go("dashboard");
    });
  }

  /* ---------------- club shop ---------------- */

  function spend(c, amount) {
    if (c.money < amount) return false;
    c.money -= amount;
    c.moneySpent = (Number(c.moneySpent) || 0) + amount;
    return true;
  }

  function paintCoachPreview(colors) {
    const fig = $("coachFigure");
    if (!fig) return;
    fig.style.setProperty("--jacket", colors.jacket);
    fig.style.setProperty("--shirt", colors.shirt);
    fig.style.setProperty("--trousers", colors.trousers);
  }

  function paintKitPreview(kit, number) {
    const shirt = $("kitShirt");
    if (!shirt) return;
    shirt.style.setProperty("--kit", kit.primary);
    shirt.style.setProperty("--trim", kit.secondary);
    shirt.style.setProperty("--shorts", kit.shorts);
    const num = $("kitNumber");
    if (num) {
      num.textContent = number || 9;
      num.style.color = readableOn(kit.primary);
    }
  }

  function outfitCard(outfit, c) {
    const owned = c.ownedOutfits.includes(outfit.id);
    const equipped = c.outfitId === outfit.id;
    let action = "BUY · " + fmtMoney(outfit.price);
    if (equipped) action = "WEARING";
    else if (owned) action = "WEAR";
    return (
      `<article class="shop-item${equipped ? " equipped" : ""}">` +
      `<div class="outfit-swatch" style="--jacket:${outfit.jacket};--shirt:${outfit.shirt};--trousers:${outfit.trousers}"><i></i><b></b><span></span></div>` +
      `<div class="shop-item-copy"><b>${escapeHtml(outfit.name)}</b><small>${owned ? "Owned" : fmtMoney(outfit.price)}</small></div>` +
      `<button class="btn ${equipped ? "btn-quiet" : "btn-secondary"} btn-small" type="button" data-outfit="${outfit.id}"${equipped ? " disabled" : ""}>${action}</button>` +
      `</article>`
    );
  }

  function stadiumThumb(s) {
    return (
      `<div class="stadium-thumb" aria-hidden="true">` +
      `<img class="stadium-preview" src="assets/img/stadiums/${s.id}.svg" alt="" loading="lazy" width="480" height="300">` +
      `<span class="stadium-capacity-tag">${s.capacity}</span>` +
      `<span class="stadium-preview-tag">${escapeHtml(s.shape)}</span>` +
      `</div>`
    );
  }

  function stadiumCard(s, c) {
    const owned = c.ownedStadiums.includes(s.id);
    const equipped = c.stadiumId === s.id;
    let action = "BUY · " + fmtMoney(s.price);
    if (equipped) action = "CURRENT GROUND";
    else if (owned) action = "PLAY HERE";
    return (
      `<article class="stadium-card${equipped ? " equipped" : ""}">` +
      stadiumThumb(s) +
      `<div class="stadium-card-body"><div class="stadium-meta"><span>${s.time}</span><span>${s.crowd}</span><span>${s.capacity}</span></div>` +
      `<h4>${escapeHtml(s.name)}</h4><p>${escapeHtml(s.blurb)}</p>` +
      `<div class="stadium-buy"><small>${s.tier}</small>` +
      `<button class="btn ${equipped ? "btn-quiet" : owned ? "btn-secondary" : "btn-primary"} btn-small" type="button" data-stadium="${s.id}"${equipped ? " disabled" : ""}>${action}</button></div></div>` +
      `</article>`
    );
  }

  function jerseyCard(event, c) {
    const kit = eventKitForRelease(event.release);
    const owned = ownsEventKit(c, event.release);
    const isCurrent = Boolean(event.current);
    let action = "UPCOMING RELEASE";
    let cls = "btn-secondary";
    if (isCurrent && owned) { action = "OWNED"; cls = "btn-quiet"; }
    else if (isCurrent) { action = "BUY · " + fmtMoney(kit.price); cls = "btn-primary"; }
    return (
      `<article class="jersey-card${owned ? " owned" : ""}${isCurrent ? " current" : ""}" style="--jersey:${kit.primary};--jersey-trim:${kit.secondary};--jersey-shorts:${kit.shorts};--jersey-accent:${kit.accent}">` +
      `<div class="jersey-mini" aria-hidden="true"><i></i><span>${owned ? "✓" : isCurrent ? "£5K" : "SOON"}</span></div>` +
      `<div class="jersey-copy"><small>${escapeHtml(event.comp)}${isCurrent ? " · CURRENT" : ""}</small><b>${escapeHtml(kit.name)}</b><p>${escapeHtml(kit.blurb)}</p></div>` +
      `<button class="btn ${cls} btn-small" type="button" data-jersey-release="${event.release}"${!isCurrent || owned ? " disabled" : ""}>${action}</button>` +
      `</article>`
    );
  }

  function renderLocker() {
    const user = loadUser();
    if (!user || !user.career) { go("setup"); return; }
    const c = user.career;

    const honours = c.trophies.slice().sort((a, b) => (a.place - b.place) || (b.year - a.year));
    const trophies = honours.filter((t) => Number(t.place) === 1).length;
    const medals = honours.length - trophies;
    const outfits = c.ownedOutfits.map(getOutfit).filter(Boolean);
    const eventKits = c.ownedEventKits.map((release) => eventKitForRelease(release)).filter(Boolean);
    const stadiums = c.ownedStadiums.map(getStadium).filter(Boolean);
    const itemCount = outfits.length + eventKits.length + stadiums.length + (c.kit.designed ? 1 : 0);

    $("lockerBalance").textContent = fmtMoney(c.money);
    $("lockerMeta").textContent = c.team + " · " + (c.mode === "manager" ? "Manager" : "Player") + " · " + fmtMoney(c.moneyEarned) + " earned";
    $("lockerTrophyCount").textContent = trophies;
    $("lockerMedalCount").textContent = medals;
    $("lockerItemCount").textContent = itemCount;
    $("lockerHonoursTag").textContent = honours.length + (honours.length === 1 ? " honour" : " honours");
    $("lockerHonours").innerHTML = honours.length
      ? honours.map((t) => honourMarkup(t)).join("")
      : '<p class="muted-text">Nothing in the cabinet yet. Win a tournament or finish in the top three of a Basel competition.</p>';

    $("lockerWardrobeTag").textContent = outfits.length + (outfits.length === 1 ? " item" : " items");
    $("lockerWardrobe").innerHTML = outfits.length
      ? outfits.map((o) => {
          const wearing = c.outfitId === o.id;
          return `<div class="locker-item">` +
            `<div class="outfit-swatch" style="--jacket:${o.jacket};--shirt:${o.shirt};--trousers:${o.trousers}"><i></i><b></b><span></span></div>` +
            `<div><b>${escapeHtml(o.name)}</b><small>${o.price ? fmtMoney(o.price) + " · bought" : "Included with your contract"}</small></div>` +
            `<span class="tag">${wearing ? "WEARING" : "OWNED"}</span></div>`;
        }).join("")
      : '<p class="muted-text">No outfits saved yet.</p>';

    $("lockerKitsTag").textContent = (eventKits.length + stadiums.length + 1) + " items";
    const kitRows = [];
    kitRows.push(`<div class="locker-item">` +
      `<span class="jersey-mini" style="--jersey:${c.kit.primary};--jersey-trim:${c.kit.secondary}"><i></i></span>` +
      `<div><b>${escapeHtml(c.team)} team kit</b><small>${c.kit.designed ? "Custom design" : "Club colours"}</small></div>` +
      `<span class="tag">${c.kit.designed ? "DESIGNED" : "DEFAULT"}</span></div>`);
    eventKits.forEach((kit) => {
      kitRows.push(`<div class="locker-item">` +
        `<span class="jersey-mini" style="--jersey:${kit.primary};--jersey-trim:${kit.secondary}"><i></i></span>` +
        `<div><b>${escapeHtml(kit.name)}</b><small>${fmtMoney(kit.price)} · tournament jersey</small></div>` +
        `<span class="tag">OWNED</span></div>`);
    });
    stadiums.forEach((s) => {
      kitRows.push(`<div class="locker-item">` +
        `<img class="locker-thumb" src="assets/img/stadiums/${s.id}.svg" alt="" loading="lazy">` +
        `<div><b>${escapeHtml(s.name)}</b><small>${s.time} · ${s.capacity}${c.stadiumId === s.id ? " · current home" : ""}</small></div>` +
        `<span class="tag">${c.stadiumId === s.id ? "HOME" : "OWNED"}</span></div>`);
    });
    $("lockerKits").innerHTML = kitRows.join("");
  }

  function renderShop() {
    const user = loadUser();
    if (!user || !user.career) { go("setup"); return; }
    const c = user.career;
    const stadium = getStadium(c.stadiumId);
    $("shopBalance").textContent = fmtMoney(c.money);
    $("shopEarned").textContent = fmtMoney(c.moneyEarned);
    $("shopSpent").textContent = fmtMoney(c.moneySpent);
    $("outfitTag").textContent = getOutfit(c.outfitId).name;
    $("outfitCaption").textContent = getOutfit(c.outfitId).name;
    $("outfitJacket").value = c.outfit.jacket;
    $("outfitShirt").value = c.outfit.shirt;
    $("outfitTrousers").value = c.outfit.trousers;
    $("outfitGrid").innerHTML = D.outfits.map((o) => outfitCard(o, c)).join("");
    $("jerseyGrid").innerHTML = upcomingKitEvents(c).map((event) => jerseyCard(event, c)).join("");
    $("jerseyTag").textContent = c.ownedEventKits.length + " kit" + (c.ownedEventKits.length === 1 ? "" : "s") + " owned";
    $("stadiumTag").textContent = stadium.name;
    $("stadiumGrid").innerHTML = D.stadiums.map((st) => stadiumCard(st, c)).join("");
    $("kitPrimary").value = c.kit.primary;
    $("kitSecondary").value = c.kit.secondary;
    $("kitShorts").value = c.kit.shorts;
    $("kitTag").textContent = c.kit.designed ? "Custom kit" : "Club colours";
    $("kitStatus").textContent = c.kit.designed
      ? "Design unlocked — change the colours any time for free."
      : "One-time design purchase: " + fmtMoney(D.designCosts.kit) + ".";
    $("saveKitBtn").textContent = c.kit.designed
      ? "SAVE KIT COLOURS · FREE"
      : "DESIGN TEAM KIT · " + fmtMoney(D.designCosts.kit);
    paintCoachPreview(c.outfit);
    paintKitPreview(c.kit, c.shirt);
    showShopTab(activeShopTab);
  }

  function showShopTab(tab) {
    activeShopTab = ["wardrobe", "kit", "jerseys", "stadiums"].includes(tab) ? tab : "wardrobe";
    $$(".shop-tab").forEach((btn) => {
      const on = btn.dataset.shopTab === activeShopTab;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    });
    $("shopTabWardrobe").classList.toggle("hidden", activeShopTab !== "wardrobe");
    $("shopTabKit").classList.toggle("hidden", activeShopTab !== "kit");
    $("shopTabJerseys").classList.toggle("hidden", activeShopTab !== "jerseys");
    $("shopTabStadiums").classList.toggle("hidden", activeShopTab !== "stadiums");
  }

  function buyOrWearOutfit(id) {
    const user = loadUser();
    if (!user || !user.career) return;
    const c = user.career;
    const outfit = getOutfit(id);
    if (c.ownedOutfits.includes(id)) {
      c.outfitId = id;
      c.outfit = { jacket: outfit.jacket, shirt: outfit.shirt, trousers: outfit.trousers };
      saveCareer(c);
      renderShop();
      toast("Now wearing the " + outfit.name + ".");
      return;
    }
    if (!spend(c, outfit.price)) {
      toast("Not enough funds. The " + outfit.name + " costs " + fmtMoney(outfit.price) + ".");
      return;
    }
    c.ownedOutfits.push(id);
    c.outfitId = id;
    c.outfit = { jacket: outfit.jacket, shirt: outfit.shirt, trousers: outfit.trousers };
    saveCareer(c);
    renderShop();
    toast("Bought the " + outfit.name + " for " + fmtMoney(outfit.price) + ".");
  }

  function saveOutfitDesign() {
    const user = loadUser();
    if (!user || !user.career) return;
    const c = user.career;
    const cost = D.designCosts.outfit;
    if (!spend(c, cost)) { toast("Not enough funds. A custom outfit design costs " + fmtMoney(cost) + "."); return; }
    c.outfit = {
      jacket: $("outfitJacket").value,
      shirt: $("outfitShirt").value,
      trousers: $("outfitTrousers").value
    };
    saveCareer(c);
    renderShop();
    toast("Outfit design saved. −" + fmtMoney(cost) + ".");
  }

  function saveKitDesign() {
    const user = loadUser();
    if (!user || !user.career) return;
    const c = user.career;
    const cost = c.kit.designed ? 0 : D.designCosts.kit;
    if (!spend(c, cost)) { toast("Not enough funds. The team kit design costs " + fmtMoney(cost) + "."); return; }
    c.kit = {
      primary: $("kitPrimary").value,
      secondary: $("kitSecondary").value,
      shorts: $("kitShorts").value,
      designed: true
    };
    saveCareer(c);
    renderShop();
    toast(cost ? "Team kit designed. −" + fmtMoney(cost) + "." : "Team kit colours updated.");
  }

  function buyOrEquipStadium(id) {
    const user = loadUser();
    if (!user || !user.career) return;
    const c = user.career;
    const stadium = getStadium(id);
    if (c.ownedStadiums.includes(id)) {
      c.stadiumId = id;
      saveCareer(c);
      renderShop();
      toast("Home ground set to " + stadium.name + ".");
      return;
    }
    if (!spend(c, stadium.price)) {
      toast("Not enough funds. " + stadium.name + " costs " + fmtMoney(stadium.price) + ".");
      return;
    }
    c.ownedStadiums.push(id);
    c.stadiumId = id;
    saveCareer(c);
    renderShop();
    toast("Bought " + stadium.name + " for " + fmtMoney(stadium.price) + ".");
  }

  function buyEventKit(release) {
    const user = loadUser();
    if (!user || !user.career) return false;
    const c = user.career;
    const kit = eventKitForRelease(release);
    if (!kit) return false;
    if (ownsEventKit(c, release)) return true;
    if (!spend(c, kit.price)) {
      toast("Not enough funds. The " + kit.name + " costs " + fmtMoney(kit.price) + ". Referee two matches or play friendlies to earn the difference.");
      return false;
    }
    c.ownedEventKits.push(Number(release));
    saveCareer(c);
    if (!$("view-shop").classList.contains("hidden")) renderShop();
    toast("Bought the " + kit.name + " for " + fmtMoney(kit.price) + ".");
    return true;
  }

  function wireShop() {
    $("shopBackBtn").addEventListener("click", () => go("dashboard"));
    $$(".shop-tab").forEach((btn) => btn.addEventListener("click", () => showShopTab(btn.dataset.shopTab)));
    $("outfitGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-outfit]");
      if (btn) buyOrWearOutfit(btn.dataset.outfit);
    });
    $("stadiumGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-stadium]");
      if (btn) buyOrEquipStadium(btn.dataset.stadium);
    });
    $("jerseyGrid").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jersey-release]");
      if (btn && !btn.disabled) buyEventKit(Number(btn.dataset.jerseyRelease));
    });
    $("saveOutfitBtn").addEventListener("click", saveOutfitDesign);
    $("saveKitBtn").addEventListener("click", saveKitDesign);
    ["outfitJacket", "outfitShirt", "outfitTrousers"].forEach((id) => {
      $(id).addEventListener("input", () => {
        paintCoachPreview({
          jacket: $("outfitJacket").value,
          shirt: $("outfitShirt").value,
          trousers: $("outfitTrousers").value
        });
      });
    });
    ["kitPrimary", "kitSecondary", "kitShorts"].forEach((id) => {
      $(id).addEventListener("input", () => {
        paintKitPreview(
          { primary: $("kitPrimary").value, secondary: $("kitSecondary").value, shorts: $("kitShorts").value },
          $("kitNumber").textContent
        );
      });
    });
  }

  /* ---------------- 11-a-side live match engine ---------------- */

  const PITCH_W = 68;
  const PITCH_L = 105;
  const GOAL_W = 7.32;
  const GOAL_H = 2.44;
  const MATCH_SECONDS = 5400;
  const MATCH_SPEED = 30;

  let match = null;
  let cupNews = null;
  let match3d = null;
  let matchLoop = null;
  let lastFrame = 0;

  const keys = Object.create(null);
  const stick = { x: 0, z: 0, active: false };
  let actionLock = 0;
  let hudTimer = 0;

  function resetMatchState() {
    match = null;
    gameActive = false;
    keysBackup();
    if (matchLoop) { cancelAnimationFrame(matchLoop); matchLoop = null; }
    if ($("pauseOverlay")) $("pauseOverlay").classList.add("hidden");
    if ($("subPanel")) $("subPanel").classList.add("hidden");
    if ($("goalBanner")) $("goalBanner").classList.remove("show");
    if ($("goalCelebration")) $("goalCelebration").classList.add("hidden");
    if ($("penaltyOverlay")) $("penaltyOverlay").classList.add("hidden");
    clearPenaltyTimers();
    penaltyState = null;
  }

  function keysBackup() {
    Object.keys(keys).forEach((k) => { keys[k] = false; });
    stick.x = 0; stick.z = 0; stick.active = false;
    if ($("stickKnob")) {
      $("stickKnob").style.removeProperty("transform");
      $("stickKnob").style.setProperty("--joy-x", "0px");
      $("stickKnob").style.setProperty("--joy-y", "0px");
    }
  }

  function crowdTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 64;
    const g = c.getContext("2d");
    g.fillStyle = "#0b1d13"; g.fillRect(0, 0, 256, 64);
    const palette = ["#f4f8ff", "#facc15", "#16a34a", "#ef4444", "#7dd3fc", "#f59e0b", "#e5e7eb", "#d94a5a", "#a855f7"];
    for (let y = 0; y < 64; y += 4) {
      for (let x = 0; x < 256; x += 3) {
        if (Math.random() < 0.82) {
          g.fillStyle = palette[(Math.random() * palette.length) | 0];
          g.globalAlpha = 0.45 + Math.random() * 0.55;
          g.fillRect(x + Math.random() * 2, y + Math.random() * 2, 2, 2);
        }
      }
    }
    g.globalAlpha = 1;
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 1);
    return tex;
  }

  function pitchTexture(night) {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 768;
    const g = c.getContext("2d");
    const bands = 14;
    for (let i = 0; i < bands; i++) {
      g.fillStyle = i % 2 ? (night ? "#15592f" : "#1d7a3f") : (night ? "#124c29" : "#196a37");
      g.fillRect(0, (i * c.height) / bands, c.width, c.height / bands + 1);
    }
    g.strokeStyle = "rgba(240,255,245,0.82)";
    g.lineWidth = 3;
    const m = 22;
    g.strokeRect(m, m, c.width - m * 2, c.height - m * 2);
    g.beginPath(); g.moveTo(m, c.height / 2); g.lineTo(c.width - m, c.height / 2); g.stroke();
    g.beginPath(); g.arc(c.width / 2, c.height / 2, 66, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(c.width / 2, c.height / 2, 5, 0, Math.PI * 2); g.fillStyle = "#f4f8ff"; g.fill();
    const boxW = 210, boxH = 100;
    g.strokeRect((c.width - boxW) / 2, m, boxW, boxH);
    g.strokeRect((c.width - boxW) / 2, c.height - m - boxH, boxW, boxH);
    const sixW = 96, sixH = 40;
    g.strokeRect((c.width - sixW) / 2, m, sixW, sixH);
    g.strokeRect((c.width - sixW) / 2, c.height - m - sixH, sixW, sixH);
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function buildStadium(scene, stadium, night) {
    const group = new THREE.Group();
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W, PITCH_L),
      new THREE.MeshStandardMaterial({ map: pitchTexture(night), roughness: 0.93 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.receiveShadow = true;
    group.add(grass);

    const surround = new THREE.Mesh(
      new THREE.PlaneGeometry(PITCH_W + 26, PITCH_L + 26),
      new THREE.MeshStandardMaterial({ color: night ? "#0a2a18" : "#12502b", roughness: 1 })
    );
    surround.rotation.x = -Math.PI / 2;
    surround.position.y = -0.03;
    group.add(surround);

    const crowd = crowdTexture();
    const standMat = new THREE.MeshStandardMaterial({ color: night ? "#12261a" : "#24402c", roughness: 0.9 });
    const crowdMat = new THREE.MeshStandardMaterial({ map: crowd, roughness: 0.85, emissive: night ? "#0b1d13" : "#000000", emissiveIntensity: 0.5 });
    const roofMat = new THREE.MeshStandardMaterial({ color: "#0d1f16", roughness: 0.8 });
    // Every ground gets its own silhouette: a small open ground, a two-stand
    // park, a steep four-sided bowl, a diagonal arena and a two-tier oval.
    const id = stadium.id;
    let tiers;
    if (id === "community") {
      tiers = [
        { x: 0, z: 62, w: PITCH_W + 20, h: 8, d: 10, ry: Math.PI },
        { x: -47, z: 0, w: PITCH_L, h: 5, d: 8, ry: Math.PI / 2, noRoof: true }
      ];
    } else if (id === "riverside") {
      tiers = [
        { x: 0, z: 63, w: PITCH_W + 20, h: 11, d: 11, ry: Math.PI },
        { x: -46, z: 0, w: PITCH_L + 8, h: 9, d: 10, ry: Math.PI / 2 },
        { x: 46, z: 0, w: PITCH_L + 8, h: 9, d: 10, ry: -Math.PI / 2 }
      ];
    } else if (id === "harbor") {
      tiers = [
        { x: -34, z: -48, w: 34, h: 17, d: 13, ry: Math.PI / 4 },
        { x: 34, z: -48, w: 34, h: 17, d: 13, ry: -Math.PI / 4 },
        { x: -34, z: 48, w: 34, h: 17, d: 13, ry: Math.PI * 0.75 },
        { x: 34, z: 48, w: 34, h: 17, d: 13, ry: -Math.PI * 0.75 },
        { x: 0, z: 66, w: PITCH_W + 24, h: 21, d: 12, ry: Math.PI },
        { x: 0, z: 66, w: PITCH_W + 18, h: 10, d: 9, ry: Math.PI, baseY: 21 }
      ];
    } else if (id === "sunset") {
      tiers = [
        { x: 0, z: 66, w: PITCH_W + 30, h: 20, d: 15, ry: Math.PI },
        { x: 0, z: 66, w: PITCH_W + 22, h: 12, d: 12, ry: Math.PI, baseY: 20 },
        { x: -52, z: 0, w: PITCH_L + 26, h: 18, d: 15, ry: Math.PI / 2 },
        { x: -52, z: 0, w: PITCH_L + 18, h: 11, d: 12, ry: Math.PI / 2, baseY: 18 },
        { x: 52, z: 0, w: PITCH_L + 26, h: 18, d: 15, ry: -Math.PI / 2 },
        { x: 52, z: 0, w: PITCH_L + 18, h: 11, d: 12, ry: -Math.PI / 2, baseY: 18 }
      ];
    } else {
      tiers = [
        { x: 0, z: 62, w: PITCH_W + 24, h: 18, d: 13, ry: Math.PI },
        { x: 0, z: 62, w: PITCH_W + 16, h: 9, d: 10, ry: Math.PI, baseY: 18 },
        { x: -47, z: 0, w: PITCH_L + 18, h: 16, d: 13, ry: Math.PI / 2 },
        { x: -47, z: 0, w: PITCH_L + 12, h: 8, d: 10, ry: Math.PI / 2, baseY: 16 },
        { x: 47, z: 0, w: PITCH_L + 18, h: 16, d: 13, ry: -Math.PI / 2 },
        { x: 47, z: 0, w: PITCH_L + 12, h: 8, d: 10, ry: -Math.PI / 2, baseY: 16 }
      ];
    }
    tiers.forEach((t) => {
      const baseY = t.baseY || 0;
      const base = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), standMat);
      base.position.set(t.x, baseY + t.h / 2, t.z);
      base.rotation.y = t.ry;
      base.receiveShadow = true;
      group.add(base);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(t.w * 0.94, t.h * 0.62), crowdMat);
      face.position.set(t.x, baseY + t.h * 0.66, t.z + (t.z < 0 ? t.d / 2 + 0.06 : t.z > 0 ? -t.d / 2 - 0.06 : 0));
      face.rotation.y = t.ry === 0 ? 0 : t.ry === Math.PI ? Math.PI : t.ry > 0 ? Math.PI / 2 : -Math.PI / 2;
      if (t.x < 0) face.position.x = t.x + t.d / 2 + 0.06;
      if (t.x > 0) face.position.x = t.x - t.d / 2 - 0.06;
      group.add(face);
      if (!t.noRoof) {
        const roof = new THREE.Mesh(new THREE.BoxGeometry(t.w + 3, 0.8, t.d + 4), roofMat);
        roof.position.set(t.x, baseY + t.h + 0.4, t.z);
        roof.rotation.y = t.ry;
        group.add(roof);
      }
    });

    // The player's goal end stays open: low crowd instead of a tall stand wall.
    const homeEndCrowd = new THREE.Mesh(new THREE.PlaneGeometry(PITCH_W + 22, 5.2), crowdMat);
    homeEndCrowd.position.set(0, 2.6, -58.4);
    homeEndCrowd.rotation.y = Math.PI;
    group.add(homeEndCrowd);
    const homeEndBarrier = new THREE.Mesh(new THREE.BoxGeometry(PITCH_W + 22, 0.8, 3), standMat);
    homeEndBarrier.position.set(0, 0.4, -59.9);
    homeEndBarrier.receiveShadow = true;
    group.add(homeEndBarrier);

    for (let i = 0; i < 4; i++) {
      const sx = i < 2 ? -1 : 1;
      const sz = i % 2 === 0 ? -1 : 1;
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 30, 8), new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.5, metalness: 0.6 }));
      mast.position.set(sx * 38, 15, sz * 58);
      group.add(mast);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 1), new THREE.MeshStandardMaterial({ color: "#eafff0", emissive: night ? "#fff8cc" : "#d9ffe4", emissiveIntensity: night ? 1.8 : 0.4 }));
      lamp.position.set(sx * 38, 30, sz * 58);
      group.add(lamp);
      if (night) {
        const light = new THREE.PointLight("#fff3c4", 0.7, 160, 2);
        light.position.set(sx * 30, 32, sz * 46);
        group.add(light);
      }
    }

    const goalMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35, metalness: 0.2 });
    [-1, 1].forEach((side) => {
      const z = side * PITCH_L / 2;
      [-1, 1].forEach((sx) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, GOAL_H, 10), goalMat);
        post.position.set(sx * GOAL_W / 2, GOAL_H / 2, z);
        group.add(post);
      });
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, GOAL_W, 10), goalMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, GOAL_H, z);
      group.add(bar);
      const netMat = new THREE.LineBasicMaterial({ color: "#eafff0", transparent: true, opacity: 0.28 });
      const pts = [];
      for (let x = -GOAL_W / 2; x <= GOAL_W / 2; x += GOAL_W / 8) {
        pts.push(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, GOAL_H, z));
      }
      for (let y = 0; y <= GOAL_H; y += GOAL_H / 6) {
        pts.push(new THREE.Vector3(-GOAL_W / 2, y, z), new THREE.Vector3(GOAL_W / 2, y, z));
      }
      group.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), netMat));
    });
    scene.add(group);
    return group;
  }

  function makePlayer(color, trim, skin, keeper) {
    const g = new THREE.Group();
    const shirtMat = new THREE.MeshStandardMaterial({ color, roughness: 0.72 });
    const trimMat = new THREE.MeshStandardMaterial({ color: trim, roughness: 0.65 });
    const shortMat = new THREE.MeshStandardMaterial({ color: keeper ? trim : color, roughness: 0.8 });
    const legs = new THREE.MeshStandardMaterial({ color: keeper ? "#1f2937" : "#f1f5f9", roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.75 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.78, 0.34), shirtMat);
    torso.position.y = 1.16;
    torso.castShadow = true;
    g.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), skinMat);
    head.position.y = 1.73;
    head.castShadow = true;
    g.add(head);
    const shorts = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.36), shortMat);
    shorts.position.y = 0.69;
    g.add(shorts);
    [-0.15, 0.15].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.58, 0.22), legs);
      leg.position.set(x, 0.29, 0);
      leg.castShadow = true;
      g.add(leg);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.34), new THREE.MeshStandardMaterial({ color: "#101418", roughness: 0.5 }));
      boot.position.set(x, 0.06, 0.06);
      g.add(boot);
    });
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.18), trimMat);
      arm.position.set(s * 0.4, 1.18, 0);
      arm.rotation.z = s * 0.12;
      g.add(arm);
    });
    const number = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ color: trim, transparent: true, opacity: 0 }));
    number.position.set(0, 1.2, -0.18);
    g.add(number);
    // Taller, leaner figures like the original ProKick players.
    g.scale.set(1.04, 1.16, 1.04);
    return g;
  }

  function buildPlayers(scene, colors) {
    const formation = [
      { role: "GK", x: 0, z: -47 },
      { role: "RB", x: -25, z: -31 }, { role: "CB", x: -9, z: -33 },
      { role: "CB", x: 9, z: -33 }, { role: "LB", x: 25, z: -31 },
      { role: "RM", x: -22, z: -12 }, { role: "CM", x: -7, z: -14 },
      { role: "CM", x: 7, z: -14 }, { role: "LM", x: 22, z: -12 },
      { role: "ST", x: -10, z: 8 }, { role: "ST", x: 10, z: 8 }
    ];
    const skins = ["#f1c27d", "#d99a6c", "#8d5524", "#5c3317", "#e0ac69"];
    const made = [];
    const addSide = (team, mirror) => {
      formation.forEach((slot, i) => {
        const keeper = slot.role === "GK";
        const shirt = keeper ? colors[team + "GK"] : team === "home" ? colors.home : colors.away;
        const trim = team === "home" ? colors.homeTrim : colors.awayTrim;
        const mesh = makePlayer(shirt, trim, skins[(i + (team === "away" ? 3 : 0)) % skins.length], keeper);
        const home = { x: mirror ? -slot.x : slot.x, z: mirror ? -slot.z : slot.z };
        mesh.position.set(home.x, 0, home.z);
        mesh.rotation.y = team === "home" ? 0 : Math.PI;
        scene.add(mesh);
        made.push({
          id: team + "-" + i,
          team,
          role: slot.role,
          home,
          mesh,
          speed: keeper ? (team === "home" ? 5.4 : 5.2) : 7.1 + (i % 3) * 0.25
        });
      });
    };
    addSide("home", false);
    addSide("away", true);
    return made;
  }

  function ensureMatch3D() {
    if (match3d) return match3d;
    const canvas = $("matchCanvas");
    if (!canvas || !window.THREE) return null;
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog("#0a1b12", 70, 190);
    const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 320);
    camera.position.set(10.5, 19.2, -64);
    camera.lookAt(0, 1.2, 12);
    const hemi = new THREE.HemisphereLight("#d8fff0", "#0b2a18", 1.35);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight("#fff7d6", 1.55);
    sun.position.set(-26, 48, -34);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -50;
    sun.shadow.camera.right = 50;
    sun.shadow.camera.top = 70;
    sun.shadow.camera.bottom = -70;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 140;
    scene.add(sun);
    const ambient = new THREE.AmbientLight("#b9ffd8", 0.28);
    scene.add(ambient);

    const ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 18, 14),
      new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.38, metalness: 0.05 })
    );
    ballMesh.castShadow = true;
    scene.add(ballMesh);
    const ballGlow = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.58, 24),
      new THREE.MeshBasicMaterial({ color: "#facc15", transparent: true, opacity: 0.25, side: THREE.DoubleSide })
    );
    ballGlow.rotation.x = -Math.PI / 2;
    ballGlow.position.y = 0.02;
    scene.add(ballGlow);

    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.72, 0.95, 28),
      new THREE.MeshBasicMaterial({ color: "#facc15", transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 0.03;
    scene.add(marker);

    match3d = { renderer, scene, camera, sun, hemi, stadiumGroup: null, ballMesh, ballGlow, marker, squad: [], stadiumId: null, night: null };
    resizeMatch3D();
    return match3d;
  }

  function resizeMatch3D() {
    if (!match3d) return;
    const canvas = $("matchCanvas");
    if (!canvas) return;
    const w = Math.max(320, canvas.clientWidth || 960);
    const h = Math.max(240, canvas.clientHeight || 520);
    match3d.renderer.setSize(w, h, false);
    match3d.camera.aspect = w / h;
    match3d.camera.updateProjectionMatrix();
  }

  function buildMatchWorld(stadium, colors) {
    const m = ensureMatch3D();
    if (!m) return null;
    if (m.stadiumGroup) {
      m.scene.remove(m.stadiumGroup);
      m.stadiumGroup.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) {
          if (Array.isArray(o.material)) o.material.forEach((mat) => mat.dispose());
          else o.material.dispose();
        }
      });
    }
    m.squad.forEach((p) => m.scene.remove(p.mesh));
    m.squad = [];
    const night = stadium.time === "Night";
    m.night = night;
    m.scene.background = new THREE.Color(night ? "#061510" : "#103a24");
    m.scene.fog = new THREE.Fog(night ? "#061510" : "#0d2e1d", 75, 200);
    m.hemi.intensity = night ? 0.85 : 1.45;
    m.sun.intensity = night ? 0.6 : 1.6;
    m.stadiumGroup = buildStadium(m.scene, stadium, night);
    m.squad = buildPlayers(m.scene, colors);
    return m;
  }

  function squadOf(team) {
    return match3d.squad.filter((p) => p.team === team);
  }

  function nearestToBall(team, excludeGK) {
    let best = null, bestD = Infinity;
    const ball = match.ballPos;
    match3d.squad.forEach((p) => {
      if (p.team !== team) return;
      if (excludeGK && p.role === "GK") return;
      const dx = p.home.x - ball.x, dz = p.home.z - ball.z;
      const d = (p.mesh.position.x - ball.x) ** 2 + (p.mesh.position.z - ball.z) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    });
    return best;
  }

  function homeSlotProgress() {
    return match.home ? 1 : -1;
  }

  function approachGoalSign(team) {
    return team === "home" ? 1 : -1;
  }

  function moveToward(p, tx, tz, dt, speedMul) {
    const dx = tx - p.mesh.position.x;
    const dz = tz - p.mesh.position.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return;
    const speed = p.speed * (speedMul || 1);
    const step = Math.min(d, speed * dt);
    p.mesh.position.x = clamp(p.mesh.position.x + (dx / d) * step, -PITCH_W / 2 + 1, PITCH_W / 2 - 1);
    p.mesh.position.z = clamp(p.mesh.position.z + (dz / d) * step, -PITCH_L / 2 + 1, PITCH_L / 2 - 1);
    p.mesh.rotation.y = Math.atan2(dx, dz);
  }

  function setPlayerHomePositions() {
    match3d.squad.forEach((p) => {
      p.mesh.position.set(p.home.x, 0, p.home.z);
      p.mesh.rotation.y = approachGoalSign(p.team) > 0 ? 0 : Math.PI;
    });
  }

  function setControlled(player) {
    if (!player) return;
    match.controlled = player;
    match3d.marker.visible = true;
  }

  function switchPlayer() {
    if (!match || !match3d) return;
    const candidates = match3d.squad.filter((p) => p.team === "home" && p !== match.controlled && p.role !== "GK");
    if (!candidates.length) return;
    let best = candidates[0], bestD = Infinity;
    candidates.forEach((p) => {
      const d = (p.mesh.position.x - match.ballPos.x) ** 2 + (p.mesh.position.z - match.ballPos.z) ** 2;
      if (d < bestD) { bestD = d; best = p; }
    });
    setControlled(best);
    say("You switch to " + (best.role === "ST" ? "your striker" : "your " + best.role) + ".");
  }

  function say(text) {
    const el = $("matchMessage");
    if (el) el.textContent = text;
  }

  function updateScoreHud() {
    $("homeScore").textContent = match.myGoals;
    $("awayScore").textContent = match.oppGoals;
    const total = Math.max(1, match.possession.home + match.possession.away);
    $("homePossessionBar").style.width = Math.round((match.possession.home / total) * 100) + "%";
    $("awayPossessionBar").style.width = Math.round((match.possession.away / total) * 100) + "%";
    $("matchStageLabel").textContent = match.stageLabel;
  }

  function updateClockHud(force) {
    if (!match) return;
    const now = performance.now();
    if (!force && now - hudTimer < 180) return;
    hudTimer = now;
    const total = Math.floor(match.clock);
    const mm = String(Math.floor(total / 60)).padStart(2, "0");
    const ss = String(total % 60).padStart(2, "0");
    $("matchClock").textContent = mm + ":" + ss;
    $("matchMinute").textContent = Math.min(90, Math.floor(total / 60) + 1) + "'";
    updateScoreHud();
  }

  function showGoalBanner(scorer) {
    const el = $("goalBanner");
    $("goalScorer").textContent = scorer;
    el.classList.add("show");
    clearTimeout(match.bannerTimer);
    match.bannerTimer = setTimeout(() => el.classList.remove("show"), 1800);
  }

  function hideCelebration() {
    const overlay = $("goalCelebration");
    if (overlay) overlay.classList.add("hidden");
    if (!match) return;
    clearTimeout(match.celebrationTimer);
    if (match.celebration) {
      match.celebration = false;
      match.restart = Math.max(match.restart, 1.8);
    }
  }

  function showCelebration() {
    if (!match) return;
    const overlay = $("goalCelebration");
    if (!overlay) return;
    const user = loadUser();
    const scorer = user && user.career ? user.career.player.name : "Your striker";
    const f = match.fixture;
    $("celebrationKicker").textContent = "PROKICK · " + matchModeKicker(f);
    $("celebrationScore").textContent = match.myGoals + " – " + match.oppGoals;
    $("celebrationScorer").textContent = scorer;
    $("celebrationText").textContent = match.home
      ? "The home end erupts. " + match.homeTeam + " lead the celebration at " + match.stadium + "."
      : "Silence in the away end. " + scorer + " silences the crowd at " + match.stadium + ".";
    match.celebration = true;
    overlay.classList.remove("hidden");
    clearTimeout(match.celebrationTimer);
    match.celebrationTimer = setTimeout(hideCelebration, 4200);
  }

  const PENALTY_DIRS = ["left", "center", "right"];
  let penaltyState = null;
  let penaltyTimers = [];

  function penaltyDelay(fn, ms) {
    penaltyTimers.push(setTimeout(fn, ms));
  }

  function clearPenaltyTimers() {
    penaltyTimers.forEach(clearTimeout);
    penaltyTimers = [];
  }

  function penaltyWinner() {
    const ps = penaltyState;
    if (!ps) return null;
    const pShots = ps.playerShots.length;
    const oShots = ps.opponentShots.length;
    if (pShots >= 5 && oShots >= 5) {
      // Sudden death: only decided once both teams have taken the same number.
      return pShots === oShots && ps.player !== ps.opponent ? (ps.player > ps.opponent ? "player" : "opponent") : null;
    }
    if (ps.player > ps.opponent + (5 - oShots)) return "player";
    if (ps.opponent > ps.player + (5 - pShots)) return "opponent";
    return null;
  }

  function updatePenaltyHud() {
    const ps = penaltyState;
    if (!ps || !match) return;
    $("penaltyRound").textContent = "ROUND " + ps.round + " · " + ps.player + " – " + ps.opponent;
    $("penHomeTag").textContent = match.homeTeam;
    $("penAwayTag").textContent = match.awayTeam;
    $("penHomePens").textContent = ps.player;
    $("penAwayPens").textContent = ps.opponent;
    $("penaltyDots").innerHTML = ps.attempts
      .map((a) => `<span class="pen-dot ${a.scored ? "scored" : "missed"}" title="${a.team === "player" ? match.homeTeam : match.awayTeam} ${a.scored ? "scored" : "missed"}">${a.scored ? "●" : "×"}</span>`)
      .join("");
    if (ps.phase === "finished") {
      $("penaltyHint").textContent = "SHOOTOUT OVER";
    } else if (ps.phase === "dive") {
      $("penaltyHint").textContent = "CLICK / TAP THE GOAL TO DIVE";
    } else {
      $("penaltyHint").textContent = "CLICK / TAP ANYWHERE IN THE GOAL TO AIM";
    }
  }

  function startPenaltyShootout() {
    if (!match || match.penaltyStarted) return;
    match.penaltyStarted = true;
    match.paused = true;
    gameActive = false;
    keysBackup();
    penaltyState = {
      round: 1,
      player: 0,
      opponent: 0,
      playerShots: [],
      opponentShots: [],
      attempts: [],
      turn: "player",
      phase: "aim",
      busy: false
    };
    $("penaltyGoal").classList.remove("kicking", "goal-scored");
    $("penaltyOverlay").classList.remove("hidden");
    updatePenaltyHud();
  }

  function runPenaltyKick(shotDir, diveDir, taker) {
    const ps = penaltyState;
    if (!ps || ps.busy) return;
    ps.busy = true;
    const scored = shotDir !== diveDir;
    const goal = $("penaltyGoal");
    const x = shotDir === "left" ? "24%" : shotDir === "right" ? "76%" : "50%";
    const keeperX = diveDir === "left" ? "-72px" : diveDir === "right" ? "72px" : "0px";
    goal.style.setProperty("--pen-x", x);
    goal.style.setProperty("--dive-x", keeperX);
    goal.style.setProperty("--dive-r", diveDir === "left" ? "-20deg" : diveDir === "right" ? "20deg" : "0deg");
    goal.classList.remove("goal-scored");
    goal.classList.add("kicking");
    if (scored) goal.classList.add("goal-scored");

    penaltyDelay(() => {
      if (!penaltyState) return;
      const team = taker === "player" ? "player" : "opponent";
      if (team === "player") { ps.playerShots.push(scored); if (scored) ps.player += 1; }
      else { ps.opponentShots.push(scored); if (scored) ps.opponent += 1; }
      ps.attempts.push({ team, scored });
      ps.busy = true;
      updatePenaltyHud();

      const winner = penaltyWinner();
      if (winner) {
        ps.phase = "finished";
        updatePenaltyHud();
        penaltyDelay(() => finishPenaltyShootout(winner), 1300);
        return;
      }

      penaltyDelay(() => {
        if (!penaltyState) return;
        goal.classList.remove("kicking", "goal-scored");
        ps.busy = false;
        if (ps.turn === "player") {
          ps.turn = "opponent";
          ps.phase = "dive";
        } else {
          ps.turn = "player";
          ps.phase = "aim";
          ps.round += 1;
        }
        updatePenaltyHud();
      }, 650);
    }, 850);
  }

  function takePenalty(zone) {
    const ps = penaltyState;
    if (!ps || ps.busy || ps.phase === "finished") return;
    if (ps.phase === "aim" && ps.turn === "player") {
      const keeper = PENALTY_DIRS[Math.floor(Math.random() * 3)];
      runPenaltyKick(zone, keeper, "player");
    } else if (ps.phase === "dive" && ps.turn === "opponent") {
      const shot = PENALTY_DIRS[Math.floor(Math.random() * 3)];
      runPenaltyKick(shot, zone, "opponent");
    }
  }

  function finishPenaltyShootout(winner) {
    if (!match || !penaltyState) return;
    const result = { player: penaltyState.player, opponent: penaltyState.opponent, winner };
    clearPenaltyTimers();
    $("penaltyOverlay").classList.add("hidden");
    $("penaltyGoal").classList.remove("kicking", "goal-scored");
    penaltyState = null;
    match.penaltyDone = true;
    match.penaltyResult = result;
    match.paused = false;
    finishMatch();
  }

  function controlledInput() {
    let x = 0, z = 0;
    if (keys.a || keys.arrowleft) x -= 1;
    if (keys.d || keys.arrowright) x += 1;
    if (keys.w || keys.arrowup) z += 1;
    if (keys.s || keys.arrowdown) z -= 1;
    x += stick.x;
    z += stick.z;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    return { x, z, moving: len > 0.08, sprint: Boolean(keys.shift) };
  }

  function userHasBall() {
    return Boolean(match && match.controlled && match.ball.owner === match.controlled);
  }

  function takeBall(p) {
    if (!match) return;
    match.ball.owner = p;
    match.ball.cooldown = 0.22;
    match.ball.passTo = null;
    match.possession[p.team] += 1;
    if (p.team === "home" && p !== match.controlled) setControlled(p);
  }

  function nearestTeammate(p) {
    let best = null, bestScore = -Infinity;
    const attack = approachGoalSign(p.team);
    match3d.squad.forEach((t) => {
      if (t === p || t.team !== p.team || t.role === "GK") return;
      const dx = t.mesh.position.x - p.mesh.position.x;
      const dz = t.mesh.position.z - p.mesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d > 34 || d < 2.5) return;
      const forward = dz * attack;
      const score = forward - d * 0.72 + Math.random() * 2;
      if (score > bestScore) { bestScore = score; best = t; }
    });
    return best;
  }

  function performShoot(chip) {
    if (!match || match.finished || match.paused) return;
    const p = match.controlled;
    if (!p) return;
    if (match.ball.owner !== p) {
      if (match.ball.owner) { say("You need the ball to shoot. Press Q to switch to the player on it."); return; }
      if (Math.hypot(match.ballPos.x - p.mesh.position.x, match.ballPos.z - p.mesh.position.z) > 1.9) { say("Get closer to the ball first."); return; }
    }
    match.ball.owner = null;
    match.ball.lastTouch = "home";
    match.stats.shots += 1;
    match.actions += 1;
    const attack = 1;
    const targetZ = PITCH_L / 2 + 1.4;
    const targetX = (Math.random() - 0.5) * (chip ? 5.4 : 8.4);
    const dx = targetX - match.ballPos.x;
    const dz = targetZ - match.ballPos.z;
    const d = Math.hypot(dx, dz) || 1;
    const power = chip ? 18.5 : 27 + Math.random() * 5;
    match.ballVel.set((dx / d) * power, chip ? 6.8 : 1.2 + Math.random() * 2.2, (dz / d) * power);
    match.ball.cooldown = 0.45;
    say(chip ? "You lift a chip towards the far corner…" : "You strike it towards goal!");
  }

  function performPass() {
    if (!match || match.finished || match.paused) return;
    const p = match.controlled;
    if (!p) return;
    if (match.ball.owner !== p) { say("You need the ball to pass."); return; }
    const target = nearestTeammate(p);
    if (!target) { performShoot(false); return; }
    match.ball.owner = null;
    match.ball.lastTouch = "home";
    match.stats.passes += 1;
    match.actions += 1;
    const dx = target.mesh.position.x - match.ballPos.x;
    const dz = target.mesh.position.z - match.ballPos.z;
    const d = Math.hypot(dx, dz) || 1;
    const power = clamp(d * 1.15, 12, 27);
    match.ballVel.set((dx / d) * power, 0.35, (dz / d) * power);
    match.ball.cooldown = 0.3;
    match.ball.passTo = target;
    say("Pass to " + (target.role === "ST" ? "the striker" : "your " + target.role) + ".");
  }

  function performTackle() {
    if (!match || match.finished || match.paused) return;
    const p = match.controlled;
    if (!p) return;
    const owner = match.ball.owner;
    const distOwner = owner ? Math.hypot(owner.mesh.position.x - p.mesh.position.x, owner.mesh.position.z - p.mesh.position.z) : Infinity;
    const distLoose = Math.hypot(match.ballPos.x - p.mesh.position.x, match.ballPos.z - p.mesh.position.z);
    match.actions += 1;
    if (owner && owner.team === "away" && distOwner < 2.7) {
      if (Math.random() < 0.58) {
        match.ball.owner = null;
        match.ballVel.set((Math.random() - 0.5) * 5, 2.2, 5 + Math.random() * 4);
        match.ball.cooldown = 0.18;
        match.stats.tackles += 1;
        takeBall(p);
        say("Crunching tackle! You win the ball cleanly.");
      } else {
        match.stats.fouls += 1;
        say("You mistime the tackle. The referee gives a free kick.");
        match.ball.owner = owner;
      }
    } else if (!owner && distLoose < 2.3) {
      takeBall(p);
      match.stats.tackles += 1;
      say("You slide in and claim the loose ball.");
    } else {
      say("No one in range to tackle. Hold K near the ball carrier.");
    }
  }

  function aiShoot(p) {
    const attack = approachGoalSign(p.team);
    const targetZ = attack * (PITCH_L / 2 + 1.5);
    const targetX = (Math.random() - 0.5) * 8;
    const dx = targetX - match.ballPos.x;
    const dz = targetZ - match.ballPos.z;
    const d = Math.hypot(dx, dz) || 1;
    const power = 24 + Math.random() * 7;
    match.ball.owner = null;
    match.ball.lastTouch = p.team;
    match.ballVel.set((dx / d) * power, 0.8 + Math.random() * 2.4, (dz / d) * power);
    match.ball.cooldown = 0.4;
    if (p.team === "away") { match.stats.oppShots += 1; say("The opposition have a shot on goal!"); }
    else { match.stats.shots += 1; say("Your team-mate shoots!"); }
  }

  function aiPass(p) {
    const target = nearestTeammate(p);
    if (!target) { aiShoot(p); return; }
    const dx = target.mesh.position.x - match.ballPos.x;
    const dz = target.mesh.position.z - match.ballPos.z;
    const d = Math.hypot(dx, dz) || 1;
    const power = clamp(d * 1.12, 10, 25);
    match.ball.owner = null;
    match.ball.lastTouch = p.team;
    match.ballVel.set((dx / d) * power, 0.35, (dz / d) * power);
    match.ball.passTo = target;
    match.ball.cooldown = 0.28;
  }

  function updateControlled(dt) {
    const p = match.controlled;
    if (!p) return;
    const input = controlledInput();
    if (input.moving) {
      const speed = p.speed * (input.sprint ? 1.42 : 1.02) * (userHasBall() ? 0.92 : 1);
      p.mesh.position.x = clamp(p.mesh.position.x + input.x * speed * dt, -PITCH_W / 2 + 1, PITCH_W / 2 - 1);
      p.mesh.position.z = clamp(p.mesh.position.z + input.z * speed * dt, -PITCH_L / 2 + 1, PITCH_L / 2 - 1);
      p.mesh.rotation.y = Math.atan2(input.x, input.z);
      if (userHasBall()) match.possession.home += dt * 0.28;
    }
    if (!match.ball.owner && match.ball.cooldown <= 0) {
      const d = Math.hypot(p.mesh.position.x - match.ballPos.x, p.mesh.position.z - match.ballPos.z);
      if (d < 1.35) takeBall(p);
    }
  }

  function defensiveTarget(p, attack) {
    const behind = p.role.endsWith("B") ? 15 : p.role.endsWith("M") ? 9 : 4;
    let tz = match.ballPos.z - attack * behind;
    tz = attack > 0 ? clamp(tz, -PITCH_L / 2 + 3, 10) : clamp(tz, -10, PITCH_L / 2 - 3);
    return {
      x: clamp(p.home.x * 0.55 + match.ballPos.x * 0.45, -28, 28),
      z: tz
    };
  }

  function pressBall(p, dt) {
    moveToward(p, match.ballPos.x, match.ballPos.z, dt, 1.04);
    if (match.ball.owner && match.ball.owner.team !== p.team && match.ball.cooldown <= 0) {
      const d = Math.hypot(match.ball.owner.mesh.position.x - p.mesh.position.x, match.ball.owner.mesh.position.z - p.mesh.position.z);
      if (d < 1.65 && Math.random() < 0.024) {
        match.ball.owner = null;
        match.ball.cooldown = 0.3;
        takeBall(p);
        if (p.team === "away") say("The opposition nick the ball back in midfield.");
      }
    }
  }

  function updateAI(dt) {
    if (!match3d) return;
    const owner = match.ball.owner;
    const defendingTeam = owner ? (owner.team === "home" ? "away" : "home") : null;
    const chasers = {
      home: match3d.squad.filter((p) => p.team === "home" && p.role !== "GK" && !(defendingTeam === "home" && p.role === "ST")).sort((a, b) => {
        const da = (a.mesh.position.x - match.ballPos.x) ** 2 + (a.mesh.position.z - match.ballPos.z) ** 2;
        const db = (b.mesh.position.x - match.ballPos.x) ** 2 + (b.mesh.position.z - match.ballPos.z) ** 2;
        return da - db;
      }).slice(0, 2),
      away: match3d.squad.filter((p) => p.team === "away" && p.role !== "GK" && !(defendingTeam === "away" && p.role === "ST")).sort((a, b) => {
        const da = (a.mesh.position.x - match.ballPos.x) ** 2 + (a.mesh.position.z - match.ballPos.z) ** 2;
        const db = (b.mesh.position.x - match.ballPos.x) ** 2 + (b.mesh.position.z - match.ballPos.z) ** 2;
        return da - db;
      }).slice(0, 2)
    };

    match3d.squad.forEach((p) => {
      if (p === match.controlled) return;
      const attack = approachGoalSign(p.team);
      if (p.role === "GK") {
        const ownGoalZ = -attack * (PITCH_L / 2 - 1.2);
        const tx = clamp(match.ballPos.x * 0.28, -6, 6);
        moveToward(p, tx, ownGoalZ + attack * clamp((Math.abs(match.ballPos.z) - 25) * 0.04, 0, 5), dt, 0.8);
        if (owner && owner.team !== p.team) {
          const d = Math.hypot(owner.mesh.position.x - p.mesh.position.x, owner.mesh.position.z - p.mesh.position.z);
          if (d < 4.5 && Math.random() < 0.02) takeBall(p);
        }
        return;
      }

      // Out of possession: the whole side drops into a defensive block.
      // Only the striker stays high as the counter outlet.
      if (owner && owner.team !== p.team) {
        if (p.role === "ST") {
          const outletZ = match.ballPos.z * 0.2 + attack * 18;
          moveToward(p, p.home.x * 0.9, clamp(outletZ, -42, 42), dt, 0.9);
          return;
        }
        if (chasers[p.team].includes(p)) { pressBall(p, dt); return; }
        const target = defensiveTarget(p, attack);
        moveToward(p, target.x, target.z, dt, 0.9);
        return;
      }

      if (owner === p) {
        const goalZ = attack * (PITCH_L / 2);
        const near = match3d.squad.some((o) => o.team !== p.team && Math.hypot(o.mesh.position.x - p.mesh.position.x, o.mesh.position.z - p.mesh.position.z) < 2.3);
        if (p.team === "away") match.possession.away += dt * 0.08;
        if (near && Math.random() < 0.022) { aiPass(p); return; }
        if (attack * p.mesh.position.z > 32 && Math.random() < 0.028) { aiShoot(p); return; }
        moveToward(p, clamp(p.mesh.position.x + (Math.random() - 0.5) * 3, -28, 28), goalZ, dt, 1.0);
        return;
      }

      if (owner && owner.team === p.team) {
        const striker = p.role === "ST";
        const lane = p.home.x * 0.72 + match.ballPos.x * 0.28;
        const run = Math.sin(match.clock * 0.9 + p.home.x * 0.5) * (striker ? 2.8 : 1.6);
        const rz = p.home.z * 0.66 + match.ballPos.z * 0.34 + attack * (striker ? 12 : 5);
        moveToward(p, clamp(lane + run, -29, 29), clamp(rz, -46, 46), dt, striker ? 0.95 : 0.84);
        return;
      }

      // Loose ball: the intended receiver and anyone close enough go and meet it.
      if (match.ball.passTo === p) { moveToward(p, match.ballPos.x, match.ballPos.z, dt, 1.03); return; }
      const looseDist = Math.hypot(p.mesh.position.x - match.ballPos.x, p.mesh.position.z - match.ballPos.z);
      if (looseDist < 10) { pressBall(p, dt); return; }
      if (chasers[p.team].includes(p)) { pressBall(p, dt); return; }

      const home = p.home;
      moveToward(p, home.x + match.ballPos.x * 0.18, home.z + match.ballPos.z * 0.16, dt, 0.72);
    });
  }

  function updateBall(dt) {
    const b = match.ball;
    if (b.owner) {
      const p = b.owner;
      const facing = p.mesh.rotation.y;
      match.ballPos.set(
        p.mesh.position.x + Math.sin(facing) * 0.62,
        0.32,
        p.mesh.position.z + Math.cos(facing) * 0.62
      );
      match.ballVel.set(0, 0, 0);
      b.cooldown = Math.max(0, b.cooldown - dt);
      return;
    }
    b.cooldown = Math.max(0, b.cooldown - dt);
    match.ballVel.y -= 17 * dt;
    match.ballPos.addScaledVector(match.ballVel, dt);
    if (match.ballPos.y < 0.32) {
      match.ballPos.y = 0.32;
      match.ballVel.y = Math.abs(match.ballVel.y) > 1.2 ? -match.ballVel.y * 0.34 : 0;
      match.ballVel.x *= 0.975;
      match.ballVel.z *= 0.975;
    }
    const speed = Math.hypot(match.ballVel.x, match.ballVel.z);
    if (speed > 0) {
      match.ballVel.x *= Math.pow(0.55, dt);
      match.ballVel.z *= Math.pow(0.55, dt);
    }
    if (match.ballPos.z > PITCH_L / 2 - 0.2 && match.ballPos.z < PITCH_L / 2 + 4 && Math.abs(match.ballPos.x) < GOAL_W / 2 + 0.15 && match.ballPos.y < GOAL_H) {
      scoreGoal("home");
      return;
    }
    if (match.ballPos.z < -PITCH_L / 2 + 0.2 && match.ballPos.z > -PITCH_L / 2 - 4 && Math.abs(match.ballPos.x) < GOAL_W / 2 + 0.15 && match.ballPos.y < GOAL_H) {
      scoreGoal("away");
      return;
    }
    if (Math.abs(match.ballPos.x) > PITCH_W / 2 || Math.abs(match.ballPos.z) > PITCH_L / 2 + 3.4) {
      const team = match.ball.lastTouch === "home" ? "away" : "home";
      match.ballPos.set(clamp(match.ballPos.x, -30, 30), 0.32, clamp(match.ballPos.z, -46, 46));
      match.ballVel.set(0, 0, 0);
      match.ball.passTo = null;
      b.cooldown = 0.5;
      say(team === "home" ? "Throw-in to your side." : "Throw-in to the opposition.");
    }
    if (b.cooldown <= 0 && !match.restart) {
      let best = null, bestD = 1.45;
      match3d.squad.forEach((p) => {
        const d = Math.hypot(p.mesh.position.x - match.ballPos.x, p.mesh.position.z - match.ballPos.z);
        if (d < bestD) { bestD = d; best = p; }
      });
      if (best) takeBall(best);
    }
  }

  function kickoff(team) {
    if (!match || !match3d) return;
    match.ballPos.set(0, 0.32, 0);
    match.ballVel.set(0, 0, 0);
    match.ball.owner = null;
    match.ball.passTo = null;
    match.ball.lastTouch = team;
    match.ball.cooldown = 0.45;
    setPlayerHomePositions();
    const starter = nearestToBall(team, true) || nearestToBall(team);
    if (starter) {
      starter.mesh.position.set(0, 0, team === "home" ? -1.2 : 1.2);
      match.ball.owner = starter;
    }
    setControlled(nearestToBall("home", true));
    if (match.restart > 0) say(team === "home" ? "Your kick-off." : "The opposition restart.");
  }

  function scoreGoal(team) {
    if (!match || match.restart) return;
    if (team === "home") {
      match.myGoals += 1;
      match.scores.push({ minute: Math.floor(match.clock / 60) + 1, team: "home" });
      showGoalBanner(match.homeTeam);
      showCelebration();
      say("GOAL! Your side score at the " + (match.home ? "home" : "away") + " end!");
    } else {
      match.oppGoals += 1;
      match.scores.push({ minute: Math.floor(match.clock / 60) + 1, team: "away" });
      showGoalBanner(match.awayTeam);
      say("The opposition score. You need a response.");
    }
    match.restart = 2.0;
    match.ball.owner = null;
    match.ball.passTo = null;
    match.ballVel.set(0, 0, 0);
    updateScoreHud();
  }

  function stepMatch(dt) {
    if (!match || match.paused || match.finished) return;
    if (match.celebration) return;
    if (match.restart > 0) {
      match.restart = Math.max(0, match.restart - dt);
      if (match.restart <= 0) {
        kickoff(match.lastConceded === "home" ? "away" : "home");
        match.ball.owner = null;
      }
    } else {
      match.clock += dt * MATCH_SPEED;
      updateControlled(dt);
      updateAI(dt);
      updateBall(dt);
      if (match.clock >= MATCH_SECONDS) { finishMatch(); return; }
    }
    updateClockHud();
  }

  function renderLoop(now) {
    matchLoop = requestAnimationFrame(renderLoop);
    if (!match3d) return;
    const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    if (match) {
      stepMatch(dt);
      if (match && match.finished) {
        // keep the final frame on screen
      }
      if (match && match3d) {
        const b = match.ballPos;
        match3d.ballMesh.position.copy(b);
        match3d.ballGlow.position.set(b.x, 0.02, b.z);
        if (match.controlled) {
          const p = match.controlled.mesh.position;
          match3d.marker.position.set(p.x, 0.04, p.z);
          match3d.marker.visible = true;
        } else {
          match3d.marker.visible = false;
        }
        const cam = match3d.camera;
        // Broadcast chase camera: touchline-high, angled behind play and
        // tightening as the ball travels toward the attacking goal.
        const attack = clamp((b.z + PITCH_L / 2) / PITCH_L, 0, 1);
        const desiredX = clamp(10.5 + b.x * 0.28, -22, 22);
        const desiredZ = clamp(b.z - (35 - attack * 5), -78, 20);
        const desiredY = (match3d.night ? 18.2 : 19.2) + attack * 1.4;
        const follow = Math.min(1, dt * 2.4);
        cam.position.x += (desiredX - cam.position.x) * follow;
        cam.position.z += (desiredZ - cam.position.z) * follow;
        cam.position.y += (desiredY - cam.position.y) * Math.min(1, dt * 1.8);
        const fov = 57 - attack * 4;
        if (Math.abs(cam.fov - fov) > 0.02) {
          cam.fov += (fov - cam.fov) * Math.min(1, dt * 1.6);
          cam.updateProjectionMatrix();
        }
        const lookZ = clamp(b.z + 15, -42, 48);
        cam.lookAt(b.x * 0.45, 1.25, lookZ);
        match3d.renderer.render(match3d.scene, match3d.camera);
      }
    }
  }



  function startMatch(index) {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f) return;
    const opponent = teamByName(f.opponent);
    const own = teamByName(c.team);
    const kit = kitForFixture(c, f) || c.kit || defaultKit(c);
    const stadium = getStadium(c.stadiumId);
    const colors = {
      home: kit.primary || own.color,
      homeTrim: kit.secondary || "#ffffff",
      homeGK: "#facc15",
      away: opponent.color,
      awayTrim: "#ffffff",
      awayGK: "#67e8f9"
    };
    if (!buildMatchWorld(stadium, colors)) {
      openModal("3D match unavailable", "<p>This browser could not start the 3D match renderer. Try a browser with WebGL enabled, or update your graphics drivers.</p>");
      return;
    }
    match = {
      index,
      fixture: f,
      home: Boolean(f.home),
      homeTeam: c.team,
      awayTeam: f.opponent,
      comp: f.comp,
      stageLabel: matchModeStage(f),
      stadium: stadium.name,
      night: stadium.time === "Night",
      clock: 0,
      myGoals: 0,
      oppGoals: 0,
      scores: [],
      possession: { home: 1, away: 1 },
      stats: { shots: 0, oppShots: 0, passes: 0, tackles: 0, fouls: 0 },
      actions: 0,
      paused: false,
      finished: false,
      restart: 0,
      lastConceded: "home",
      controlled: null,
      ballPos: new THREE.Vector3(0, 0.32, 0),
      ballVel: new THREE.Vector3(),
      ball: { owner: null, cooldown: 0.2, lastTouch: "home" }
    };
    gameActive = true;
    keysBackup();
    cupNews = null;

    $("homeTag").textContent = f.home ? "HOME" : "AWAY";
    $("awayTag").textContent = f.home ? "AWAY" : "HOME";
    $("homeTeam").textContent = c.team;
    $("awayTeam").textContent = f.opponent;
    $("gameHomeLogo").src = own.logo;
    $("gameHomeLogo").alt = c.team + " crest";
    $("gameAwayLogo").src = opponent.logo;
    $("gameAwayLogo").alt = f.opponent + " crest";
    $("matchComp").textContent = matchCompetitionLine(f);
    $("matchStatusKicker").textContent = matchModeKicker(f);
    $("matchTitle").innerHTML = matchMode(f) === "friendly"
      ? "Kick off.<br>Make history."
      : escapeHtml(c.team) + " vs<br>" + escapeHtml(f.opponent);
    $("matchDate").textContent = f.date || "MATCH DAY";
    $("matchKickoff").textContent = "20:00";
    $("matchStageLabel").textContent = matchModeStage(f);
    $("subPanel").classList.add("hidden");
    $("goalBanner").classList.remove("show");
    $("goalCelebration").classList.add("hidden");
    $("penaltyOverlay").classList.add("hidden");
    $("pauseOverlay").classList.add("hidden");
    $("pauseBtn").textContent = "⏸ PAUSE";
    $("matchMessage").textContent = matchKickoffLine(f, stadium);
    $("matchMinute").textContent = "1'";
    $("matchClock").textContent = "00:00";
    updateScoreHud();
    setPlayerHomePositions();
    setControlled(nearestToBall("home", true));
    kickoff("home");
    go("game");
    lastFrame = 0;
    if (!matchLoop) matchLoop = requestAnimationFrame(renderLoop);
    resizeMatch3D();
  }

  function fullTimePanel() {
    if (!match) return;
    const f = match.fixture;
    const res = f.scoreFor > f.scoreAgainst ? "W" : f.scoreFor < f.scoreAgainst ? "L" : "D";
    $("subPanel").classList.remove("hidden");
    $("subPanelScore").textContent = match.homeTeam + " " + f.scoreFor + " – " + f.scoreAgainst + " " + match.awayTeam + (f.pens ? " (" + f.pens + " pens)" : "");
    $("matchStats").innerHTML =
      `<span><b>${f.scoreFor}</b><small>GOALS</small></span>` +
      `<span><b>${match.stats.shots}</b><small>SHOTS</small></span>` +
      `<span><b>${match.stats.passes}</b><small>PASSES</small></span>` +
      `<span><b>${match.stats.tackles}</b><small>TACKLES</small></span>` +
      `<span><b>${Math.round((match.possession.home / Math.max(1, match.possession.home + match.possession.away)) * 100)}%</b><small>POSSESSION</small></span>`;
    $("matchMessage").textContent = "Full time. " + (res === "W" ? "A win for your side." : res === "L" ? "Defeat — regroup for the next one." : "A point apiece.");
  }

  function finishMatch() {
    if (!match || match.finished) return;
    if (match.fixture.stage === "cup" && match.myGoals === match.oppGoals && !match.penaltyDone) {
      startPenaltyShootout();
      return;
    }
    match.finished = true;
    match.paused = true;
    gameActive = false;
    keysBackup();
    const user = loadUser();
    if (!user || !user.career) { resetMatchState(); go("login"); return; }
    const c = user.career;
    const f = c.fixtures[match.index];
    if (!f || f.done || f.skipped) { resetMatchState(); go("dashboard"); return; }

    if (match.actions === 0 && match.myGoals === match.oppGoals) match.oppGoals = 1;

    f.done = true;
    f.scoreFor = match.myGoals;
    f.scoreAgainst = match.oppGoals;
    f.goals = match.myGoals;
    if (match.penaltyResult) {
      f.pens = match.penaltyResult.player + "–" + match.penaltyResult.opponent;
      f.penWinner = match.penaltyResult.winner;
    }

    if (c.mode === "manager") {
      const ms = c.managerStats;
      ms.games += 1;
      ms.goalsFor += f.scoreFor;
      ms.goalsAgainst += f.scoreAgainst;
      if (f.scoreFor > f.scoreAgainst) ms.wins += 1;
      else if (f.scoreFor < f.scoreAgainst) ms.losses += 1;
      else ms.draws += 1;
    } else {
      c.stats.apps += 1;
      c.stats.goals += match.myGoals;
    }

    if (f.stage === "group") resolveGroup(c, f);
    if (f.stage === "basel") resolveBaselTable(c, f);
    if (f.stage === "cup") resolveCup(c, f);
    const payout = awardMatchMoney(c, f);
    refreshSchedule(c);
    saveCareer(c);
    match.payout = payout;
    fullTimePanel();
  }

  function leaveMatch() {
    if (!match) { go("dashboard"); return; }
    openModal(
      "Leave the match?",
      "<p>Abandoning this fixture discards the result and does not count as an appearance.</p>",
      "LEAVE MATCH",
      () => {
        resetMatchState();
        go("dashboard");
      }
    );
  }

  function endMatchEarly() {
    if (!match || match.finished) return;
    openModal(
      "End the match?",
      "<p>The score as it stands is recorded as the final result.</p>",
      "END MATCH",
      () => finishMatch()
    );
  }

  function togglePause() {
    if (!match || match.finished) return;
    match.paused = !match.paused;
    $("pauseOverlay").classList.toggle("hidden", !match.paused);
    $("pauseBtn").textContent = match.paused ? "▶ RESUME" : "⏸ PAUSE";
    if (!match.paused) lastFrame = performance.now();
  }

  function toggleFullscreen() {
    const el = $("matchShell");
    if (!document.fullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function setSprint(on) {
    keys.shift = on;
    const btn = document.querySelector('[data-touch="sprint"]');
    if (btn) btn.classList.toggle("active", on);
  }

  function wireMatch() {
    const keyMap = {
      KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d",
      ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright",
      ShiftLeft: "shift", ShiftRight: "shift"
    };
    window.addEventListener("keydown", (e) => {
      if (!match || match.finished) return;
      if (e.code === "KeyP") { e.preventDefault(); togglePause(); return; }
      if (e.code === "Space") { e.preventDefault(); performShoot(false); return; }
      if (e.code === "KeyJ") { e.preventDefault(); performPass(); return; }
      if (e.code === "KeyK") { e.preventDefault(); performTackle(); return; }
      if (e.code === "KeyL") { e.preventDefault(); performShoot(true); return; }
      if (e.code === "KeyQ") { e.preventDefault(); switchPlayer(); return; }
      const mapped = keyMap[e.code];
      if (mapped) { keys[mapped] = true; if (mapped !== "shift") e.preventDefault(); }
    });
    window.addEventListener("keyup", (e) => {
      const mapped = keyMap[e.code];
      if (mapped) keys[mapped] = false;
    });

    $$("[data-touch]").forEach((btn) => {
      const action = btn.dataset.touch;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        btn.classList.add("active");
        if (action === "pass") performPass();
        else if (action === "tackle") performTackle();
        else if (action === "chip") performShoot(true);
        else if (action === "shoot") performShoot(false);
        else if (action === "switch") switchPlayer();
        else if (action === "sprint") setSprint(true);
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach((ev) => {
        btn.addEventListener(ev, () => {
          btn.classList.remove("active");
          if (action === "sprint") setSprint(false);
        });
      });
    });

    const pad = $("touchStick");
    if (pad) {
      const knob = $("stickKnob");
      let stickPointer = null;
      const move = (e) => {
        const rect = pad.getBoundingClientRect();
        let dx = e.clientX - (rect.left + rect.width / 2);
        let dy = e.clientY - (rect.top + rect.height / 2);
        const limit = rect.width * 0.31 || 40;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance > limit) {
          dx = (dx / distance) * limit;
          dy = (dy / distance) * limit;
        }
        stick.x = dx / limit;
        stick.z = -dy / limit;
        stick.active = true;
        if (knob) {
          knob.style.setProperty("--joy-x", dx + "px");
          knob.style.setProperty("--joy-y", dy + "px");
        }
      };
      const stop = () => {
        stickPointer = null;
        stick.active = false; stick.x = 0; stick.z = 0;
        if (knob) {
          knob.style.setProperty("--joy-x", "0px");
          knob.style.setProperty("--joy-y", "0px");
        }
      };
      pad.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        stickPointer = e.pointerId;
        pad.setPointerCapture(e.pointerId);
        move(e);
      });
      pad.addEventListener("pointermove", (e) => { if (e.pointerId === stickPointer) move(e); });
      pad.addEventListener("pointerup", (e) => { if (e.pointerId === stickPointer) stop(); });
      pad.addEventListener("pointercancel", stop);
      pad.addEventListener("lostpointercapture", stop);
    }

    if ($("skipCelebration")) $("skipCelebration").addEventListener("click", hideCelebration);
    if ($("penaltyGoal")) {
      $("penaltyGoal").addEventListener("click", (e) => {
        const zoneBtn = e.target.closest("[data-penalty-zone]");
        if (zoneBtn) { takePenalty(zoneBtn.dataset.penaltyZone); return; }
        const rect = $("penaltyGoal").getBoundingClientRect();
        const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
        takePenalty(rel < 0.34 ? "left" : rel > 0.66 ? "right" : "center");
      });
    }
    $("pauseBtn").addEventListener("click", togglePause);
    $("resumeBtn").addEventListener("click", togglePause);
    $("endMatchBtn").addEventListener("click", endMatchEarly);
    if ($("fullScreenBtn")) $("fullScreenBtn").addEventListener("click", toggleFullscreen);
    $("backToCareer").addEventListener("click", () => (match && !match.finished ? leaveMatch() : (resetMatchState(), go("dashboard"))));
    $("returnCareerBtn").addEventListener("click", () => {
      resetMatchState();
      go("dashboard");
      if (cupNews) {
        const news = cupNews;
        cupNews = null;
        openModal(news.title, news.body);
      }
    });
    window.addEventListener("resize", resizeMatch3D);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && match && !match.finished && !match.paused) togglePause();
    });
  }

  /* ---------------- referee side job ---------------- */

  let refGame = null;

  function refStatsText(c) {
    return (Number(c.refGames) || 0) + " games · " + (Number(c.refCorrect) || 0) + " correct calls";
  }

  function renderRefHome() {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    $("refStats").textContent = refStatsText(c);
    $("refQuestionBox").classList.add("hidden");
    $("refSummary").classList.add("hidden");
    $("refStartBtn").classList.remove("hidden");
    $("refScenario").classList.remove("hidden");
    $("refTitle").textContent = "Match appointment";
    $("refScenario").textContent = "You are the referee at a packed ground. You will get five calls. Each correct decision earns a performance bonus — two good games can pay for a new kit.";
  }

  function startRefGame() {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const pool = D.referee.incidents.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    refGame = { questions: pool.slice(0, 5), index: 0, correct: 0, answered: false };
    $("refStartBtn").classList.add("hidden");
    $("refScenario").classList.add("hidden");
    $("refSummary").classList.add("hidden");
    $("refQuestionBox").classList.remove("hidden");
    $("refTitle").textContent = "Live appointment";
    renderRefQuestion();
  }

  function renderRefQuestion() {
    if (!refGame) return;
    const q = refGame.questions[refGame.index];
    $("refStats").textContent = "Call " + (refGame.index + 1) + " of 5 · " + refGame.correct + " correct";
    $("refQuestion").textContent = q.text;
    $("refFeedback").textContent = "";
    $("refFeedback").className = "ref-feedback";
    $("refNextBtn").classList.add("hidden");
    $("refNextBtn").textContent = refGame.index === 4 ? "SEE RESULT →" : "NEXT CALL →";
    $("refOptions").innerHTML = q.options.map((opt, i) =>
      `<button class="ref-option" type="button" data-opt="${i}">${escapeHtml(opt)}</button>`
    ).join("");
    $$("#refOptions .ref-option").forEach((btn) => {
      btn.addEventListener("click", () => answerRef(Number(btn.dataset.opt)));
    });
    refGame.answered = false;
  }

  function answerRef(choice) {
    if (!refGame || refGame.answered) return;
    refGame.answered = true;
    const q = refGame.questions[refGame.index];
    const right = choice === q.correct;
    if (right) refGame.correct += 1;
    $$("#refOptions .ref-option").forEach((btn) => {
      const i = Number(btn.dataset.opt);
      btn.disabled = true;
      if (i === q.correct) btn.classList.add("correct");
      else if (i === choice) btn.classList.add("wrong");
    });
    $("refFeedback").textContent = (right ? "Correct. " : "Not quite. ") + q.why;
    $("refFeedback").className = "ref-feedback " + (right ? "good" : "bad");
    $("refNextBtn").classList.remove("hidden");
  }

  function nextRef() {
    if (!refGame) return;
    refGame.index += 1;
    if (refGame.index >= refGame.questions.length) { finishRefGame(); return; }
    renderRefQuestion();
  }

  function finishRefGame() {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    const R = D.referee;
    const correct = refGame.correct;
    const fee = R.fee;
    const bonus = correct * R.correct;
    const clean = correct === 5 ? R.clean : 0;
    const total = fee + bonus + clean;
    c.refGames = (Number(c.refGames) || 0) + 1;
    c.refCorrect = (Number(c.refCorrect) || 0) + correct;
    c.lastRefEarnings = total;
    c.money = Math.max(0, Number(c.money) || 0) + total;
    c.moneyEarned = (Number(c.moneyEarned) || 0) + total;
    saveCareer(c);
    $("refQuestionBox").classList.add("hidden");
    $("refSummary").classList.remove("hidden");
    $("refTitle").textContent = "Match report";
    $("refSummaryTitle").textContent = correct + " of 5 calls correct";
    $("refSummaryText").innerHTML =
      `<p>Match fee <b>${fmtMoney(fee)}</b> · Decision bonus <b>${fmtMoney(bonus)}</b>` +
      (clean ? ` · Perfect game <b>${fmtMoney(clean)}</b>` : "") + `</p>` +
      `<p>You earned <b>${fmtMoney(total)}</b>. Your balance is now <b>${fmtMoney(c.money)}</b>.</p>` +
      `<p class="muted-text">${correct >= 4 ? "The assessor marks you as one of the best on the circuit." : "The assessor wants sharper calls next time. Every game still pays."}</p>`;
    $("refStats").textContent = refStatsText(c);
    refGame = null;
    renderDashboard();
  }

  function wireRef() {
    $("refStartBtn").addEventListener("click", startRefGame);
    $("refNextBtn").addEventListener("click", nextRef);
    $("refAgainBtn").addEventListener("click", startRefGame);
    $("refBackBtn").addEventListener("click", () => go("dashboard"));
  }

  function resolveGroup(c, f) {
    const table = groupStatus(c, f.block);
    if (!table.complete) return;
    if (!table.qualified) {
      c.fixtures.forEach((x) => {
        if (x.block === f.block && !x.done) x.skipped = true;
      });
      cupNews = {
        won: false,
        title: "Group stage exit",
        body: `<p>You finish the ${escapeHtml(f.comp)} group on <b>${table.points} points</b> (goal difference ${table.goalDiff > 0 ? "+" : ""}${table.goalDiff}).</p>
               <p>The top two go through and you miss out. The next competition on the calendar starts now.</p>`
      };
    } else {
      cupNews = {
        won: true,
        title: "Through the group",
        body: `<p><b>${table.points} points</b> and a goal difference of ${table.goalDiff > 0 ? "+" : ""}${table.goalDiff} sends you into the knockout rounds.</p>
               <p>Quarter-final, semi-final, final — lose once and you are out.</p>`
      };
    }
  }

  function resolveCup(c, f) {
    let won = f.scoreFor > f.scoreAgainst;
    let lost = f.scoreFor < f.scoreAgainst;
    if (f.scoreFor === f.scoreAgainst) {
      won = f.penWinner ? f.penWinner === "player" : Math.random() < 0.5;
      if (!f.pens) f.pens = won ? "4–3" : "3–4";
      lost = !won;
    }
    f.won = won;

    if (lost) {
      c.fixtures.forEach((x) => {
        if (x.block === f.block && !x.done) x.skipped = true;
      });
      const isFinal = f.round === "Final";
      if (isFinal) awardHonour(c, f.comp, 2, { block: f.block });
      cupNews = {
        won: false,
        title: isFinal ? f.comp + " runners-up" : "Knocked out",
        body: isFinal
          ? `<p>You lose the <b>${escapeHtml(f.comp)}</b> final to <b>${escapeHtml(f.opponent)}</b>. Your runners-up medal is saved in the locker room.</p>`
          : `<p>Eliminated in the ${escapeHtml(f.comp)} ${f.round.toLowerCase()} by <b>${escapeHtml(f.opponent)}</b>.</p><p>Your calendar moves on now — check the dashboard for the next fixture.</p>`
      };
    } else if (f.round === "Final") {
      awardHonour(c, f.comp, 1, { block: f.block });
      cupNews = {
        won: true,
        title: f.comp + " champions!",
        body: `<p>You lift the <b>${escapeHtml(f.comp)}</b>! That is honour number ${c.trophies.length} in your cabinet.</p>
               <p>The calendar moves on — check the dashboard for what comes next.</p>`
      };
    }
  }

  function resolveBaselTable(c, f) {
    const status = baselTable(c, f.block);
    if (!status.complete || !status.player) return;

    if (f.comp === "Basel League") {
      const place = status.player.place;
      awardHonour(c, f.comp, place, { block: f.block });
      cupNews = {
        won: place === 1,
        title: place === 1 ? f.comp + " champions!" : "Basel League finished",
        body: `<p>You finish <b>${escapeHtml(placeLabel(place))}</b> in the ${escapeHtml(f.comp)} with ${status.player.points} points.</p>` +
          `<p>${place === 1 ? "The top team wins the season — that trophy is yours." : "The top team wins the season. Your finish is saved in the locker room."}</p>`
      };
      return;
    }

    const topTwo = status.table.slice(0, 2);
    const qualified = topTwo.some((row) => row.team === c.team);
    const final = c.fixtures.find((x) => x.block === f.block && x.stage === "cup" && x.round === "Final");

    if (qualified) {
      const opponent = topTwo.find((row) => row.team !== c.team);
      if (final) {
        final.opponent = opponent ? opponent.team : "To be decided";
        final.home = status.player.place === 1;
      }
      cupNews = {
        won: true,
        title: "Basel final booked",
        body: `<p>You finish <b>${escapeHtml(placeLabel(status.player.place))}</b> in the Basel table with ${status.player.points} points.</p>` +
          `<p>The top two go through. The winner of the final wins the tournament.</p>`
      };
      return;
    }

    if (final) final.skipped = true;
    const place = status.player.place;
    awardHonour(c, f.comp, place, { block: f.block });
    cupNews = {
      won: false,
      title: "Basel final missed",
      body: `<p>You finish <b>${escapeHtml(placeLabel(place))}</b> in the Basel table with ${status.player.points} points.</p>` +
        `<p>Only the top two reach the final${place === 3 ? ". Your third-place medal is saved in the locker room." : "."}</p>` +
        `<p>The calendar moves on — check the dashboard for the next fixture.</p>`
    };
  }

  function renderTournamentPanel(c, list, next) {
    const gated = list.find((f) => f.kitRelease !== null && f.kitRelease !== undefined) || null;
    const kit = gated ? eventKitForRelease(gated.kitRelease) : null;
    const owned = gated ? ownsEventKit(c, gated.kitRelease) : false;
    const eventName = list.length ? list[0].comp : "Season";
    const table = groupStatus(c, list.length ? list[0].block : 0);
    const knockout = list.filter((f) => f.stage === "cup");
    const isBasel = list.some((f) => f.stage === "basel");
    const basel = isBasel ? baselTable(c, list[0].block) : null;

    $("tournamentTitle").textContent = eventName;
    if (!next) {
      $("tournamentTag").textContent = "Complete";
    } else if (next.stage === "group") {
      $("tournamentTag").textContent = "Group stage · " + table.points + " pts";
    } else if (next.stage === "basel") {
      const place = basel && basel.player ? basel.player.place + " of " + basel.table.length : "";
      $("tournamentTag").textContent = basel && basel.comp === "Basel Tournament" ? "Table · " + place : "Season · " + place;
    } else if (next.stage === "friendly") {
      $("tournamentTag").textContent = "Friendlies";
    } else if (next.stage === "league") {
      $("tournamentTag").textContent = "Season";
    } else {
      $("tournamentTag").textContent = next.round;
    }

    if (next && next.stage === "friendly") {
      $("tournamentBlurb").textContent = "Four warm-up matches. No jersey needed, but every result still pays. The Apex Cup follows, and its group stage decides whether you reach the knockout rounds.";
    } else if (basel) {
      const field = baselTeams(c);
      const fieldText = field.slice(0, -1).join(", ") + " and " + field[field.length - 1];
      $("tournamentBlurb").textContent = basel.comp === "Basel Tournament"
        ? "The Basel Tournament is a single table between " + fieldText + ". The top two meet in the final, and the winner of that final wins the tournament."
        : "The Basel League is a season between " + fieldText + ". There is no final: the team on top of the table at the end of the season wins the title.";
    } else if (next && next.stage === "league") {
      $("tournamentBlurb").textContent = "A five-match Basel League season. Every matchday pays and the table is settled on points. A new Basel kit is released for this season.";
    } else if (table.games.length) {
      $("tournamentBlurb").textContent = "Group stage: three matches, top two qualify. You have " + table.points + " point" + (table.points === 1 ? "" : "s") + " and a goal difference of " + (table.goalDiff > 0 ? "+" : "") + table.goalDiff + ". Four points guarantees progress; three may be enough.";
    } else if (next) {
      $("tournamentBlurb").textContent = "Three sudden-death rounds. Win all three and lift the trophy. A new kit is released for this competition.";
    } else {
      $("tournamentBlurb").textContent = "This competition is complete.";
    }

    const cards = [];
    if (basel) {
      const rows = basel.table.map((row) => {
        const gd = row.goalDiff > 0 ? "+" + row.goalDiff : String(row.goalDiff);
        return `<div class="basel-row${row.isPlayer ? " you" : ""}${row.place <= 2 ? " top" : ""}">` +
          `<span class="basel-place">${row.place}</span>` +
          `<span class="basel-name">${escapeHtml(row.team)}</span>` +
          `<span>${row.played}</span><span>${row.wins}</span><span>${row.draws}</span><span>${row.losses}</span>` +
          `<span>${row.goalsFor}</span><span>${row.goalsAgainst}</span><span>${gd}</span><span class="basel-pts">${row.points}</span></div>`;
      }).join("");
      cards.push(`<div class="basel-standings"><div class="basel-row head">` +
        `<span>#</span><span>TEAM</span><span>P</span><span>W</span><span>D</span><span>L</span><span>GF</span><span>GA</span><span>GD</span><span>PTS</span></div>` +
        rows + `</div>`);

      if (basel.comp === "Basel Tournament") {
        const final = knockout[0];
        let state = "pending";
        let line = "Top two from the table";
        if (final && final.done) {
          state = final.won ? "won" : "lost";
          line = final.scoreFor + "–" + final.scoreAgainst + (final.pens ? " (" + final.pens + " pens)" : "") + (final.won ? " — champions" : " — runners-up");
        } else if (final && final.skipped) {
          state = "lost";
          line = "Missed the final";
        } else if (final && next === final) {
          state = "current";
          line = "Next match";
        }
        cards.push(`<div class="bracket-round ${state}"><span>Final</span><b>${escapeHtml(final && final.opponent !== "To be decided" ? final.opponent : "Top two")}</b><small>${escapeHtml(line)}</small></div>`);
      } else if (basel.complete) {
        const champion = basel.table[0];
        cards.push(`<div class="bracket-round ${champion.isPlayer ? "won" : "lost"}"><span>Champions</span><b>${escapeHtml(champion.team)}</b><small>${escapeHtml(placeLabel(champion.place))} · ${escapeHtml(basel.comp)}</small></div>`);
      }
    } else if (table.games.length) {
      table.games.forEach((f, i) => {
        let state = "pending";
        let line = "Not played";
        if (f.done) {
          state = f.scoreFor > f.scoreAgainst ? "won" : f.scoreFor < f.scoreAgainst ? "lost" : "pending";
          line = f.scoreFor + "–" + f.scoreAgainst + " vs " + f.opponent;
        } else if (next === f) {
          state = "current";
          line = "Next match";
        }
        cards.push(`<div class="bracket-round ${state}"><span>Group ${i + 1}</span><b>${escapeHtml(f.opponent)}</b><small>${escapeHtml(line)}</small></div>`);
      });
    }
    if (!basel) {
      knockout.forEach((round) => {
        const f = knockout.find((x) => x.round === round.round);
        let state = "pending";
        let line = "Not played";
        if (f && f.done) {
          state = f.won ? "won" : "lost";
          line = f.scoreFor + "–" + f.scoreAgainst + (f.pens ? " (" + f.pens + " pens)" : "");
        } else if (f && f.skipped) {
          state = "lost";
          line = "Eliminated";
        } else if (f && next === f) {
          state = "current";
          line = "Next match";
        }
        cards.push(`<div class="bracket-round ${state}"><span>${escapeHtml(f ? f.round : round.round)}</span><b>${escapeHtml(f ? f.opponent : "To be decided")}</b><small>${escapeHtml(line)}</small></div>`);
      });
    }
    if (!basel && !table.games.length && !knockout.length) {
      list.slice(0, 5).forEach((f) => {
        let state = "pending";
        let line = "Scheduled";
        if (f.done) {
          state = f.scoreFor > f.scoreAgainst ? "won" : f.scoreFor < f.scoreAgainst ? "lost" : "pending";
          line = f.scoreFor + "–" + f.scoreAgainst;
        } else if (next === f) {
          state = "current";
          line = "Next match";
        }
        cards.push(`<div class="bracket-round ${state}"><span>${escapeHtml(f.round || f.comp)}</span><b>${escapeHtml(f.opponent)}</b><small>${escapeHtml(line)}</small></div>`);
      });
    }
    $("tournamentBracket").innerHTML = cards.join("");

    if (!kit || !gated) {
      $("tournamentJersey").innerHTML = "";
      return;
    }
    const label = gated.stage === "league" || (gated.stage === "basel" && gated.comp === "Basel League") ? "season" : "tournament";
    $("tournamentJersey").innerHTML =
      `<span class="jersey-mini" style="--jersey:${kit.primary};--jersey-trim:${kit.secondary}"><i></i></span>` +
      `<div><b>${escapeHtml(kit.name)}</b><small>${owned ? "Owned — your squad wears it for every " + escapeHtml(eventName) + " match." : "Required for this " + label + " · " + fmtMoney(kit.price)}</small></div>` +
      (owned
        ? `<span class="tag">READY</span>`
        : `<button class="btn btn-primary" type="button" id="buyCupKitBtn">BUY JERSEY · ${fmtMoney(kit.price)}</button>`);
    const buyBtn = $("buyCupKitBtn");
    if (buyBtn) buyBtn.addEventListener("click", () => {
      buyEventKit(gated.kitRelease);
      renderDashboard();
    });
  }

  function beginFixture(index) {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f) return;
    const kit = f.kitRelease !== null && f.kitRelease !== undefined ? eventKitForRelease(f.kitRelease) : null;
    if (kit && !ownsEventKit(c, f.kitRelease)) {
      const short = c.money < kit.price;
      openModal(
        "New kit required",
        `<p>Every new season and tournament has its own kit. You need the <b>${escapeHtml(kit.name)}</b> to play the ${escapeHtml(stageLabel(f))}.</p>` +
        `<p>Price: <b>${fmtMoney(kit.price)}</b>. Your squad wears it for every match in this ${f.stage === "league" ? "season" : "competition"}.</p>` +
        (short
          ? `<p>You have <b>${fmtMoney(c.money)}</b>. Play friendlies for match fees, or referee at least two matches and earn a performance bonus.</p>`
          : ""),
        short ? "REFEREE A MATCH" : "BUY & KICK OFF · " + fmtMoney(kit.price),
        () => {
          if (short) { go("ref"); return; }
          if (!buyEventKit(f.kitRelease)) { activeShopTab = "jerseys"; go("shop"); return; }
          startMatch(index);
        }
      );
      return;
    }
    startMatch(index);
  }

  /* ---------------- PWA ---------------- */

  let deferredPrompt = null;
  function wirePWA() {
    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault();
      deferredPrompt = e;
      $("installBtn").classList.remove("hidden");
    });
    $("installBtn").addEventListener("click", async () => {
      if (!deferredPrompt) {
        openModal(
          "Install ProKick Career",
          `<p>Your browser hasn't offered an automatic install. You can still add the game to your device:</p>
           <ul>
             <li><b>iPhone / iPad (Safari):</b> tap Share, then <b>Add to Home Screen</b>.</li>
             <li><b>Android (Chrome):</b> open the menu, then <b>Add to Home screen</b> / <b>Install app</b>.</li>
             <li><b>Desktop (Chrome / Edge):</b> click the install icon in the address bar.</li>
           </ul>`
        );
        return;
      }
      deferredPrompt.prompt();
      try {
        await deferredPrompt.userChoice;
      } catch (err) {
        console.warn("Install prompt failed", err);
      }
      deferredPrompt = null;
      $("installBtn").classList.add("hidden");
    });
    window.addEventListener("appinstalled", () => {
      $("installBtn").classList.add("hidden");
      toast("ProKick Career installed. Look for it on your home screen.");
    });

    if ("serviceWorker" in navigator) {
      window.addEventListener("load", () => {
        navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker not registered", err));
      });
    }
  }

  /* ---------------- init ---------------- */

  function init() {
    wireGlobal();
    wireAuth();
    wireSetup();
    wireDashboard();
    wireManager();
    wireShop();
    wireMatch();
    wireRef();
    wirePWA();
    renderHomeTeams();

    const user = currentUser();
    const fromHash = location.hash.replace(/^#\/?/, "");
    if (fromHash && VIEWS.includes(fromHash)) routeFromHash();
    else if (user) go(user.career ? "dashboard" : "setup");
    else go("home");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();



