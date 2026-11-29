/** What the list gives for every song. Texts leave the server only one song at a time. */
export type SongSummary = {
  id: string;
  titlos: string;
  place_code: string | null;
  kategoria: string | null;
  rythmos: string | null;
  choros: string | null;
};

export type PlaceSummary = {
  code: string;
  topos: string;
  palaia_onomasia: string | null;
  topike_onomasia: string | null;
  semerine_onomasia: string | null;
  perioche: string | null;
  ypoperioche: string | null;
  nesos: string | null;
  lon: number;
  lat: number;
};

/** One song with its texts, given only to a visitor with a session, one song per request. */
export type SongDetail = SongSummary & {
  enallaktikos_titlos: string | null;
  topos: string | null;
  perioche: string | null;
  ypoperioche: string | null;
  nesos: string | null;
  kategoria_deutere: string | null;
  kategoria_trite: string | null;
  katagraphe: string | null;
  tragoudi: string | null;
  perigraphe: string | null;
  stichoe: string | null;
  scholia: string | null;
  pege: string | null;
  pege_echou: string | null;
  bibliographia: string | null;
  glossa: string | null;
  place: PlaceSummary | null;
  notice: string;
  citation: string;
};

const SONG_ID = /^[A-Za-z0-9_-]{12}$/;
const DETAIL_COLUMNS = [
  "id", "titlos", "enallaktikos_titlos", "place_code", "topos", "perioche", "ypoperioche", "nesos", "kategoria",
  "kategoria_deutere", "kategoria_trite", "rythmos", "choros", "katagraphe", "tragoudi", "perigraphe", "stichoe",
  "scholia", "pege", "pege_echou", "bibliographia", "glossa",
] as const;
const PLACE_COLUMNS = [
  "code", "topos", "palaia_onomasia", "topike_onomasia", "semerine_onomasia", "perioche", "ypoperioche", "nesos",
  "lon", "lat",
] as const;
const SONG_DETAIL =
  `SELECT ${DETAIL_COLUMNS.map((c) => `s.${c}`).join(", ")}, ${PLACE_COLUMNS.map((c) => `p.${c} AS p_${c}`).join(", ")} ` +
  "FROM songs s LEFT JOIN places p ON p.code = s.place_code WHERE s.id = ?";

export function notice(owner: string, year: number): string {
  return `© ${owner}, ${year}. Η εξαγωγή και η επαναχρησιμοποίηση του περιεχομένου απαγορεύονται (άρθρο 45Α ν. 2121/1993).`;
}

export async function getSong(
  db: D1Database,
  id: string,
  owner: string,
  year: number,
  siteUrl: string,
): Promise<SongDetail | null> {
  if (!SONG_ID.test(id)) return null;
  const row = await db.prepare(SONG_DETAIL).bind(id).first<Record<string, string | number | null>>();
  if (!row) return null;
  const song = Object.fromEntries(DETAIL_COLUMNS.map((c) => [c, row[c]]));
  const place = row.p_code === null ? null : Object.fromEntries(PLACE_COLUMNS.map((c) => [c, row[`p_${c}`]]));
  return {
    ...(song as Omit<SongDetail, "place" | "notice" | "citation">),
    place: place as PlaceSummary | null,
    notice: notice(owner, year),
    citation: `«${song.titlos}». ${owner}, ${year}. ${siteUrl.replace(/\/+$/, "")}/#${id}`,
  };
}

const SONG_SUMMARIES = "SELECT id, titlos, place_code, kategoria, rythmos, choros FROM songs ORDER BY titlos, id";
const PLACES_IN_USE =
  "SELECT code, topos, palaia_onomasia, topike_onomasia, semerine_onomasia, perioche, ypoperioche, nesos, lon, lat " +
  "FROM places WHERE code IN (SELECT place_code FROM songs) ORDER BY code";

export async function listSongs(db: D1Database): Promise<{ songs: SongSummary[]; places: PlaceSummary[] }> {
  const [songs, places] = await Promise.all([
    db.prepare(SONG_SUMMARIES).all<SongSummary>(),
    db.prepare(PLACES_IN_USE).all<PlaceSummary>(),
  ]);
  return { songs: songs.results, places: places.results };
}
