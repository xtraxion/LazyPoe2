import { expect, it } from "vitest";
import { parseItem } from "./parser";
import { resolveGerman } from "./german";
import { compareEffects, compareTotals } from "./compare-effects";
import { addedElemental, tradeRows } from "./trade";
import { elementalDps } from "./weapon";
import type { ParsedItem } from "./parser";
import { readItem } from "../mod-data";
import type { ModData } from "./possible-mods";
import bundled from "../data/mod-data.json";
import crossbow from "./fixtures/rare-german-crossbow.txt?raw";

const data = bundled as unknown as ModData;

/** A German item in the shape compareEffects/tradeRows get from the clipboard parser. */
const germanItem = (lines: string[]) =>
  ({ ...readItem("Gegenstandsklasse: Handschuhe\nSeltenheit: Selten\nTest\nLeinenhandschuhe\n--------\nGegenstandsstufe: 66")!, mods: [{ kind: "prefix" as const, tags: [], lines }] }) as ParsedItem;

const table = (a: ParsedItem, b: ParsedItem) =>
  compareTotals(a, b, data).map(r => `${r.part ? "  " : ""}${r.label}: ${r.here} / ${r.mine} / ${r.diff}`);

it("adds up the resistances of German lines, in the totals and out of the effects", () => {
  const a = germanItem(["+20% zu Feuerwiderstand", "+10% zu allen Elementarwiderständen"]);
  expect(table(a, germanItem([]))).toEqual([
    "total Elemental Resistance: 50 / 0 / 50",
    "  Fire Resistance: 30 / 0 / 30",
    "  Cold Resistance: 10 / 0 / 10",
    "  Lightning Resistance: 10 / 0 / 10",
  ]);
  expect(compareEffects(a, germanItem([]), data)).toEqual([]);
});

it("compares German numbers like English ones", () => {
  const compare = (a: string[], b: string[]) => compareEffects(germanItem(a), germanItem(b), data);
  expect(compare(["18% erhöhter Schaden"], ["10% erhöhter Schaden"])).toMatchObject([{ here: "18%", mine: "10%", diff: "+8%" }]);
  expect(compare(["Fügt 15(13-17) bis 22(19-24) Blitzschaden hinzu"], ["Fügt 10(8-12) bis 20(18-22) Blitzschaden hinzu"]))
    .toMatchObject([{ kind: "changed", diff: "+5 to +2" }]);
  // Different conditions never pair, whatever the language.
  expect(compare(["10% erhöhter Schaden"], ["10% reduzierter Schaden"]).map(r => r.diff)).toEqual(["+ Added", "− Removed"]);
});

it("attributes the elemental hits of a German weapon to their elements", () => {
  const item = parseItem(crossbow)!;
  expect(item.weapon?.elemental).toEqual([[2, 52]]);
  expect(item.weapon?.elements).toEqual(["lightning"]);
  const added = addedElemental(item, data);
  expect(added.lightning).toEqual([2, 52]);
  expect(elementalDps(item, added)).toEqual({ lightning: 43.2 });
});

it("reads a German allocation line and finds its trade stat", () => {
  const item = readItem("Gegenstandsklasse: Amulette\nSeltenheit: Selten\nTest\nGoldamulett\n--------\nGegenstandsstufe: 75\n--------\nWeist zu: Leere")!;
  expect(item.language).toBe("de");
  expect(item.allocations).toEqual(["Weist zu: Leere"]);
  // "Weist zu: Leere" → "Allocates Void" → the trade stat both languages share.
  expect(tradeRows(item, data).rows.find(r => r.target.id === "explicit.stat_2954116742|3492")).toBeTruthy();
});

it("leaves items of the other languages alone", () => {
  const en = parseItem("Item Class: Crossbows\nRarity: Magic\nTest\nAlloy Crossbow\n--------\nItem Level: 79")!;
  expect(resolveGerman(en, data)).toBe(en);
});
