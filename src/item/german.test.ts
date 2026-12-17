import { describe, expect, it } from "vitest";
import { parseItem } from "./parser";
import { resolveGerman } from "./german";
import type { ModData } from "./possible-mods";
import bundled from "../data/mod-data.json";
import magic from "./fixtures/magic-german-crossbow.txt?raw";
import crossbow from "./fixtures/rare-german-crossbow.txt?raw";
import waystone from "./fixtures/rare-german-waystone.txt?raw";

const data = bundled as unknown as ModData;

describe("German items", () => {
  it("parses a German magic item", () => {
    const item = parseItem(magic)!;
    expect(item.language).toBe("de");
    expect(item.rarity).toBe("Magic");
    expect(item.itemClass).toBe("Armbrüste");
    expect(item.itemLevel).toBe(79);
    expect(item.requiredLevel).toBe(72);
    expect(item.weapon?.physical).toEqual([31, 124]);
    expect(item.weapon?.attacksPerSecond).toBeCloseTo(1.6);
    expect(item.mods[0]).toMatchObject({ kind: "prefix", tier: 5, name: "Funkensprühende" });
    expect(item.mods[1]).toMatchObject({ kind: "suffix", tier: 1, name: "des Durstigen" });
  });

  it("parses a German rare waystone", () => {
    const item = parseItem(waystone)!;
    expect(item.language).toBe("de");
    expect(item.rarity).toBe("Rare");
    expect(item.name).toBe("Üble Peilung");
    expect(item.baseType).toBe("Wegstein (Level 16)");
    expect(item.itemLevel).toBe(79);
    expect(item.corrupted).toBe(true);
  });

  it("finds the English base, item class and affix names", () => {
    const item = resolveGerman(parseItem(crossbow)!, data);
    expect(item.baseType).toBe("Alloy Crossbow");
    expect(item.baseLabel).toBe("Legierte Armbrust");
    expect(item.itemClass).toBe("Crossbows");
    // The affix names become the English ones the mod data uses (the German ones are kept in
    // the copied text).
    expect(item.mods[0].name).not.toBe("Funkensprühende");
    expect(data.mods.some((m) => m.name === item.mods[0].name)).toBe(true);
  });

  it("finds the English name of a translated base", () => {
    const item = resolveGerman(parseItem(waystone)!, data);
    expect(item.baseType).toBe("Waystone (Tier 16)");
    expect(item.baseLabel).toBe("Wegstein (Level 16)");
    expect(item.itemClass).toBe("Waystones");
  });

  it("translates the stat texts both ways", () => {
    expect(data.de?.toEnglish["fügt # bis # blitzschaden hinzu"]).toBe("adds # to # lightning damage");
    expect(data.de?.toGerman["adds # to # lightning damage"]).toMatch(/Blitzschaden/);
  });
});
