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
