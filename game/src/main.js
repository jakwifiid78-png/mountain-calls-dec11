// main.js — game state, keyboard turns, and the rules that tie the
// pass together: gear opens gates, the quest changes the pass, death
// ends the run, and getting home after the quest wins it.

import { W, H, generatePass, changePass } from "./world.js";
import { foeAt, nearestFoe, beastTurn } from "./combat.js";
import { render } from "./render.js";

const els = { map: document.getElementById("map"), panel: document.getElementById("panel") };
const params = new URLSearchParams(location.search);
let state;

function newGame(seed) {
  const pass = generatePass(seed);
  state = {
    pass, region: 0, questDone: false, over: false, won: false, outcome: "",
    turns: 0, kills: 0,
    player: {
      x: 3, y: H >> 1, hp: 14, maxHp: 14, stones: 3, herbs: 1,
      gear: [], braced: false, focus: false, trickCooldown: 0,
    },
    log: [
      `Seed ${seed}. The mountain calls: ${pass.quest.title}.`,
      "Follow the clue, gather gear, and mind what crouches in line with you.",
    ],
  };
  pass.regions[0].visited = true;
  render(state, els);
}

function say(text) { state.log.push(text); }
function region() { return state.pass.regions[state.region]; }

function blocked(x, y) {
  if (x < 0 || y < 0 || x >= W || y >= H) return true;
  const t = region().tiles[y][x];
  return t === "#" || t === "T" || t === "%" || t === "~" || foeAt(region(), x, y) !== null;
}

function hurt(dmg, foe) {
  const p = state.player;
  const taken = p.braced ? Math.max(0, dmg - 2) : dmg;
  p.hp -= taken;
  say(p.braced
    ? `The ${foe.name} hits your brace for ${taken}.`
    : `The ${foe.name} hits you for ${taken}!`);
  if (p.hp <= 0) {
    state.over = true; state.won = false;
    state.outcome = `DEATH ENDS THE RUN — the ${foe.name} of Region ${state.region + 1} (${region().name}) got you on turn ${state.turns}. Quest: ${state.pass.quest.title} — ${state.questDone ? "done, but you never got home" : "unfinished"}.`;
  }
}

function strike(foe) {
  const p = state.player;
  const dmg = 2 + (p.gear.includes("Trail Axe") ? 1 : 0) + (p.focus ? 2 : 0);
  p.focus = false;
  foe.hp -= dmg;
  foe.intent = null;
  if (foe.hp <= 0) {
    state.kills++;
    say(`You strike the ${foe.name} for ${dmg} — it flees into the rocks.`);
    if (foe.boss) completeQuest();
  } else {
    say(`You strike the ${foe.name} for ${dmg} (HP ${foe.hp}/${foe.maxHp}).`);
  }
}

function completeQuest() {
  if (state.questDone) return;
  state.questDone = true;
  changePass(state.pass);
  say(`QUEST DONE: you ${state.pass.quest.verb}. Behind you the pass shifts — get home to Region 1.`);
}

function pickup() {
  const p = state.player;
  const i = region().items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (i < 0) return;
  const [item] = region().items.splice(i, 1);
  if (item.gear) {
    p.gear.push(item.name);
    say(`GEAR: ${item.name}! It opens what barred you.`);
  } else if (item.name === "stones") {
    p.stones += item.amount; say(`Picked up ${item.amount} throwing stones (o×${p.stones}).`);
  } else {
    p.herbs += item.amount; say(`Picked up a herb (+×${p.herbs}, press H to heal).`);
  }
}

function crossPortal(portal) {
  const gate = portal.crossing.gate;
  const need = gate === "QUEST" ? state.pass.quest.gear : gate;
  if (need && !state.player.gear.includes(need)) {
    say(`Barred: ${portal.crossing.why}. You need the ${need}.`);
    return false;
  }
  const from = state.region;
  state.region = portal.to;
  region().visited = true;
  // Arrive just inside the matching edge of the new region.
  const back = region().portals.find((q) => q.to === from);
  if (back) {
    state.player.x = back.x === 0 ? 1 : back.x === W - 1 ? W - 2 : back.x;
    state.player.y = back.y === 0 ? 1 : back.y === H - 1 ? H - 2 : back.y;
  } else { state.player.x = W >> 1; state.player.y = H >> 1; }
  say(`Region ${state.region + 1}/9 — ${region().name}.`);
  return true;
}

