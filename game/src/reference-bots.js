// Eight reference bots, eight different bidding ideas. All deterministic:
// Zufall-fix draws only from state.rng, seeded by duel seed + leg + bot name.
import { makeBot } from "./bot-interface.js";

export function sprintDecideBid(s) { return bid(s, s.cost + 1); }              // win volume, earn 1
export function margeDecideBid(s) { return bid(s, s.ceiling - 1); }           // bid for margin
export function taktikDecideBid(s) {                                          // pace capacity
  const pace = s.myCapacity / Math.max(1, s.ordersLeft);
  const margin = pace > 1.2 ? 1 : pace > 0.7 ? 3 : 6;
  return bid(s, s.cost + margin);
}
export function taktikV1DecideBid(s) { return bid(s, s.cost + 4); }           // old flat margin
export function zufallDecideBid(s) {                                          // seeded pseudo-random
  if (s.ceiling <= s.cost) return null;
  return bid(s, s.cost + 1 + Math.floor(s.rng() * (s.ceiling - s.cost)));
}
export function sniperDecideBid(s) {                                          // only rich orders
  if (s.ceiling - s.cost < 8) return null;
  return bid(s, s.cost + 2);
}
export function wallDecideBid(s) {                                            // big orders only
  if (s.orderSize < 4) return null;
  return bid(s, s.cost + 3);
}
export function ledgerDecideBid(s) { return bid(s, Math.round(s.ceiling * 0.65)); } // % of ceiling
export function gambitDecideBid(s) {                                          // cheap early, dear late
  return bid(s, s.ordersLeft > 12 ? s.cost + 2 : s.ceiling - 2);
}

function bid(s, wanted) {
  if (s.myCapacity < s.orderSize || s.ceiling <= s.cost) return null;
  const value = Math.min(s.ceiling, Math.max(s.cost + 1, wanted));
  return value > s.cost ? value : null;
}

export const REFERENCE_BOTS = [
  makeBot("Sprint", "bids cost+1, wins volume", sprintDecideBid),
  makeBot("Marge", "bids ceiling-1, hunts margin", margeDecideBid),
  makeBot("Taktik", "paces capacity over orders left", taktikDecideBid),
  makeBot("Zufall-fix", "seeded pseudo-random bid", zufallDecideBid),
  makeBot("Sniper", "passes unless margin >= 8", sniperDecideBid),
  makeBot("Wall", "only size 4-5 orders", wallDecideBid),
  makeBot("Ledger", "bids 65% of ceiling", ledgerDecideBid),
  makeBot("Gambit", "cheap early, dear late", gambitDecideBid),
];

export const TAKTIK_V1 = makeBot("Taktik v1", "flat cost+4", taktikV1DecideBid);
export const TAKTIK_V2 = makeBot("Taktik v2", "capacity pacing", taktikDecideBid);
