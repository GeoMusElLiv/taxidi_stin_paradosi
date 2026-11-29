import { describe, expect, it } from "vitest";
import {
  addLayerOrDiscard,
  filterSongs,
  matchFilters,
  setLayerVisibility,
  hostOf,
  messageFor,
  normalizeGreek,
  otherNames,
  paragraphsToHtml,
  parseAudio,
  placeLabel,
  sourcesToHtml,
  stanzasToHtml,
  textToHtml,
  uniqueValues,
} from "../public/lib/util.js";
import type { PlaceSummary, SongSummary } from "../src/songs";

const place = (code: string, topos: string, more: Partial<PlaceSummary> = {}): PlaceSummary => ({
  code, topos, palaia_onomasia: null, topike_onomasia: null, semerine_onomasia: null,
  perioche: "Περιοχή Α", ypoperioche: "Υποπεριοχή Α", nesos: null, lon: 22.9, lat: 40.6, ...more,
});
const PLACES = new Map<string, PlaceSummary>([
  ["P001", place("P001", "Πύργος", { palaia_onomasia: "Κουλακιά, έως 1926" })],
  ["P002", place("P002", "Σάλωνα", { ypoperioche: "Υποπεριοχή Β" })],
]);
const song = (id: string, titlos: string, place_code: string | null, kategoria: string): SongSummary => ({
  id, titlos, place_code, kategoria, rythmos: null, choros: null,
});
const SONGS = [
  song("aaaaaaaaaaa1", "Τραγούδι του γάμου", "P001", "Γαμήλια"),
  song("bbbbbbbbbbb2", "Κάλαντα της δοκιμής", "P002", "Κάλαντα"),
  song("ccccccccccc3", "Οργανικό κομμάτι", null, "Οργανικό"),
];
const ids = (songs: SongSummary[]) => songs.map((s) => s.id);

describe("text", () => {
  it("textToHtml escapes markup", () =>
    expect(textToHtml(`<script>"x"&'y'</script>\nβ`)).toBe("&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;&lt;/script&gt;<br>β"));

  it("textToHtml of nothing is empty", () => expect(textToHtml(null)).toBe(""));

  it("normalizeGreek", () => {
    expect(normalizeGreek("Σάλωνα")).toBe("σαλωνα");
    expect(normalizeGreek("ΧΑΛΆΣΤΡΑ")).toBe("χαλαστρα");
    expect(normalizeGreek("  Άγιος   Αθανάσιος ")).toBe("αγιοσ αθανασιοσ");
  });
});

describe("parseAudio", () => {
  it("parseAudio reads YouTube links with start and end", () => {
    expect(parseAudio("https://www.youtube.com/embed/AbCdEfGhIjK?start=0&end=113"))
      .toEqual({ kind: "youtube", id: "AbCdEfGhIjK", start: 0, end: 113 });
    expect(parseAudio("https://www.youtube.com/watch?v=AbCdEfGhIjK&t=73")).toEqual({ kind: "youtube", id: "AbCdEfGhIjK", start: 73 });
    expect(parseAudio("https://youtu.be/AbCdEfGhIjK?t=1m5s")).toEqual({ kind: "youtube", id: "AbCdEfGhIjK", start: 65 });
    expect(parseAudio("https://www.youtube.com/watch?v=AbCdEfGhIjK")).toEqual({ kind: "youtube", id: "AbCdEfGhIjK" });
  });

  it("parseAudio returns a link for non-YouTube", () => {
    expect(parseAudio("https://www.facebook.com/watch/?v=1")).toEqual({ kind: "link", url: "https://www.facebook.com/watch/?v=1" });
    expect(parseAudio("https://www.youtube.com/watch?v=bad")).toEqual({ kind: "link", url: "https://www.youtube.com/watch?v=bad" });
  });

  it("parseAudio rejects javascript: and empty", () => {
    expect(parseAudio("javascript:alert(1)")).toBeNull();
    expect(parseAudio("http://example.com/a.mp3")).toBeNull();
    expect(parseAudio("not a link")).toBeNull();
    expect(parseAudio("")).toBeNull();
    expect(parseAudio(null)).toBeNull();
  });
});

