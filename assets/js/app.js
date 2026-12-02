/* ProKick Career — app logic */
(function () {
  "use strict";

  const D = window.PK_DATA;
  const $ = (id) => document.getElementById(id);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const VIEWS = ["home", "signup", "login", "setup", "dashboard", "game"];
  const USERS_KEY = "prokick.users.v1";
  const SESSION_KEY = "prokick.session.v1";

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

  /* ---------------- routing ---------------- */

  let currentView = "home";
  let gameActive = false;

  function go(view) {
    if (!VIEWS.includes(view)) view = "home";
    const user = currentUser();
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
      if (!record || (await hashPassword(pass, record.salt)) !== record.hash) {
        error.textContent = "Incorrect username or password.";
        return;
      }
      setSession(key);
      e.target.reset();
      go(record.career ? "dashboard" : "setup");
    });
  }

  /* ---------------- player setup ---------------- */

  let selectedTeam = null;

  function renderTeams() {
    $("teams").innerHTML = D.teams
      .map(
        (t, i) =>
          `<button type="button" class="team${selectedTeam === i ? " selected" : ""}" role="radio" aria-checked="${selectedTeam === i}" data-team="${i}" style="--crest:${t.color}">` +
          `<span class="crest">${t.crest}</span><b>${t.name}</b><small>${t.abbr}</small></button>`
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

      users[key].career = {
        team: team.name,
        teamIndex: selectedTeam,
        player: name,
        position: $("position").value,
        shirt,
        style: $("style").value,
        ovr: 68 + Math.floor(Math.random() * 7),
        fixtures: D.opponents.map((opponent, i) => ({
          opponent,
          date: D.dates[i],
          home: i % 2 === 0,
          done: false,
          scoreFor: null,
          scoreAgainst: null,
          goals: 0,
          assists: 0,
          rating: null
        })),
        stats: { apps: 0, goals: 0, assists: 0, ratingSum: 0 }
      };
      writeUsers(users);
      toast("Contract signed! Welcome to " + team.name + ".");
      go("dashboard");
    });
  }

  /* ---------------- dashboard ---------------- */

  function saveCareer(career) {
    const users = readUsers();
    const key = getSession();
    if (!users[key]) return;
    users[key].career = career;
    writeUsers(users);
  }

  function avgRating(career) {
    if (!career.stats.apps) return null;
    return career.stats.ratingSum / career.stats.apps;
  }

  function resultOf(f) {
    if (!f.done) return null;
    if (f.scoreFor > f.scoreAgainst) return "W";
    if (f.scoreFor < f.scoreAgainst) return "L";
    return "D";
  }

  function clubCrest(teamName) {
    const team = D.teams.find((t) => t.name === teamName);
    return team ? team : { crest: teamName.charAt(0), color: "#5cc8ff" };
  }

  function nextFixtureIndex(career) {
    return career.fixtures.findIndex((f) => !f.done);
  }

  function renderDashboard() {
    const user = currentUser();
    if (!user || !user.career) { go("setup"); return; }
    const c = user.career;
    const nextIndex = nextFixtureIndex(c);
    const avg = avgRating(c);
    const played = c.fixtures.filter((f) => f.done);
    const wins = played.filter((f) => resultOf(f) === "W").length;
    const draws = played.filter((f) => resultOf(f) === "D").length;
    const losses = played.filter((f) => resultOf(f) === "L").length;

    $("dashTitle").textContent = c.team + " Career";
    $("dashSub").textContent = nextIndex >= 0 ? "Your season is underway. Make every appearance count." : "Season complete — review your record and decide what comes next.";
    $("dashUser").textContent = "SIGNED IN: " + user.username.toUpperCase();
    $("apps").textContent = c.stats.apps;
    $("goals").textContent = c.stats.goals;
    $("assists").textContent = c.stats.assists;
    $("rating").textContent = avg ? avg.toFixed(1) : "–";
    $("profileInitial").textContent = c.player.charAt(0).toUpperCase();
    $("profileName").textContent = c.player;
    $("profileMeta").textContent = c.position + " · #" + c.shirt + " · " + c.style;
    $("profileClub").textContent = "Club: " + c.team;
    $("profileOvr").textContent = c.ovr;
    $("wins").textContent = wins;
    $("draws").textContent = draws;
    $("losses").textContent = losses;
    $("seasonTag").textContent = played.length + " of " + c.fixtures.length + " played";

    const next = nextIndex >= 0 ? c.fixtures[nextIndex] : null;
    if (next) {
      $("nextMatchText").textContent = next.home ? c.team + " vs " + next.opponent : next.opponent + " vs " + c.team;
      $("nextMatchMeta").textContent = next.date + " · MATCHDAY " + (nextIndex + 1) + " · " + (next.home ? "HOME" : "AWAY");
      $("playNextBtn").textContent = "PLAY NEXT MATCH →";
      $("playNextBtn").disabled = false;
    } else {
      $("nextMatchText").textContent = "Season complete";
      $("nextMatchMeta").textContent = "All 6 fixtures played. Final record: " + wins + "W " + draws + "D " + losses + "L.";
      $("playNextBtn").textContent = "VIEW SEASON SUMMARY →";
      $("playNextBtn").disabled = false;
    }

    const lastPlayed = played[played.length - 1];
    let note;
    if (lastPlayed) {
      if (lastPlayed.rating >= 7.5) note = D.notes.great;
      else if (lastPlayed.rating >= 6.8) note = D.notes.good;
      else if (lastPlayed.rating >= 6.0) note = D.notes.average;
      else note = D.notes.bad;
    } else {
      note = "The gaffer hands you the shirt: 'Show me what you've got. Win your duels, take your chances.'";
    }
    $("managerNote").textContent = nextIndex < 0 ? D.notes.seasonEnd : note;

    $("formBars").innerHTML = played.length
      ? played.map((f) => `<i class="${resultOf(f).toLowerCase()}">${resultOf(f)}</i>`).join("")
      : '<i style="width:auto;padding:0 10px">No matches played yet</i>';

    $("fixtureTag").textContent = played.length === c.fixtures.length ? "Season complete" : "League season";
    $("schedule").innerHTML = c.fixtures
      .map((f, i) => {
        const res = resultOf(f);
        const mark = f.done
          ? `${f.scoreFor}–${f.scoreAgainst}`
          : i === nextIndex
            ? '<span style="color:var(--blue)">▶ NEXT</span>'
            : "—";
        const rating = f.done && f.rating ? ` · RATING ${f.rating.toFixed(1)}` : "";
        return (
          `<div class="match ${f.done ? "done" : i === nextIndex ? "next" : ""}">` +
          `<div class="date">${f.date}<br><span>${f.home ? "HOME" : "AWAY"}</span></div>` +
          `<div><b>${f.home ? c.team + " vs " + f.opponent : f.opponent + " vs " + c.team}</b>` +
          `<div class="status">${f.done ? "FINAL" + (res ? " · " + res : "") + rating : i === nextIndex ? "NEXT FIXTURE" : "SCHEDULED"}</div></div>` +
          `<div class="mark">${mark}</div></div>`
        );
      })
      .join("");
  }

  const HOW_TO_PLAY = `<ul>
      <li>Choose a club, then create your player and sign your contract.</li>
      <li>Play each of your six fixtures. Every action takes a few minutes off the clock.</li>
      <li><b>Shoot</b> to score, <b>pass</b> to set up a teammate, <b>dribble</b> to beat your marker and <b>defend</b> to protect your lead.</li>
      <li>Your match rating rises with good decisions and goals. Goals, assists and results are saved to your career.</li>
      <li>At 90 minutes hit <b>FULL TIME</b> to save the result. Everything is stored in this browser only.</li>
    </ul>`;

  function wireDashboard() {
    $("howToBtn").addEventListener("click", () => openModal("How to play", HOW_TO_PLAY));
    $("resetCareerBtn").addEventListener("click", () => {
      openModal(
        "Retire and restart?",
        "<p>This ends your current career and lets you create a new player. Your goals, assists and results will be erased. Your account stays.</p>",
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
  }

  /* ---------------- match engine ---------------- */

  let match = null;

  function log(text, type) {
    if (!match) return;
    match.log.unshift({ minute: Math.min(90, match.minute), text, type: type || "" });
    $("commentary").innerHTML = match.log
      .map((l) => `<p class="${l.type}"><span class="min">${l.minute}'</span>${l.text}</p>`)
      .join("");
  }

  function pick(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function resetMatchState() {
    match = null;
    gameActive = false;
  }

  function startMatch(index) {
    const user = currentUser();
    if (!user || !user.career) { go("dashboard"); return; }
    const c = user.career;
    const f = c.fixtures[index];
    if (!f || f.done) return;

    match = {
      index,
      home: f.home,
      minute: 0,
      myGoals: 0,
      oppGoals: 0,
      rating: 6.5,
      goals: 0,
      assists: 0,
      actions: 0,
      log: []
    };
    gameActive = true;

    const myTeam = clubCrest(c.team);
    const oppTeam = clubCrest(f.opponent);
    const homeName = f.home ? c.team : f.opponent;
    const awayName = f.home ? f.opponent : c.team;
    const homeCrest = f.home ? myTeam : oppTeam;
    const awayCrest = f.home ? oppTeam : myTeam;

    $("homeTeam").textContent = homeName;
    $("awayTeam").textContent = awayName;
    $("homeCrest").textContent = homeCrest.crest;
    $("homeCrest").style.setProperty("--crest", homeCrest.color);
    $("awayCrest").textContent = awayCrest.crest;
    $("awayCrest").style.setProperty("--crest", awayCrest.color);
    $("gameTitle").textContent = f.home ? c.team + " vs " + f.opponent : f.opponent + " vs " + c.team;
    $("gameSub").textContent = f.date + " · MATCHDAY " + (index + 1) + " · " + (f.home ? "HOME" : "AWAY");
    $("finishBtn").classList.add("hidden");
    $("commentary").innerHTML = "";
    $("matchMessage").textContent = "Kick-off! Make your mark in this fixture.";
    setClockAndScore();
    setRatingChip();
    setControlsEnabled(true);
    moveBall(50, 50);
    log("Kick-off at " + (f.home ? "home" : "the away ground") + ".", "");
    go("game");
  }

  function setClockAndScore() {
    const left = match.home ? match.myGoals : match.oppGoals;
    const right = match.home ? match.oppGoals : match.myGoals;
    $("score").textContent = left + " – " + right;
    $("clock").textContent = Math.min(90, match.minute) + "'";
  }

  function setRatingChip() {
    $("ratingChip").textContent = "RATING " + match.rating.toFixed(1);
  }

  function setControlsEnabled(enabled) {
    $$("#matchControls button").forEach((b) => { b.disabled = !enabled; });
  }

  function moveBall(left, top) {
    const ball = $("ball");
    ball.style.left = Math.max(4, Math.min(92, left)) + "%";
    ball.style.top = Math.max(6, Math.min(90, top)) + "%";
    ball.classList.remove("pop");
    void ball.offsetWidth;
    ball.classList.add("pop");
    const you = $("youDot");
    you.style.left = (20 + Math.random() * 20) + "%";
    you.style.top = (25 + Math.random() * 50) + "%";
  }

  function addRating(delta) {
    match.rating = Math.max(3.5, Math.min(10, match.rating + delta));
    setRatingChip();
  }

  function opponentChance() {
    // Opponents get a little more dangerous as the game wears on.
    return 0.09 + match.minute / 1400;
  }

  function matchAction(action) {
    if (!match || match.minute >= 90) return;
    const c = currentUser().career;
    match.actions++;
    const advance = 5 + Math.floor(Math.random() * 6);
    match.minute = Math.min(90, match.minute + advance);

    if (action === "shoot") {
      const bonus = c.style === "Poacher" || c.style === "Complete Forward" ? 0.1 : 0;
      if (Math.random() < 0.36 + bonus) {
        match.myGoals++;
        match.goals++;
        addRating(0.6);
        log(pick(D.commentary.goal), "goal");
        $("matchMessage").textContent = "GOAL! The net ripples and your name goes on the scoresheet.";
      } else {
        addRating(0.05);
        log(pick(D.commentary.save), "");
        $("matchMessage").textContent = "So close — the keeper is equal to it.";
      }
      moveBall(78 + Math.random() * 10, 35 + Math.random() * 30);
    } else if (action === "pass") {
      const assistChance = c.style === "Playmaker" || c.position.includes("Mid") ? 0.22 : 0.14;
      if (Math.random() < assistChance) {
        match.myGoals++;
        match.assists++;
        addRating(0.5);
        log(pick(D.commentary.assist), "goal");
        $("matchMessage").textContent = "ASSIST! Your teammate finishes off your work.";
      } else {
        addRating(0.12);
        log(pick(D.commentary.pass), "");
        $("matchMessage").textContent = "Good link-up play keeps your team on the front foot.";
      }
      moveBall(45 + Math.random() * 30, 25 + Math.random() * 50);
    } else if (action === "dribble") {
      if (Math.random() < 0.62) {
        addRating(0.18);
        log(pick(D.commentary.dribble), "");
        $("matchMessage").textContent = "You beat your man and drive at the defence.";
      } else {
        addRating(-0.1);
        log("You try one touch too many and the defender wins it back.", "bad");
        $("matchMessage").textContent = "Possession lost — they are breaking.";
      }
      moveBall(55 + Math.random() * 25, 30 + Math.random() * 40);
    } else {
      if (Math.random() < 0.7) {
        addRating(0.15);
        log(pick(D.commentary.defend), "");
        $("matchMessage").textContent = "Strong defending keeps the opposition at bay.";
      } else {
        addRating(-0.2);
        log("You are caught out of position and they have a sight of goal...", "bad");
        $("matchMessage").textContent = "You were beaten — the defence is scrambling.";
      }
      moveBall(25 + Math.random() * 20, 30 + Math.random() * 40);
    }

    // The opposition can punish you after any action.
    if (Math.random() < opponentChance()) {
      match.oppGoals++;
      addRating(-0.25);
      log(pick(D.commentary.conceded), "bad");
      $("matchMessage").textContent = match.home ? "The away end erupts. You concede." : "The home crowd erupts. You concede.";
    }

    setClockAndScore();

    if (match.minute >= 90) {
      setControlsEnabled(false);
      $("finishBtn").classList.remove("hidden");
      $("matchMessage").textContent = "90 minutes played. Hit full time to save your result.";
      log("The referee checks his watch — full time.", "");
    }
  }

  function finishMatch() {
    if (!match) return;
    if (match.minute < 90) return;
    const user = currentUser();
    if (!user || !user.career) { resetMatchState(); go("login"); return; }
    const c = user.career;
    const f = c.fixtures[match.index];
    if (!f || f.done) { resetMatchState(); go("dashboard"); return; }

    f.done = true;
    f.scoreFor = match.myGoals;
    f.scoreAgainst = match.oppGoals;
    f.goals = match.goals;
    f.assists = match.assists;
    f.rating = Math.round(match.rating * 10) / 10;

    c.stats.apps += 1;
    c.stats.goals += match.goals;
    c.stats.assists += match.assists;
    c.stats.ratingSum += f.rating;
    // A strong performance nudges your overall rating up.
    if (f.rating >= 7.5) c.ovr = Math.min(99, c.ovr + 1);

    saveCareer(c);
    const result = resultOf(f);
    toast("Full time: " + f.scoreFor + "–" + f.scoreAgainst + " (" + result + ") · Rating " + f.rating.toFixed(1));
    resetMatchState();
    go("dashboard");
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
      const user = currentUser();
      if (!user || !user.career) { go("login"); return; }
      const c = user.career;
      const next = nextFixtureIndex(c);
      if (next < 0) {
        const played = c.fixtures.filter((f) => f.done);
        const wins = played.filter((f) => resultOf(f) === "W").length;
        const draws = played.filter((f) => resultOf(f) === "D").length;
        const losses = played.filter((f) => resultOf(f) === "L").length;
        openModal(
          "Season summary",
          `<p><b>${escapeHtml(c.player)}</b> · ${escapeHtml(c.team)}</p>
           <p>Appearances: <b>${c.stats.apps}</b> · Goals: <b>${c.stats.goals}</b> · Assists: <b>${c.stats.assists}</b><br>
           Record: <b>${wins}W ${draws}D ${losses}L</b> · Average rating: <b>${avgRating(c).toFixed(1)}</b> · OVR: <b>${c.ovr}</b></p>
           <p>${D.notes.seasonEnd}</p>`,
          "START NEW CAREER",
          () => {
            const users = readUsers();
            const key = getSession();
            users[key].career = null;
            writeUsers(users);
            go("setup");
          }
        );
        return;
      }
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

    const user = currentUser();
    const fromHash = location.hash.replace(/^#\/?/, "");
    if (fromHash && VIEWS.includes(fromHash)) routeFromHash();
    else if (user) go(user.career ? "dashboard" : "setup");
    else go("home");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
