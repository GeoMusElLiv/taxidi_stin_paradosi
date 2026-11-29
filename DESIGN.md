---
name: Ταξίδι στην παράδοση
description: A song-book in the blue and white of the Greek flag laid over the land; a filtered list of songs beside a silent map, and one song per folio.
colors:
  ink: "#1d1a17"
  ink-2: "#48423d"
  ink-3: "#6b645d"
  blue: "#0d5eaf"
  blue-deep: "#0a4a8a"
  folio: "#ffffff"
  wash: "#f3f2ee"
  land: "#f3f3f0"
  sea: "#c9dcef"
  water: "#dde8f3"
  rule: "rgb(29 26 23 / 0.13)"
  rule-strong: "rgb(29 26 23 / 0.3)"
  veil: "rgb(22 20 18 / 0.4)"
typography:
  display:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "clamp(2.6rem, 1.5rem + 3.6vw, 4.75rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "clamp(3rem, 1.5rem + 1.7vw, 3.35rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.012em"
  title:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.375rem"
    fontWeight: 700
    lineHeight: 1.2
  verse:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.3125rem"
    fontWeight: 400
    lineHeight: 1.55
  body:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.0625rem"
    fontWeight: 400
    lineHeight: 1.5
  rubric:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.3
  area:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.3
    letterSpacing: "0.02em"
  label:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.4
  display-phone:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "clamp(2.25rem, 1.5rem + 4vw, 3rem)"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.015em"
  headline-phone:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "-0.012em"
  alt-title:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.25rem"
    fontWeight: 400
    lineHeight: 1.5
  prose:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.62
  verse-phone:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.1875rem"
    fontWeight: 400
    lineHeight: 1.55
  lead:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.45
  count:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.5
  small:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
  micro:
    fontFamily: "Ysabeau Office, GFS Neohellenic, Noto Serif, Times New Roman, serif"
    fontSize: "0.75rem"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  none: "0"
  mark: "50%"
spacing:
  sheet-pad: "clamp(1.75rem, 2.4vw, 2.5rem)"
  part: "2.5rem"
  entry: "0.6rem"
  page: "50 songs"
  sheet-width: "clamp(22rem, 29vw, 29rem)"
components:
  search-field:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.none}"
    padding: "0.65rem 0 0.55rem 0.6rem"
  facet:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    padding: "0.2rem 0"
  facet-active:
    textColor: "{colors.blue}"
  chosen-value:
    textColor: "{colors.blue}"
    padding: "0"
  chosen-value-hover:
    textColor: "{colors.blue-deep}"
  text-button:
    textColor: "{colors.ink-2}"
    typography: "{typography.label}"
    padding: "0"
  icon-button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    size: "2.5rem"
  icon-button-hover:
    backgroundColor: "{colors.wash}"
  map-control:
    backgroundColor: "{colors.folio}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    size: "2.375rem"
  village-mark:
    backgroundColor: "{colors.blue}"
    textColor: "{colors.folio}"
    rounded: "{rounded.mark}"
  banner:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.folio}"
    padding: "0.5rem 0.5rem 0.5rem 1.1rem"
---

# Design System: Ταξίδι στην παράδοση

## Overview

**Creative North Star: "The Song-Book in Blue and White"**

The collection is a manuscript song-book laid over the land. The sheet on the left is a written πίναξ: the titles of the songs in Greek order, each with its village, narrowed by a search and four filters (Τόπος, Κατηγορία, Ρυθμός, Χορός). The map beside it is a silent painted page: whitewashed land, a light Aegean sea, paler lakes, thin ink boundaries, and no printed place names except the villages of the collection, written in ink beside their blue marks. A song opens as one white folio lifted over the blurred map, with a blue initial, the verses on the page and the recording and comments in the margin.

Two inks do all the work: iron-gall ink for every word and rule, blue for initials, rubrics, village marks and the active state. One typeface family sets everything, bold for titles, italic for other names and quiet notes. Corners are square, dividers are hairlines, and nothing is boxed. Depth exists once: the folio's lift over the veil. The interface recedes so the collection leads.

