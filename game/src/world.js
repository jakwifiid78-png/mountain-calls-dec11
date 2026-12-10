// world.js — seeded generation of the nine-region mountain pass.
// One seed fixes the quest, the clue, every region's rocks and pines,
// where the gating gear lies, and which beasts den where.

export const W = 30;
export const H = 15;

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const REGION_NAMES = [
  "Trailhead", "Pine Steps", "Goat Hollow",
  "Wind Shelf", "Stone Chapel", "Ice Teeth",
  "Flood Meadow", "Ember Ridge", "Summit Shrine",
];

// Crossings between regions. `gate` names the gear that opens the way;
// `glyph` is drawn on the portal tile so the lock reads at a glance.
export const CROSSINGS = [
  { a: 0, b: 1 }, { a: 0, b: 3 },
  { a: 1, b: 2, gate: "Trail Axe", glyph: "T", why: "fallen pines bar the steps" },
  { a: 2, b: 5, gate: "Crampons", glyph: "^", why: "a sheet of ice covers the descent" },
  { a: 3, b: 6 },
  { a: 5, b: 4, gate: "Rope", glyph: "=", why: "a chasm splits the shelf" },
  { a: 4, b: 7, gate: "Ember Cloak", glyph: "*", why: "ember vents breathe across the ridge" },
  { a: 6, b: 7 },
  { a: 7, b: 8, gate: "QUEST", glyph: "D", why: "the summit door is sealed" },
];

export const QUESTS = [
  { kind: "relic", title: "Recover the Sun Relic", gear: "Sun Key", target: "*", verb: "lift the Sun Relic from its cairn" },
  { kind: "curse", title: "Break the Hollow Curse", gear: "Salt Bell", target: "&", verb: "ring the curse out of the shrine" },
  { kind: "beast", title: "Drive Out the Summit Beast", gear: "Silver Spear", target: "B", verb: "drive the Summit Beast from the shrine" },
];

// Where each piece of gating gear waits, by region index. Every lock's
// key is reachable before the lock, so every seed is winnable.
const GEAR_PLACES = [
  { region: 1, name: "Trail Axe", glyph: "a" },
  { region: 2, name: "Crampons", glyph: "c" },
  { region: 5, name: "Rope", glyph: "r" },
  { region: 4, name: "Ember Cloak", glyph: "e" },
  { region: 7, name: "QUEST", glyph: "k" },
];

const BEASTS = [
  { glyph: "w", name: "wolf", hp: 5, dmg: 2 },
  { glyph: "g", name: "goat", hp: 4, dmg: 2 },
  { glyph: "l", name: "lynx", hp: 4, dmg: 3 },
  { glyph: "m", name: "marmot", hp: 3, dmg: 1 },
];

function blankRegion(rng, index) {
  const tiles = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) row.push("#");
      else {
        const roll = rng();
        row.push(roll < 0.07 ? "#" : roll < 0.13 ? "T" : roll < 0.3 ? "," : ".");
      }
    }
    tiles.push(row);
  }
  return { index, name: REGION_NAMES[index], tiles, items: [], foes: [], visited: false };
}

function carve(region, x0, y0, x1, y1) {
  let x = x0, y = y0;
  while (x !== x1) { region.tiles[y][x] = "."; x += Math.sign(x1 - x); }
  while (y !== y1) { region.tiles[y][x] = "."; y += Math.sign(y1 - y); }
  region.tiles[y][x] = ".";
}

function freeSpot(region, rng, taken) {
  for (let tries = 0; tries < 300; tries++) {
    const x = 2 + Math.floor(rng() * (W - 4));
    const y = 2 + Math.floor(rng() * (H - 4));
    const key = x + "," + y;
    if (!taken.has(key) && region.tiles[y][x] !== "#") { taken.add(key); return { x, y }; }
  }
  return { x: W >> 1, y: H >> 1 };
}

