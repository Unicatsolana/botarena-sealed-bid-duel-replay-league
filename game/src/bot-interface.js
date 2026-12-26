// Developer interface: a bot is { name, decideBid(state) }.
// decideBid returns one hidden integer bid, or null to pass.
// state = { orderSize, ceiling, cost, myCapacity, ordersLeft, orderIndex, leg, seat, rng }
// A bid counts only when cost < bid <= ceiling and myCapacity >= orderSize.

export function decideBid(bot, state) {
  const bid = bot.decideBid(state);
  return bid === undefined ? null : bid;
}

export function makeBot(name, strategy, decideBidFn) {
  if (typeof decideBidFn !== "function") throw new Error(name + ": decideBid must be a function");
  return { name, strategy, decideBid: decideBidFn };
}

export const BOT_INTERFACE_EXAMPLE = [
  "const myBot = { name: 'MyBot',",
  "  decideBid(state) {  // orderSize, ceiling, cost,",
  "    const { cost, ceiling, myCapacity, orderSize } = state;",
  "    if (myCapacity < orderSize) return null; // pass",
  "    return Math.min(ceiling, cost + 2);      // sealed bid",
  "  } };",
].join("\n");
