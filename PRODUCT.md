# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- The team of the collection «Ταξίδι στην παράδοση» (GeoMusElLiv), who gathered the songs over many years and present them on the site.
- Visitors who look up the traditional songs of a village or an area (inferred, not yet confirmed: members of local cultural associations, dancers and musicians of traditional music, researchers and students of folk song, people whose families come from these villages), on phones and on computers.

## Product Purpose

A map of a collection of traditional Greek songs. Each song is placed at the village it comes from. The visitor finds songs by place, category, rhythm and dance, or by searching titles and place names, and opens one song at a time to read its verses, description, comments, source and bibliography and to hear its recording. Success: a visitor reaches the songs of a place and reads and hears one in full, while the collection itself stays protected.

## Positioning

The songs are tied to their villages, with the old, local and current names of each village, inside the regions and subregions the team drew (they include areas outside today's Greece, such as Βόρεια Θράκη and Προποντίδα). The site shows one song at a time and never the collection as a table or a download.

## Operating Context

- First release: 34 songs from 8 villages of Ν. Θεσσαλονίκης (Μακεδονία), and 1 song without a place. The collection will grow: the team's shapefiles hold 15 regions, 110 subregions, 2 sub-areas and 308 villages.
- The team keeps the data in Excel workbooks; a pipeline loads them into the database. Fields of a song: Τίτλος, εναλλακτικός τίτλος, τόπος, κατηγορία (up to three), ρυθμός, χορός, καταγραφή, τραγούδι, περιγραφή, στίχοι, σχόλια, πηγή, πηγή ήχου (YouTube links), βιβλιογραφία, γλώσσα.
- Real values in the first release: categories such as «Της αγάπης», «Θρηνητικό», «Κλέφτικο», «Της ξενιτειάς»; rhythms «Συρτός», «Στα τρία», «Καθιστικό», «Ράικος», «Καρσιλαμάς»; dances such as «Συρτός», «Τρεχάτος», «Σιγανός», «Πατινάδα».

## Capabilities and Constraints

- Hosting for now on Cloudflare Workers Free with static assets, D1 and Turnstile; a VPS stays an option.
- The Excel data must never be public. The list sent to every visitor holds only title, place, category, rhythm and dance; the texts of a song leave the server one song per request, after a Turnstile check, with rate limits and a session cookie.
- noindex. Every song carries the notice of article 45A of ν. 2121/1993 and a citation.
- The recording plays in the page through the YouTube player; YouTube's terms forbid hiding the player or blocking its ads; the player is never smaller than 200 × 200 px.
- The region polygons reach the web unaltered (no simplification).
- Search ignores accents and case; songs without a place are listed as «Χωρίς τόπο».
- Established libraries over custom code (Leaflet, MapLibre, PMTiles, markercluster).
- The site is in Greek.

## Brand Commitments

- The name is «Ταξίδι στην παράδοση» and is never shortened.
- Site copy: no em dash, no embellishment, the source's own terms (the field names of the Excel: Κατηγορία, Ρυθμός, Χορός, Πηγή, Βιβλιογραφία).
- No logo or emblem has been provided (inferred).

## Evidence on Hand

- Real content: the 34 songs with their texts and YouTube links (local and remote D1, loaded from the private Excel), the 8 places, the region, subregion and sub-area polygons as PMTiles.
- No photographs, no logo, no audio files of the team's own. Do not invent photographs of villages, quotations, people or figures beyond the data.

## Product Principles

1. The song leads: its verses and its recording are the content; everything else serves finding them.
2. Place is the way in: a song belongs to a village, with every name that village has had.
3. One song at a time: never a table, never a bulk view of the texts.
4. The collection's own words: fields and texts as the team wrote them.
5. Plain and exact wording.

## Accessibility & Inclusion

- WCAG 2.2 AA (inferred): every song reachable by keyboard and screen reader without the map, focus kept and returned around the song view, text contrast at least 4.5:1, no functional text under 11 px, motion reduced when the visitor asks for it.
