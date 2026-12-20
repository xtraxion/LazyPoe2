// German texts for the German game client, from Exiled Exchange 2's data
// (MIT licence, https://github.com/Kvan7/Exiled-Exchange-2), itself built from the game files
// and the official trade API.
//
// The app's mod data is in English: a German item is matched back to its English base and mod
// names (so the crafting and price check work), and the English texts are translated for
// display.

const EE2 = "https://raw.githubusercontent.com/Kvan7/Exiled-Exchange-2/master/renderer/public/data";

/** Stat text with every number or range as "#", for matching across sources. */
export function statKey(text) {
  return text
    .toLowerCase()
    .replace(/[+-]?\(?\d+(?:[.,]\d+)?(?:\s*[-–—]\s*[+-]?\d+(?:[.,]\d+)?)?\)?(?:\([^)]*\))?/g, "#")
    .replace(/[+-]#/g, "#")
    .replace(/\s+/g, " ")
    .trim();
}

async function ndjson(lang, name) {
  const response = await fetch(`${EE2}/${lang}/${name}`);
  if (!response.ok) throw new Error(`${lang}/${name}: HTTP ${response.status}`);
  return (await response.text())
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
}

/** The item's internal id, from the icon's URL (the same in every language). */
function iconId(icon) {
  const m = /gen\/image\/([^/]+)\//.exec(icon ?? "");
  if (!m) return undefined;
  try {
    return Buffer.from(decodeURIComponent(m[1]), "base64").toString("utf8");
  } catch {
    return undefined;
  }
}

/**
 * German names of the uniques (and of any other item the trade site names), from the trade
 * API's own German item list, joined with the English one by the item's internal id.
 */
async function tradeItemNames() {
  const load = async (host) => {
    const res = await fetch(`https://${host}/api/trade2/data/items`, {
      headers: { "User-Agent": "LazyPoe2/0.1 (data build script)" },
    });
    if (!res.ok) throw new Error(`${host}: HTTP ${res.status}`);
    return (await res.json()).result;
  };
  const [de, en] = await Promise.all([load("de.pathofexile.com"), load("www.pathofexile.com")]);
  const byId = new Map();
  for (const it of en) {
    const id = iconId(it.icon);
    if (id) byId.set(id, it);
  }
  const names = {};
  for (const it of de) {
    const id = iconId(it.icon);
    const english = id && byId.get(id);
    if (english?.name && it.name && it.name !== english.name) names[it.name] = english.name;
  }
  return names;
}

/**
 * The German texts, for the given data:
 *  - bases: German base, unique or currency name -> English name
 *  - names: English name -> German name
 *  - toEnglish: German stat key -> English stat key
 *  - toGerman: English stat key -> German text
 */
export async function loadGerman({ bases, omens, icons, essences, mods, desecrated, corruptions }) {
  const [items, stats, englishStats] = await Promise.all([
    ndjson("de", "items.ndjson"),
    ndjson("de", "stats.ndjson"),
    ndjson("en", "stats.ndjson"),
  ]);
  const wantedName = (n) =>
    n in bases || n in omens || n in icons || essences.some((e) => e.name === n) || /\bOrb\b|Essence|Omen/.test(n);
  const deBases = {};
  const names = {};
  for (const it of items) {
    if (it.namespace !== "ITEM" || !it.refName || !it.name) continue;
    // Every item of the ITEM namespace: the equipment bases, and the currency and the like,
    // which are bought and sold by their name (the German one has to be resolved back to the
    // English name the prices and the exchange use).
    deBases[it.name] = it.refName;
    if (wantedName(it.refName)) names[it.refName] = it.name;
  }
  // The uniques: the German client translates some of them, and the trade site wants the
  // English name.
  try {
    const tradeNames = await tradeItemNames();
    for (const [german, english] of Object.entries(tradeNames)) deBases[german] = english;
  } catch (e) {
    console.warn(`German unique names not added (${e.message}).`);
  }

  // Stat texts used by the mods (each line of a hybrid mod on its own).
  const used = new Set();
  const addText = (t) => t.split("\n").forEach((l) => used.add(statKey(l)));
  [...mods, ...desecrated, ...corruptions].forEach((m) => addText(m.text));
  essences.forEach((e) => e.targets.forEach((t) => addText(t.text)));

  const toEnglish = {};
  const toGerman = {};
  // Some entries group several stats sharing a text ("resolve"): flatten them.
  for (const st of stats.flatMap((x) => x.stats ?? [x])) {
    if (!st.ref) continue;
    const en = statKey(st.ref);
    // RePoE writes "#% reduced X" where the trade data has "#% increased X" and a negated text.
    const opposite = en.replace(/\bincreased\b/, "reduced").replace(/\bmore\b/, "less");
    if (!used.has(en) && !used.has(opposite)) continue;
    for (const m of st.matchers ?? []) {
      if (!m.string) continue;
      const target = m.negate && opposite !== en ? opposite : en;
      if (m.negate && opposite === en) continue;
      toEnglish[statKey(m.string)] = target;
      if (!(target in toGerman)) toGerman[target] = m.string;
    }
  }
  if (Object.keys(deBases).length < 500 || Object.keys(toGerman).length < 300)
    throw new Error(
      `German data looks incomplete (${Object.keys(deBases).length} names, ${Object.keys(toGerman).length} stats)`,
    );

  // The allocations ("Weist zu: Gar" in German, "Allocates Void" in English): the texts of the
  // two languages are joined by the passive's id (the matcher's "value"), the same in both.
  const englishByValue = new Map();
  for (const st of englishStats) {
    if (!/^allocates/i.test(st.ref ?? "")) continue;
    for (const m of st.matchers ?? []) if (m.string && m.value !== undefined) englishByValue.set(m.value, m.string);
  }
  for (const st of stats) {
    const ref = st.ref ?? "";
    if (!/^allocates/i.test(ref)) continue;
    for (const m of st.matchers ?? []) {
      if (!m.string) continue;
      const english = m.value !== undefined ? englishByValue.get(m.value) : undefined;
      toEnglish[statKey(m.string)] = english ? statKey(english) : statKey(ref);
    }
  }

  return { bases: deBases, names, toEnglish, toGerman };
}
