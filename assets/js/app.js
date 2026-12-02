/* ProKick Career — app logic */
(function () {
  "use strict";

  const D = window.PK_DATA;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const VIEWS = ["home", "signup", "login", "setup", "dashboard", "manager", "shop", "game"];
  const USERS_KEY = "prokick.users.v1";
  const SESSION_KEY = "prokick.session.v1";
  const FORMAT = 2;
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

  function tournamentKitFor(tournament) {
    return D.tournamentKits.find((k) => k.tournament === tournament) || null;
  }

  function ownsTournamentKit(c, tournament) {
    const kit = tournamentKitFor(tournament);
    return Boolean(kit && Array.isArray(c.ownedTournamentKits) && c.ownedTournamentKits.includes(kit.id));
  }

  function kitForFixture(c, fixture) {
    if (fixture && fixture.stage === "cup") {
      const kit = tournamentKitFor(fixture.comp);
      if (kit && ownsTournamentKit(c, fixture.comp)) {
        return { primary: kit.primary, secondary: kit.secondary, shorts: kit.shorts, designed: true, tournament: kit };
      }
    }
    return c.kit;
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

    if (!Array.isArray(c.ownedTournamentKits)) c.ownedTournamentKits = [];
    c.ownedTournamentKits = c.ownedTournamentKits.filter((id) => D.tournamentKits.some((k) => k.id === id));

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
      ownedTournamentKits: [],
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

  // Even blocks are four league fixtures; odd blocks are a three-round knockout.
  function appendBlock(c) {
    const index = c.blockIndex;
    if (index % 2 === 0) {
      const pool = shuffle(opponentPool(c)).slice(0, D.leagueGames);
      pool.forEach((opponent, i) =>
        pushFixture(c, { comp: "League", stage: "league", opponent, home: i % 2 === 0 })
      );
    } else {
      const name = D.tournaments[Math.floor(index / 2) % D.tournaments.length];
      const pool = shuffle(opponentPool(c));
      D.cupRounds.forEach((round, i) =>
        pushFixture(c, { comp: name, stage: "cup", round, opponent: pool[i], home: i !== 1 })
      );
    }
    c.blockIndex = index + 1;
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
      // Version 1 stored one fixed six-fixture season. Keep the results, then
      // move straight into the Cup -> league -> Cup cycle.
      const old = Array.isArray(c.fixtures) ? c.fixtures : [];
      c.fixtures = old.map((f) => ({
        block: 0,
        comp: "League",
        stage: "league",
        round: "",
        opponent: String(f.opponent || "Opponent"),
        date: String(f.date || ""),
        home: Boolean(f.home),
        done: Boolean(f.done),
        skipped: false,
        scoreFor: f.done ? Number(f.scoreFor) || 0 : null,
        scoreAgainst: f.done ? Number(f.scoreAgainst) || 0 : null,
        goals: Number(f.goals) || 0,
        assists: Number(f.assists) || 0,
        pens: null
      }));
      c.format = FORMAT;
      c.stats = {
        apps: Number(c.stats && c.stats.apps) || 0,
        goals: Number(c.stats && c.stats.goals) || 0,
        assists: Number(c.stats && c.stats.assists) || 0
      };
      c.trophies = [];
      c.blockIndex = 1; // the first new block after the old season is the Apex Cup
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

  function go(view) {
    if (!VIEWS.includes(view)) view = "home";
    const user = loadUser();
    const career = user && user.career;
    if (["dashboard", "game", "shop", "manager"].includes(view) && !user) view = "login";
    if (view === "dashboard" && user && !career) view = "setup";
    if (view === "dashboard" && career && career.mode === "retired") view = "manager";
    if (view === "manager" && (!career || career.mode !== "retired")) view = career ? "dashboard" : "login";
    if (view === "game" && (!career || !match)) view = "dashboard";
    if (view === "setup" && (!user || career)) view = career ? "dashboard" : "home";
    if (view === "shop" && (!user || !career)) view = user ? "setup" : "login";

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
    if (view === "setup") { selectedTeam = null; renderTeams(); }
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

    if (next) {
      const isCup = next.stage === "cup";
      const matchday = list.filter((f) => f.stage === "league").indexOf(next) + 1;
      const nextHome = teamByName(next.home ? c.team : next.opponent);
      const nextAway = teamByName(next.home ? next.opponent : c.team);
      $("dashSub").textContent = (isManager ? "Manager · " : "") + (isCup
        ? next.comp + " · " + next.round + ". Win or you are out."
        : "League run — " + playedInBlock + " of " + list.length + " played.");
      $("nextClubs").innerHTML =
        `<img src="${nextHome.logo}" alt="${escapeHtml(nextHome.name)} badge" loading="lazy">` +
        `<span>VS</span>` +
        `<img src="${nextAway.logo}" alt="${escapeHtml(nextAway.name)} badge" loading="lazy">`;
      $("nextMatchText").textContent = next.home ? c.team + " vs " + next.opponent : next.opponent + " vs " + c.team;
      const cupKit = isCup ? tournamentKitFor(next.comp) : null;
      const needsJersey = Boolean(cupKit && !ownsTournamentKit(c, next.comp));
      $("nextMatchMeta").textContent =
        next.date + " · " +
        (isCup ? next.comp.toUpperCase() + " · " + next.round.toUpperCase() : "LEAGUE · MATCHDAY " + matchday) +
        " · " + (next.home ? "HOME" : "AWAY") +
        (cupKit ? " · JERSEY: " + cupKit.name.toUpperCase() + (needsJersey ? " · £5,000 NEEDED" : " ✓") : "");
      $("playNextBtn").textContent = needsJersey
        ? "GET " + cupKit.name.toUpperCase() + " · " + fmtMoney(cupKit.price)
        : isCup ? "PLAY " + next.round.toUpperCase() + " →" : "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = false;
    } else {
      $("dashSub").textContent = (isManager ? "Manager · " : "") + "Your next fixtures are being scheduled.";
      $("nextClubs").innerHTML = "";
      $("nextMatchText").textContent = "No fixture scheduled";
      $("nextMatchMeta").textContent = "Check back in a moment.";
      $("playNextBtn").textContent = "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = true;
    }

    $("seasonTag").textContent = next && next.stage === "cup"
      ? next.comp + " · " + next.round
      : "League run · " + playedInBlock + "/" + list.length;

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
    }
    $("managerNote").textContent = note;

    $("formBars").innerHTML = played.length
      ? played.slice(-6).map((f) => `<i class="${resultOf(f).toLowerCase()}">${resultOf(f)}</i>`).join("")
      : '<i style="width:auto;padding:0 10px">No matches played yet</i>';

    $("trophyList").innerHTML = c.trophies.length
      ? c.trophies.map((t) => `<span class="trophy">🏆 ${escapeHtml(t.name)}</span>`).join("")
      : '<span class="trophy empty">No trophies yet — win a tournament to fill the cabinet.</span>';

    $("fixtureTag").textContent = next && next.stage === "cup"
      ? next.comp + " · " + next.round
      : "League · " + playedInBlock + "/" + list.length;

    $("squadPanel").classList.toggle("hidden", !isManager);
    if (isManager) renderSquad(c);

    $("schedule").innerHTML = list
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
        const comp = f.stage === "cup" ? f.comp + " · " + f.round : "League";
        const mark = f.done ? f.scoreFor + "–" + f.scoreAgainst : isNext ? "▶" : "—";
        const rowHome = teamByName(f.home ? c.team : f.opponent);
        const rowAway = teamByName(f.home ? f.opponent : c.team);
        return (
          `<div class="match ${f.done ? "done" : isNext ? "next" : f.skipped ? "skipped" : ""}">` +
          `<div class="date">${f.date}<br><span>${f.home ? "HOME" : "AWAY"}</span></div>` +
          `<div><b><img class="row-logo" src="${rowHome.logo}" alt="" loading="lazy">${escapeHtml(rowHome.name)} <em class="vs">vs</em> <img class="row-logo" src="${rowAway.logo}" alt="" loading="lazy">${escapeHtml(rowAway.name)}</b>` +
          `<div class="status">${comp} · ${status}</div></div>` +
          `<div class="mark">${mark}</div></div>`
        );
      })
      .join("");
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
    $("howToBtn").addEventListener("click", () => openModal("How to play", HOW_TO_PLAY));
    $("resetCareerBtn").addEventListener("click", retirePlayerCareer);
    $("shopBtn").addEventListener("click", () => go("shop"));
    $("shopBtn2").addEventListener("click", () => go("shop"));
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
      `<div class="stadium-thumb st-${s.id}" aria-hidden="true">` +
      `<span class="sky"></span><span class="stand stand-back"></span><span class="crowd"></span>` +
      `<span class="stands side"></span><span class="flood f1"></span><span class="flood f2"></span>` +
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

  function jerseyCard(kit, c) {
    const owned = c.ownedTournamentKits.includes(kit.id);
    return (
      `<article class="jersey-card${owned ? " owned" : ""}" style="--jersey:${kit.primary};--jersey-trim:${kit.secondary};--jersey-shorts:${kit.shorts};--jersey-accent:${kit.accent}">` +
      `<div class="jersey-mini" aria-hidden="true"><i></i><span>${owned ? "✓" : "£5K"}</span></div>` +
      `<div class="jersey-copy"><small>${escapeHtml(kit.tournament)}</small><b>${escapeHtml(kit.name)}</b><p>${escapeHtml(kit.blurb)}</p></div>` +
      `<button class="btn ${owned ? "btn-quiet" : "btn-primary"} btn-small" type="button" data-jersey="${kit.id}"${owned ? " disabled" : ""}>${owned ? "OWNED" : "BUY · " + fmtMoney(kit.price)}</button>` +
      `</article>`
    );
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
    $("jerseyGrid").innerHTML = D.tournamentKits.map((k) => jerseyCard(k, c)).join("");
    $("jerseyTag").textContent = c.ownedTournamentKits.length + " of " + D.tournamentKits.length + " owned";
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

  function buyTournamentKit(id) {
    const user = loadUser();
    if (!user || !user.career) return false;
    const c = user.career;
    const kit = D.tournamentKits.find((k) => k.id === id);
    if (!kit) return false;
    if (c.ownedTournamentKits.includes(kit.id)) return true;
    if (!spend(c, kit.price)) {
      toast("Not enough funds. The " + kit.name + " costs " + fmtMoney(kit.price) + ".");
      return false;
    }
    c.ownedTournamentKits.push(kit.id);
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
      const btn = e.target.closest("[data-jersey]");
      if (btn && !btn.disabled) buyTournamentKit(btn.dataset.jersey);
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

  /* ---------------- match engine ---------------- */

  let match = null;
  let cupNews = null;
  let battleTimer = null;
  const BATTLE_TURNS = 12;

  function resetMatchState() {
    match = null;
    gameActive = false;
    clearTimeout(battleTimer);
  }

  function battleSay(text, done) {
    const el = $("matchMessage");
    const seq = match ? match.seq : 0;
    let i = 0;
    clearTimeout(battleTimer);
    el.textContent = "";
    const step = () => {
      if (!match || match.seq !== seq) return;
      el.textContent = text.slice(0, i);
      i += 1;
      if (i <= text.length) battleTimer = setTimeout(step, 14);
      else if (done) done();
    };
    step();
  }

  function updateBattleHud() {
    if (!match) return;
    const left = match.home ? match.myGoals : match.oppGoals;
    const right = match.home ? match.oppGoals : match.myGoals;
    $("score").textContent = left + " - " + right;
    $("matchClock").textContent = Math.min(90, 5 + (match.turn - 1) * 7) + "'";
    $("turnCount").textContent = "TURN " + Math.min(match.turn, BATTLE_TURNS) + " / " + BATTLE_TURNS;
    $("homeMomentum").style.width = clamp(match.home ? match.momentum : match.oppMomentum, 0, 100) + "%";
    $("awayMomentum").style.width = clamp(match.home ? match.oppMomentum : match.momentum, 0, 100) + "%";
  }

  function flashPitch(kind) {
    const flash = $("battleFlash");
    flash.className = "battle-flash";
    void flash.offsetWidth;
    flash.classList.add(kind);
    battleTimer = setTimeout(() => flash.classList.remove(kind), 950);
  }

  function startMatch(index) {
    const user = loadUser();
    if (!user || !user.career) { go("dashboard"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f || f.done || f.skipped) return;

    applyStadiumScene(c, f);
    clearTimeout(battleTimer);
    match = {
      index,
      home: f.home,
      myGoals: 0,
      oppGoals: 0,
      actions: 0,
      turn: 1,
      momentum: 20,
      oppMomentum: 15,
      busy: false,
      seq: 1
    };
    gameActive = true;

    const block = c.fixtures.filter((x) => x.block === f.block);
    const matchday = block.filter((x) => x.stage === "league").indexOf(f) + 1;
    const homeClub = teamByName(f.home ? c.team : f.opponent);
    const awayClub = teamByName(f.home ? f.opponent : c.team);
    $("homeTeam").textContent = homeClub.name;
    $("awayTeam").textContent = awayClub.name;
    $("gameHomeLogo").src = homeClub.logo;
    $("gameHomeLogo").alt = homeClub.name + " badge";
    $("gameAwayLogo").src = awayClub.logo;
    $("gameAwayLogo").alt = awayClub.name + " badge";
    $("gameTitle").textContent = f.stage === "cup" ? f.comp + " · " + f.round : "Matchday " + matchday;
    $("gameSub").textContent =
      f.date + " · " + (f.stage === "cup" ? f.comp.toUpperCase() : "LEAGUE") + " · " + (f.home ? "HOME" : "AWAY");
    $("matchComp").textContent = f.stage === "cup" ? f.comp.toUpperCase() + " · " + f.round.toUpperCase() : "PROKICK LEAGUE";
    const kit = kitForFixture(c, f);
    $("kitWorn").textContent = "WEARING " + (kit.tournament ? kit.tournament.name.toUpperCase() : "HOME KIT");
    $("battleSpeaker").textContent = f.stage === "cup" ? "TOURNAMENT" : "COACH";
    $("matchMessage").textContent = f.stage === "cup"
      ? "The " + f.comp + " " + f.round.toLowerCase() + " begins. Win or go home."
      : "Kick-off! Make your mark in this fixture.";
    updateBattleHud();
    setControlsEnabled(true);
    moveBall(50, 50);
    go("game");
    battleSay(f.stage === "cup"
      ? "The " + f.comp + " " + f.round.toLowerCase() + " begins. Win or go home."
      : "Kick-off! The crowd is up. What will you do?", null);
  }

  function setControlsEnabled(enabled) {
    $$("#matchControls button").forEach((b) => { b.disabled = !enabled; });
  }

  function moveBall(left, top) {
    const ball = $("ball");
    ball.style.left = Math.max(4, Math.min(92, left)) + "%";
    ball.style.top = Math.max(6, Math.min(90, top)) + "%";
  }

  function opponentTurn() {
    if (!match) return;
    const danger = match.oppMomentum >= 70;
    const scored = Math.random() < (danger ? 0.5 : 0.3);
    let text;
    if (scored) {
      match.oppGoals += 1;
      match.oppMomentum = 10;
      text = D.matchMessages.conceded;
      flashPitch("conceded");
      moveBall(78, 50);
    } else {
      match.oppMomentum = clamp(match.oppMomentum + 12, 0, 100);
      text = danger
        ? "They pile forward, but your back line blocks the shot!"
        : "The opposition probe forward. Your defence holds firm.";
      moveBall(66, 35 + Math.random() * 30);
    }
    updateBattleHud();
    battleSay(text, () => {
      if (!match) return;
      if (match.turn >= BATTLE_TURNS) {
        battleSay("That is the full-time whistle. The referee checks the score...", () => {
          battleTimer = setTimeout(finishMatch, 900);
        });
        return;
      }
      match.busy = false;
      setControlsEnabled(true);
      battleTimer = setTimeout(() => {
        if (!match) return;
        $("matchMessage").textContent = "Your move. Choose an action.";
      }, 500);
    });
  }

  // Turn-based ProKick battle: each action is answered by an opponent turn.
  // A shot keeps the original 58% scoring rule; it rises to 70% on full momentum.
  function matchAction(action) {
    if (!match || match.busy) return;
    match.busy = true;
    match.actions += 1;
    match.turn += 1;
    setControlsEnabled(false);

    const M = D.matchMessages;
    let text = M[action] || "";
    if (action === "pass") {
      match.momentum = clamp(match.momentum + 12, 0, 100);
      moveBall(40, 30 + Math.random() * 40);
    } else if (action === "dribble") {
      match.momentum = clamp(match.momentum + 20, 0, 100);
      match.oppMomentum = clamp(match.oppMomentum - 6, 0, 100);
      moveBall(58, 25 + Math.random() * 50);
    } else if (action === "defend") {
      match.momentum = clamp(match.momentum + 6, 0, 100);
      match.oppMomentum = clamp(match.oppMomentum - 22, 0, 100);
      text = "You press high and win the ball back. The crowd roars.";
      moveBall(44, 40 + Math.random() * 20);
    } else if (action === "shoot") {
      const chance = match.momentum >= 90 ? 0.7 : 0.58;
      if (Math.random() < chance) {
        match.myGoals += 1;
        text = M.goal;
        flashPitch("goal");
        moveBall(84, 50);
      } else {
        text = "You shoot — the keeper gets a strong hand to it!";
        moveBall(78, 42 + Math.random() * 16);
      }
      match.momentum = 5;
    }

    updateBattleHud();
    battleSay(text, () => {
      if (!match) return;
      battleTimer = setTimeout(opponentTurn, 650);
    });
  }

  function resolveCup(c, f) {
    let won = f.scoreFor > f.scoreAgainst;
    let lost = f.scoreFor < f.scoreAgainst;
    if (f.scoreFor === f.scoreAgainst) {
      won = Math.random() < 0.5;
      f.pens = won ? "4–3" : "3–4";
      lost = !won;
    }
    f.won = won;

    if (lost) {
      c.fixtures.forEach((x) => {
        if (x.block === f.block && !x.done) x.skipped = true;
      });
      cupNews = {
        won: false,
        title: "Knocked out",
        body: `<p>Eliminated in the ${escapeHtml(f.comp)} ${f.round.toLowerCase()} by <b>${escapeHtml(f.opponent)}</b>.</p>
               <p>League football returns now — four matches, then the next tournament.</p>`
      };
    } else if (f.round === "Final") {
      c.trophies.push({ name: f.comp, year: new Date().getFullYear() });
      if (c.mode === "manager" && c.managerStats) c.managerStats.trophies += 1;
      cupNews = {
        won: true,
        title: f.comp + " champions!",
        body: `<p>You lift the <b>${escapeHtml(f.comp)}</b>! That is trophy number ${c.trophies.length} in your cabinet.</p>
               <p>Four league matches follow, then the next tournament.</p>`
      };
    }
  }

  function finishMatch() {
    if (!match) return;
    const user = loadUser();
    if (!user || !user.career) { resetMatchState(); go("login"); return; }
    const c = user.career;
    const f = c.fixtures[match.index];
    if (!f || f.done || f.skipped) { resetMatchState(); go("dashboard"); return; }

    // Original rule: end a match without doing anything and you lose 0-1.
    if (match.actions === 0) match.oppGoals = 1;

    f.done = true;
    f.scoreFor = match.myGoals;
    f.scoreAgainst = match.oppGoals;
    f.goals = match.myGoals;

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

    if (f.stage === "cup") resolveCup(c, f);
    const payout = awardMatchMoney(c, f);
    refreshSchedule(c);
    saveCareer(c);

    const res = resultOf(f);
    let verdict = res === "W" ? "Win" : res === "L" ? "Loss" : "Draw";
    if (f.stage === "cup") {
      verdict = f.won ? (f.round === "Final" ? "Champions" : "Through") : "Eliminated";
    }
    toast(
      "Full time: " + f.scoreFor + "–" + f.scoreAgainst +
      (f.pens ? " (" + f.pens + " pens)" : "") + " · " + verdict +
      " · +" + fmtMoney(payout.total)
    );

    resetMatchState();
    go("dashboard");

    if (cupNews) {
      const news = cupNews;
      cupNews = null;
      openModal(news.title, news.body);
    }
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

  function wireMatch() {
    $$("#matchControls button").forEach((btn) => {
      btn.addEventListener("click", () => matchAction(btn.dataset.action));
    });
    $("finishBtn").addEventListener("click", finishMatch);
    $("backToCareer").addEventListener("click", () => (match ? leaveMatch() : go("dashboard")));
    $("playNextBtn").addEventListener("click", () => {
      const user = loadUser();
      if (!user || !user.career) { go("login"); return; }
      const c = user.career;
      refreshSchedule(c);
      const next = nextFixtureIndex(c);
      if (next < 0) { saveCareer(c); renderDashboard(); return; }
      beginFixture(next);
    });
  }

  function renderTournamentPanel(c, list, next) {
    const inCup = list.some((f) => f.stage === "cup");
    const name = inCup
      ? list.find((f) => f.stage === "cup").comp
      : D.tournaments[Math.floor(c.blockIndex / 2) % D.tournaments.length];
    const kit = tournamentKitFor(name);
    const owned = ownsTournamentKit(c, name);
    const cupFixtures = list.filter((f) => f.stage === "cup");
    $("tournamentTitle").textContent = name;
    $("tournamentTag").textContent = inCup
      ? (next && next.stage === "cup" ? "In progress · " + next.round : "Complete")
      : "Next tournament";
    $("tournamentBlurb").textContent = inCup
      ? "Three knockout rounds. Lose any round and you are out; win all three and lift the trophy."
      : "Win your league run to stay sharp. The next knockout tournament follows and every round is sudden death.";

    $("tournamentBracket").innerHTML = D.cupRounds.map((round) => {
      const f = cupFixtures.find((x) => x.round === round);
      let state = "pending";
      let line = "Not played";
      if (f && f.done) {
        state = f.won ? "won" : "lost";
        line = f.scoreFor + "–" + f.scoreAgainst + (f.pens ? " (" + f.pens + " pens)" : "");
      } else if (f && next && next === f) {
        state = "current";
        line = "Next match";
      }
      return `<div class="bracket-round ${state}"><span>${round}</span><b>${escapeHtml(f ? f.opponent : "To be decided")}</b><small>${line}</small></div>`;
    }).join("");

    if (!kit) { $("tournamentJersey").innerHTML = ""; return; }
    $("tournamentJersey").innerHTML =
      `<span class="jersey-mini" style="--jersey:${kit.primary};--jersey-trim:${kit.secondary}"><i></i></span>` +
      `<div><b>${escapeHtml(kit.name)}</b><small>${owned ? "Owned — your squad wears it in every " + escapeHtml(name) + " round." : "Required to enter " + escapeHtml(name) + " · " + fmtMoney(kit.price)}</small></div>` +
      (owned
        ? `<span class="tag">READY</span>`
        : `<button class="btn btn-primary" type="button" id="buyCupKitBtn">BUY JERSEY · ${fmtMoney(kit.price)}</button>`);
    const buyBtn = $("buyCupKitBtn");
    if (buyBtn) buyBtn.addEventListener("click", () => {
      buyTournamentKit(kit.id);
      renderDashboard();
    });
  }

  function beginFixture(index) {
    const user = loadUser();
    if (!user || !user.career) { go("login"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f) return;
    const kit = f.stage === "cup" ? tournamentKitFor(f.comp) : null;
    if (kit && !ownsTournamentKit(c, f.comp)) {
      openModal(
        "Tournament jersey required",
        `<p>Every tournament has its own kit. You need the <b>${escapeHtml(kit.name)}</b> to play the ${escapeHtml(f.comp)} ${f.round.toLowerCase()}.</p>` +
        `<p>Price: <b>${fmtMoney(kit.price)}</b>. Your squad will wear it for every round of this tournament.</p>` +
        (c.money < kit.price ? `<p>You currently have <b>${fmtMoney(c.money)}</b>. Win more matches or claim your match earnings, then return to the shop.</p>` : ""),
        "BUY & KICK OFF · " + fmtMoney(kit.price),
        () => {
          if (!buyTournamentKit(kit.id)) { activeShopTab = "jerseys"; go("shop"); return; }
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



