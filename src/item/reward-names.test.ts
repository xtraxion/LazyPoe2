import { describe, expect, it } from "vitest";
import modData from "../data/mod-data.json";
import { matchRewardNames } from "./reward-names";
import { unpricedRewards, type ScreenLine } from "./screen-read";

const line = (text: string, y = 0): ScreenLine => ({ text, x: 10, y, width: 200, height: 20 });
const de = modData.de;

describe("German reward price matching", () => {
  it("uses real German aliases and the longest name, only for available snapshot keys", () => {
    const keys = ["Exalted Orb", "Greater Exalted Orb", "Divine Orb"];
    const lines = [line("3x Größere Erhabene Sphäre"), line("Göttliche Sphäre", 30), line("Chaossphäre", 60)];
    expect(matchRewardNames(lines, keys, de).map(m => [m.name, m.count])).toEqual([["Greater Exalted Orb", 3], ["Divine Orb", 1]]);
    expect(matchRewardNames([lines[0]], ["Exalted Orb"], de)).toEqual([]);
  });
  it("handles grouped quantities, OCR one and invalid quantities safely", () => {
    const inputs = ["1.000x Erhabene Sphäre", "1,000x Erhabene Sphäre", "lx Erhabene Sphäre", "0x Erhabene Sphäre", "1.00x Erhabene Sphäre", "9007199254740992x Erhabene Sphäre"];
    expect(matchRewardNames(inputs.map((s, i) => line(s, i * 30)), ["Exalted Orb"], de).map(m => m.count)).toEqual([1000, 1000, 1]);
  });
  it("rejects normalized ambiguous aliases even if only one target is priced", () => {
    const conflicting = { bases: { "Sphäre": "First", "Sphare": "Second" } };
    expect(matchRewardNames([line("Sphäre")], ["First"], conflicting)).toEqual([]);
  });
  it("never guesses gem levels or prices named gem rewards", () => {
    const keys = ["Uncut Skill Gem", "Uncut Skill Gem (Level 19)", "Divine Orb"];
    const lines = [line("Ungeschnittene Fertigkeitengemme (Stufe 19)"), line("Ungeschnittene Fertigkeitengemme (Stufe 18)", 30), line("Fertigkeit: Göttliche Sphäre", 60), line("Unterstützung: Göttliche Sphäre", 90)];
    const found = matchRewardNames(lines, keys, de);
    expect(found.map(m => m.name)).toEqual(["Uncut Skill Gem (Level 19)"]);
    expect(unpricedRewards(lines, found).map(l => l.text)).toEqual([lines[2].text, lines[3].text]);
  });
  it("retains English matching and counted OCR stacks", () => {
    expect(matchRewardNames([line("3x Greatcr Exaited Orb"), line("x3 Greater Exalted Orb", 30), line("x1.000 Erhabene Sphäre", 60)], ["Greater Exalted Orb", "Exalted Orb"], de).map(m => [m.name, m.count])).toEqual([["Greater Exalted Orb", 3], ["Greater Exalted Orb", 3], ["Exalted Orb", 1000]]);
  });
});
