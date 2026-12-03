/* Static game data for ProKick Career */
window.PK_DATA = {
  format: 3,
  /* All thirteen original ProKick clubs plus five new arrivals. Every club is playable and can appear as an opponent. */
  teams: [
    { name: "FC Chicken Wings", abbr: "FCW", crest: "W", color: "#f59e0b", logo: "assets/img/teams/fc-chicken-wings.svg" },
    { name: "Dragonwolves FC", abbr: "DWF", crest: "D", color: "#2878ff", logo: "assets/img/teams/dragonwolves-fc.svg" },
    { name: "Argens", abbr: "ARG", crest: "A", color: "#e8f2ff", logo: "assets/img/teams/argens.svg" },
    { name: "Bears FC", abbr: "BRS", crest: "B", color: "#b07a56", logo: "assets/img/teams/bears-fc.svg" },
    { name: "Apex United", abbr: "APX", crest: "A", color: "#ef4444", logo: "assets/img/teams/apex-united.svg" },
    { name: "Ironclad FC", abbr: "IRC", crest: "I", color: "#94a3b8", logo: "assets/img/teams/ironclad-fc.svg" },
    { name: "Vanguard Strikers", abbr: "VGS", crest: "V", color: "#7dd3fc", logo: "assets/img/teams/vanguard-strikers.svg" },
    { name: "Crimson Athletic", abbr: "CRA", crest: "C", color: "#d94a5a", logo: "assets/img/teams/crimson-athletic.svg" },
    { name: "Velocity Rovers", abbr: "VLR", crest: "V", color: "#8b5cf6", logo: "assets/img/teams/velocity-rovers.svg" },
    { name: "Titan Sporting", abbr: "TNS", crest: "T", color: "#a855f7", logo: "assets/img/teams/titan-sporting.svg" },
    { name: "Real Sovereign", abbr: "RSO", crest: "R", color: "#16a34a", logo: "assets/img/teams/real-sovereign.svg" },
    { name: "Phantom XI", abbr: "PHX", crest: "P", color: "#b45a6a", logo: "assets/img/teams/phantom-xi.svg" },
    { name: "Harbor City", abbr: "HBR", crest: "H", color: "#2f9fc4", logo: "assets/img/teams/harbor-city.svg" },
    { name: "Cookers FC", abbr: "CKF", crest: "C", color: "#d62839", logo: "assets/img/teams/cookers-fc.svg" },
    { name: "Blackwood Rangers", abbr: "BWR", crest: "B", color: "#9a8ad6", logo: "assets/img/teams/blackwood-rangers.svg" },
    { name: "Golden Bay", abbr: "GBY", crest: "G", color: "#e8b84f", logo: "assets/img/teams/golden-bay.svg" },
    { name: "Coastline United", abbr: "CST", crest: "C", color: "#47c7b5", logo: "assets/img/teams/coastline-united.svg" },
    { name: "Redstone City", abbr: "RDC", crest: "R", color: "#e2725b", logo: "assets/img/teams/redstone-city.svg" },
  ],
  leagueGames: 4,
  cupRounds: ["Quarter-final", "Semi-final", "Final"],
  tournaments: ["Apex Cup"],
  /* The career calendar repeats forever. Every competition block gets a fresh jersey release. */
  competitionCycle: [
    { type: "friendlies", count: 4 },
    { type: "apex", name: "Apex Cup", group: 3, rounds: ["Quarter-final", "Semi-final", "Final"] },
    { type: "league", name: "Basel League", count: 6, basel: true, clubs: ["FC Chicken Wings", "Dragonwolves FC", "Bears FC"] },
    { type: "apex", name: "Apex Cup", group: 3, rounds: ["Quarter-final", "Semi-final", "Final"] },
    { type: "friendlies", count: 4 },
    { type: "tournament", name: "Basel Tournament", rounds: ["Final"], basel: true, clubs: ["FC Chicken Wings", "Dragonwolves FC", "Bears FC"] },
    { type: "friendlies", count: 4 },
    { type: "league", name: "Basel League", count: 6, basel: true, clubs: ["FC Chicken Wings", "Dragonwolves FC", "Bears FC"] },
    { type: "friendlies", count: 4 },
    { type: "apex", name: "Apex Cup", group: 3, rounds: ["Quarter-final", "Semi-final", "Final"] }
  ],
  matchMessages: {
    pass: "A sharp pass finds a teammate. Keep the move going.",
    shoot: "You take a shot! The goalkeeper makes a save.",
    dribble: "Great footwork — you beat your marker.",
    defend: "You track back and win the ball.",
    goal: "GOAL! You find the back of the net!",
    conceded: "The opponents break quickly and score on the counter."
  },
  notes: {
    start: "The gaffer hands you the shirt: 'Show me what you've got. Win your duels, take your chances.'",
    win: "The manager is pleased. 'That's the standard now — no letting it slip.'",
    draw: "'A point is a point,' the coach says. 'But I want the win next time.'",
    loss: "The boss is frustrated. 'You have to show up in these games. Start earning your place.'",
    cupWin: "Silverware! The dressing room is bouncing. 'Enjoy it tonight — league football on Saturday.'",
    cupOut: "'We go again,' the gaffer says. 'Back to the league, then the next tournament.'"
  },
  rewards: {
    appearance: 120,
    win: 650,
    draw: 240,
    loss: 90,
    goal: 150,
    cleanSheet: 200,
    cupProgress: 400,
    trophy: 3000,
    trainingBase: 300
  },
  designCosts: { kit: 500, outfit: 250 },
  /* A fresh kit release for every league season and tournament. Events cycle through these designs. */
  eventKits: [
    { id: "apex-gold", name: "Apex Gold", price: 5000, primary: "#facc15", secondary: "#08150f", shorts: "#08150f", accent: "#facc15", blurb: "Blackout kit with a gold sash. Worn only under Apex floodlights." },
    { id: "basel-blue", name: "Basel Blue", price: 5000, primary: "#1d4ed8", secondary: "#dbeafe", shorts: "#0b1a10", accent: "#60a5fa", blurb: "Deep royal blue with ice-white trim for the Basel nights." },
    { id: "basel-scarlet", name: "Basel Scarlet", price: 5000, primary: "#dc2626", secondary: "#facc15", shorts: "#1a0b0b", accent: "#f87171", blurb: "Crimson and gold, cut for the Basel knockout stage." },
    { id: "apex-blackout", name: "Apex Blackout", price: 5000, primary: "#111827", secondary: "#facc15", shorts: "#030712", accent: "#facc15", blurb: "All-black Apex armour with a single gold flash." },
    { id: "basel-emerald", name: "Basel Emerald", price: 5000, primary: "#059669", secondary: "#ecfdf5", shorts: "#022c22", accent: "#34d399", blurb: "Emerald and white, made for a title run." },
    { id: "apex-violet", name: "Apex Violet", price: 5000, primary: "#7c3aed", secondary: "#e9d5ff", shorts: "#1b1030", accent: "#c4b5fd", blurb: "Royal violet and silver under the Apex lights." },
    { id: "basel-ice", name: "Basel Ice", price: 5000, primary: "#e0f2fe", secondary: "#0c4a6e", shorts: "#082f49", accent: "#38bdf8", blurb: "An ice-white Basel change kit with frost-blue trim." },
    { id: "apex-teal", name: "Apex Teal", price: 5000, primary: "#14b8a6", secondary: "#f0fdfa", shorts: "#062925", accent: "#5eead4", blurb: "Teal and white with a wave trim for the world stage." }
  ],
  referee: {
    fee: 900,
    correct: 500,
    clean: 500,
    incidents: [
      { text: "The striker goes down in the box under a shoulder-to-shoulder challenge. No contact with the legs.", options: ["Penalty", "Play on", "Free kick to the defender"], correct: 1, why: "A fair shoulder challenge is legal. Play on." },
      { text: "A defender slides in from behind and takes the attacker's standing leg before the ball.", options: ["Play on", "Penalty and red card", "Throw-in"], correct: 1, why: "Denying an obvious goal chance from behind is a penalty and a red card." },
      { text: "The ball strikes an arm tucked tight against the defender's body inside the area.", options: ["Penalty", "Play on", "Indirect free kick"], correct: 1, why: "An arm close to the body is not making the body unnaturally bigger." },
      { text: "The winger is clearly ahead of the last defender when the pass is played.", options: ["Offside", "Goal", "Corner"], correct: 0, why: "Ahead of the last defender at the moment of the pass is offside." },
      { text: "The keeper picks the ball up directly from a deliberate back-pass by a teammate.", options: ["Play on", "Indirect free kick", "Penalty"], correct: 1, why: "The keeper cannot handle a deliberate back-pass. Indirect free kick." },
      { text: "Two players square up and push each other after a foul. It is the first flashpoint.", options: ["Play on", "Yellow card each", "Red card each"], correct: 1, why: "A first confrontation is a yellow card for both players." },
      { text: "A substitute runs onto the pitch and stops a certain goal with a tackle.", options: ["Indirect free kick", "Penalty and red card", "Drop ball"], correct: 1, why: "An outside agent stopping a goal is a penalty and a red card." },
      { text: "A defender handles a goal-bound shot on the line. The keeper is beaten.", options: ["Penalty and red card", "Penalty and yellow card", "Goal"], correct: 0, why: "Deliberate handball denying a goal on the line is a penalty and a red card." }
    ]
  },
  stadiums: [
    { id: "community", name: "Community Ground", tier: "Sunday league", time: "Day", crowd: "Small crowd", capacity: "4,000", price: 0, shape: "Straight open ground", blurb: "A tight local ground with a few hundred die-hards on the rail." },
    { id: "riverside", name: "Riverside Park", tier: "Golden-hour derby", time: "Day", crowd: "Lively", capacity: "18,000", price: 1500, shape: "Open main stand", blurb: "Open stands, a low sun and a noisy home end by the water." },
    { id: "apex", name: "Apex Arena", tier: "Floodlit fortress", time: "Night", crowd: "Packed", capacity: "62,000", price: 4000, shape: "Towering straight bowl", blurb: "A towering wall of noise under the brightest floodlights in the league." },
    { id: "harbor", name: "Harbor Dome", tier: "Indoor cauldron", time: "Night", crowd: "Roaring", capacity: "38,000", price: 8000, shape: "Diagonal corner bowl", blurb: "A closed roof traps every chant. Teal lights, slick pitch, no escape." },
    { id: "sunset", name: "Sunset Bowl", tier: "Desert classic", time: "Day", crowd: "Sell-out", capacity: "80,000", price: 14000, shape: "Double-decker oval", blurb: "A vast golden bowl baked by the sun and filled to the rafters." }
  ],
  outfits: [
    { id: "club-suit", name: "Club Suit", price: 0, style: "suit", jacket: "#1f3552", shirt: "#f4f8ff", trousers: "#0d1726" },
    { id: "training-kit", name: "Training Kit", price: 350, style: "tracksuit", jacket: "#165a45", shirt: "#ecfff8", trousers: "#0d2b25" },
    { id: "touchline-coat", name: "Touchline Coat", price: 600, style: "coat", jacket: "#29313c", shirt: "#d9e8ff", trousers: "#131a23" },
    { id: "celebration", name: "Celebration Suit", price: 900, style: "suit", jacket: "#6b3fa0", shirt: "#f59e0b", trousers: "#241b2e" },
    { id: "champion-blazer", name: "Champion Blazer", price: 2500, style: "blazer", jacket: "#4b2430", shirt: "#ffe9b0", trousers: "#1c1116" }
  ],
  squadFirst: ["Alex", "Marco", "Jonas", "Kwame", "Diego", "Ethan", "Rafael", "Noah", "Luca", "Tariq", "Sam", "Ibrahim", "Felix", "Mateo", "Owen", "Yusuf", "Nico", "Andre", "Kai", "Leo"],
  squadLast: ["Silva", "Bennett", "Okafor", "Moreno", "Keller", "Hughes", "Rossi", "Mensah", "Novak", "Duarte", "Clarke", "Haddad", "Fisher", "Vega", "Wright", "Demir", "Costa", "Lawson", "Bauer", "Reyes"],
  squadPositions: ["GK", "GK", "RB", "CB", "CB", "LB", "DM", "CM", "CM", "AM", "RW", "LW", "ST", "ST", "ST", "CM"]
};