export function generatePass(seed) {
  const rng = makeRng(seed * 2654435761);
  const quest = QUESTS[Math.abs(seed) % QUESTS.length];
  const regions = REGION_NAMES.map((_, i) => blankRegion(rng, i));
  const midY = H >> 1, midX = W >> 1;

  // Portals sit mid-edge; carve a path between every pair of portals in
  // a region (and the centre) so the pass is always traversable.
  const portals = regions.map(() => []);
  for (const c of CROSSINGS) {
    const horiz = Math.abs(c.a - c.b) === 1;
    const pa = horiz ? { x: W - 1, y: midY, to: c.b, crossing: c } : { x: midX, y: H - 1, to: c.b, crossing: c };
    const pb = horiz ? { x: 0, y: midY, to: c.a, crossing: c } : { x: midX, y: 0, to: c.a, crossing: c };
    // a/b order is not always west/east or north/south; fix by grid place.
    const colA = c.a % 3, colB = c.b % 3, rowA = (c.a / 3) | 0, rowB = (c.b / 3) | 0;
    if (horiz) { pa.x = colA < colB ? W - 1 : 0; pb.x = colA < colB ? 0 : W - 1; }
    else { pa.y = rowA < rowB ? H - 1 : 0; pb.y = rowA < rowB ? 0 : H - 1; }
    portals[c.a].push(pa); portals[c.b].push(pb);
  }
  regions.forEach((region, i) => {
    for (const p of portals[i]) {
      region.tiles[p.y][p.x] = p.crossing.glyph || ">";
      carve(region, midX, midY, p.x === 0 ? 1 : p.x === W - 1 ? W - 2 : p.x,
            p.y === 0 ? 1 : p.y === H - 1 ? H - 2 : p.y);
    }
    region.portals = portals[i];
  });

  const taken = regions.map(() => new Set([midX + "," + midY]));
  for (const place of GEAR_PLACES) {
    const name = place.name === "QUEST" ? quest.gear : place.name;
    const spot = freeSpot(regions[place.region], rng, taken[place.region]);
    regions[place.region].items.push({ ...spot, name, glyph: place.glyph, gear: true });
    carve(regions[place.region], midX, midY, spot.x, spot.y);
  }
  // Supplies: stones to throw, herbs to heal.
  for (let i = 0; i < 9; i++) {
    const stones = freeSpot(regions[i], rng, taken[i]);
    regions[i].items.push({ ...stones, name: "stones", glyph: "o", amount: 3 });
    carve(regions[i], midX, midY, stones.x, stones.y);
    if (i % 2 === 0) {
      const herb = freeSpot(regions[i], rng, taken[i]);
      regions[i].items.push({ ...herb, name: "herb", glyph: "+", amount: 1 });
      carve(regions[i], midX, midY, herb.x, herb.y);
    }
  }
  // Beasts den away from the trailhead; the summit holds the quest target.
  for (let i = 1; i < 8; i++) {
    const count = 1 + Math.floor(rng() * 2) + (i > 4 ? 1 : 0);
    for (let n = 0; n < count; n++) {
      const kind = BEASTS[Math.floor(rng() * BEASTS.length)];
      const spot = freeSpot(regions[i], rng, taken[i]);
      regions[i].foes.push({ ...spot, ...kind, maxHp: kind.hp, intent: null, stunned: 0 });
    }
  }
  const summit = regions[8];
  summit.tiles[midY][midX + 6] = quest.target;
  carve(summit, midX, midY, midX + 6, midY);
  if (quest.kind === "beast") {
    summit.foes.push({ x: midX + 6, y: midY, glyph: "B", name: "Summit Beast", hp: 12, maxHp: 12, dmg: 3, intent: null, stunned: 0, boss: true });
    summit.tiles[midY][midX + 6] = ".";
  } else {
    summit.foes.push({ x: midX + 3, y: midY - 3, glyph: "l", name: "shrine lynx", hp: 6, maxHp: 6, dmg: 3, intent: null, stunned: 0 });
  }
  regions[0].tiles[midY][2] = "<"; // the way home

  const clue = `True clue: ${quest.gear} waits in Region 8 (Ember Ridge); ` +
    `the summit door opens only to it. Gear opens the pass — pines, ice, chasm, embers.`;
  return { seed, quest, clue, regions, changed: false };
}

// After the quest, the pass turns: meltwater floods the meadow, rockfall
// seals the chapel descent, and a scree shortcut opens summit -> ice.
export function changePass(pass) {
  pass.changed = true;
  const meadow = pass.regions[6];
  for (let y = 2; y < H - 2; y++)
    for (let x = 3; x < W - 3; x++)
      if ((x + y) % 3 !== 0 && meadow.tiles[y][x] === ".") meadow.tiles[y][x] = "~";
  // A dry causeway of stepping stones still crosses the flood.
  for (let x = 1; x < W - 1; x++) if (meadow.tiles[H >> 1][x] === "~") meadow.tiles[H >> 1][x] = ".";
  for (let y = 1; y < H - 1; y++) if (meadow.tiles[y][W >> 1] === "~") meadow.tiles[y][W >> 1] = ".";
  const chapel = pass.regions[4];
  chapel.tiles[H - 1][W >> 1] = "%";
  chapel.portals = chapel.portals.filter((p) => p.to !== 7);
  const ridge = pass.regions[7];
  ridge.tiles[0][W >> 1] = "%";
  ridge.portals = ridge.portals.filter((p) => p.to !== 4);
  // Storm wolves den on the way back down.
  for (const i of [5, 2, 1]) {
    pass.regions[i].foes.push(
      { x: 6, y: 4, glyph: "W", name: "storm wolf", hp: 6, maxHp: 6, dmg: 2, intent: null, stunned: 0 },
      { x: W - 7, y: H - 5, glyph: "W", name: "storm wolf", hp: 6, maxHp: 6, dmg: 2, intent: null, stunned: 0 },
    );
  }
  // The scree shortcut: summit west edge drops to the Ice Teeth.
  const summit = pass.regions[8], ice = pass.regions[5];
  summit.tiles[0][22] = ">";
  summit.portals.push({ x: 22, y: 0, to: 5, crossing: { a: 8, b: 5 } });
  ice.tiles[0][22] = ">";
  ice.portals.push({ x: 22, y: 0, to: 8, crossing: { a: 5, b: 8 } });
}
