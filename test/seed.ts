/** Synthetic songs and places for the Worker tests. Never put real songs here: the repository is public. */
export const IDS = { withPlace: "aaaaaaaaaaa1", secondWithPlace: "bbbbbbbbbbb2", withoutPlace: "ccccccccccc3" } as const;

export const TEXTS = {
  lyricLine: "Πρώτος στίχος της δοκιμής",
  description: "Περιγραφή που φεύγει μόνο με τη λεπτομέρεια",
  scholio: "Σχόλιο της δοκιμής",
  source: "https://example.com/pege-dokimis",
  bibliography: "Βιβλιογραφία δοκιμής",
  otherLyric: "Άλλος στίχος της δοκιμής",
  youtubeId: "AbCdEfGhIjK",
  kodikos: "ΔΟΚ1-Αβγ",
} as const;

/** Strings that must never appear in the list response. */
export const SECRET_TEXTS: string[] = Object.values(TEXTS);

export const LYRIC = `${TEXTS.lyricLine}\nδεύτερος στίχος με 'απόστροφο' και "εισαγωγικά"`;

export async function seed(db: D1Database): Promise<void> {
  const place = db.prepare(
    "INSERT INTO places (code, topos, palaia_onomasia, topike_onomasia, semerine_onomasia, perioche, ypoperioche, nesos, lon, lat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  const song = db.prepare(
    "INSERT INTO songs (id, kodikos, titlos, place_code, topos, perioche, ypoperioche, kategoria, rythmos, choros, perigraphe, stichoe, scholia, pege, pege_echou, bibliographia, glossa) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
  );
  await db.batch([
    db.prepare("DELETE FROM songs"),
    db.prepare("DELETE FROM places"),
    place.bind("P001", "Χωριό Α", "Παλιό Α", null, null, "Περιοχή Α", "Υποπεριοχή Α", null, 22.5, 40.5),
    place.bind("P002", "Χωριό Β", null, "Τοπικό Β", null, "Περιοχή Α", "Υποπεριοχή Β", null, 23.1, 40.7),
    song.bind(IDS.withPlace, TEXTS.kodikos, "Αβγό της δοκιμής", "P001", "Χωριό Α", "Περιοχή Α", "Υποπεριοχή Α",
      "Κατηγορία Α", "Ρυθμός Α", "Χορός Α", TEXTS.description, LYRIC, TEXTS.scholio, TEXTS.source,
      `https://www.youtube.com/watch?v=${TEXTS.youtubeId}`, TEXTS.bibliography, "ελληνικά"),
    song.bind(IDS.secondWithPlace, "ΔΟΚ2-Γδε", "Γδε της δοκιμής", "P001", "Χωριό Α", "Περιοχή Α", "Υποπεριοχή Α",
      "Κατηγορία Β", null, null, null, TEXTS.otherLyric, null, null, null, null, null),
    song.bind(IDS.withoutPlace, "ΔΟΚ3-Ζηθ", "Ζηθ οργανικό", null, null, null, null,
      "Οργανικό", null, null, null, null, null, null, null, null, null),
  ]);
}
