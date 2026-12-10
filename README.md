# When the Mountain Calls: The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jakwifiid78-png/mountain-calls-dec11/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/jakwifiid78-png/mountain-calls-dec11/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser ASCII roguelike. One `@` adventurer crosses a seeded mountain pass of nine connected regions on keyboard turns. Each seed sets one quest — recover a relic, break a curse, or drive out a beast — with a true clue, gear that gates the way (axe, crampons, rope, ember cloak, quest gear), and a pass that changes behind you on the way home: flooded meadow, buried descent, scree shortcut, storm wolves. Death ends the run.

Ordinary encounters are the tactical core: wolves and goats telegraph their lunge a turn ahead (red line on the map), so stepping sideways, bracing (B), throwing a stone (F), a gear trick (Q), or striking first each change how the turn ends.

Play: serve `game/` with any static server and open `index.html` (optional `?seed=540`). Move with WASD/arrows, bump to strike, H herb, . wait, R new seed.

Art: original ASCII glyphs by the author — no external assets.

Hand-in: `node main.ts` copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with make.fun's game library.
