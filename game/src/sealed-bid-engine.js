// Sealed-bid duel engine. One source of truth for arena, replay, league, compare.
// Rules: 30 orders (size 1-5, ceiling 8-28), cost 3/unit, capacity 24 per leg,
// valid bid = integer, above cost, at most ceiling, capacity covers the order.
// Lowest valid bid wins, equal bids go to Seat A (fixed, shown in the UI).
// Winner spends capacity and earns bid minus cost. No valid bid: nobody wins.
// The same 30 orders play twice, seats swapped, capacity reset each leg.

export function runSealedBidDuel(botA, botB, seed) {
  const orders = makeOrderSequence(seed);
  const leg1 = playLeg(botA, botB, orders, seed, 1);
  const leg2 = playLeg(botB, botA, orders, seed, 2);
  const totalA = leg1.scoreSeatA + leg2.scoreSeatB;
  const totalB = leg1.scoreSeatB + leg2.scoreSeatA;
  const duel = {
    game: "BotArena", version: 3, seed: String(seed),
    botA: botA.name, botB: botB.name, orders,
    legs: [leg1, leg2], totalA, totalB,
    winner: totalA === totalB ? "draw" : totalA > totalB ? botA.name : botB.name,
  };
  duel.hash = hashDuelLog(duel);
  return duel;
}

export function makeOrderSequence(seed) {
  const next = seededRandom("orders:" + seed);
  const orders = [];
  for (let i = 0; i < 30; i++) {
    orders.push({ n: i + 1, size: 1 + Math.floor(next() * 5), ceiling: 8 + Math.floor(next() * 21) });
  }
  return orders;
}

export function judgeSealedBids(order, bidSeatA, bidSeatB, capSeatA, capSeatB) {
  const cost = order.size * 3;
  const a = checkBid(bidSeatA, order, cost, capSeatA);
  const b = checkBid(bidSeatB, order, cost, capSeatB);
  let winnerSeat = null;
  if (a.valid && b.valid) winnerSeat = bidSeatA <= bidSeatB ? "A" : "B"; // tie: Seat A priority
  else if (a.valid) winnerSeat = "A";
  else if (b.valid) winnerSeat = "B";
  const winBid = winnerSeat === "A" ? bidSeatA : winnerSeat === "B" ? bidSeatB : null;
  return {
    cost, validA: a.valid, validB: b.valid, reasonA: a.reason, reasonB: b.reason,
    winnerSeat, earn: winBid === null ? 0 : winBid - cost,
    tie: a.valid && b.valid && bidSeatA === bidSeatB,
  };
}

export function checkBid(bid, order, cost, capacity) {
  if (bid === null || bid === undefined) return { valid: false, reason: "pass" };
  if (!Number.isInteger(bid)) return { valid: false, reason: "not an integer" };
  if (capacity < order.size) return { valid: false, reason: "capacity " + capacity + " < size " + order.size };
  if (bid <= cost) return { valid: false, reason: "bid " + bid + " not above cost " + cost };
  if (bid > order.ceiling) return { valid: false, reason: "bid " + bid + " above ceiling " + order.ceiling };
  return { valid: true, reason: "valid: cost " + cost + " < bid " + bid + " <= ceiling " + order.ceiling };
}

function playLeg(seatA, seatB, orders, seed, leg) {
  let capA = 24, capB = 24, scoreA = 0, scoreB = 0;
  const rngA = seededRandom(seed + ":leg" + leg + ":" + seatA.name);
  const rngB = seededRandom(seed + ":leg" + leg + ":" + seatB.name);
  const rounds = orders.map((order, i) => {
    const stateA = visibleState(order, i, leg, "A", capA, rngA);
    const stateB = visibleState(order, i, leg, "B", capB, rngB);
    const bidA = seatA.decideBid(stateA);
    const bidB = seatB.decideBid(stateB);
    const judged = judgeSealedBids(order, bidA, bidB, capA, capB);
    if (judged.winnerSeat === "A") { capA -= order.size; scoreA += judged.earn; }
    if (judged.winnerSeat === "B") { capB -= order.size; scoreB += judged.earn; }
    return {
      leg, n: order.n, size: order.size, ceiling: order.ceiling, cost: judged.cost,
      bidA, bidB, validA: judged.validA, validB: judged.validB,
      reasonA: judged.reasonA, reasonB: judged.reasonB, tie: judged.tie,
      winnerSeat: judged.winnerSeat,
      winner: judged.winnerSeat === "A" ? seatA.name : judged.winnerSeat === "B" ? seatB.name : null,
      earn: judged.earn, capA, capB, scoreA, scoreB,
    };
  });
  return { leg, seatA: seatA.name, seatB: seatB.name, rounds, scoreSeatA: scoreA, scoreSeatB: scoreB, capSeatA: capA, capSeatB: capB };
}

function visibleState(order, index, leg, seat, myCapacity, rng) {
  // Exactly what the brief lets a bot see, plus public progress. No opponent data.
  return {
    orderSize: order.size, ceiling: order.ceiling, cost: order.size * 3,
    myCapacity, ordersLeft: 30 - index, orderIndex: index, leg, seat, rng,
  };
}

export function seededRandom(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  let a = h >>> 0;
  return function nextRandom() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashDuelLog(duel) {
  const { hash, ...rest } = duel;
  const text = JSON.stringify(rest);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0")).slice(0, 12);
}
