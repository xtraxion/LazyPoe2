// German reward names -> the English names the prices are filed under.
//
// This is the boundary the overlay prices names at: raw OCR boxes go in, the names of the
// current price snapshot come out. It does no OCR, no I/O, no scheduling and no price
// lookup of its own, so the same rules can be ported to the Rust side later (which reads
// the screen itself). Everything it needs is passed in: the lines read, the English names
// that have a price, and the German data.
//
// Porting contract: preserve ScreenLine geometry and return snapshot keys in NameMatch;
// pass the complete de.bases map (including unpriced aliases) to detect conflicts.
// Rules:
// - A German name is priced only when the English name it means has a price in the snapshot.
// - The longest German name in a line wins; a shorter one never takes its place.
// - A German name that means several English names is not priced at all (ambiguous).
// - A stack size is read safely: "1.000x" is 1000 (the German thousands separator), a
//   malformed or unreadable size is not turned into a smaller one.
// - A gem's level is never guessed: the level read must be the level of the name matched.

import { matchNames, type NameMatch, type ScreenLine } from "./screen-read";
import type { GermanData } from "./german";

/** The German names of the items: a German name and the English names it can mean. */
export type AliasIndex = Map<string, string[]>;

/** The alias index of the German data, built once per data set (it never changes). */
const aliasCache = new WeakMap<object, AliasIndex>();

/**
 * "Größere Erhabene Sphäre" -> "grossere erhabene sphare": lower case, umlauts folded to
 * their base letter ("ä" -> "a"), "ß" -> "ss", everything else a space, digits kept.
 * Folding the umlauts keeps a name readable when the OCR drops them ("Sphare" for
 * "Sphäre"); keeping the digits keeps the gem levels apart.
 */
export function foldGerman(text: string): string {
  return text
    .toLocaleLowerCase("de")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * The German names of the items, by their folded German name: the English names each of
 * them means. A German name that means several English names keeps all of them (the
 * caller decides what to do with an ambiguous one).
 */
export function germanAliases(de?: Pick<GermanData, "bases">): AliasIndex {
  if (!de) return new Map();
  const cached = aliasCache.get(de);
  if (cached) return cached;
  const index: AliasIndex = new Map();
  for (const [german, english] of Object.entries(de.bases)) {
    const key = foldGerman(german);
    if (!key) continue;
    const targets = index.get(key);
    if (targets) {
      if (!targets.includes(english)) targets.push(english);
    } else {
      index.set(key, [english]);
    }
  }
  aliasCache.set(de, index);
  return index;
}

/**
 * A stack size in a line: "3x Name", "x3 Name", "1.000x Name", "Name x3", "Name 3x".
 * The size is a whole number of items; the German thousands separator ("1.000") is read
 * as such, and a size that is not a plain number ("1.00", "1,00") is not read at all
 * rather than be taken for a smaller stack.
 */
const STACK = /(?:^|\s)(?:([\d.,lI]+)\s*[x×]|[x×]\s*([\d.,lI]+))(?=\s|$)/gi;

/** A stack size read in a line, and the line without it. */
export interface StackRead {
  /** The size read; undefined when the line has no stack size. */
  count?: number;
  /** The size could not be read (a malformed or impossible one): never use a number then. */
  unreadable?: boolean;
  /** The line without the stack size. */
  rest: string;
}

/**
 * The stack size of a line: "1.000x Erhabene Sphäre" is 1000, "lx Erhabene Sphäre" is 1
 * (the OCR read a one as an l), "0x …" and "1.00x …" are no size at all. The size is
 * taken from the first stack written in the line.
 */
export function readStack(text: string): StackRead {
  for (const match of text.matchAll(STACK)) {
    const raw = (match[1] ?? match[2] ?? "").replace(/[lI]/g, "1");
    const rest = text.slice(0, match.index) + " " + text.slice(match.index + match[0].length);
    // A size written in groups ("1.000", "1,000") is a thousands separator, not a decimal.
    if (!/^(?:\d+|\d{1,3}(?:[.,]\d{3})+)$/.test(raw)) return { unreadable: true, rest };
    const count = Number(raw.replace(/[.,]/g, ""));
    if (!Number.isSafeInteger(count) || count < 1) return { unreadable: true, rest };
    return { count, rest };
  }
  return { rest: text };
}

/** The level written in a line ("(Stufe 19)", "(Level 19)"): undefined when there is none. */
function readLevel(text: string): number | undefined {
  const level = /\b(?:stufe|level|tier)\s*(\d+)/i.exec(text);
  return level ? Number(level[1]) : undefined;
}

/**
 * The priced items named among the lines read, with their English names (the names the
 * prices are filed under) and their stack sizes.
 *
 * The German names of `de.bases` are matched first, whole and longest first; a line that
 * holds no German name is matched the English way (as `matchNames` does), so the English
 * client keeps working as before.
 *
 * @param lines The lines read on screen.
 * @param priceKeys The English names that have a price in the current snapshot.
 * @param de The German data (its bases: German name -> English name).
 */
export function matchRewardNames(lines: ScreenLine[], priceKeys: string[], de?: Pick<GermanData, "bases">): NameMatch[] {
  const prices = new Set(priceKeys);
  const aliases = germanAliases(de);
  const found: NameMatch[] = [];
  for (const line of [...lines].sort((a, b) => a.y - b.y || a.x - b.x)) {
    // A named skill or support gem is not an item with a price, and its level is not read
    // here: the level of a gem is part of its name, never guessed from another line.
    if (/^\s*(?:skill|support|fertigkeit|unterstützung)\s*[:;]/i.test(line.text)) continue;
    const stack = readStack(line.text);
    if (stack.unreadable) continue;
    const count = stack.count ?? 1;
    const shape = ` ${foldGerman(stack.rest)} `;
    // The German names in the line, the longest first.
    const hits: { alias: string; targets: string[] }[] = [];
    for (const [alias, targets] of aliases) {
      if (shape.includes(` ${alias} `)) hits.push({ alias, targets });
    }
    if (hits.length) {
      const length = Math.max(...hits.map((h) => h.alias.length));
      const best = hits.filter((h) => h.alias.length === length);
      // A German name that means several English names is ambiguous: not priced at all.
      const targets = new Set(best.flatMap((h) => h.targets));
      if (targets.size !== 1) continue;
      const name = [...targets][0];
      // Priced only when the English name has a price; a shorter German name in the same
      // line never takes the place of the longer one.
      if (!prices.has(name)) continue;
      // The level read must be the level of the name matched: no gem level is guessed.
      const lineLevel = readLevel(line.text);
      if (lineLevel !== undefined && readLevel(best[0].alias) !== lineLevel) continue;
      found.push({ ...line, name, count, score: 1 });
      continue;
    }
    // No German name in the line: the English way (OCR slips, longer names, stack sizes).
    const english = matchNames([line], priceKeys)[0];
    if (english) found.push({ ...english, count: stack.count ?? english.count });
  }
  return found;
}
