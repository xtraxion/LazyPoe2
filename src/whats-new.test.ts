import { describe, expect, it } from "vitest";
import { RELEASE_NOTES, recentNotes, unseenNotes, type ReleaseNotes } from "./whats-new";
import releaseText from "../RELEASE-NOTES.md?raw";

const note = (version: string): ReleaseNotes => ({ version, kind: "fixes", title: { en: version, fr: version }, sections: [] });
const notes = [note("0.4.0"), note("0.3.7"), note("0.3.6")];
const versions = (list: ReleaseNotes[]) => list.map((n) => n.version);

describe("unseenNotes", () => {
  it("shows the releases after the one seen, up to the running one", () => {
    expect(versions(unseenNotes("0.3.6", "0.4.0", notes))).toEqual(["0.4.0", "0.3.7"]);
    expect(versions(unseenNotes("0.3.7", "0.3.7", notes))).toEqual([]);
  });
  it("counts a beta as its version, and settings from before it as an update", () => {
    expect(versions(unseenNotes("0.3.5", "0.3.6-beta.1", notes))).toEqual(["0.3.6"]);
    expect(versions(unseenNotes("", "0.3.6", notes))).toEqual(["0.3.6"]);
    expect(versions(unseenNotes("0.3.6-beta.1", "0.3.6", notes))).toEqual([]);
  });
  it("lists the last releases up to the running one", () => {
    expect(versions(recentNotes("0.3.7", 10, notes))).toEqual(["0.3.7", "0.3.6"]);
    expect(versions(recentNotes("0.4.0", 2, notes))).toEqual(["0.4.0", "0.3.7"]);
  });
  it("has notes for every release, newest first", () => {
    const of = (version: string) => version.split(".").map(Number);
    const newer = (a: ReleaseNotes, b: ReleaseNotes) => {
      const [x, y] = [of(a.version), of(b.version)];
      for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if ((x[i] ?? 0) < (y[i] ?? 0)) return false;
        if ((x[i] ?? 0) > (y[i] ?? 0)) return true;
      }
      return false;
    };
    for (const [i, n] of RELEASE_NOTES.entries()) if (i) expect(newer(RELEASE_NOTES[i - 1], n)).toBe(true);
    expect(RELEASE_NOTES[0].version).toBe("0.7.0");
  });
  it("0.3.39 has one title, in English in every language, here and on the release page", () => {
    const title = "NOW I HAVE A NEW SKIN HO-HO-HO";
    expect(RELEASE_NOTES.find((n) => n.version === "0.3.39")?.title).toEqual({ en: title, fr: title, es: title });
    // The release text starts with the title of the release it documents; the fork's own
    // releases come first and write their own release text.
    const lines = releaseText.split(/\r?\n/);
    const version = lines.find((line) => line.startsWith("## LazyPoe2 "))?.match(/^## LazyPoe2(?: DE)? ([\w.\-]+) /)?.[1];
    const note = RELEASE_NOTES.find((n) => n.version === version);
    if (note) expect(lines[0]).toBe(`# ${note.title.en}`);
  });
});
