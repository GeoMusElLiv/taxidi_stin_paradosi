// Pure helpers of the page: no DOM, no network, so the tests can run them.

/** @typedef {{ id: string, titlos: string, place_code: string | null, kategoria: string | null, rythmos: string | null, choros: string | null }} SongSummary */
/** @typedef {{ code: string, topos: string, palaia_onomasia: string | null, topike_onomasia: string | null, semerine_onomasia: string | null, perioche: string | null, ypoperioche: string | null, nesos: string | null, lon: number, lat: number }} PlaceSummary */
/** @typedef {{ perioche?: string, ypoperioche?: string, place_code?: string, kategoria?: string, rythmos?: string, choros?: string }} Filters */

/** @type {Record<string, string>} */
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** @param {string} s @returns {string} */
export function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

/** Text of the collection as HTML: escaped, with its line breaks. @param {string | null | undefined} s @returns {string} */
export function textToHtml(s) {
  if (!s) return "";
  return escapeHtml(s).replace(/\r?\n/g, "<br>");
}

/** Accent-, case- and final-sigma-insensitive form, as normalize_name in the data pipeline. @param {string} s @returns {string} */
export function normalizeGreek(s) {
  return String(s)
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/ς/g, "σ")
    .split(/\s+/)
    .filter(Boolean)
    .join(" ");
}

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set([
  "youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com",
]);

/** "73", "73s", "1m5s", "1h2m3s" as seconds. @param {string | null} value @returns {number | undefined} */
function seconds(value) {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const match = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value);
  if (!match) return undefined;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

/**
 * The audio of a song: a YouTube video with its start and end, another https link, or nothing.
 * @param {string | null | undefined} url
 * @returns {{ kind: "youtube", id: string, start?: number, end?: number } | { kind: "link", url: string } | null}
 */
export function parseAudio(url) {
  if (!url) return null;
  /** @type {URL} */
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  const path = parsed.pathname.split("/").filter(Boolean);
  /** @type {string | null} */
  let id = null;
  if (YOUTUBE_HOSTS.has(host)) {
    if (path[0] === "watch") id = parsed.searchParams.get("v");
    else if (["embed", "shorts", "live", "v"].includes(path[0])) id = path[1] ?? null;
  } else if (host === "youtu.be") {
    id = path[0] ?? null;
  } else {
    return { kind: "link", url: parsed.href };
  }
  if (!id || !YOUTUBE_ID.test(id)) return { kind: "link", url: parsed.href };
  /** @type {{ kind: "youtube", id: string, start?: number, end?: number }} */
  const video = { kind: "youtube", id };
  const start = seconds(parsed.searchParams.get("start") ?? parsed.searchParams.get("t"));
  const end = seconds(parsed.searchParams.get("end"));
  if (start !== undefined) video.start = start;
  if (end !== undefined) video.end = end;
  return video;
}

/**
 * The address of the embedded player in YouTube's privacy-enhanced mode, from the video's start to its end.
 * @param {{ kind?: string, id: string, start?: number, end?: number }} video @returns {string}
 */
export function embedUrl(video) {
  const params = new URLSearchParams();
  if (video.start !== undefined) params.set("start", String(video.start));
  if (video.end !== undefined) params.set("end", String(video.end));
  const query = params.size ? `?${params}` : "";
  return `https://www.youtube-nocookie.com/embed/${video.id}${query}`;
}

/**
 * The address of the video on YouTube itself, from its start.
 * @param {{ kind?: string, id: string, end?: number, start?: number }} video @returns {string}
 */
export function watchUrl(video) {
  return `https://www.youtube.com/watch?v=${video.id}${video.start !== undefined ? `&t=${video.start}s` : ""}`;
}