**Key Characteristics:**
- White folios, ink text, the blue of the Greek flag used sparingly as the second ink.
- GFS Neohellenic for every word; digits alone from Ysabeau Office.
- Thin ink rules and square corners; no cards, pills, badges or tinted panels.
- The map is drawn from the page's own tokens and carries no words but the collection's villages.
- One shadow in the system: the lifted folio.

## Colors

Two inks on white, with a pale land and one saturated sea; everything else is a transparency of ink.

### Primary
- **Greek Blue** (blue): the blue of the Greek flag. Title initials (the two-line «Τ» of «Ταξίδι στην παράδοση», the song's initial on the folio), the count rubric under the title, part titles in the folio, field names before their values, the village marks on the map, checked filter boxes, the search rule on focus, the caret, text selection, and hover or active states of facets and titles.
- **Blue Deep** (blue-deep): hover state of a blue control (the remove control of an active filter word). Never used at rest.

### Secondary
- **Aegean** (sea): the open sea on the map, a light flat blue, paler than the marks so that they stand out against it. It is the only large field of colour in the system and appears nowhere outside the map.

### Neutral
- **Iron-Gall Ink** (ink): all primary text, the strong rules (the search line, the rule under the folio head and above the colophon), checkbox and map-control strokes, the focus outline, the selection ring around a village mark, the player's ground, the banner. On the map it draws boundaries at reduced opacity.
- **Faded Ink** (ink-2): secondary text: alternate titles, the village line of the folio, comments, sources, quiet text buttons, map attribution.
- **Pale Ink** (ink-3): placeholders, notes on the state of the index, the village beside each title in the list, area headings in the place filter, counts inside filter lists, the marks of villages left out by a chosen place, the notice, separators « · », loading and copy status.
- **Folio White** (folio): the sheet, the folio, sticky tool and bar grounds, map controls, the text on blue marks, the banner and selected text, the tick in a checked box.
- **Wash** (wash): hover ground of icon buttons and map controls. Nothing rests on it.
- **Whitewash Land** (land): the land on the map and the map container's ground; also the halo around village names and the ring that separates a mark from the land.
- **Lake Water** (water): inland water on the map.
- **Hairline** (rule): dividers between the rows of the list, the sheet's edge, the top of the filter panel, the notice rule.
- **Strong Hairline** (rule-strong): the rule above the list, the margin rule between verses and margin, resting underline of quiet links, scrollbar thumbs, disabled controls, the phone sheet handle.
- **Veil** (veil): the backdrop behind an open folio, with an 8px blur and reduced saturation.

### Named Rules
**The Second Ink Rule.** Blue marks initials, rubrics, village marks and the active state, and nothing else. It never fills a panel, a button ground or a large area of text.

**The Map Is the Page Rule.** The map style is built at runtime from the same custom properties (land, sea, water, ink) as the page. A map colour that is not a page token does not belong on the map.

## Typography

**Display Font:** GFS Neohellenic (with Noto Serif, Times New Roman, serif)
**Body Font:** GFS Neohellenic, the same family
**Figures:** Ysabeau Office, loaded for the digits 0 to 9 only and placed first in the stack so it catches only numerals

**Character:** A single Greek book face with a manuscript lilt carries every word; the digits are swapped because GFS Neohellenic's «1» reads as «Ι». Weight and slope do the hierarchy: bold for titles and rubrics, italic for other names, placeholders and notes.

### Hierarchy
- **Display** (700, clamp(2.6rem, 1.5rem + 3.6vw, 4.75rem), line-height 1, balanced wrap): the song title on the folio, its first letter in blue at the same size and weight, so the word stays whole.
- **Display, phone** (700, clamp(2.25rem, 1.5rem + 4vw, 3rem), line-height 1): the same folio title below 48rem.
- **Headline** (700, clamp(3rem, 1.5rem + 1.7vw, 3.35rem), line-height 1): the site title on the sheet, its first letter in blue as a two-line initial.
- **Headline, phone** (700, 2rem, line-height 1): the site title in the lowered bottom sheet below 48rem.
- **Verse** (400, 1.3125rem, 1.55): the lyrics, stanza by stanza, each wrapped line hanging 1.5em under its own start.
- **Alternate title** (400 italic, 1.25rem, faded ink): the song's other title under the folio title.
- **Prose** (400, 1.1875rem, 1.62, 66ch measure): the song's description on the folio.
- **Verse, phone** (400, 1.1875rem, 1.55): the lyrics below 48rem; the same size as prose.
- **Lead** (400, 1.125rem): the search input, the folio's village line (line-height 1.45, faded ink with the village in ink), and the folio's error message (60ch).
- **Body** (400, 1.0625rem, 1.5): song titles in the list, filter words, the count rubric under the title, folio facts, sources, citation, notes in italic, loading text.
- **Rubric** (700, 1rem, 1.3, blue): the part titles of the folio (for example «Σχόλια»). Village names on the map and filter values also sit at 1rem.
- **Area** (400, 0.875rem, 1.3, pale ink, 0.02em tracking): area headings over the villages in the place filter (for example «Μακεδονία · Θεσσαλονίκη»).
- **Label** (400, 0.9375rem): text buttons, counts in filter lists, copy status, other names of a village in italic.
- **Count** (0.875rem): the bold blue number beside a filter word with chosen values (700), and the notice at the foot of the folio (400).
- **Small** (0.8125rem): the bold folio-white number inside a village mark (700, line-height 1, tabular), and the notice under the index (400, 1.5, pale ink).
- **Micro** (400, 0.75rem, 1.5, faded ink): the map attribution, with no box behind it, only a halo of the land colour like the village names.

### Named Rules
**The One Face Rule.** Every word is GFS Neohellenic, at 400 or 700, upright or italic. No second display face, no sans for the interface; only the figures come from Ysabeau Office.

**The One Initial Rule.** A title earns one blue initial. Only the site title's «Τ» is two lines tall; a song title keeps its initial at its own size and weight, so the word stays whole. Nothing sits above a title: no label, category or rubric line over it.

**The Tabular Count Rule.** Counts (the title rubric, filter counts, village counts, numbers in marks) use tabular figures.

## Layout

Desktop is two columns: a fixed-width white sheet (clamp(22rem, 29vw, 29rem)) beside a map that fills the rest of the viewport. The page itself never scrolls; the sheet body scrolls inside, with the search and the four filter words («Τόπος», «Κατηγορία», «Ρυθμός», «Χορός», spread edge to edge) sticky at its top on folio white. The sheet pads its content by the sheet-pad clamp. Before any search or filter the list waits: one pale italic line asks for a place on the map, a filter or a title, so the full collection is never dumped. After a choice the list runs below: one row per song, its title on its own line and its village beneath it in pale ink, the same for every row. When every song in the list comes from one village, the village is not repeated on the rows. The list shows 50 songs at a time, with a text button for the next ones.

The folio opens as a modal layer over the whole window: a white sheet up to 74rem wide, centred, with a sticky bar of previous, next and close at its top right. The head (initial, title, village with all its names, facts under their field names) is held to 56rem. Under an ink rule the folio splits into the page and its margin (22.5rem; 20rem below 60rem), with a strong hairline down the gap. The page holds the song itself: the verses, then the description (66ch). The margin holds everything about it, so that it is never left empty under the player: the recording with its info circle, the comments, then under a hairline where the song comes from (Πηγή, Βιβλιογραφία, Καταγραφή, Τραγούδι, Γλώσσα: blue label and ink value on one line), «Παραπομπή» with the citation and a copy icon right after its last word, never alone on a line (a blue tick for two seconds once copied), and «© Ταξίδι στην παράδοση, 2026» with an info circle holding the 45A notice. On phones the two become one column: recording, verses, description, comments, the facts and citation, the copyright line.

Below 48rem the map takes the full screen and the sheet becomes a bottom sheet 86dvh tall, lowered so only its handle, the title and the count show. Its head (handle, title, count) is the grip: the sheet follows the finger, a flick sends it the flick's way and a slow release sends it to the nearer end; a tap on the handle opens or closes it, and a tap on the title or the count opens it. The folio fills the screen with no lift, and its parts reorder to recording, verses, comments, description, so the recording can start before reading.

Vertical rhythm is relaxed and measured in rems rather than a strict scale: 2.5rem between folio parts, 0.6rem above and below each row of the list, 0.1rem between a title and its village.

## Elevation & Depth

The system is flat. The sheet, the index and the map controls sit on the same plane, separated by hairlines rather than shadows. One element is lifted: the open folio, which rises over a blurred, desaturated veil. On phones even that shadow is removed and the folio simply covers the screen.

### Shadow Vocabulary
- **Folio lift** (`box-shadow: 0 2px 8px rgb(22 20 18 / 0.12), 0 32px 90px rgb(22 20 18 / 0.34)`): the open song only.
- **Village ring** (`box-shadow: 0 0 0 2px var(--land)`, plus `0 0 0 3.5px var(--ink)` when lit or current): a cartographic ring around the blue mark, not a shadow.
- **Name halo** (`text-shadow` of land at 2 to 6px): keeps village names legible over boundaries, as a map label halo.

### Named Rules
**The Single Lift Rule.** The folio's lift is the only drop shadow. Rings and label halos are drawn marks of the map, not elevation, and do not license shadows elsewhere.

## Shapes

Square everywhere: inputs, checkboxes, icon buttons, map controls, the banner, the folio, the phone sheet (radius 0). The round forms are the village mark and the portraits in the footer; the village mark is a blue circle whose size grows with the square root of its song count (from about 17px up to 46px), with the count set inside in white. Lines are the main form language: a single ink rule under the search field, an ink rule under the folio head, a strong hairline above the list, hairlines between its rows. Icons are thin stroked SVG (1.5 to 1.6 stroke, round caps) in ink or the current colour.

## Components

### Buttons
Quiet, typographic, and mostly text.
- **Shape:** square (0), no fill at rest.
- **Text button:** faded ink at 0.9375rem with a strong-hairline underline; on hover the text and underline go to full ink.
- **Icon button:** 2.5rem square, transparent, thin stroked SVG in ink; hover lays the wash ground; disabled drops to the strong hairline colour. Used for previous, next and close on the folio, and close on the banner.
- **Focus:** a 2px ink outline offset 3px, everywhere.

### Chips
There are no chips. Active filters show as blue words, underlined, with a small stroked cross; hover deepens them to blue deep. A text button beside them clears all.

### Inputs / Fields
- **Search:** one ruled line on the page: a stroked magnifier, an unboxed input at 1.125rem, an italic pale-ink placeholder («Τίτλος ή τόπος»), a 1px ink rule beneath. On focus the rule turns blue and thickens to 2px; the caret is blue.
- **Checkbox (filter values):** a 1rem square with a 1px ink border on white; checked fills blue with a white stroked tick that scales in.

### Navigation
- **Filter words:** four facet words at 1rem, so that all four keep one line on the narrowest sheet, with a small stroked chevron; hover and open turn them blue, open adds a blue underline and flips the chevron, and a bold blue count follows the word when values are chosen. The value list opens below under a hairline, each row with its checkbox, label and pale count; the place filter lists the villages under the pale name of their area, «Χωρίς τόπο» last.
- **List:** the songs that the search and the filters leave, in Greek order of title, each row its title in ink with its village beneath in pale ink at 0.875rem, between hairlines; before any search or filter, only the pale line that asks for a choice. Hover turns the title blue and the village faded ink; the current song is bold. Hovering a village on the map lights its rows the same way, and a row lights its village on the map. A village chosen on the map becomes the place filter: the list keeps its songs, its name shows under the filters as a blue word with a cross, and choosing it again lets it go.
- **Footer:** pinned at the foot of the sheet under a hairline, so that only the list above it scrolls. The two people of the site as on the team's other sites, small and round: a 1.875rem circle portrait, the name in bold at 0.875rem and the part in pale ink at 0.8125rem, the name a mailto link (Ευάγγελος Σπύρου, «Δημιουργία και επιμέλεια δεδομένων»; Αλέξανδρος Λιάσκος, «Ανάπτυξη ιστοσελίδας»), and an info circle at the right of each row whose panel shows the Greek 190-year mark of the National and Kapodistrian University of Athens (3rem tall, left-aligned, a hairline under it) and «Γεωλόγος και ερευνητής στο Εθνικό και Καποδιστριακό Πανεπιστήμιο Αθηνών.»; the mark is a link to https://www.uoa.gr/. No title on the row itself. Then «© 2026 Ταξίδι στην παράδοση» with an info circle.
- **Info circle:** a thin stroked «i» in a circle at the size of the text beside it (1em; beside a contributor's name, right after the name), pale ink, blue on hover or when open, with a hit area half a rem wider on every side. A mouse opens its panel on hover, a click or tap keeps it open, Escape or a click elsewhere closes it. The panel is white with a 1px ink border and no shadow. The footer's circle opens upwards with the 45A notice and the recordings paragraph (YouTube videos belong to their creators, playing them means accepting the YouTube Terms of Service, YouTube may store cookies and show ads under the Google Privacy Policy, both linked). Under every player a circle on the right opens downwards, never over the player, with «Βίντεο από το YouTube. Τα δικαιώματα ανήκουν στον δημιουργό του.» and links «Άνοιγμα στο YouTube», «Όροι του YouTube», «Απόρρητο της Google». The player is YouTube's own, in privacy-enhanced mode (youtube-nocookie.com).

### Village Mark (signature)
A blue circle sized by songs, ringed in land, with its count inside and its name in bold ink beside it (placed right, left, above or below to avoid collisions, hidden when there is no room). Hover, focus or a lit row of the list scales it by 1.14 and adds an ink ring; a chosen village, or the village of the open song, keeps the ring and underlines its name in blue, and while villages are chosen the others turn pale ink at 60% so they can be chosen instead. Marks that would overlap merge into one mark carrying their combined count and names until the map zooms in.

### Folio (signature)
The song as a page. Opening it blurs the map behind the veil, raises the folio 18px into place (420ms), inks the initial in from left to right (760ms), and lets the stanzas rise one after another 55ms apart. Field names are blue, values ink, separated by pale « · ». Loading shows a blue hairline drawing back and forth beside italic pale text. Until someone presses play the recording is our cover, not YouTube's player: the video's own picture from YouTube (hqdefault, cropped to fill; the large player asks for maxresdefault when the video has one), a 4rem white disc holding the blue play glyph, and a quiet white line «Ηχογράφηση από το YouTube» on a soft shade at the foot; lake water shows while the picture loads, and YouTube's player loads only on that press, and the cover comes back when the song ends. After the press the recording is YouTube's own player, whole and visible (16:9 on an ink ground, never under 200px tall, nothing drawn over it, its own buttons hidden through the documented `controls=0` parameter), driven through the official IFrame Player API by a bar under it: a 2.375rem blue round play button with a white glyph, elapsed and total time in tabular figures, a thin line along the song (hairline track, blue for what has played, a 0.8rem blue dot), the pale word «YouTube» so the controls read as YouTube actions, a size toggle and the info circle. Two sizes: in the margin, or as wide as the page with the page and margin below it (the choice is remembered in the browser); phones have one size. Times count within the song's own start and end. If the API cannot load, YouTube's own player with its own buttons replaces ours. All motion is removed under reduced motion.

### Map Controls
Zoom in, zoom out and "all places" sit stacked at the lower right: 2.375rem squares, folio white, 1px ink border, no shadow, wash on hover. Each carries a thin stroked SVG (1.6 stroke, round caps): plus and minus in the current colour, four corner brackets for "all places". A disabled zoom button fades to the strong hairline colour.

## Do's and Don'ts

### Do:
- **Do** take every colour, on the page and on the map, from the custom properties on :root; the map style reads them at runtime.
- **Do** set every word in GFS Neohellenic and let the digits fall to Ysabeau Office; use 700 for titles and rubrics and italic for other names.
- **Do** give each title one blue initial; only the site title's is two lines tall. Put the village and the facts under the song title, the facts under their field names.
- **Do** separate with hairlines (rule) and mark structure with ink rules; keep corners square.
- **Do** show state with more than colour: an ink ring and scale on marks, weight in the list, grey for villages left out, words with a remove control for filters.
- **Do** keep the map silent: no printed place names other than the collection's villages.

### Don't:
- **Don't** use blue for grounds, buttons or long text; it is a second ink, not a fill.
- **Don't** add drop shadows, rounded corners, cards, pills or badges; the folio's lift is the only shadow and the village mark is the only round form.
- **Don't** put a label, category or kicker line above a title.
- **Don't** introduce a second display or interface typeface.
- **Don't** add colours to the map that are not page tokens.
