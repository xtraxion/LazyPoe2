// French game client: finds the English base and mod names of a French item (the mod data is
// in English), and translates mod texts to French for display.
// Texts come from Exiled Exchange 2's data (MIT), built from the game and the official trade API.

import type { ParsedItem } from "./parser";
import { classLabel, familyOf, statKey, values } from "./locale";
import type { ModData } from "./possible-mods";

export { classLabel, statKey };

export interface FrenchData {
  /** French base name -> English base name. */
  bases: Record<string, string>;
  /** English name (currency, omen, essence, bone…) -> French name. */
  names: Record<string, string>;
  /** French stat key -> English stat key (see statKey). */
  toEnglish: Record<string, string>;
  /** English stat key -> French text, with "#" for each value. */
  toFrench: Record<string, string>;
}

/** English base of a French name line (magic items wrap it with affix names). */
function englishBase(label: string, fr: FrenchData): string | undefined {
  if (fr.bases[label]) return fr.bases[label];
  let best: string | undefined;
  for (const name of Object.keys(fr.bases)) {
    if (label.includes(name) && (!best || name.length > best.length)) best = name;
  }
  return best && fr.bases[best];
}

/**
 * Rewrites a French item in place so the rest of the app can use it: English base, item class
 * and affix names (found from the stat texts and the tier). Display texts stay French.
 */
export function resolveFrench(item: ParsedItem, data: ModData): ParsedItem {
  const fr = data.fr;
  if (item.language !== "fr" || !fr) return item;
  const base = englishBase(item.baseType, fr);
  if (!base) return item;
  item.baseLabel = item.baseType;
  item.baseType = base;
  item.itemClass = classLabel(data.bases[base]?.itemClass ?? item.itemClass);
  const pool = [...data.mods, ...data.desecrated];
  for (const mod of item.mods) {
    if (mod.kind !== "prefix" && mod.kind !== "suffix") continue;
    const keys = mod.lines.map((l) => fr.toEnglish[statKey(l)] ?? statKey(l));
    const family = familyOf(pool, mod.kind, keys);
    const def = mod.tier ? family[mod.tier - 1] : family[0];
    if (def) mod.name = def.name;
  }
  return item;
}

/** French version of an English mod text (each line), or the English text when unknown. */
export function frenchModText(text: string, fr: FrenchData | undefined): string {
  if (!fr) return text;
  return text
    .split("\n")
    .map((line) => {
      const template = fr.toFrench[statKey(line)];
      if (!template) return line;
      const v = values(line);
      let i = 0;
      return template.replace(/#/g, () => v[i++] ?? "#");
    })
    .join("\n");
}
