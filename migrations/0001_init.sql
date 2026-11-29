-- Villages and songs. The rows come only from the private pipeline (tools/data), never from git.
CREATE TABLE places (
  code TEXT PRIMARY KEY,
  topos TEXT NOT NULL,
  palaia_onomasia TEXT,
  topike_onomasia TEXT,
  semerine_onomasia TEXT,
  perioche TEXT,
  ypoperioche TEXT,
  nesos TEXT,
  lon REAL NOT NULL,
  lat REAL NOT NULL
);

CREATE TABLE songs (
  id TEXT PRIMARY KEY,
  kodikos TEXT NOT NULL UNIQUE,
  titlos TEXT NOT NULL,
  enallaktikos_titlos TEXT,
  place_code TEXT REFERENCES places(code),
  topos TEXT,
  perioche TEXT,
  ypoperioche TEXT,
  nesos TEXT,
  kategoria TEXT,
  kategoria_deutere TEXT,
  kategoria_trite TEXT,
  rythmos TEXT,
  choros TEXT,
  katagraphe TEXT,
  tragoudi TEXT,
  perigraphe TEXT,
  stichoe TEXT,
  scholia TEXT,
  pege TEXT,
  pege_echou TEXT,
  bibliographia TEXT,
  glossa TEXT
);

CREATE INDEX songs_place ON songs(place_code);