/** «1:53», or «1:02:05» once there are hours. @param {number} value seconds @returns {string} */
export function formatTime(value) {
  const total = Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = String(total % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}` : `${minutes}:${seconds}`;
}

/**
 * The song's part of the video: its own start and end, kept inside the video once its duration is known.
 * @param {{ start?: number, end?: number }} video @param {number} duration seconds, 0 while unknown
 * @returns {{ start: number, end: number }}
 */
export function clipRange(video, duration) {
  const start = video.start ?? 0;
  if (!(duration > 0)) return { start, end: Math.max(start, video.end ?? start) };
  return { start: Math.min(start, duration), end: Math.max(Math.min(start, duration), Math.min(video.end ?? duration, duration)) };
}

/**
 * How far the playback is within the song's part of the video, from 0 to 1.
 * @param {number} current seconds @param {{ start: number, end: number }} range @returns {number}
 */
export function clipFraction(current, range) {
  const length = range.end - range.start;
  if (!(length > 0)) return 0;
  return Math.min(1, Math.max(0, (current - range.start) / length));
}

const PLACE_TEXT_FIELDS = /** @type {const} */ ([
  "topos", "palaia_onomasia", "topike_onomasia", "semerine_onomasia", "perioche", "ypoperioche", "nesos",
]);

/**
 * Songs that pass the filters and whose title or place names contain the query, ignoring accents and case.
 * A place filter leaves out the songs without place; the other filters keep them.
 * @param {SongSummary[]} songs
 * @param {Map<string, PlaceSummary>} placesByCode
 * @param {Filters} filters
 * @param {string} query
 * @returns {SongSummary[]}
 */
export function filterSongs(songs, placesByCode, filters, query) {
  const wanted = normalizeGreek(query ?? "");
  return songs.filter((song) => {
    const place = song.place_code ? placesByCode.get(song.place_code) ?? null : null;
    if (filters.place_code && song.place_code !== filters.place_code) return false;
    if (filters.perioche && place?.perioche !== filters.perioche) return false;
    if (filters.ypoperioche && place?.ypoperioche !== filters.ypoperioche) return false;
    if (filters.kategoria && song.kategoria !== filters.kategoria) return false;
    if (filters.rythmos && song.rythmos !== filters.rythmos) return false;
    if (filters.choros && song.choros !== filters.choros) return false;
    if (!wanted) return true;
    const texts = [song.titlos, ...(place ? PLACE_TEXT_FIELDS.map((field) => place[field]) : [])];
    return texts.some((text) => typeof text === "string" && normalizeGreek(text).includes(wanted));
  });
}

/**
 * The records that hold, for every field with chosen values, one of those values.
 * Values of one field combine with "or", fields combine with "and".
 * @param {Array<Record<string, unknown>>} records
 * @param {Array<[string, string[]]>} active pairs of field and chosen values
 * @returns {Array<Record<string, unknown>>}
 */
export function matchFilters(records, active) {
  const used = active.filter(([, values]) => values.length);
  return records.filter((record) => used.every(([field, values]) => values.includes(String(record[field] ?? ""))));
}

/**
 * The distinct non-empty values of one field, in Greek alphabetical order.
 * @param {Array<Record<string, unknown>>} items
 * @param {string} key
 * @returns {string[]}
 */
export function uniqueValues(items, key) {
  const values = new Set();
  for (const item of items) {
    const value = item[key];
    if (typeof value === "string" && value.trim()) values.add(value);
  }
  return /** @type {string[]} */ ([...values]).sort((a, b) => a.localeCompare(b, "el"));
}

/** @param {string | null | undefined} a @param {string | null | undefined} b */
const greekOrder = (a, b) => (a ?? "").localeCompare(b ?? "", "el");

/**
 * The songs of the index, one group per place, ordered by region, subregion and place name, with the titles of
 * each place in Greek order. Songs without a known place form the last group, whose place is null.
 * @param {SongSummary[]} songs
 * @param {Map<string, PlaceSummary>} placesByCode
 * @returns {Array<{ place: PlaceSummary | null, songs: SongSummary[] }>}
 */
export function groupByPlace(songs, placesByCode) {
  /** @type {Map<string, SongSummary[]>} */
  const byPlace = new Map();
  /** @type {SongSummary[]} */
  const withoutPlace = [];
  for (const song of songs) {
    const code = song.place_code && placesByCode.has(song.place_code) ? song.place_code : null;
    if (!code) {
      withoutPlace.push(song);
      continue;
    }
    if (!byPlace.has(code)) byPlace.set(code, []);
    byPlace.get(code)?.push(song);
  }
  const byTitle = (/** @type {SongSummary} */ a, /** @type {SongSummary} */ b) => greekOrder(a.titlos, b.titlos);
  /** @type {Array<{ place: PlaceSummary | null, songs: SongSummary[] }>} */
  const groups = [...byPlace.entries()]
    .map(([code, list]) => ({ place: /** @type {PlaceSummary} */ (placesByCode.get(code)), songs: list.sort(byTitle) }))
    .sort((a, b) => greekOrder(a.place?.perioche, b.place?.perioche)
      || greekOrder(a.place?.ypoperioche, b.place?.ypoperioche)
      || greekOrder(a.place?.topos, b.place?.topos));
  if (withoutPlace.length) groups.push({ place: null, songs: withoutPlace.sort(byTitle) });
  return groups;
}

/**
 * How many records hold each value of a field, counting only the records that pass the filters of the other
 * fields; the most frequent value first, then Greek order. Blank values are left out.
 * @param {Array<Record<string, unknown>>} records
 * @param {string} field
 * @param {Array<[string, string[]]>} active pairs of field and chosen values
 * @returns {Array<{ value: string, count: number }>}
 */
export function facetCounts(records, field, active) {
  /** @type {Map<string, number>} */
  const counts = new Map();
  for (const record of matchFilters(records, active.filter(([other]) => other !== field))) {
    const value = record[field];
    if (typeof value !== "string" || !value.trim()) continue;
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || greekOrder(a.value, b.value));
}

/** The value of the place filter for the songs whose place is missing or unknown. */
export const NO_PLACE = "none";

/**
 * The value of a song in the place filter: its place code, or NO_PLACE.
 * @param {SongSummary} song @param {Map<string, PlaceSummary>} placesByCode @returns {string}
 */
export function placeKey(song, placesByCode) {
  return song.place_code && placesByCode.has(song.place_code) ? song.place_code : NO_PLACE;
}

/**
 * The values of the place filter, read from the field `place_key`: one section per area (region · subregion) in
 * Greek order, its villages in Greek order with their counts under the other filters, and «Χωρίς τόπο» last.
 * A chosen village that has no song left under the other filters stays, with 0.
 * @param {Array<Record<string, unknown>>} records
 * @param {Map<string, PlaceSummary>} placesByCode
 * @param {Array<[string, string[]]>} active pairs of field and chosen values
 * @returns {Array<{ area: string | null, values: Array<{ value: string, label: string, count: number }> }>}
 */
export function placeFacet(records, placesByCode, active) {
  const counts = new Map(facetCounts(records, "place_key", active).map(({ value, count }) => [value, count]));
  for (const value of active.find(([field]) => field === "place_key")?.[1] ?? []) {
    if (!counts.has(value)) counts.set(value, 0);
  }
  /** @type {Map<string, Array<{ value: string, label: string, count: number }>>} */
  const areas = new Map();
  /** @type {{ value: string, label: string, count: number } | null} */
  let none = null;
  for (const [value, count] of counts) {
    if (value === NO_PLACE) {
      none = { value, label: "Χωρίς τόπο", count };
      continue;
    }
    const place = placesByCode.get(value);
    if (!place) continue;
    const area = [place.perioche, place.ypoperioche].filter(Boolean).join(" · ");
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area)?.push({ value, label: place.topos, count });
  }
  /** @type {Array<{ area: string | null, values: Array<{ value: string, label: string, count: number }> }>} */
  const sections = [...areas.entries()]
    .sort(([a], [b]) => greekOrder(a, b))
    .map(([area, values]) => ({ area, values: values.sort((a, b) => greekOrder(a.label, b.label)) }));
  if (none) sections.push({ area: null, values: [none] });
  return sections;
}

/**
 * The songs ordered by title in Greek order, as a new list.
 * @template {{ titlos: string }} T @param {T[]} songs @returns {T[]}
 */
export function sortByTitle(songs) {
  return [...songs].sort((a, b) => greekOrder(a.titlos, b.titlos));
}

/**
 * The previous and the next song within the group that holds it.
 * @param {Array<{ place: PlaceSummary | null, songs: SongSummary[] }>} groups
 * @param {string} id
 * @returns {{ prev: SongSummary | null, next: SongSummary | null }}
 */
export function neighbours(groups, id) {
  for (const group of groups) {
    const index = group.songs.findIndex((song) => song.id === id);
    if (index === -1) continue;
    return { prev: group.songs[index - 1] ?? null, next: group.songs[index + 1] ?? null };
  }
  return { prev: null, next: null };
}

/**
 * A title cut around its first letter, so that the letter can be set as an initial: what comes before it
 * (quotes, punctuation), the letter with its accents, and the rest. A title without letters keeps everything in the rest.
 * @param {string} title @returns {[string, string, string]}
 */
export function splitInitial(title) {
  const match = /^(\P{L}*)(\p{L}\p{M}*)([\s\S]*)$/u.exec(String(title));
  return match ? [match[1], match[2], match[3]] : ["", "", String(title)];
}

/**
 * «© owner, year» apart from the rest of the notice, so that the rest can wait behind an info circle.
 * A notice of another form stays whole. @param {string | null | undefined} notice @returns {[string, string]}
 */
export function splitNotice(notice) {
  const text = String(notice ?? "");
  const match = /^(©[^.]*?, \d{4})\.\s+([\s\S]+)$/.exec(text);
  return match ? [match[1], match[2]] : [text, ""];
}

/** «1 τραγούδι», «34 τραγούδια». @param {number} n @param {string} one @param {string} many @returns {string} */
export function plural(n, one, many) {
  return `${n} ${n === 1 ? one : many}`;
}

const OTHER_NAMES = /** @type {const} */ ([
  ["palaia_onomasia", "παλαιά ονομασία"],
  ["topike_onomasia", "τοπική ονομασία"],
  ["semerine_onomasia", "σημερινή ονομασία"],
]);

/** The other names of a place with their kind: «παλαιά ονομασία: Ντρυμίγκλαβα». @param {PlaceSummary | null | undefined} place @returns {string[]} */
export function otherNames(place) {
  if (!place) return [];
  return OTHER_NAMES.filter(([field]) => place[field]).map(([field, label]) => `${label}: ${place[field]}`);
}

/** «Δρυμός (παλαιά ονομασία: Ντρυμίγκλαβα)», or «Χωρίς τόπο». @param {PlaceSummary | null | undefined} place @returns {string} */
export function placeLabel(place) {
  if (!place) return "Χωρίς τόπο";
  const others = otherNames(place);
  return others.length ? `${place.topos} (${others.join(" · ")})` : place.topos;
}

/** Site name of an address, without "www.". @param {string} url @returns {string} */
export function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/**
 * Lyrics as HTML: one paragraph per stanza (stanzas are separated by blank lines) and one element per line,
 * so that a long line that wraps can hang under its own start.
 * @param {string | null | undefined} s @returns {string}
 */
export function stanzasToHtml(s) {
  if (!s) return "";
  return s
    .split(/\r?\n\s*\r?\n/)
    .map((stanza) => stanza.split(/\r?\n/).filter((line) => line.trim()))
    .filter((lines) => lines.length)
    .map((lines) => `<p class="song-stanza">${lines.map((line) => `<span class="song-line">${escapeHtml(line)}</span>`).join("")}</p>`)
    .join("");
}

/** Prose as HTML: one paragraph per line of the source text. @param {string | null | undefined} s @returns {string} */
export function paragraphsToHtml(s) {
  if (!s) return "";
  return s
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("");
}

const HTTPS_URL = /https:\/\/[^\s<>"']+/g;
const TRAILING_PUNCTUATION = /[.,;:!?)\]»]+$/;

/** A source text as HTML: escaped, line breaks kept, https addresses as links named by their site that open in a new tab. @param {string | null | undefined} s @returns {string} */
export function sourcesToHtml(s) {
  if (!s) return "";
  let html = "";
  let last = 0;
  for (const match of s.matchAll(HTTPS_URL)) {
    const start = match.index ?? 0;
    const url = match[0].replace(TRAILING_PUNCTUATION, "");
    html += escapeHtml(s.slice(last, start));
    const safe = escapeHtml(url);
    html += URL.canParse(url)
      ? `<a class="song-link" href="${safe}" title="${safe}" target="_blank" rel="noopener noreferrer">${escapeHtml(hostOf(url))}</a>`
      : safe;
    last = start + url.length;
  }
  html += escapeHtml(s.slice(last));
  return html.replace(/\r?\n/g, "<br>");
}

/**
 * Adds a layer to a Leaflet map. When the layer fails to start (MapLibre without WebGL), it removes the
 * handlers Leaflet had already attached, so that panning and zooming keep working without the layer.
 * @param {{ off: Function, removeLayer: Function }} map
 * @param {{ addTo: Function, getEvents?: Function }} layer
 * @returns {boolean} whether the layer was added
 */
export function addLayerOrDiscard(map, layer) {
  try {
    layer.addTo(map);
    return true;
  } catch {
    if (typeof layer.getEvents === "function") map.off(layer.getEvents(), layer);
    try {
      map.removeLayer(layer);
    } catch {
      // the layer never finished starting
    }
    return false;
  }
}

/**
 * Shows or hides MapLibre layers. It applies at once whenever the style is loaded (also while tiles are still
 * loading, when isStyleLoaded() is false), and waits for the style only when it has not loaded yet.
 * @param {{ setLayoutProperty: Function, once: Function }} gl
 * @param {string[]} ids
 * @param {boolean} visible
 */
export function setLayerVisibility(gl, ids, visible) {
  const apply = () => {
    for (const id of ids) gl.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
  };
  try {
    apply();
  } catch {
    gl.once("load", apply);
  }
}

/** What the visitor reads when a request fails. @param {number} status @returns {string} */
export function messageFor(status) {
  switch (status) {
    case 401:
      return "Η σελίδα χρειάζεται cookies για να δείξει το τραγούδι. Επιτρέψτε τα cookies και δοκιμάστε ξανά.";
    case 403:
      return "Ο έλεγχος ασφαλείας δεν ολοκληρώθηκε. Δοκιμάστε ξανά.";
    case 404:
      return "Το τραγούδι δεν βρέθηκε.";
    case 429:
      return "Πολλά αιτήματα σε λίγο χρόνο. Περιμένετε ένα λεπτό και δοκιμάστε ξανά.";
    default:
      return "Η φόρτωση δεν ολοκληρώθηκε. Δοκιμάστε ξανά σε λίγο.";
  }
}

// ----- The sheet on phones, dragged by its head -----

/** A release faster than this, in px per ms, is a flick. */
const FLICK = 0.4;

/**
 * Keeps a dragged sheet between open (0) and down (closedY).
 * @param {number} y
 * @param {number} closedY
 */
export function clampSheet(y, closedY) {
  return Math.min(Math.max(y, 0), closedY);
}

/**
 * Speed of a drag in px per ms over its last `windowMs`, downward positive.
 * @param {{ t: number, y: number }[]} samples
 * @param {number} [windowMs]
 */
export function releaseVelocity(samples, windowMs = 100) {
  if (samples.length < 2) return 0;
  const last = samples[samples.length - 1];
  const first = samples.find(s => last.t - s.t <= windowMs) ?? last;
  const dt = last.t - first.t;
  return dt > 0 ? (last.y - first.y) / dt : 0;
}

/**
 * Where a released sheet comes to rest, true for open: a flick goes its way, a slow release to the nearer end.
 * @param {number} y offset from the open position
 * @param {number} velocity px per ms, downward positive
 * @param {number} closedY offset of the closed position
 */
export function sheetSnap(y, velocity, closedY) {
  if (Math.abs(velocity) >= FLICK) return velocity < 0;
  return y < closedY / 2;
}

/**
 * Splits off the end of a text so that an icon after it never sits alone on a line:
 * the last word, or the last `n` characters of a long last word such as an address.
 * @param {string} text
 * @param {number} [n]
 * @returns {[string, string]}
 */
export function splitTail(text, n = 6) {
  const s = text.trimEnd();
  const space = s.lastIndexOf(" ");
  const word = s.slice(space + 1);
  const cut = word.length > n ? s.length - n : space + 1;
  return [s.slice(0, cut), s.slice(cut)];
}
