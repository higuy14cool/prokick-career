/* ProKick Career — app logic */
(function () {
  "use strict";

  const D = window.PK_DATA;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const VIEWS = ["home", "signup", "login", "setup", "dashboard", "game"];
  const USERS_KEY = "prokick.users.v1";
  const SESSION_KEY = "prokick.session.v1";
  const FORMAT = 2;
  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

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
    if (user.career && user.career.format !== FORMAT) {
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

  function newCareer(teamIndex, player, position, shirt, style) {
    const team = D.teams[teamIndex];
    return {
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
      nextDate: toISO(new Date())
    };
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
    if (!c || c.format === FORMAT) {
      if (c) {
        if (!Array.isArray(c.fixtures)) c.fixtures = [];
        if (!Array.isArray(c.trophies)) c.trophies = [];
        if (!c.stats) c.stats = { apps: 0, goals: 0, assists: 0 };
        if (typeof c.blockIndex !== "number") c.blockIndex = 0;
        if (!c.nextDate) c.nextDate = toISO(new Date());
        refreshSchedule(c);
      }
      return c;
    }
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
    refreshSchedule(c);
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
    if ((view === "dashboard" || view === "game") && !user) view = "login";
    if (view === "dashboard" && user && !user.career) view = "setup";
    if (view === "game" && (!user || !user.career || !match)) view = "dashboard";
    if (view === "setup" && (!user || user.career)) view = "dashboard";

    currentView = view;
    VIEWS.forEach((v) => $("view-" + v).classList.toggle("hidden", v !== view));

    const signedIn = Boolean(user);
    $("userPill").classList.toggle("hidden", !signedIn);
    $("logoutBtn").classList.toggle("hidden", !signedIn);
    if (signedIn) $("userPill").textContent = "PLAYER · " + user.username.toUpperCase();

    if (view === "dashboard") renderDashboard();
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
    if (refreshSchedule(c)) saveCareer(c);

    const nextIndex = nextFixtureIndex(c);
    const block = blockOf(c);
    const list = c.fixtures.filter((f) => f.block === block);
    const next = nextIndex >= 0 ? c.fixtures[nextIndex] : null;
    const played = c.fixtures.filter((f) => f.done);
    const wins = played.filter((f) => resultOf(f) === "W").length;
    const draws = played.filter((f) => resultOf(f) === "D").length;
    const losses = played.filter((f) => resultOf(f) === "L").length;
    const playedInBlock = list.filter((f) => f.done).length;

    $("dashTitle").textContent = c.team + " Career";
    $("dashUser").textContent = "SIGNED IN: " + user.username.toUpperCase();
    $("apps").textContent = c.stats.apps;
    $("goals").textContent = c.stats.goals;
    $("assists").textContent = c.stats.assists;
    $("trophies").textContent = c.trophies.length;
    $("profileInitial").textContent = c.player.charAt(0).toUpperCase();
    $("profileName").textContent = c.player;
    $("profileMeta").textContent = c.position + " · #" + c.shirt + " · " + c.style;
    $("profileClub").textContent = "Club: " + c.team;
    $("profileOvr").textContent = c.ovr;
    $("wins").textContent = wins;
    $("draws").textContent = draws;
    $("losses").textContent = losses;

    if (next) {
      const isCup = next.stage === "cup";
      const matchday = list.filter((f) => f.stage === "league").indexOf(next) + 1;
      const nextHome = teamByName(next.home ? c.team : next.opponent);
      const nextAway = teamByName(next.home ? next.opponent : c.team);
      $("dashSub").textContent = isCup
        ? next.comp + " · " + next.round + ". Win or you are out."
        : "League run — " + playedInBlock + " of " + list.length + " played.";
      $("nextClubs").innerHTML =
        `<img src="${nextHome.logo}" alt="${escapeHtml(nextHome.name)} badge" loading="lazy">` +
        `<span>VS</span>` +
        `<img src="${nextAway.logo}" alt="${escapeHtml(nextAway.name)} badge" loading="lazy">`;
      $("nextMatchText").textContent = next.home ? c.team + " vs " + next.opponent : next.opponent + " vs " + c.team;
      $("nextMatchMeta").textContent =
        next.date + " · " +
        (isCup ? next.comp.toUpperCase() + " · " + next.round.toUpperCase() : "LEAGUE · MATCHDAY " + matchday) +
        " · " + (next.home ? "HOME" : "AWAY");
      $("playNextBtn").textContent = isCup ? "PLAY " + next.round.toUpperCase() + " →" : "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = false;
    } else {
      $("dashSub").textContent = "Your next fixtures are being scheduled.";
      $("nextClubs").innerHTML = "";
      $("nextMatchText").textContent = "No fixture scheduled";
      $("nextMatchMeta").textContent = "Check back in a moment.";
      $("playNextBtn").textContent = "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = true;
    }

    $("seasonTag").textContent = next && next.stage === "cup"
      ? next.comp + " · " + next.round
      : "League run · " + playedInBlock + "/" + list.length;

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

  const HOW_TO_PLAY = `<ul>
      <li>Choose a club, then create your player and sign your contract.</li>
      <li>Play four league matches. Then comes the <b>Apex Cup</b>: quarter-final, semi-final and final.</li>
      <li>Win the final to lift the trophy. Lose any round and you are eliminated — the rest of that cup is over.</li>
      <li>Either way, four more league games follow, then the next tournament. The cycle keeps going.</li>
      <li><b>Shoot</b> to try to score (the keeper can save, and they can counter), <b>pass</b> to keep the move alive, <b>dribble</b> to beat your marker and <b>defend</b> to win the ball back.</li>
      <li>Hit <b>END MATCH &amp; SAVE RESULT</b> to bank the scoreline. Everything is stored in this browser only.</li>
      <li>You can delete your account at any time from the career hub or the login screen.</li>
    </ul>`;

  function wireDashboard() {
    $("howToBtn").addEventListener("click", () => openModal("How to play", HOW_TO_PLAY));
    $("resetCareerBtn").addEventListener("click", () => {
      openModal(
        "Retire and restart?",
        "<p>This ends your current career and lets you create a new player. Your goals, results and trophies will be erased. Your account stays.</p>",
        "RETIRE CAREER",
        () => {
          const users = readUsers();
          const key = getSession();
          if (!users[key]) return;
          users[key].career = null;
          writeUsers(users);
          toast("Career retired. Time for a new story.");
          go("setup");
        }
      );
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


  /* ---------------- match engine ---------------- */

  let match = null;
  let cupNews = null;

  function resetMatchState() {
    match = null;
    gameActive = false;
  }

  function startMatch(index) {
    const user = loadUser();
    if (!user || !user.career) { go("dashboard"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f || f.done || f.skipped) return;

    match = { index, home: f.home, myGoals: 0, oppGoals: 0, actions: 0 };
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
    $("matchMessage").textContent = "Kick-off! Make your mark in this fixture.";
    $("score").textContent = "0 - 0";
    setControlsEnabled(true);
    moveBall(50, 50);
    go("game");
  }

  function setScore() {
    const left = match.home ? match.myGoals : match.oppGoals;
    const right = match.home ? match.oppGoals : match.myGoals;
    $("score").textContent = left + " - " + right;
  }

  function setControlsEnabled(enabled) {
    $$("#matchControls button").forEach((b) => { b.disabled = !enabled; });
  }

  function moveBall(left, top) {
    const ball = $("ball");
    ball.style.left = Math.max(4, Math.min(92, left)) + "%";
    ball.style.top = Math.max(6, Math.min(90, top)) + "%";
  }

  // Original ProKick rules: PASS/SHOOT/DRIBBLE/DEFEND resolve instantly.
  // A shot scores when random > 0.58 and can still let them counter when random > 0.82.
  function matchAction(action) {
    if (!match) return;
    match.actions++;
    const M = D.matchMessages;
    let text = M[action] || "";

    if (action === "shoot") {
      if (Math.random() > 0.58) {
        match.myGoals++;
        text = M.goal;
      }
      if (Math.random() > 0.82) {
        match.oppGoals++;
        text = M.conceded;
      }
    }

    setScore();
    $("matchMessage").textContent = text;
    moveBall(35 + Math.random() * 35, 20 + Math.random() * 60);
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
    c.stats.apps += 1;
    c.stats.goals += match.myGoals;

    if (f.stage === "cup") resolveCup(c, f);
    refreshSchedule(c);
    saveCareer(c);

    const res = resultOf(f);
    let verdict = res === "W" ? "Win" : res === "L" ? "Loss" : "Draw";
    if (f.stage === "cup") {
      verdict = f.won ? (f.round === "Final" ? "Champions" : "Through") : "Eliminated";
    }
    toast(
      "Full time: " + f.scoreFor + "–" + f.scoreAgainst +
      (f.pens ? " (" + f.pens + " pens)" : "") + " · " + verdict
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
      startMatch(next);
    });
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



