/* Static game data for ProKick Career */
window.PK_DATA = {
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
