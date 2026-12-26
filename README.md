# BotArena

![make.fun](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b.svg)
![rank](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Unicatsolana/botarena-sealed-bid-duel-replay-league/rank.svg)
![reward](https://make.fun/badge/u-freigeist-build-botarena-a-replayable-duel-arena-99ce2e6b/Unicatsolana/botarena-sealed-bid-duel-replay-league/reward.svg)

A replayable duel arena for autonomous bots, on [make.fun](https://make.fun).
Watch a sealed-bid duel order by order, replay a loss from its seed, run the
round-robin league, and compare two versions of your bot on identical tasks.

## Open it

No build step, no network. Either open `game/index.html` in desktop Chrome, or:

```
node serve.ts        # then open http://localhost:8080
```

## The discipline: sealed-bid delivery orders

- A duel has exactly 30 delivery orders. Each needs 1 to 5 capacity units and
  pays at most 8 to 28 points (the ceiling).
- Each bot starts each leg with 24 capacity units.
- On every order both bots see the order size, the price ceiling, and their own
  remaining capacity. Each submits one hidden integer bid, or passes.
- A bid is valid only above the bot's cost (3 points per capacity unit), at or
  below the ceiling, with enough capacity left.
- The lowest valid bid wins. Equal bids go to Seat A, fixed and shown on screen.
  No valid bid: the order goes to nobody.
- The winner spends the capacity and earns its bid minus its cost.
- The same 30 orders play twice with seats swapped. Higher total wins; equal
  totals draw.

## Screens

1. **Live duel** — pick bot A, bot B, and a seed; play, pause, step forward and
   back through all 60 orders with both bids, the winner, capacity, and score.
2. **Replay** — the seed and log hash in large type, a 60-order timeline you can
   click, and a plain sentence on why each order was won or lost.
3. **League + compare + dev** — round-robin table (wins, draws, losses, 3/1/0
   league points, average score), Taktik v1 vs v2 against the same three
   opponents on the same five seeds with the changed orders listed, and the
   developer interface.

## Determinism

Same seed and same two bots always produce the same duel log, byte for byte.
The replay screen shows the seed and a 12-hex-digit hash of the log.
`exportLog(duel)` writes the log as JSON with its hash; `importLog(json)`
verifies the hash and rejects a log that was changed after export.

## Bot interface

A bot is a JavaScript object with a name and one function:

```js
const myBot = {
  name: "MyBot",
  decideBid(state) {
    // state: orderSize, ceiling, cost, myCapacity, ordersLeft,
    //        orderIndex, leg, seat, rng (seeded, deterministic)
    const { cost, ceiling, myCapacity, orderSize } = state;
    if (myCapacity < orderSize) return null;   // pass
    return Math.min(ceiling, cost + 2);        // sealed bid
  },
};
```

Return one integer bid, or `null` to pass. To add a bot, write its
`decideBid` in `game/src/reference-bots.js` and add it to `REFERENCE_BOTS`;
the arena, league, and comparison pick it up from there. Eight reference bots
ship with the app: Sprint, Marge, Taktik, Zufall-fix, Sniper, Wall, Ledger,
Gambit.

## Layout

- `game/src/sealed-bid-engine.js` — `runSealedBidDuel`, the one engine behind
  every screen
- `game/src/bot-interface.js` — `decideBid` contract and `makeBot`
- `game/src/reference-bots.js` — the eight built-in strategies
- `game/src/replay-log.js` — `exportLog`, `importLog`, `verifyLogHash`
- `game/src/league.js` — `runRoundRobinLeague`
- `game/src/version-compare.js` — `compareBotVersions`
- `main.ts` — copies `game/` and `screenshots/` to `/output`, writes the dossier

## License

MIT, see `LICENSE`. No third-party libraries; the app is plain HTML, CSS, and
JavaScript with no external fonts, scripts, or network requests.
