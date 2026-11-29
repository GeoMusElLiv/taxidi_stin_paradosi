# Ταξίδι στην παράδοση

WebGIS με τραγούδια της ελληνικής παράδοσης: χάρτης με τους τόπους των τραγουδιών και καρτέλα για κάθε τραγούδι.

Πρώτη έκδοση: https://taxidi-stin-paradosi.gmel-gr.workers.dev (δεν εμφανίζεται σε μηχανές αναζήτησης).

Τα δεδομένα της συλλογής δεν βρίσκονται σε αυτό το repository.

## Πώς λειτουργεί

- Ένας Cloudflare Worker δίνει τη σελίδα από τον φάκελο `public/` και το API κάτω από το `/api/`.
- Τα τραγούδια και οι τόποι βρίσκονται στη βάση Cloudflare D1. Η λίστα του χάρτη έχει μόνο τίτλο, τόπο, κατηγορία, ρυθμό και χορό.
- Τα κείμενα ενός τραγουδιού δίνονται ένα τραγούδι τη φορά, σε επισκέπτη που πέρασε τον έλεγχο Turnstile, με όριο αιτημάτων ανά διεύθυνση και ανά συνεδρία.
- Τα όρια των περιοχών έρχονται από αρχεία PMTiles, χωρισμένα σε κομμάτια των 64 KiB, γιατί τα στατικά αρχεία του Cloudflare Workers δεν σερβίρουν τμήματα αρχείου.

## Ιδιωτικά δεδομένα

Βρίσκονται σε φάκελο έξω από το repository (`--data-dir` ή μεταβλητή `TAXIDI_DATA_DIR`):

- `songs/*.xlsx`: τα Excel της συλλογής (διαβάζεται μόνο το φύλλο «Τραγούδια»).
- `shp/`: τα shapefile των περιοχών και των χωριών.
- `places_names.csv`, `ypoperioche_aliases.csv`: τα ονόματα των χωριών και οι αντιστοιχίες των υποπεριοχών.
- `ids.json`: οι σταθεροί κωδικοί των τραγουδιών στις διευθύνσεις της σελίδας. Τον φτιάχνει το pipeline. Δεν σβήνεται, γιατί χωρίς αυτόν αλλάζουν οι διευθύνσεις.

Ο έλεγχος `tools/check_no_data.py` βρίσκει Excel, CSV, SQL δεδομένων, PMTiles, shapefile, γεωχωρικά αρχεία, ήχο ή βίντεο στα αρχεία του repository, και με `--history` σε όλα τα commits, γιατί ένα αρχείο που σβήστηκε μένει στο ιστορικό. Στο GitHub τρέχουν και οι δύο σε κάθε push· τοπικά τρέξτε τον πριν από το push.

## Pipeline δεδομένων

Χρειάζεται [uv](https://docs.astral.sh/uv/) και tippecanoe (στα Windows μέσα στο WSL: `apt-get install tippecanoe`).

```
uv run --project tools/data python -m taxidi_data.cli --data-dir <φάκελος δεδομένων> --out .build --public-data public/data
```

- `.build/report.csv`: σφάλματα και προειδοποιήσεις, ανοίγει στο Excel. Γράφεται πάντα.
- `.build/data.sql` και `public/data/<επίπεδο>/*.bin`: γράφονται μόνο όταν δεν υπάρχουν σφάλματα.

## Τοπική ανάπτυξη

Το αρχείο `.dev.vars` (δεν μπαίνει στο git) έχει τις τοπικές τιμές:

```
TURNSTILE_SECRET=1x0000000000000000000000000000000AA
SESSION_KEY=<32 τυχαία bytes σε base64>
SITE_URL=http://localhost:8787
TURNSTILE_SITE_KEY=1x00000000000000000000BB
```

Τα δύο κλειδιά Turnstile είναι τα δημόσια κλειδιά δοκιμής του Cloudflare.

```
npm ci
npx wrangler d1 migrations apply taxidi-stin-paradosi --local
npx wrangler d1 execute taxidi-stin-paradosi --local --file .build/data.sql
npx wrangler dev
```

Έλεγχοι:

```
npx tsc --noEmit
npx vitest run
uv run --project tools/data pytest tools/data/tests -q
python tools/check_no_data.py
```

## Ενημέρωση της ζωντανής σελίδας

Με σύνδεση στον λογαριασμό Cloudflare της ομάδας (`npx wrangler login`):

```
npx wrangler d1 execute taxidi-stin-paradosi --remote --file .build/data.sql
npx wrangler deploy
```

Το `data.sql` αντικαθιστά όλα τα τραγούδια και τους τόπους. Το `deploy` χρειάζεται όταν αλλάζει ο κώδικας ή τα όρια των περιοχών. Τα κλειδιά `TURNSTILE_SECRET` και `SESSION_KEY` είναι secrets του Worker και δεν γράφονται σε αρχεία.