function tryMove(dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(region(), nx, ny);
  if (foe) { strike(foe); return true; }
  const portal = region().portals.find((q) => q.x === nx && q.y === ny);
  if (portal) return crossPortal(portal);
  const tile = region().tiles[ny]?.[nx];
  if (tile === undefined || tile === "#" || tile === "T" || tile === "%") {
    say(tile === "T" ? "Pines. Too thick to push through here." : "Rock. No way through.");
    return false;
  }
  if (tile === "~") { say("Meltwater, waist-deep and freezing. Not this way."); return false; }
  p.x = nx; p.y = ny;
  if (tile === "<") {
    if (state.questDone) {
      state.over = true; state.won = true;
      state.outcome = `YOU MADE IT HOME — ${state.pass.quest.title}: done in ${state.turns} turns, ${state.kills} beasts driven off, HP ${p.hp}/${p.maxHp}. Seed ${state.pass.seed} conquered.`;
    } else {
      say("The way home. Not yet — the quest first.");
    }
  }
  if (tile === state.pass.quest.target && state.region === 8 && state.pass.quest.kind !== "beast") {
    completeQuest();
  }
  pickup();
  return true;
}

function endTurn() {
  if (state.over) { render(state, els); return; }
  state.turns++;
  const p = state.player;
  for (const foe of [...region().foes]) {
    if (state.over) break;
    beastTurn(foe, p, blocked, hurt, say);
  }
  if (p.trickCooldown > 0) p.trickCooldown--;
  render(state, els);
}

function act(action) {
  if (state.over) return;
  const p = state.player;
  let spent = true;
  if (action.move) spent = tryMove(action.move[0], action.move[1]);
  else if (action === "brace") {
    p.braced = true; p.focus = true;
    say("You brace behind your pack — next hit blunted, next strike heavier.");
  } else if (action === "throw") {
    const foe = nearestFoe(region(), p.x, p.y, 4);
    if (!foe) { say("No beast in stone range."); spent = false; }
    else if (p.stones <= 0) { say("No stones left — gather o from the ground."); spent = false; }
    else {
      p.stones--; foe.hp -= 2; foe.intent = null;
      say(foe.hp <= 0 ? `Stone cracks home — the ${foe.name} flees!` : `Stone hits the ${foe.name} for 2 (HP ${foe.hp}/${foe.maxHp}).`);
      if (foe.hp <= 0) { state.kills++; if (foe.boss) completeQuest(); }
    }
  } else if (action === "trick") {
    if (p.trickCooldown > 0) { say(`Gear trick recharging (${p.trickCooldown} turns).`); spent = false; }
    else {
      const near = region().foes.filter((f) => f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 2);
      if (!near.length) { say("No beast close enough for a gear trick."); spent = false; }
      else {
        p.trickCooldown = 4;
        for (const f of near) { f.stunned = 1; f.intent = null; }
        say(`Gear trick! ${near.map((f) => f.name).join(", ")} stunned for a turn.`);
      }
    }
  } else if (action === "herb") {
    if (p.herbs <= 0 || p.hp >= p.maxHp) { say(p.herbs <= 0 ? "No herbs left." : "Already at full health."); spent = false; }
    else { p.herbs--; p.hp = Math.min(p.maxHp, p.hp + 5); say(`Herb poultice: HP ${p.hp}/${p.maxHp}.`); }
  } else if (action === "wait") {
    say("You wait, watching the pass.");
  }
  if (spent && !state.over) {
    endTurn();
    if (action !== "brace") p.braced = false;
  } else {
    render(state, els);
  }
}

