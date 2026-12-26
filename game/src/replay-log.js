// Duel log export / import. The hash covers the whole log; import rejects
// any log whose hash does not match its contents (tamper-evident replay).
import { hashDuelLog } from "./sealed-bid-engine.js";

export function exportLog(duel) {
  return JSON.stringify({ ...duel, hash: hashDuelLog(duel) }, null, 1);
}

export function importLog(jsonText) {
  const duel = JSON.parse(jsonText);
  if (!verifyLogHash(duel)) throw new Error("log hash mismatch: this log was changed after export");
  if (!Array.isArray(duel.legs) || duel.legs.length !== 2) throw new Error("log needs exactly 2 legs");
  for (const leg of duel.legs) {
    if (!Array.isArray(leg.rounds) || leg.rounds.length !== 30) throw new Error("each leg needs 30 orders");
  }
  return duel;
}

export function verifyLogHash(duel) {
  return typeof duel.hash === "string" && duel.hash === hashDuelLog(duel);
}

export function explainRound(round) {
  if (!round.winner) {
    return "Nobody wins order " + round.n + ": no valid bid above cost " + round.cost +
      " at ceiling " + round.ceiling + ". Capacity and score stay put.";
  }
  const loserBid = round.winnerSeat === "A" ? round.bidB : round.bidA;
  const loserValid = round.winnerSeat === "A" ? round.validB : round.validA;
  const why = round.tie
    ? "equal bids, Seat A priority decides"
    : !loserValid
      ? "the other bid was " + (loserBid === null ? "a pass" : "invalid")
      : "lowest valid bid wins";
  return round.winner + " wins order " + round.n + " (" + why + "): bid " +
    (round.winnerSeat === "A" ? round.bidA : round.bidB) + " - cost " + round.cost +
    " = +" + round.earn + " points, capacity -" + round.size + ".";
}