describe("filterSongs", () => {
  it("filterSongs matches alternative names without accents", () => {
    expect(ids(filterSongs(SONGS, PLACES, {}, "κουλακια"))).toEqual(["aaaaaaaaaaa1"]);
    expect(ids(filterSongs(SONGS, PLACES, {}, "ΣΑΛΩΝΑ"))).toEqual(["bbbbbbbbbbb2"]);
    expect(ids(filterSongs(SONGS, PLACES, {}, "γαμου"))).toEqual(["aaaaaaaaaaa1"]);
  });

  it("filterSongs keeps songs without place when no place filter is set", () => {
    expect(ids(filterSongs(SONGS, PLACES, {}, ""))).toEqual(ids(SONGS));
    expect(ids(filterSongs(SONGS, PLACES, { kategoria: "Οργανικό" }, ""))).toEqual(["ccccccccccc3"]);
    expect(ids(filterSongs(SONGS, PLACES, { ypoperioche: "Υποπεριοχή Β" }, ""))).toEqual(["bbbbbbbbbbb2"]);
    expect(ids(filterSongs(SONGS, PLACES, { place_code: "P001" }, ""))).toEqual(["aaaaaaaaaaa1"]);
  });
});

describe("song details", () => {
  it("placeLabel gives the other names in a parenthesis", () => {
    expect(placeLabel(place("P1", "Δρυμός", { palaia_onomasia: "Ντρυμίγκλαβα" }))).toBe("Δρυμός (παλαιά ονομασία: Ντρυμίγκλαβα)");
    expect(placeLabel(place("P2", "Σάλωνα"))).toBe("Σάλωνα");
    expect(placeLabel(place("P3", "Α", { topike_onomasia: "Β", semerine_onomasia: "Γ" })))
      .toBe("Α (τοπική ονομασία: Β · σημερινή ονομασία: Γ)");
    expect(placeLabel(null)).toBe("Χωρίς τόπο");
  });

  it("sourcesToHtml links https addresses by their site name and escapes the rest", () => {
    expect(sourcesToHtml("Δίσκος <1>\nhttps://www.a.example/x?y=1&z=2. και javascript:alert(1)")).toBe(
      'Δίσκος &lt;1&gt;<br><a class="song-link" href="https://www.a.example/x?y=1&amp;z=2" ' +
        'title="https://www.a.example/x?y=1&amp;z=2" target="_blank" rel="noopener noreferrer">a.example</a>' +
        ". και javascript:alert(1)",
    );
    expect(sourcesToHtml('https://b.example/"onmouseover="x')).toBe(
      '<a class="song-link" href="https://b.example/" title="https://b.example/" target="_blank" rel="noopener noreferrer">' +
        "b.example</a>&quot;onmouseover=&quot;x",
    );
    expect(sourcesToHtml(null)).toBe("");
  });

  it("otherNames lists the other names of a place with their kind", () => {
    expect(otherNames(place("P3", "Α", { topike_onomasia: "Β", semerine_onomasia: "Γ" })))
      .toEqual(["τοπική ονομασία: Β", "σημερινή ονομασία: Γ"]);
    expect(otherNames(place("P2", "Σάλωνα"))).toEqual([]);
    expect(otherNames(null)).toEqual([]);
  });

  it("hostOf names the site of an address without www", () => {
    expect(hostOf("https://www.youtube.com/watch?v=AbCdEfGhIjK")).toBe("youtube.com");
    expect(hostOf("https://m.facebook.com/watch/?v=1")).toBe("m.facebook.com");
    expect(hostOf("not a link")).toBe("");
  });

  it("stanzasToHtml keeps each line of a stanza apart and separates stanzas at blank lines", () => {
    expect(stanzasToHtml("Πρώτος <α>\nδεύτερος\n\n  \nτρίτος ¹")).toBe(
      '<p class="song-stanza"><span class="song-line">Πρώτος &lt;α&gt;</span><span class="song-line">δεύτερος</span></p>' +
        '<p class="song-stanza"><span class="song-line">τρίτος ¹</span></p>',
    );
    expect(stanzasToHtml(null)).toBe("");
  });

  it("paragraphsToHtml makes one paragraph of each line", () => {
    expect(paragraphsToHtml("Α.\nΒ.\n\nΓ & Δ.")).toBe("<p>Α.</p><p>Β.</p><p>Γ &amp; Δ.</p>");
    expect(paragraphsToHtml("  \n ")).toBe("");
    expect(paragraphsToHtml(null)).toBe("");
  });
});

