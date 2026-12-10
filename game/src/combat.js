// combat.js — telegraphed beast turns. Ordinary encounters are the game:
// a wolf or goat in line with you spends a turn winding up (intent shown
// on the map and in the panel), so stepping sideways, bracing, throwing
// a stone, or striking first each change how the turn ends.

export function foeAt(region, x, y) {
  return region.foes.find((f) => f.x === x && f.y === y && f.hp > 0) || null;
}

export function nearestFoe(region, x, y, range) {
  let best = null, bestDist = range + 1;
  for (const f of region.foes) {
    if (f.hp <= 0) continue;
    const d = Math.abs(f.x - x) + Math.abs(f.y - y);
    if (d < bestDist) { best = f; bestDist = d; }
  }
  return best;
}

const LUNGERS = new Set(["w", "W", "g", "B"]);

export function describeIntent(foe) {
  if (!foe || !foe.intent) return null;
  const verb = foe.glyph === "g" ? "CHARGE" : "LUNGE";
  return `${foe.name.toUpperCase()} will ${verb} ${foe.intent.label} next turn!`;
}

// One beast turn. `hit(dmg, foe)` and `say(text)` report back to main;
// `blocked(x, y)` answers terrain/occupancy for this region.
export function beastTurn(foe, player, blocked, hit, say) {
  if (foe.hp <= 0) return;
  if (foe.stunned > 0) { foe.stunned--; foe.intent = null; say(`The ${foe.name} shakes off the stun.`); return; }
  const dx = player.x - foe.x, dy = player.y - foe.y;
  const dist = Math.abs(dx) + Math.abs(dy);

  if (foe.intent) {
    const { sx, sy } = foe.intent;
    foe.intent = null;
    // It commits to the line it chose: still standing there means pain,
    // stepping off the line means it skids past into empty ground.
    let x = foe.x, y = foe.y;
    for (let step = 0; step < 3; step++) {
      const nx = x + sx, ny = y + sy;
      if (nx === player.x && ny === player.y) { hit(foe.dmg, foe); return; }
      if (blocked(nx, ny)) break;
      x = nx; y = ny;
    }
    foe.x = x; foe.y = y;
    say(`The ${foe.name} lunges past you — the sidestep worked.`);
    return;
  }

  if (dist === 1) { hit(foe.dmg, foe); return; }

  const inLine = (dx === 0 || dy === 0) && dist >= 2 && dist <= 4;
  if (LUNGERS.has(foe.glyph) && inLine) {
    foe.intent = {
      sx: Math.sign(dx), sy: Math.sign(dy),
      label: dy < 0 ? "north" : dy > 0 ? "south" : dx < 0 ? "west" : "east",
    };
    say(`The ${foe.name} crouches, eyes locked — it will lunge ${foe.intent.label}.`);
    return;
  }

  // Otherwise close in: lynxes cut corners, marmots amble, the rest stalk.
  const moves = foe.glyph === "l"
    ? [[Math.sign(dx), Math.sign(dy)], [Math.sign(dx), 0], [0, Math.sign(dy)]]
    : [[Math.sign(dx), 0], [0, Math.sign(dy)], [Math.sign(dx), Math.sign(dy)]];
  if (foe.glyph === "m" && dist > 3) return; // marmots mind their own business
  for (const [mx, my] of moves) {
    if (!mx && !my) continue;
    const nx = foe.x + mx, ny = foe.y + my;
    if (nx === player.x && ny === player.y) { hit(foe.dmg, foe); return; }
    if (!blocked(nx, ny)) { foe.x = nx; foe.y = ny; return; }
  }
}
