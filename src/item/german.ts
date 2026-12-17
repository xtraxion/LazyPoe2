// German game client: finds the English base and mod names of a German item (the mod data is
// in English), and translates mod texts to German for display.
// Texts come from Exiled Exchange 2's data (MIT), built from the game and the official trade API.

import type { ParsedItem } from "./parser";
import type { ModData } from "./possible-mods";
import { bareLine, classLabel, familyOf, statKey, values } from "./locale";

export interface GermanData {
  /** German base, unique or currency name -> English name. */
  bases: Record<string, string>;
  /** English name (currency, omen, essence…) -> German name. */
  names: Record<string, string>;
  /** German stat key -> English stat key (see statKey). */
  toEnglish: Record<string, string>;
  /** English stat key -> German text, with "#" for each value. */
  toGerman: Record<string, string>;
}

/**
 * English base of a German name line. The German client translates some bases ("Ahnen-Tiara",
 * "Wegstein (Level 16)") and keeps others in English ("Gemini Bow"), and wraps magic bases
 * with affix names, so exact and longest-substring matches over both name tables.
 */
export function germanBase(label: string, de: GermanData, data: ModData): string | undefined {
  if (de.bases[label]) return de.bases[label];
  if (data.bases[label]) return label;
  let best: string | undefined;
  for (const name of Object.keys(de.bases)) {
    if (label.includes(name) && (!best || name.length > best.length)) best = name;
  }
  if (best) return de.bases[best];
  for (const name of Object.keys(data.bases)) {
    if (label.includes(name) && (!best || name.length > best.length)) best = name;
  }
  return best;
}

/**
 * Rewrites a German item in place so the rest of the app can use it: English base, item class
 * and affix names (found from the stat texts and the tier). Display texts stay German.
 */
export function resolveGerman(item: ParsedItem, data: ModData): ParsedItem {
  const de = data.de;
  if (item.language !== "de" || !de) return item;
  const base = germanBase(item.baseType, de, data);
  if (!base) return item;
  item.baseLabel = item.baseType;
  item.baseType = base;
  item.itemClass = classLabel(data.bases[base]?.itemClass ?? item.itemClass);
  // The German client also translates a unique's own name: the trade site needs its English
  // name, the German one is kept for display.
  if (item.name && item.rarity === "Unique" && de.bases[item.name]) {
    item.nameLabel = item.name;
    item.name = de.bases[item.name];
  }
  const pool = [...data.mods, ...data.desecrated];
  for (const mod of item.mods) {
    if (mod.kind !== "prefix" && mod.kind !== "suffix") continue;
    // The German client keeps English suffixes ("(implicit)", "(fractured)"): drop them first.
    const keys = mod.lines.map((l) => de.toEnglish[statKey(bareLine(l))] ?? statKey(bareLine(l)));
    const family = familyOf(pool, mod.kind, keys);
    const def = mod.tier ? family[mod.tier - 1] : family[0];
    if (def) mod.name = def.name;
  }
  return item;
}

/** German version of an English mod text (each line), or the English text when unknown. */
export function germanModText(text: string, de: GermanData | undefined): string {
  if (!de) return text;
  return text
    .split("\n")
    .map((line) => {
      const template = de.toGerman[statKey(line)];
      if (!template) return line;
      const v = values(line);
      let i = 0;
      return template.replace(/#/g, () => v[i++] ?? "#");
    })
    .join("\n");
}

/** English stat key of a German stat line, or the line's key when the German text is unknown. */
export function germanToEnglish(line: string, de: GermanData | undefined): string {
  const key = statKey(bareLine(line));
  return (de && de.toEnglish[key]) || key;
}
