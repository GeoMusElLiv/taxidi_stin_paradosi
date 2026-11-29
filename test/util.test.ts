import { describe, expect, it } from "vitest";
import {
  addLayerOrDiscard,
  clampSheet,
  releaseVelocity,
  sheetSnap,
  splitTail,
  facetCounts,
  filterSongs,
  groupByPlace,
  neighbours,
  NO_PLACE,
  clipFraction,
  clipRange,
  formatTime,
  embedUrl,
  watchUrl,
  placeFacet,
  placeKey,
  plural,
  sortByTitle,
  splitInitial,
  splitNotice,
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

describe("YouTube addresses", () => {
  it("embedUrl uses the privacy-enhanced YouTube player and keeps the start and end", () => {
    expect(embedUrl({ kind: "youtube", id: "abcdefghijk" })).toBe("https://www.youtube-nocookie.com/embed/abcdefghijk");
    expect(embedUrl({ kind: "youtube", id: "abcdefghijk", start: 30, end: 95 }))
      .toBe("https://www.youtube-nocookie.com/embed/abcdefghijk?start=30&end=95");
  });

  it("watchUrl opens the video on YouTube from its start", () => {
    expect(watchUrl({ kind: "youtube", id: "abcdefghijk" })).toBe("https://www.youtube.com/watch?v=abcdefghijk");
    expect(watchUrl({ kind: "youtube", id: "abcdefghijk", start: 30, end: 95 }))
      .toBe("https://www.youtube.com/watch?v=abcdefghijk&t=30s");
  });
});

describe("player clock", () => {
  it("formatTime writes minutes and seconds, and hours only when there are any", () => {
    expect(formatTime(0)).toBe("0:00");
    expect(formatTime(42.7)).toBe("0:42");
    expect(formatTime(113)).toBe("1:53");
    expect(formatTime(3725)).toBe("1:02:05");
    expect(formatTime(Number.NaN)).toBe("0:00");
    expect(formatTime(-5)).toBe("0:00");
  });

  it("clipRange keeps the song's own start and end inside the video", () => {
    expect(clipRange({ start: 30, end: 95 }, 200)).toEqual({ start: 30, end: 95 });
    expect(clipRange({}, 200)).toEqual({ start: 0, end: 200 });
    expect(clipRange({ start: 30, end: 500 }, 200)).toEqual({ start: 30, end: 200 });
    expect(clipRange({ start: 0, end: 113 }, 0)).toEqual({ start: 0, end: 113 });
    expect(clipRange({ start: 30 }, 0)).toEqual({ start: 30, end: 30 });
  });

  it("clipFraction gives how far the playback is within the song's part of the video", () => {
    expect(clipFraction(30, { start: 30, end: 130 })).toBe(0);
    expect(clipFraction(80, { start: 30, end: 130 })).toBe(0.5);
    expect(clipFraction(200, { start: 30, end: 130 })).toBe(1);
    expect(clipFraction(10, { start: 30, end: 130 })).toBe(0);
    expect(clipFraction(10, { start: 30, end: 30 })).toBe(0);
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

describe("index of the songs", () => {
  it("groupByPlace orders places by region, subregion and name and puts the songs without place last", () => {
    const groups = groupByPlace(SONGS, PLACES);
    expect(groups.map((g) => g.place?.code ?? null)).toEqual(["P001", "P002", null]);
    expect(groups.map((g) => ids(g.songs))).toEqual([["aaaaaaaaaaa1"], ["bbbbbbbbbbb2"], ["ccccccccccc3"]]);
  });

  it("groupByPlace sorts the titles of a place in Greek order, ignoring accents", () => {
    const songs = [song("x1", "Άσπρη", "P001", "Α"), song("x2", "Αγάπη", "P001", "Α"), song("x3", "Βρύση", "P001", "Α")];
    expect(groupByPlace(songs, PLACES)[0].songs.map((s) => s.titlos)).toEqual(["Αγάπη", "Άσπρη", "Βρύση"]);
  });

  it("groupByPlace treats a place code without a known place as no place", () => {
    const groups = groupByPlace([song("y1", "Τραγούδι", "P999", "Α")], PLACES);
    expect(groups).toHaveLength(1);
    expect(groups[0].place).toBeNull();
  });

  it("facetCounts counts the values of a field under the other fields' filters, most frequent first", () => {
    const records = [
      { rythmos: "Συρτός", choros: "Συρτός" },
      { rythmos: "Συρτός", choros: "Τρεχάτος" },
      { rythmos: "Στα τρία", choros: "Συρτός" },
      { rythmos: "Καθιστικό", choros: "Συρτός" },
      { rythmos: " ", choros: "Συρτός" },
    ];
    expect(facetCounts(records, "rythmos", [])).toEqual([
      { value: "Συρτός", count: 2 }, { value: "Καθιστικό", count: 1 }, { value: "Στα τρία", count: 1 },
    ]);
    expect(facetCounts(records, "rythmos", [["choros", ["Τρεχάτος"]], ["rythmos", ["Καθιστικό"]]])).toEqual([
      { value: "Συρτός", count: 1 },
    ]);
  });

  it("neighbours gives the previous and next song of the same place", () => {
    const songs = [song("z1", "Α", "P001", "Α"), song("z2", "Β", "P001", "Α"), song("z3", "Γ", "P001", "Α"), song("z4", "Δ", "P002", "Α")];
    const groups = groupByPlace(songs, PLACES);
    expect(neighbours(groups, "z1")).toEqual({ prev: null, next: songs[1] });
    expect(neighbours(groups, "z2")).toEqual({ prev: songs[0], next: songs[2] });
    expect(neighbours(groups, "z4")).toEqual({ prev: null, next: null });
    expect(neighbours(groups, "missing")).toEqual({ prev: null, next: null });
  });

  it("plural chooses the Greek singular for one and the plural otherwise", () => {
    expect(plural(1, "τραγούδι", "τραγούδια")).toBe("1 τραγούδι");
    expect(plural(34, "τραγούδι", "τραγούδια")).toBe("34 τραγούδια");
    expect(plural(0, "τόπος", "τόποι")).toBe("0 τόποι");
  });
});


describe("place filter and list of songs", () => {
  const withKey = (s: SongSummary, key: string) => ({ ...s, place_key: key });
  const places = new Map(PLACES).set("P003", place("P003", "Άσσηρος", { ypoperioche: "Υποπεριοχή Β" }));
  const records = [
    withKey(song("r1", "Α", "P002", "Κάλαντα"), "P002"),
    withKey(song("r2", "Β", "P003", "Κάλαντα"), "P003"),
    withKey(song("r3", "Γ", "P003", "Γαμήλια"), "P003"),
    withKey(song("r4", "Δ", "P001", "Γαμήλια"), "P001"),
    withKey(song("r5", "Ε", null, "Κάλαντα"), NO_PLACE),
  ];

  it("placeKey gives the place code of a song, or NO_PLACE when its place is missing or unknown", () => {
    expect(placeKey(SONGS[0], PLACES)).toBe("P001");
    expect(placeKey(SONGS[2], PLACES)).toBe(NO_PLACE);
    expect(placeKey(song("q1", "Τ", "P999", "Α"), PLACES)).toBe(NO_PLACE);
  });

  it("placeFacet lists the villages by area, each in Greek order with its count, and «Χωρίς τόπο» last", () => {
    expect(placeFacet(records, places, [])).toEqual([
      { area: "Περιοχή Α · Υποπεριοχή Α", values: [{ value: "P001", label: "Πύργος", count: 1 }] },
      {
        area: "Περιοχή Α · Υποπεριοχή Β",
        values: [{ value: "P003", label: "Άσσηρος", count: 2 }, { value: "P002", label: "Σάλωνα", count: 1 }],
      },
      { area: null, values: [{ value: NO_PLACE, label: "Χωρίς τόπο", count: 1 }] },
    ]);
  });

  it("placeFacet counts under the other filters only, and keeps a chosen village that has no song left", () => {
    expect(placeFacet(records, places, [["kategoria", ["Κάλαντα"]], ["place_key", ["P001"]]])).toEqual([
      { area: "Περιοχή Α · Υποπεριοχή Α", values: [{ value: "P001", label: "Πύργος", count: 0 }] },
      {
        area: "Περιοχή Α · Υποπεριοχή Β",
        values: [{ value: "P003", label: "Άσσηρος", count: 1 }, { value: "P002", label: "Σάλωνα", count: 1 }],
      },
      { area: null, values: [{ value: NO_PLACE, label: "Χωρίς τόπο", count: 1 }] },
    ]);
  });

  it("sortByTitle orders the songs by title in Greek order, ignoring accents, and leaves its input as it was", () => {
    const songs = [song("s1", "Βρύση", "P001", "Α"), song("s2", "Άσπρη", "P002", "Α"), song("s3", "Αγάπη", null, "Α")];
    expect(sortByTitle(songs).map((s) => s.titlos)).toEqual(["Αγάπη", "Άσπρη", "Βρύση"]);
    expect(songs.map((s) => s.titlos)).toEqual(["Βρύση", "Άσπρη", "Αγάπη"]);
  });
});

describe("notice", () => {
  it("splitNotice keeps «© owner, year» apart from the rest of the notice", () => {
    expect(splitNotice("© Ταξίδι στην παράδοση, 2026. Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993)."))
      .toEqual(["© Ταξίδι στην παράδοση, 2026", "Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993)."]);
  });

  it("splitNotice leaves a notice of another form whole", () => {
    expect(splitNotice("Κάτι άλλο")).toEqual(["Κάτι άλλο", ""]);
    expect(splitNotice(undefined)).toEqual(["", ""]);
  });
});

describe("titles", () => {
  it("splitInitial separates the first letter of a title, keeping anything before it", () => {
    expect(splitInitial("Της Παρτάλως")).toEqual(["", "Τ", "ης Παρτάλως"]);
    expect(splitInitial("«Ν-άιντε», Μήτρου μ'")).toEqual(["«", "Ν", "-άιντε», Μήτρου μ'"]);
    expect(splitInitial("Ά́σσηρος".normalize("NFD").slice(0, 1) + "́σσηρος")).toEqual(["", "Ά", "σσηρος"]);
    expect(splitInitial("123")).toEqual(["", "", "123"]);
  });
});

describe("the sheet on phones, dragged by its head", () => {
  it("stays between open (0) and down (closedY) while it follows the finger", () => {
    expect(clampSheet(-40, 600)).toBe(0);
    expect(clampSheet(250, 600)).toBe(250);
    expect(clampSheet(700, 600)).toBe(600);
  });

  it("measures the release speed from the last 100 ms of the drag, downward positive", () => {
    const samples = [
      { t: 0, y: 0 },
      { t: 500, y: 100 },
      { t: 550, y: 150 },
      { t: 600, y: 200 },
    ];
    expect(releaseVelocity(samples)).toBe(1);
    expect(releaseVelocity([{ t: 0, y: 300 }, { t: 50, y: 250 }])).toBe(-1);
  });

  it("gives no speed for a single sample or no time", () => {
    expect(releaseVelocity([])).toBe(0);
    expect(releaseVelocity([{ t: 10, y: 5 }])).toBe(0);
    expect(releaseVelocity([{ t: 10, y: 5 }, { t: 10, y: 9 }])).toBe(0);
  });

  it("opens after a flick up and closes after a flick down, wherever it is", () => {
    expect(sheetSnap(560, -0.6, 600)).toBe(true);
    expect(sheetSnap(40, 0.6, 600)).toBe(false);
  });

  it("goes to the nearer end after a slow release", () => {
    expect(sheetSnap(200, 0.1, 600)).toBe(true);
    expect(sheetSnap(400, -0.1, 600)).toBe(false);
  });
});

describe("the end of a text that keeps an icon on its line", () => {
  it("splits off a short last word", () => {
    expect(splitTail("Ταξίδι στην παράδοση, 2026.")).toEqual(["Ταξίδι στην παράδοση, ", "2026."]);
  });

  it("splits off the last six characters of a long last word, such as an address", () => {
    expect(splitTail("παράδοση, 2026. https://example.org/#PIS-5geQv2Ig")).toEqual([
      "παράδοση, 2026. https://example.org/#PIS-5g",
      "eQv2Ig",
    ]);
  });

  it("keeps a single short word whole and drops trailing spaces", () => {
    expect(splitTail("abc")).toEqual(["", "abc"]);
    expect(splitTail("a b  ")).toEqual(["a ", "b"]);
    expect(splitTail("")).toEqual(["", ""]);
  });
});
