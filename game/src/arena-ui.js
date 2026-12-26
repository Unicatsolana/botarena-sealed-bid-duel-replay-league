// Arena UI: three screens, every number from the real engine.
// Cover = live duel, replay = 60-order timeline, league = table + compare + dev.
import { runSealedBidDuel } from "./sealed-bid-engine.js";
import { REFERENCE_BOTS, TAKTIK_V1, TAKTIK_V2 } from "./reference-bots.js";
import { exportLog, importLog, verifyLogHash, explainRound } from "./replay-log.js";
import { runRoundRobinLeague } from "./league.js";
import { compareBotVersions } from "./version-compare.js";
import { BOT_INTERFACE_EXAMPLE } from "./bot-interface.js";

const q = new URLSearchParams(location.search);
const byName = (n) => REFERENCE_BOTS.find((b) => b.name === n) || REFERENCE_BOTS[0];
const state = {
  view: ["cover", "replay", "league"].includes(q.get("shot")) ? q.get("shot") : "cover",
  botA: byName(q.get("a") || "Marge"),
  botB: byName(q.get("b") || "Taktik"),
  seed: q.get("seed") || "17",
  step: Number(q.get("step") ?? (q.get("shot") === "replay" ? 42 : 39)),
  playing: false, ioStatus: "",
};
state.duel = runSealedBidDuel(state.botA, state.botB, state.seed);
const league = runRoundRobinLeague(REFERENCE_BOTS, "league-2026");
const compare = compareBotVersions(TAKTIK_V1, TAKTIK_V2,
  [byName("Sprint"), byName("Marge"), byName("Sniper")], ["s1", "s2", "s3", "s4", "s5"]);
let timer = null;

const app = document.getElementById("app");
const roundAt = (step) => state.duel.legs[Math.floor(step / 30)].rounds[step % 30];
const strategyOf = (name) => (REFERENCE_BOTS.find((b) => b.name === name) || {}).strategy || "";

function botFace(color) {
  return `<svg width="88" height="71" viewBox="0 0 104 84" aria-hidden="true">
    <line x1="52" y1="4" x2="52" y2="20" stroke="${color}" stroke-width="6"/>
    <circle cx="52" cy="6" r="7" fill="${color}"/>
    <rect x="8" y="20" width="88" height="58" rx="16" fill="none" stroke="${color}" stroke-width="6"/>
    <circle cx="34" cy="46" r="8" fill="${color}"/><circle cx="70" cy="46" r="8" fill="${color}"/>
    <rect x="36" y="64" width="32" height="6" rx="3" fill="${color}"/></svg>`;
}

function header() {
  return `<header>
    <h1><span class="amber">BOT</span><span class="cyan">ARENA</span></h1>
    <div class="tag">sealed-bid duel · 30 orders × 2 legs, seats swapped</div>
    <div class="seedhash"><div class="lbl">SEED ${state.duel.seed} · LOG HASH</div>
    <div class="big">#${state.duel.hash}</div></div>
  </header>
  <nav>
    ${[["cover", "1 · LIVE DUEL"], ["replay", "2 · REPLAY"], ["league", "3 · LEAGUE + DEV"]]
      .map(([v, t]) => `<button data-view="${v}" class="${state.view === v ? "on" : ""}">${t}</button>`).join("")}
    <div class="ctl">
      <select id="selA">${REFERENCE_BOTS.map((b) => `<option ${b === state.botA ? "selected" : ""}>${b.name}</option>`).join("")}</select>
      <b style="font-size:22px">vs</b>
      <select id="selB">${REFERENCE_BOTS.map((b) => `<option ${b === state.botB ? "selected" : ""}>${b.name}</option>`).join("")}</select>
      <input id="seedIn" value="${state.seed}" aria-label="seed">
      <button id="restart">↻ seed</button>
      <button id="back">◀ step</button>
      <button id="play">${state.playing ? "❚❚ pause" : "▶ play"}</button>
      <button id="fwd">step ▶</button>
    </div>
  </nav>`;
}

function botCard(seat, name, bid, cap, legScore, isWinner) {
  const color = seat === "A" ? "#ffb020" : "#22d3ee";
  const cells = Array.from({ length: 24 }, (_, i) => `<i class="${i < cap ? "full" : ""}"></i>`).join("");
  return `<section class="bot seat${seat} ${isWinner ? "winner" : ""}">
    <div class="seat">SEAT ${seat}${seat === "A" ? " · TIE PRIORITY" : ""}</div>
    ${botFace(color)}
    <div class="botname">${name}</div>
    <div class="strategy">${strategyOf(name)}</div>
    <div class="bidlbl">SEALED BID REVEALED</div>
    <div class="bid ${bid === null ? "pass" : ""}">${bid === null ? "PASS" : bid}</div>
    <div class="caprow"><div class="caplbl"><span>CAPACITY</span><span>${cap} / 24</span></div>
    <div class="capbar">${cells}</div></div>
    <div class="score">leg score ${legScore}</div>
  </section>`;
}