describe("matchFilters", () => {
  it("keeps the records that hold one of the chosen values of every field", () => {
    const records = [{ k: "Α", p: "P1" }, { k: "Β", p: "none" }, { k: "Γ", p: "P1" }, { k: null, p: "P2" }];
    expect(matchFilters(records, [])).toEqual(records);
    expect(matchFilters(records, [["k", ["Α", "Β"]]])).toEqual(records.slice(0, 2));
    expect(matchFilters(records, [["k", ["Α", "Γ"]], ["p", ["P1"]]])).toEqual([records[0], records[2]]);
    expect(matchFilters(records, [["p", ["none"]], ["k", []]])).toEqual([records[1]]);
  });
});

describe("map layers", () => {
  it("addLayerOrDiscard removes what Leaflet attached when a layer fails to start", () => {
    const calls: string[] = [];
    const events = { zoomend: () => undefined };
    const failing = {
      addTo: () => {
        throw new Error("no WebGL context");
      },
      getEvents: () => events,
    };
    const map = {
      off: (handlers: unknown, context: unknown) => calls.push(`off ${handlers === events} ${context === failing}`),
      removeLayer: () => {
        calls.push("removeLayer");
        throw new Error("the layer never finished starting");
      },
    };
    expect(addLayerOrDiscard(map, failing)).toBe(false);
    expect(calls).toEqual(["off true true", "removeLayer"]);
    const working = { addTo: () => working };
    expect(addLayerOrDiscard(map, working)).toBe(true);
  });

  it("setLayerVisibility applies while tiles load and waits when the style itself has not loaded", () => {
    const applied: string[] = [];
    let styleLoaded = true;
    let onLoad: (() => void) | undefined;
    const gl = {
      isStyleLoaded: () => false, // false while any tile is loading
      setLayoutProperty: (id: string, _name: string, value: string) => {
        if (!styleLoaded) throw new Error("Style is not done loading");
        applied.push(`${id}=${value}`);
      },
      once: (_event: string, listener: () => void) => {
        onLoad = listener;
      },
    };
    setLayerVisibility(gl, ["regions-fill", "regions-line"], false);
    expect(applied).toEqual(["regions-fill=none", "regions-line=none"]);
    applied.length = 0;
    styleLoaded = false;
    setLayerVisibility(gl, ["regions-fill"], true);
    expect(applied).toEqual([]);
    styleLoaded = true;
    onLoad?.();
    expect(applied).toEqual(["regions-fill=visible"]);
  });
});

describe("lists and messages", () => {
  it("uniqueValues drops empties and sorts in Greek order", () =>
    expect(uniqueValues([{ k: "Χορός" }, { k: "Αγκαλιαστός" }, { k: null }, { k: "Χορός" }, { k: "Ζωναράδικος" }], "k"))
      .toEqual(["Αγκαλιαστός", "Ζωναράδικος", "Χορός"]));

  it("messageFor(429) says to wait a minute and messageFor(401) mentions cookies", () => {
    expect(messageFor(429)).toMatch(/λεπτό/);
    expect(messageFor(401)).toMatch(/cookies/);
    for (const status of [401, 403, 404, 429, 500, 0]) {
      expect(messageFor(status)).not.toMatch(/—/);
      expect(messageFor(status).length).toBeGreaterThan(10);
    }
  });
});
