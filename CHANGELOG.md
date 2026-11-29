# Changelog

All notable changes to this project are recorded here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- Worker that serves the site and the API, with the data guard and the checks workflow.
- Data pipeline (`tools/data`): reads the songs from the private Excel files, matches them to the villages, reports problems, and writes the SQL for D1 and the region polygons as PMTiles parts.
- API: the song list, a session after Turnstile, and one song per request with limits, the notice of article 45A of law 2121/1993 and a citation.
- Map page from the beachrocks template: songs on the map, filters, search, statistics, region outlines and the song window with its YouTube player.
- First version at https://taxidi-stin-paradosi.gmel-gr.workers.dev, not indexed by search engines.