function coverView() {
  const r = roundAt(state.step);
  const leg = state.duel.legs[r.leg - 1];
  const leg1 = state.duel.legs[0];
  const totalA = r.leg === 1 ? r.scoreA : leg1.scoreSeatA + r.scoreB;
  const totalB = r.leg === 1 ? r.scoreB : leg1.scoreSeatB + r.scoreA;
  const units = Array.from({ length: 5 }, (_, i) => `<i class="${i < r.size ? "" : "off"}"></i>`).join("");
  const verdict = r.winner
    ? `${r.winner} WINS +${r.earn}<small>bid ${r.winnerSeat === "A" ? r.bidA : r.bidB} − cost ${r.cost} = +${r.earn} · ${r.tie ? "equal bids, Seat A priority" : "lowest valid bid"}</small>`
    : `NOBODY WINS<small>no valid bid above cost ${r.cost} at ceiling ${r.ceiling}</small>`;
  const top3 = league.rows.slice(0, 3).map((x, i) => `${i + 1}. ${x.name} ${x.points}pt`).join(" · ");
  return `<main>
    <div class="duel">
      ${botCard("A", leg.seatA, r.bidA, r.capA, r.scoreA, r.winnerSeat === "A")}
      <section class="order">
        <div class="where">LEG ${r.leg} OF 2 · ORDER ${r.n} / 30</div>
        <div class="size">size ${r.size} units</div>
        <div class="units">${units}</div>
        <div class="nums"><span>CEILING<b>${r.ceiling}</b></span><span>COST 3×${r.size}<b>${r.cost}</b></span></div>
        <div class="rule">valid: cost &lt; bid ≤ ceiling · lowest valid wins · tie → Seat A</div>
        <div class="verdict">${verdict}</div>
      </section>
      ${botCard("B", leg.seatB, r.bidB, r.capB, r.scoreB, r.winnerSeat === "B")}
    </div>
    <div class="legs">
      <div class="leg"><span>LEG 1 ${state.duel.botA} seat A</span><b>${leg1.scoreSeatA} — ${leg1.scoreSeatB}</b></div>
      <div class="leg"><span>LEG 2 seats swapped</span><b>${r.leg === 2 ? r.scoreB + " — " + r.scoreA : "… — …"}</b></div>
      <div class="leg"><span>TOTAL</span><b>${state.duel.botA} ${totalA} — ${totalB} ${state.duel.botB}</b></div>
    </div>
    <div class="strip">
      <div class="proof"><h2>RULES, EXACT</h2>30 orders · size 1–5 · ceiling 8–28 · capacity 24/leg · no valid bid → nobody</div>
      <div class="proof"><h2>REPLAY</h2>seed <span class="mono">${state.duel.seed}</span> + hash <span class="mono">#${state.duel.hash}</span> rebuilds all 60 orders</div>
      <div class="proof"><h2>LEAGUE TOP 3</h2>${top3}<br>8 bots, round-robin</div>
      <div class="proof"><h2>COMPARE + DEV</h2>Taktik v1 ${compare.scoreX} → v2 ${compare.scoreY} (<b style="color:#7CFC9A">+${compare.delta}</b>) · <span class="mono">decideBid(state)</span></div>
    </div>
  </main>`;
}

function replayView() {
  const r = roundAt(state.step);
  const rows = state.duel.legs.map((leg, li) => `<div class="tlrow">
    <div class="leglbl">LEG ${li + 1}<br><span style="color:#aebadd;font-size:19px">${leg.seatA} = A</span></div>
    ${leg.rounds.map((x, i) => {
      const step = li * 30 + i;
      const cls = x.winnerSeat === "A" ? "winA" : x.winnerSeat === "B" ? "winB" : "nobody";
      return `<button class="cell ${cls} ${step === state.step ? "sel" : ""}" data-step="${step}" title="order ${x.n}">${x.n}</button>`;
    }).join("")}</div>`).join("");
  return `<main>
    <div class="replayhead">
      <span class="lbl">SEED</span><span class="huge">${state.duel.seed}</span>
      <span class="lbl">LOG HASH</span><span class="huge">#${state.duel.hash}</span>
      <span class="iostatus">${verifyLogHash(state.duel) ? "✓ hash verified" : "✗ hash mismatch"}</span>
    </div>
    <div class="timeline">${rows}</div>
    <section class="detail">
      <div class="why">${explainRound(r)}</div>
      <div class="facts">
        <span>order <b>${r.n}/30</b> leg ${r.leg}</span>
        <span>size <b>${r.size}</b></span><span>ceiling <b>${r.ceiling}</b></span><span>cost <b>${r.cost}</b></span>
        <span>${state.duel.legs[r.leg - 1].seatA} bid <b>${r.bidA ?? "PASS"}</b></span>
        <span>${state.duel.legs[r.leg - 1].seatB} bid <b>${r.bidB ?? "PASS"}</b></span>
        <span>capacity <b>${r.capA} / ${r.capB}</b></span>
      </div>
      <div style="font-size:23px;font-weight:700;color:#aebadd">${state.ioStatus || "Click any order to jump · same seed + bots = byte-identical log · tampered log → rejected."}</div>
    </section>
    <div class="io">
      <textarea id="logBox" spellcheck="false">${exportLog(state.duel)}</textarea>
      <div class="side">
        <button id="exportBtn">exportLog()</button>
        <button id="importBtn">importLog() ✓ hash</button>
      </div>
    </div>
  </main>`;
}

