// Round-robin league: every pair duels once (a duel already plays both seat
// orders), 3 league points per win, 1 per draw, average duel score tracked.
import { runSealedBidDuel } from "./sealed-bid-engine.js";

export function runRoundRobinLeague(bots, seed) {
  const table = new Map(bots.map((b) => [b.name, {
    name: b.name, strategy: b.strategy, played: 0, wins: 0, draws: 0, losses: 0,
    points: 0, scoreFor: 0, scoreAgainst: 0,
  }]));
  const duels = [];
  for (let i = 0; i < bots.length; i++) {
    for (let j = i + 1; j < bots.length; j++) {
      const duel = runSealedBidDuel(bots[i], bots[j], seed + ":" + bots[i].name + "-vs-" + bots[j].name);
      duels.push(duel);
      const a = table.get(bots[i].name), b = table.get(bots[j].name);
      a.played++; b.played++;
      a.scoreFor += duel.totalA; a.scoreAgainst += duel.totalB;
      b.scoreFor += duel.totalB; b.scoreAgainst += duel.totalA;
      if (duel.winner === "draw") { a.draws++; b.draws++; a.points += 1; b.points += 1; }
      else if (duel.winner === bots[i].name) { a.wins++; b.losses++; a.points += 3; }
      else { b.wins++; a.losses++; b.points += 3; }
    }
  }
  const rows = [...table.values()]
    .map((r) => ({ ...r, avgScore: r.scoreFor / r.played }))
    .sort((x, y) => y.points - x.points || y.avgScore - x.avgScore || x.name.localeCompare(y.name));
  return { seed: String(seed), rows, duels };
}
