// When the Mountain Calls hand-in (Node 22, standard library only).
// Copies game/ and screenshots/ next to this file into the output folder,
// then writes dossier.json through make.fun's game library unchanged.
// Local check: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const root = fileURLToPath(new URL(".", import.meta.url));
const destination = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(destination, { recursive: true });
for (const folder of ["game", "screenshots"]) {
  cpSync(join(root, folder), join(destination, folder), { recursive: true });
}

const limits = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
writeFileSync(join(destination, "dossier.json"), buildDossier(destination, limits));
console.log("When the Mountain Calls: dossier.json written to " + destination);
