// Helpers shared by the translated game clients (French, German): the mod data is in English,
// so a translated item is matched back to the English base and mod names, and the English texts
// are translated for display.

import type { ModDef } from "./possible-mods";

/** Stat text with every number or range as "#", for matching across languages (same as the data script). */
export function statKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[+-]?\(?\d+(?:[.,]\d+)?(?:\s*[-–—]\s*[+-]?\d+(?:[.,]\d+)?)?\)?(?:\([^)]*\))?/g, "#")
    .replace(/[+-]#/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}

/** English item class as shown in game, from the mod data's class (translated items only). */
const CLASS_LABELS: Record<string, string> = {
  Jewel: "Jewels",
  Map: "Waystones",
  LifeFlask: "Life Flasks",
  ManaFlask: "Mana Flasks",
  UtilityFlask: "Charms",
  TowerAugmentation: "Tablet",
  AssassinCoin: "Coins",
  Staff: "Staves",
  Warstaff: "Quarterstaves",
  TrapTool: "Traps",
  TowerShield: "Shields",
  CrestShield: "Shields",
  Targe: "Shields",
  Buckler: "Bucklers",
  Focus: "Foci",
  "Body Armour": "Body Armours",
  Gloves: "Gloves",
  Boots: "Boots",
};
export const classLabel = (repoeClass: string) => CLASS_LABELS[repoeClass] ?? `${repoeClass}s`;

/** Mods of a base, by kind and stat keys of their lines. */
export function familyOf(pool: ModDef[], kind: string, keys: string[]): ModDef[] {
  const wanted = keys.join("\n");
  return pool
    .filter((d) => d.kind === kind && d.text.split("\n").map(statKey).join("\n") === wanted)
    .sort((a, b) => b.level - a.level);
}

/** Values of an English mod text ("+(80-89)", "48", "(1-4)"…), in order. */
export const values = (text: string) =>
  text.match(/[+-]?\(?\d+(?:[.,]\d+)?(?:\s*[-–—]\s*[+-]?\d+(?:[.,]\d+)?)?\)?(?:\([^)]*\))?/g) ?? [];

/** Suffixes the game adds to a line ("(implicit)", "(fractured)"…), not part of the stat text. */
export const GAME_SUFFIX = /\s*\((?:implicit|implicite|rune|enchant|crafted|fractured|desecrated|augmented|explicit)\)$/i;

/** A stat line without the suffix the game added to it. */
export const bareLine = (line: string) => line.replace(GAME_SUFFIX, "").trim();
