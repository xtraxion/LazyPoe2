// Rebuilds only the German texts of src/data/mod-data.json, the rest of the data is kept:
// the German game client needs the German names and stat texts, the English data is unchanged.
//
// Usage: node scripts/build-de-data.mjs
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadGerman } from "./ee2-language.mjs";

const OUTPUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data", "mod-data.json");

const data = JSON.parse(await readFile(OUTPUT, "utf8"));
const de = await loadGerman({
  bases: data.bases,
  omens: data.omens,
  icons: data.icons,
  essences: data.essences,
  mods: data.mods,
  desecrated: data.desecrated,
  corruptions: data.corruptions,
});
data.de = de;
await writeFile(`${OUTPUT}.tmp`, JSON.stringify(data));
await rename(`${OUTPUT}.tmp`, OUTPUT);
console.log(
  `German data: ${Object.keys(de.bases).length} names, ${Object.keys(de.names).length} currency names, ` +
    `${Object.keys(de.toGerman).length} stats -> ${OUTPUT}`,
);
