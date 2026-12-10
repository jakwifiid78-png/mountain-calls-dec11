// render.js — draws the ASCII map and the side panel. Everything the
// brief asks for is on screen at a glance: seed, region, quest, clue,
// gear, the beast's telegraphed intent, and the credits line.

import { W, H } from "./world.js";
import { describeIntent, nearestFoe } from "./combat.js";

const COLORS = {
  "@": "#ffd75e", "#": "#5b6b7a", "T": "#4caf7d", "^": "#7fd4e6", "~": "#4a90d9",
  "*": "#ffb347", "&": "#c792ea", "D": "#e6c07a", "%": "#8a7f72", ">": "#9fe8c1",
  "<": "#9fe8c1", "=": "#c9a86a", "w": "#e5534b", "W": "#ff7b72", "g": "#e5534b",
  "l": "#e5534b", "m": "#d29922", "B": "#ff3860", "a": "#7ee0ff", "c": "#7ee0ff",
  "r": "#7ee0ff", "e": "#7ee0ff", "k": "#7ee0ff", "o": "#b8c4ce", "+": "#7ee787",
  ".": "#33414e", ",": "#3d4c5a", "!": "#ff3860",
};

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

function mapHtml(state) {
  const region = state.pass.regions[state.region];
  const foeTiles = new Map(region.foes.filter((f) => f.hp > 0).map((f) => [f.x + "," + f.y, f]));
  const itemTiles = new Map(region.items.map((i) => [i.x + "," + i.y, i]));
  // Tiles a telegraphed lunge will cross are marked so the choice is visible.
  const danger = new Set();
  for (const f of region.foes) {
    if (f.hp > 0 && f.intent) {
      for (let s = 1; s <= 3; s++) danger.add((f.x + f.intent.sx * s) + "," + (f.y + f.intent.sy * s));
    }
  }
  let html = "";
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let ch = region.tiles[y][x];
      const key = x + "," + y;
      if (itemTiles.has(key)) ch = itemTiles.get(key).glyph;
      if (foeTiles.has(key)) ch = foeTiles.get(key).glyph;
      if (x === state.player.x && y === state.player.y) ch = "@";
      const bg = danger.has(key) && ch !== "@" ? "background:#5a1f2b;" : "";
      const bold = ch === "@" || foeTiles.has(key) ? "font-weight:700;" : "";
      html += `<span style="color:${COLORS[ch] || "#c9d4de"};${bg}${bold}">${esc(ch)}</span>`;
    }
    html += "\n";
  }
  return html;
}

function miniMap(state) {
  let html = "";
  for (let i = 0; i < 9; i++) {
    const r = state.pass.regions[i];
    const here = i === state.region;
    const mark = here ? "@" : i === 8 && !state.questDone ? "!" : r.visited ? "·" : "?";
    html += `<span class="cell${here ? " here" : ""}">${i + 1}${mark}</span>`;
    if (i % 3 === 2) html += "<br>";
  }
  return html;
}

export function render(state, els) {
  const region = state.pass.regions[state.region];
  const p = state.player;
  els.map.innerHTML = mapHtml(state);
  const foe = nearestFoe(region, p.x, p.y, 6);
  const intent = foe ? describeIntent(foe) : null;
  const hpBar = "█".repeat(Math.max(0, p.hp)) + "░".repeat(Math.max(0, p.maxHp - p.hp));
  const gear = p.gear.length ? p.gear.join(" · ") : "none yet — search the pass";
  const outcome = state.over
    ? `<div class="outcome ${state.won ? "won" : "lost"}">${esc(state.outcome)}<br><span>Press R for a new seed, Enter to retry seed ${state.pass.seed}.</span></div>`
    : "";
  els.panel.innerHTML = `
    <div class="row"><span>SEED</span><b>${state.pass.seed}</b><span>REGION</span><b>${state.region + 1}/9 ${esc(region.name)}</b></div>
    <div class="quest">QUEST: ${esc(state.pass.quest.title)}${state.questDone ? " — DONE, get home!" : ""}</div>
    <div class="clue">${esc(state.pass.clue)}</div>
    <div class="minimap">${miniMap(state)}</div>
    <div class="row"><span>HP</span><b class="hp">${hpBar} ${p.hp}/${p.maxHp}</b></div>
    <div class="row"><span>GEAR</span><b>${esc(gear)}</b></div>
    <div class="row"><span>PACK</span><b>stones o×${p.stones} · herbs +×${p.herbs}${p.braced ? " · BRACED" : ""}${p.focus ? " · FOCUS+" : ""}</b></div>
    ${intent ? `<div class="intent">⚠ ${esc(intent)}<br>Choice: step off the red line · B brace · F throw stone · strike it first</div>`
             : foe ? `<div class="near">${esc(foe.name)} nearby (HP ${foe.hp}/${foe.maxHp}) — bump to strike, F stone, Q gear trick</div>` : ""}
    ${state.pass.changed && !state.over ? `<div class="changed">THE PASS HAS CHANGED: meadow flooded ~, chapel descent buried %, scree shortcut open from the summit. Storm wolves hunt the way down.</div>` : ""}
    <div class="log">${state.log.slice(-3).map((l) => `<div>${esc(l)}</div>`).join("")}</div>
    ${outcome}
    <div class="keys">Move WASD/arrows · bump = strike · B brace · F throw stone · Q gear trick · H herb · . wait · R new seed</div>
    <div class="credits">Art: original ASCII glyphs by the author — no external assets. An original roguelike.</div>`;
}