const KEYS = {
  ArrowUp: { move: [0, -1] }, ArrowDown: { move: [0, 1] },
  ArrowLeft: { move: [-1, 0] }, ArrowRight: { move: [1, 0] },
  w: { move: [0, -1] }, s: { move: [0, 1] }, a: { move: [-1, 0] }, d: { move: [1, 0] },
  b: "brace", f: "throw", q: "trick", h: "herb", ".": "wait",
};
document.addEventListener("keydown", (e) => {
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (key === "r") { newGame(1 + Math.floor(Math.random() * 99999)); return; }
  if (key === "Enter" && state.over) { newGame(state.pass.seed); return; }
  const action = KEYS[key];
  if (action) { e.preventDefault(); act(action); }
});

// Screenshot staging: ?shot=cover|quest|return|end renders a real game
// state (same code, same render) posed to show one part of the brief.
function stageShot(name) {
  const p = state.player;
  if (name === "quest") {
    state.region = 7; // Ember Ridge, summit door ahead
    state.pass.regions.forEach((r, i) => { r.visited = i !== 8; });
    p.gear = ["Trail Axe", "Crampons", "Rope", "Ember Cloak", state.pass.quest.gear];
    p.x = 20; p.y = 7; p.hp = 10;
    const ridge = region();
    ridge.foes = [{ x: 24, y: 4, glyph: "l", name: "lynx", hp: 4, maxHp: 4, dmg: 3, stunned: 0, intent: null }];
    ridge.items = [{ x: 10, y: 11, name: "herb", glyph: "+", amount: 1 }];
    say(`GEAR: ${state.pass.quest.gear}! The summit door (D, east) will open now.`);
    say("Ember vents breathe across the ridge — the cloak keeps you whole.");
  } else if (name === "cover") {
    state.region = 4; // Stone Chapel
    state.pass.regions.forEach((r, i) => { r.visited = i <= 4; });
    p.gear = ["Trail Axe", "Crampons", "Rope"];
    p.x = 12; p.y = 7; p.hp = 11;
    const chapel = region();
    chapel.foes = [{ x: 15, y: 7, glyph: "w", name: "wolf", hp: 5, maxHp: 5, dmg: 2, stunned: 0,
                     intent: { sx: -1, sy: 0, label: "west" } },
                   { x: 8, y: 3, glyph: "g", name: "goat", hp: 4, maxHp: 4, dmg: 2, stunned: 0, intent: null }];
    chapel.items = [{ x: 18, y: 10, name: "Ember Cloak", glyph: "e", gear: true },
                    { x: 6, y: 11, name: "stones", glyph: "o", amount: 3 }];
    say("The wolf crouches, eyes locked — it will lunge west.");
    say("An Ember Cloak glints by the chapel wall (e).");
  } else if (name === "return") {
    state.questDone = true;
    changePass(state.pass);
    state.pass.regions.forEach((r) => { r.visited = true; });
    state.region = 6; // Flood Meadow, now under meltwater
    p.gear = ["Trail Axe", "Crampons", "Rope", "Ember Cloak", state.pass.quest.gear];
    p.x = 5; p.y = 7; p.hp = 8;
    say("QUEST DONE. Behind you the pass shifts — get home to Region 1.");
    say("Meltwater has flooded the meadow; the dry stones are the only way.");
  } else if (name === "end") {
    state.questDone = true;
    state.pass.regions.forEach((r) => { r.visited = true; });
    state.region = 0; p.x = 3; p.y = H >> 1; p.hp = 8;
    p.gear = ["Trail Axe", "Crampons", "Rope", "Ember Cloak", state.pass.quest.gear];
    state.turns = 212; state.kills = 9; state.over = true; state.won = true;
    state.outcome = `YOU MADE IT HOME — ${state.pass.quest.title}: done in 212 turns, 9 beasts driven off, HP 8/14. Seed ${state.pass.seed} conquered. Death ends the run; this time, the mountain let you go.`;
    say("The trailhead. Home, with the pass changed behind you.");
  }
  render(state, els);
}

const seed = Number(params.get("seed")) || 540;
newGame(seed);
if (params.get("shot")) stageShot(params.get("shot"));
