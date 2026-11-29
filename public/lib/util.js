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
