import { describe, expect, it } from "vitest";
import modData from "../data/mod-data.json";
import rareGloves from "./fixtures/rare-gloves.txt?raw";
import { isDesecrated, parseItem, type ParsedItem } from "./parser";
import { desecratedMods, possibleMods, type ModData } from "./possible-mods";
import { applyCurrency } from "./currency";

const data = modData as unknown as ModData;
const gloves = parseItem(rareGloves)!;

/** A German item with one modifier whose text is given. */
const german = (lines: string[], kind: "prefix" | "suffix"): ParsedItem => {
  const affix = gloves.mods.find((m) => m.kind === kind)!;
  const mod = { ...affix, kind, lines };
  return { ...gloves, language: "de", mods: [mod, ...gloves.mods.filter((m) => m !== affix)] };
};

const desecrate = (item: ParsedItem) =>
  applyCurrency(item, possibleMods(item, data)!, "desecrate", "preserved", {
    desecrated: desecratedMods(item, data),
    itemClass: "Gloves",
  });

describe("German desecrated modifiers", () => {
  it("reads a German unrevealed modifier", () => {
    const item = german(["Verhülltes Entweihtes Suffix"], "suffix");
    expect(item.language).toBe("de");
    expect(item.mods.some(isDesecrated)).toBe(true);
    const out = desecrate(item);
    expect(out.error).toBeUndefined();
    expect(out.prefixes).toBeNull();
    expect(out.suffixes!.length).toBeGreaterThan(0);
  });

  it("reads the German header of a desecrated modifier", () => {
    const text = [
      "Gegenstandsklasse: Handschuhe",
      "Seltenheit: Selten",
      "Blutrünstige Handschuhe",
      "Legierte Handschuhe",
      "--------",
      "Erfordert: Stufe 65",
      "--------",
      "Gegenstandsstufe: 70",
      "--------",
      '{ Entweihte Präfix-Modifikator "Räucherwerk" (Level: 3) — Schaden }',
      "Fügt 10 bis 20 Blitzschaden hinzu",
    ].join("\n");
    const item = parseItem(text)!;
    expect(item.language).toBe("de");
    expect(item.mods[0].kind).toBe("prefix");
    expect(item.mods[0].qualifier).toBe("Desecrated");
    expect(isDesecrated(item.mods[0])).toBe(true);
  });

  it("a revealed German desecrated modifier is not a hidden one", () => {
    const item = german(["10% erhöhter physischer Schaden", "Entweiht"], "suffix");
    expect(item.mods.some(isDesecrated)).toBe(true);
    expect(desecrate(item).error).toMatch(/again/);
  });
});
