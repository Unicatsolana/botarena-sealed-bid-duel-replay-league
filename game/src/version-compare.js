// Version comparison: version X and version Y face the same three opponents
// on the same seeds. Reports the score difference and every order whose
// winner or earnings changed between the two versions.
import { runSealedBidDuel } from "./sealed-bid-engine.js";

export function compareBotVersions(versionX, versionY, opponents, seeds) {
  const matches = [];
  const changedOrders = [];
  let scoreX = 0, scoreY = 0, winsX = 0, winsY = 0;
  for (const opponent of opponents) {
    for (const seed of seeds) {
      const duelX = runSealedBidDuel(versionX, opponent, seed);
      const duelY = runSealedBidDuel(versionY, opponent, seed);
      scoreX += duelX.totalA; scoreY += duelY.totalA;
      if (duelX.winner === versionX.name) winsX++;
      if (duelY.winner === versionY.name) winsY++;
      matches.push({
        opponent: opponent.name, seed: String(seed),
        x: duelX.totalA, y: duelY.totalA, oppX: duelX.totalB, oppY: duelY.totalB,
        hashX: duelX.hash, hashY: duelY.hash,
      });
      for (let leg = 0; leg < 2; leg++) {
        for (let i = 0; i < 30; i++) {
          const rx = duelX.legs[leg].rounds[i], ry = duelY.legs[leg].rounds[i];
          // In leg 2 the compared bot sits in Seat B; normalize to "us / opponent / nobody".
          const who = (r, me) => r.winner === me ? "us" : r.winner === opponent.name ? "opponent" : "nobody";
          if (who(rx, versionX.name) !== who(ry, versionY.name) || rx.earn !== ry.earn) {
            changedOrders.push({
              opponent: opponent.name, seed: String(seed), leg: leg + 1, n: rx.n,
              size: rx.size, ceiling: rx.ceiling,
              xWinner: who(rx, versionX.name), yWinner: who(ry, versionY.name),
              xEarn: rx.earn, yEarn: ry.earn,
            });
          }
        }
      }
    }
  }
  return {
    versionX: versionX.name, versionY: versionY.name,
    opponents: opponents.map((o) => o.name), seeds: seeds.map(String),
    matches, changedOrders, scoreX, scoreY, delta: scoreY - scoreX, winsX, winsY,
  };
}