function leagueView() {
  const rows = league.rows.map((x, i) => `<tr class="${i === 0 ? "top" : ""}">
    <td>${i + 1}. ${x.name}</td><td>${x.wins}W ${x.draws}D ${x.losses}L</td>
    <td>${x.points} pt</td><td>avg ${x.avgScore.toFixed(1)}</td></tr>`).join("");
  const max = Math.max(compare.scoreX, compare.scoreY);
  const changed = compare.changedOrders.slice(0, 3).map((c) =>
    `vs ${c.opponent} seed ${c.seed} leg${c.leg} order ${c.n}: ${c.xWinner} +${c.xEarn} → ${c.yWinner} +${c.yEarn}`).join("<br>");
  return `<main>
    <div class="cols">
      <section class="panel"><h2>LEADERBOARD <small>round-robin · 3pt win, 1pt draw</small></h2>
        <table><tr><th>BOT</th><th>W-D-L</th><th>POINTS</th><th>AVG SCORE</th></tr>${rows}</table>
      </section>
      <section class="panel"><h2>VERSION COMPARE <small>same 3 opponents × 5 seeds</small></h2>
        <div class="cmpbar"><div class="lbl"><span>Taktik v1 · flat cost+4</span><span>${compare.scoreX}</span></div>
          <div class="track"><div class="fill" style="width:${(compare.scoreX / max) * 100}%"></div></div></div>
        <div class="cmpbar"><div class="lbl"><span>Taktik v2 · capacity pacing</span><span>${compare.scoreY}</span></div>
          <div class="track"><div class="fill v2" style="width:${(compare.scoreY / max) * 100}%"></div></div></div>
        <div class="delta">v2 − v1 = +${compare.delta} points</div>
        <div class="changed">${compare.changedOrders.length} orders changed winner or earnings. First ones:<br>${changed}</div>
      </section>
    </div>
    <div class="dev">
      <pre>${BOT_INTERFACE_EXAMPLE}</pre>
      <section class="panel api">
        <h2>DEVELOPER</h2>
        <code>decideBid(state)</code> → integer bid or <code>null</code> pass<br>
        <code>exportLog(duel)</code> → JSON + hash<br>
        <code>importLog(json)</code> → duel, rejects tampered hash<br>
        <code>runSealedBidDuel(a, b, seed)</code> → full 60-order log
      </section>
    </div>
  </main>`;
}

function render() {
  state.step = Math.max(0, Math.min(59, state.step));
  app.innerHTML = header() + (state.view === "cover" ? coverView() : state.view === "replay" ? replayView() : leagueView());
  app.querySelectorAll("[data-view]").forEach((b) => b.onclick = () => { state.view = b.dataset.view; render(); });
  app.querySelectorAll("[data-step]").forEach((b) => b.onclick = () => { state.step = Number(b.dataset.step); render(); });
  const rerun = () => {
    state.botA = byName(app.querySelector("#selA").value);
    state.botB = byName(app.querySelector("#selB").value);
    state.seed = app.querySelector("#seedIn").value || "17";
    state.duel = runSealedBidDuel(state.botA, state.botB, state.seed);
    render();
  };
  app.querySelector("#selA").onchange = rerun;
  app.querySelector("#selB").onchange = rerun;
  app.querySelector("#restart").onclick = rerun;
  app.querySelector("#back").onclick = () => { state.step--; render(); };
  app.querySelector("#fwd").onclick = () => { state.step++; render(); };
  app.querySelector("#play").onclick = () => {
    state.playing = !state.playing;
    clearInterval(timer);
    if (state.playing) timer = setInterval(() => {
      if (state.step >= 59) { state.playing = false; clearInterval(timer); }
      else state.step++;
      render();
    }, 900);
    render();
  };
  const exp = app.querySelector("#exportBtn"), imp = app.querySelector("#importBtn");
  if (exp) exp.onclick = () => { app.querySelector("#logBox").value = exportLog(state.duel); state.ioStatus = "exported · hash #" + state.duel.hash; render(); };
  if (imp) imp.onclick = () => {
    try {
      state.duel = importLog(app.querySelector("#logBox").value);
      state.ioStatus = "✓ imported, hash verified";
    } catch (e) { state.ioStatus = "✗ rejected: " + e.message; }
    render();
  };
}
render();
