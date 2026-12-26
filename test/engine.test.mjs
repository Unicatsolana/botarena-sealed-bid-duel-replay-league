// Engine tests: node test/engine.test.mjs
import assert from "node:assert";
import { runSealedBidDuel, judgeSealedBids, makeOrderSequence } from "../game/src/sealed-bid-engine.js";
import { REFERENCE_BOTS, TAKTIK_V1, TAKTIK_V2 } from "../game/src/reference-bots.js";
import { exportLog, importLog, verifyLogHash } from "../game/src/replay-log.js";
import { runRoundRobinLeague } from "../game/src/league.js";
import { compareBotVersions } from "../game/src/version-compare.js";

let checks = 0;
const ok = (cond, msg) => { assert(cond, msg); checks++; };

// Order sequence shape: 30 orders, size 1-5, ceiling 8-28.
for (const seed of [1, 17, 42, "abc"]) {
  const orders = makeOrderSequence(seed);
  ok(orders.length === 30, "30 orders");
  ok(orders.every((o) => o.size >= 1 && o.size <= 5 && o.ceiling >= 8 && o.ceiling <= 28), "size/ceiling range");
}

// Bid judging: validity window, tie priority, nobody, earn.
const o = { n: 1, size: 4, ceiling: 25 }; // cost 12
ok(judgeSealedBids(o, 12, 20, 24, 24).winnerSeat === "B", "bid == cost invalid");
ok(judgeSealedBids(o, 26, 20, 24, 24).winnerSeat === "B", "bid > ceiling invalid");
ok(judgeSealedBids(o, 13, 20, 3, 24).winnerSeat === "B", "capacity < size invalid");
ok(judgeSealedBids(o, 18, 18, 24, 24).winnerSeat === "A", "tie goes to Seat A");
ok(judgeSealedBids(o, 18, 18, 24, 24).tie === true, "tie flagged");
ok(judgeSealedBids(o, null, null, 24, 24).winnerSeat === null, "both pass: nobody");
ok(judgeSealedBids({ n: 1, size: 5, ceiling: 12 }, 13, 14, 24, 24).winnerSeat === null, "ceiling below cost: nobody");
const won = judgeSealedBids(o, 18, 21, 24, 24);
ok(won.winnerSeat === "A" && won.earn === 6, "earn = bid - cost = 6");

// Full duel invariants across all bot pairs and several seeds.
for (const a of REFERENCE_BOTS) for (const b of REFERENCE_BOTS) {
  if (a === b) continue;
  const d = runSealedBidDuel(a, b, "inv-7");
  ok(d.legs.length === 2 && d.legs.every((l) => l.rounds.length === 30), "2 legs x 30");
  ok(JSON.stringify(d.legs[0].rounds.map((r) => [r.size, r.ceiling])) ===
     JSON.stringify(d.legs[1].rounds.map((r) => [r.size, r.ceiling])), "same orders both legs");
  ok(d.legs[0].seatA === a.name && d.legs[1].seatA === b.name, "seats swapped");
  for (const leg of d.legs) {
    let capA = 24, capB = 24, sA = 0, sB = 0;
    for (const r of leg.rounds) {
      ok(r.cost === r.size * 3, "cost = 3 x size");
      if (r.winnerSeat === "A") { capA -= r.size; sA += r.earn; ok(r.bidA - r.cost === r.earn, "earn A"); }
      if (r.winnerSeat === "B") { capB -= r.size; sB += r.earn; ok(r.bidB - r.cost === r.earn, "earn B"); }
      if (!r.winnerSeat) ok(r.earn === 0, "nobody earns 0");
      ok(r.capA === capA && r.capB === capB && capA >= 0 && capB >= 0, "capacity tracking, never negative");
      ok(r.scoreA === sA && r.scoreB === sB, "score tracking");
      if (r.validA) ok(r.bidA > r.cost && r.bidA <= r.ceiling, "valid bid window A");
      if (r.validB) ok(r.bidB > r.cost && r.bidB <= r.ceiling, "valid bid window B");
    }
    ok(leg.scoreSeatA === sA && leg.scoreSeatB === sB, "leg scores");
  }
  ok(d.totalA === d.legs[0].scoreSeatA + d.legs[1].scoreSeatB, "total A across seat swap");
  ok(d.totalB === d.legs[0].scoreSeatB + d.legs[1].scoreSeatA, "total B across seat swap");
  ok(verifyLogHash(d), "hash verifies");
}

// Determinism: byte-identical log for same seed + bots, different seed differs.
const d1 = runSealedBidDuel(REFERENCE_BOTS[1], REFERENCE_BOTS[2], 17);
const d2 = runSealedBidDuel(REFERENCE_BOTS[1], REFERENCE_BOTS[2], 17);
ok(JSON.stringify(d1) === JSON.stringify(d2), "same seed byte-identical");
ok(d1.hash === "ab7af9cc1985" && d1.totalA === 80 && d1.totalB === 90, "cover duel pinned: 80-90");
const d3 = runSealedBidDuel(REFERENCE_BOTS[1], REFERENCE_BOTS[2], 18);
ok(d3.hash !== d1.hash, "different seed, different hash");
const z1 = runSealedBidDuel(REFERENCE_BOTS[3], REFERENCE_BOTS[0], 99);
const z2 = runSealedBidDuel(REFERENCE_BOTS[3], REFERENCE_BOTS[0], 99);
ok(JSON.stringify(z1) === JSON.stringify(z2), "Zufall-fix deterministic");

// Export / import roundtrip and tamper rejection.
const text = exportLog(d1);
const back = importLog(text);
ok(JSON.stringify(back) === JSON.stringify(d1), "export/import roundtrip identical");
const tampered = text.replace('"totalA": 80', '"totalA": 81');
assert.throws(() => importLog(tampered), /hash mismatch/); checks++;
const tamperedBid = JSON.parse(text); tamperedBid.legs[0].rounds[0].bidA = 99;
assert.throws(() => importLog(JSON.stringify(tamperedBid)), /hash mismatch/); checks++;

// League: 8 bots, 28 duels, 7 played each, points = 3W + D.
const league = runRoundRobinLeague(REFERENCE_BOTS, "league-2026");
ok(league.rows.length === 8 && league.duels.length === 28, "8 bots, 28 duels");
ok(league.rows.every((r) => r.played === 7 && r.points === 3 * r.wins + r.draws), "league points");
ok(league.rows[0].name === "Taktik" && league.rows[0].points === 18, "league leader Taktik 18pt");

// Version compare: same opponents/seeds, delta and changed orders.
const cmp = compareBotVersions(TAKTIK_V1, TAKTIK_V2,
  [REFERENCE_BOTS[0], REFERENCE_BOTS[1], REFERENCE_BOTS[4]], ["s1", "s2", "s3", "s4", "s5"]);
ok(cmp.matches.length === 15, "3 opponents x 5 seeds");
ok(cmp.scoreX === 896 && cmp.scoreY === 999 && cmp.delta === 103, "v1 896 -> v2 999 (+103)");
ok(cmp.changedOrders.length > 0, "changed orders listed: " + cmp.changedOrders.length);

console.log("ALL PASS", checks, "checks · cover hash", d1.hash, "· league leader",
  league.rows[0].name, league.rows[0].points + "pt · compare delta +" + cmp.delta);
