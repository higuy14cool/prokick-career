/* Static game data for ProKick Career */
window.PK_DATA = {
  /* The original ProKick clubs plus six new arrivals. Every club is playable and can appear as an opponent. */
  teams: [
    { name: "FC Chicken Wings", abbr: "FCW", crest: "W", color: "#ff9d42", logo: "assets/img/teams/fc-chicken-wings.svg" },
    { name: "Dragonwolves FC", abbr: "DWF", crest: "D", color: "#4c9eff", logo: "assets/img/teams/dragonwolves-fc.svg" },
    { name: "Bears FC", abbr: "BFC", crest: "B", color: "#c2a77b", logo: "assets/img/teams/bears-fc.svg" },
    { name: "Apex United", abbr: "APX", crest: "A", color: "#a78bfa", logo: "assets/img/teams/apex-united.svg" },
    { name: "Velocity Rovers", abbr: "VLR", crest: "V", color: "#62d6b1", logo: "assets/img/teams/velocity-rovers.svg" },
    { name: "Ironclad FC", abbr: "IFC", crest: "I", color: "#a8b8ca", logo: "assets/img/teams/ironclad-fc.svg" },
    { name: "Harbor City", abbr: "HBR", crest: "H", color: "#2f9fc4", logo: "assets/img/teams/harbor-city.svg" },
    { name: "Royal Athletic", abbr: "ROY", crest: "R", color: "#d4af37", logo: "assets/img/teams/royal-athletic.svg" },
    { name: "Metro United", abbr: "MET", crest: "M", color: "#e05a5a", logo: "assets/img/teams/metro-united.svg" },
    { name: "Northbridge FC", abbr: "NBR", crest: "N", color: "#7c9cff", logo: "assets/img/teams/northbridge-fc.svg" },
    { name: "Kingsport Town", abbr: "KPT", crest: "K", color: "#63c98f", logo: "assets/img/teams/kingsport-town.svg" },
    { name: "Summit Rovers", abbr: "SMT", crest: "S", color: "#c98bff", logo: "assets/img/teams/summit-rovers.svg" },
    { name: "The Argens", abbr: "ARG", crest: "A", color: "#7dd3e8", logo: "assets/img/teams/the-argens.svg" },
    { name: "Vanguard FC", abbr: "VGD", crest: "V", color: "#f08fb0", logo: "assets/img/teams/vanguard-fc.svg" },
    { name: "Blackwood Rangers", abbr: "BWR", crest: "B", color: "#9a8ad6", logo: "assets/img/teams/blackwood-rangers.svg" },
    { name: "Golden Bay", abbr: "GBY", crest: "G", color: "#e8b84f", logo: "assets/img/teams/golden-bay.svg" },
    { name: "Coastline United", abbr: "CST", crest: "C", color: "#47c7b5", logo: "assets/img/teams/coastline-united.svg" },
    { name: "Redstone City", abbr: "RDC", crest: "R", color: "#e2725b", logo: "assets/img/teams/redstone-city.svg" }
  ],
  leagueGames: 4,
  cupRounds: ["Quarter-final", "Semi-final", "Final"],
  tournaments: ["Apex Cup", "Continental Shield", "Champions Trophy", "World Masters Cup", "Legends Invitational"],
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
  }
};
