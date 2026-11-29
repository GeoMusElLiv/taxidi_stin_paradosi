// Ταξίδι στην παράδοση: the index of the songs, the map of their places, and one song at a time.
import { ChunkedSource } from './lib/chunks.js';
import {
    addLayerOrDiscard,
    clampSheet,
    clipFraction,
    clipRange,
    embedUrl,
    escapeHtml,
    facetCounts,
    filterSongs,
    formatTime,
    groupByPlace,
    hostOf,
    matchFilters,
    messageFor,
    neighbours,
    NO_PLACE,
    otherNames,
    paragraphsToHtml,
    parseAudio,
    placeFacet,
    placeKey,
    plural,
    releaseVelocity,
    sheetSnap,
    sortByTitle,
    sourcesToHtml,
    splitInitial,
    splitTail,
    splitNotice,
    stanzasToHtml,
    watchUrl,
} from './lib/util.js';

const SONG_ID = /^[A-Za-z0-9_-]{12}$/;
const TURNSTILE_WAIT_MS = 15000;
const FACETS = { place_key: 'Τόπος', kategoria: 'Κατηγορία', rythmos: 'Ρυθμός', choros: 'Χορός' };
// The list shows this many songs at a time; a button under it shows the next ones.
const PAGE = 50;
const YT_API = 'https://www.youtube.com/iframe_api';
const PLAYER_SIZE_KEY = 'taxidi-player-size';
const YT_PLAYING = 1;
const YT_BUFFERING = 3;
const YT_ENDED = 0;
const OPENFREEMAP = 'https://tiles.openfreemap.org';
const LINK = 'target="_blank" rel="noopener noreferrer"';
const ATTRIBUTION = `<a href="https://openfreemap.org/" ${LINK}>OpenFreeMap</a> · <a href="https://www.openmaptiles.org/" ${LINK}>© OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" ${LINK}>© OpenStreetMap</a>`;
const CLOSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 7l10 10M17 7 7 17"></path></svg>';
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrow = window.matchMedia('(max-width: 47.99rem)');

class HttpError extends Error {
    constructor(status) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

const statusOf = error => (error instanceof HttpError ? error.status : 0);
const byId = id => document.getElementById(id);
const token = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

async function getJson(url) {
    const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new HttpError(response.status);
    return response.json();
}

// The map drawn from the palette of the page: land, a flat sea, quieter lakes and the team's regions in ink, with
// no names at all. The villages of the collection are the only words on it, written over it by Leaflet.
function mapStyle() {
    const ink = token('--ink');
    const width = (low, high) => ['interpolate', ['linear'], ['zoom'], 6, low, 12, high];
    return {
        version: 8,
        sources: {
            openmaptiles: { type: 'vector', url: `${OPENFREEMAP}/planet` },
            regions: { type: 'vector', url: 'pmtiles://taxidi-regions' },
            subregions: { type: 'vector', url: 'pmtiles://taxidi-subregions' },
        },
        layers: [
            { id: 'land', type: 'background', paint: { 'background-color': token('--land') } },
            {
                id: 'sea', type: 'fill', source: 'openmaptiles', 'source-layer': 'water',
                filter: ['==', ['get', 'class'], 'ocean'], paint: { 'fill-color': token('--sea') },
            },
            {
                id: 'inland-water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water',
                filter: ['all', ['!=', ['get', 'class'], 'ocean'], ['!=', ['get', 'brunnel'], 'tunnel']],
                paint: { 'fill-color': token('--water') },
            },
            {
                id: 'borders', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary',
                filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]],
                paint: { 'line-color': ink, 'line-opacity': 0.3, 'line-width': 0.8, 'line-dasharray': [4, 3] },
            },
            {
                id: 'subregions-line', type: 'line', source: 'subregions', 'source-layer': 'subregions',
                paint: { 'line-color': ink, 'line-opacity': 0.2, 'line-width': width(0.4, 1) },
            },
            {
                id: 'regions-line', type: 'line', source: 'regions', 'source-layer': 'regions',
                paint: { 'line-color': ink, 'line-opacity': 0.5, 'line-width': width(0.7, 1.5) },
            },
        ],
    };
}

// The size of a village's mark grows with the area for its number of songs.
const markSize = count => Math.round(Math.min(46, 10 + 7 * Math.sqrt(count)));

let youTubeApi = null;

// YouTube's official IFrame Player API, loaded once, when the first song with a recording opens.
function loadYouTube() {
    if (window.YT?.Player) return Promise.resolve(window.YT);
    youTubeApi ??= new Promise((resolve, reject) => {
        const timer = window.setTimeout(() => {
            youTubeApi = null;
            reject(new Error('The YouTube player API did not load in time'));
        }, 10000);
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            window.clearTimeout(timer);
            previous?.();
            resolve(window.YT);
        };
        const script = document.createElement('script');
        script.src = YT_API;
        script.async = true;
        script.onerror = () => {
            window.clearTimeout(timer);
            youTubeApi = null;
            reject(new Error('The YouTube player API was blocked'));
        };
        document.head.append(script);
    });
    return youTubeApi;
}

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

class SongsApp {
    constructor() {
        this.songs = [];
        this.songById = new Map();
        this.placesByCode = new Map();
        this.allSongs = [];
        this.groups = [];
        this.mapGroups = [];
        this.visible = [];
        this.shown = PAGE;
        this.filters = { place_key: new Set(), kategoria: new Set(), rythmos: new Set(), choros: new Set() };
        this.query = '';
        this.openFacet = null;
        this.markers = new Map();
        this.current = null;
        this.config = null;
        this.details = new Map();
        this.sessionReady = false;
        this.sessionRequest = null;
        this.widgetId = undefined;
        this.pendingToken = null;
        this.openId = null;
        this.pushed = false;
        this.dialog = byId('folio-layer');
        this.player = null;
        this.clip = null;
        this.clockTimer = 0;
        this.seeking = false;
        this.largePlayer = false;
        try {
            this.largePlayer = window.localStorage.getItem(PLAYER_SIZE_KEY) === 'large';
        } catch {
            // Without storage the player starts small every time.
        }
    }

    async init() {
        this.initMap();
        this.initEvents();
        this.initInfos();
        try {
            const [config, data] = await Promise.all([getJson('/api/config'), getJson('/api/songs')]);
            this.config = config;
            this.placesByCode = new Map(data.places.map(place => [place.code, place]));
            this.songs = data.songs.map(song => ({ ...song, place_key: placeKey(song, this.placesByCode) }));
            this.songById = new Map(this.songs.map(song => [song.id, song]));
            this.allSongs = sortByTitle(this.songs);
            this.update();
            this.fitPlaces({ animate: false });
            const id = window.location.hash.slice(1);
            if (SONG_ID.test(id)) this.openSong(id);
        } catch (error) {
            const message = messageFor(statusOf(error));
            byId('index').innerHTML = `<p class="index-note">${escapeHtml(message)}</p>`;
            this.showError(message);
        }
        this.measurePeek();
    }

    // ----- Map -----

    initMap() {
        this.map = L.map('map', {
            zoomControl: false,
            attributionControl: false,
            minZoom: 5,
            maxZoom: 16,
            zoomSnap: 0.25,
            zoomDelta: 0.5,
            wheelPxPerZoomLevel: 90,
            maxBounds: [[30, 10], [48, 38]],
            maxBoundsViscosity: 0.8,
        }).setView([40.64, 22.94], 9);
        L.control.attribution({ position: 'bottomright', prefix: false }).addTo(this.map);
        const zoom = L.control.zoom({ position: 'bottomright', zoomInTitle: 'Μεγέθυνση', zoomOutTitle: 'Σμίκρυνση' }).addTo(this.map);
        // Drawn icons in place of Leaflet's «+» and «−» characters, in the stroke of the other map icons.
        const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${path}"></path></svg>`;
        zoom.getContainer().querySelector('.leaflet-control-zoom-in').innerHTML = icon('M12 5v14M5 12h14');
        zoom.getContainer().querySelector('.leaflet-control-zoom-out').innerHTML = icon('M5 12h14');
        this.addFitControl();
        this.addBase();
        // Villages whose marks would overlap at this zoom join into one mark until the map zooms in.
        this.placeLayer = L.markerClusterGroup({
            maxClusterRadius: 34,
            showCoverageOnHover: false,
            spiderfyOnMaxZoom: false,
            iconCreateFunction: cluster => this.groupIcon(cluster),
        }).addTo(this.map);
        this.placeLayer.on('animationend', () => this.scheduleLabels());
        this.map.on('moveend', () => this.scheduleLabels());
        const pane = this.map.getPane('markerPane');
        pane.addEventListener('focusin', event => this.lightFromMark(event, true));
        pane.addEventListener('focusout', event => this.lightFromMark(event, false));
    }

    addBase() {
        if (window.maplibregl && window.pmtiles && typeof L.maplibreGL === 'function') {
            const protocol = new pmtiles.Protocol();
            maplibregl.addProtocol('pmtiles', protocol.tile);
            for (const source of ['regions', 'subregions']) {
                protocol.add(new pmtiles.PMTiles(new ChunkedSource(`/data/${source}/`, `taxidi-${source}`)));
            }
            const base = L.maplibreGL({ style: mapStyle(), attribution: ATTRIBUTION, interactive: false });
            if (addLayerOrDiscard(this.map, base)) {
                // The drawn map tells the names where the water is, so that they stay on land.
                this.gl = typeof base.getMaplibreMap === 'function' ? base.getMaplibreMap() : null;
                this.gl?.on('idle', () => this.scheduleLabels());
                return;
            }
        }
        // Without WebGL: the OpenStreetMap tiles in grey, without the outlines of the regions.
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            maxZoom: 19,
            className: 'tiles-fallback',
            attribution: `<a href="https://www.openstreetmap.org/copyright" ${LINK}>© OpenStreetMap</a>`,
        }).addTo(this.map);
    }

    addFitControl() {
        const app = this;
        const Fit = L.Control.extend({
            options: { position: 'bottomright' },
            onAdd() {
                const button = L.DomUtil.create('button', 'map-fit');
                button.type = 'button';
                button.title = 'Όλοι οι τόποι';
                button.setAttribute('aria-label', 'Όλοι οι τόποι στον χάρτη');
                button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"></path></svg>';
                L.DomEvent.disableClickPropagation(button);
                L.DomEvent.on(button, 'click', () => app.fitPlaces());
                return button;
            },
        });
        new Fit().addTo(this.map);
    }

    // By default every village on the map; after a filter, the villages of the songs in the list.
    fitPlaces({ animate = true, groups = this.mapGroups } = {}) {
        const points = groups.filter(group => group.place).map(group => [group.place.lat, group.place.lon]);
        if (!points.length) return;
        const small = narrow.matches;
        const peek = small ? this.peek ?? 0 : 0;
        this.map.fitBounds(L.latLngBounds(points), {
            paddingTopLeft: small ? [28, 40] : [56, 72],
            paddingBottomRight: small ? [56, 28 + peek] : [72, 56],
            maxZoom: 12,
            animate: animate && !reducedMotion.matches,
        });
    }

    markIcon(count, name, spoken, code = '', codes = [code]) {
        const size = markSize(count);
        return L.divIcon({
            className: code ? 'place' : 'place is-group',
            html: `<span class="place-dot" style="--size:${size}px" data-spoken="${escapeHtml(spoken)}"${code ? ` data-place="${code}"` : ''} data-places="${codes.join(' ')}" aria-hidden="true">${count}</span>`
                + `<span class="place-name" aria-hidden="true">${escapeHtml(name)}</span>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
        });
    }

    groupIcon(cluster) {
        const children = cluster.getAllChildMarkers();
        const count = children.reduce((sum, marker) => sum + marker.options.songCount, 0);
        const names = children.map(marker => marker.options.placeName).sort((a, b) => a.localeCompare(b, 'el'));
        const name = names.length <= 3 ? names.join(', ') : plural(names.length, 'τόπος', 'τόποι');
        const codes = children.map(marker => marker.options.placeCode);
        return this.markIcon(count, name, `${names.join(', ')}: ${plural(count, 'τραγούδι', 'τραγούδια')}. Μεγέθυνση του χάρτη`, '', codes);
    }

    // After a search or a filter, the map moves only when some villages of the songs in the list are out of view.
    keepPlacesInView() {
        const view = this.map.getBounds();
        const places = this.groups.filter(group => group.place);
        if (places.some(({ place }) => !view.contains([place.lat, place.lon]))) this.fitPlaces({ groups: this.groups });
    }

    // The map keeps every village that the other filters leave, so that another village can be chosen on it;
    // when villages are chosen, the rest turn grey.
    renderPlaces() {
        this.placeLayer.clearLayers();
        this.markers = new Map();
        const markers = [];
        for (const group of this.mapGroups) {
            const { place } = group;
            if (!place) continue;
            const count = group.songs.length;
            const marker = L.marker([place.lat, place.lon], {
                icon: this.markIcon(count, place.topos, `${place.topos}: ${plural(count, 'τραγούδι', 'τραγούδια')}`, place.code),
                keyboard: true,
                riseOnHover: true,
                songCount: count,
                placeName: place.topos,
                placeCode: place.code,
            });
            marker.on('click', () => this.choosePlace(place.code));
            marker.on('mouseover', () => this.light(place.code, true, true));
            marker.on('mouseout', () => this.light(place.code, false, true));
            markers.push(marker);
            this.markers.set(place.code, marker);
        }
        this.placeLayer.addLayers(markers);
        this.scheduleLabels();
    }

    scheduleLabels() {
        window.cancelAnimationFrame(this.labelFrame);
        this.labelFrame = window.requestAnimationFrame(() => this.placeLabels());
    }

    // Each name goes right, left, above or below its mark, wherever it stays on the map, on land, and covers no other
    // mark or name; the larger marks choose first. A name with no free side on land may lie over the water, and a name
    // with no free side at all stays hidden (the mark keeps its spoken label).
    placeLabels() {
        const frame = this.map.getContainer().getBoundingClientRect();
        const bottom = frame.height - (narrow.matches ? this.peek ?? 0 : 0) - 4;
        const chosen = this.filters.place_key;
        const entries = [...this.map.getPane('markerPane').querySelectorAll('.place')].map(element => {
            const dot = element.querySelector('.place-dot');
            const label = element.querySelector('.place-name');
            const codes = dot.dataset.places.split(' ');
            const isChosen = codes.some(code => chosen.has(code));
            element.setAttribute('aria-label', dot.dataset.spoken);
            element.classList.toggle('is-current', isChosen || (Boolean(this.current) && codes.includes(this.current)));
            element.classList.toggle('is-muted', chosen.size > 0 && !isChosen);
            const rect = dot.getBoundingClientRect();
            return {
                element,
                x: rect.left - frame.left + rect.width / 2,
                y: rect.top - frame.top + rect.height / 2,
                size: dot.offsetWidth,
                width: label.offsetWidth,
                height: label.offsetHeight,
            };
        });
        const taken = entries.map(({ x, y, size }) => ({ x: x - size / 2, y: y - size / 2, w: size, h: size }));
        const inside = box => box.x >= 4 && box.y >= 4 && box.x + box.w <= frame.width - 4 && box.y + box.h <= bottom;
        entries.sort((a, b) => b.size - a.size);
        for (const { element, x, y, size, width, height } of entries) {
            const r = size / 2 + 6;
            const sides = [
                ['right', x + r, y - height / 2],
                ['left', x - r - width, y - height / 2],
                ['above', x - width / 2, y - r - height],
                ['below', x - width / 2, y + r],
            ].map(([side, left, top]) => ({ side, box: { x: left, y: top, w: width, h: height } }));
            const open = ({ box }) => inside(box) && !taken.some(other => overlaps(box, other));
            const free = sides.find(side => open(side) && !this.overWater(side.box)) ?? sides.find(open);
            element.dataset.label = free ? free.side : 'none';
            if (free) taken.push(free.box);
        }
    }

    // Whether a box of the map (in Leaflet's container pixels) lies partly over the sea or a lake.
    overWater(box) {
        if (!this.gl) return false;
        const y = box.y + box.h / 2;
        return [box.x + 2, box.x + box.w / 2, box.x + box.w - 2].some(x => {
            const { lat, lng } = this.map.containerPointToLatLng([x, y]);
            const point = this.gl.project([lng, lat]);
            return this.gl.queryRenderedFeatures(point, { layers: ['sea', 'inland-water'] }).length > 0;
        });
    }

    // The mark that shows a village now: its own, or the joined mark it is part of.
    markOf(code) {
        const marker = this.markers.get(code);
        return marker ? this.placeLayer.getVisibleParent(marker)?.getElement() ?? null : null;
    }

    // A song in the list lights its village on the map; a village on the map also lights its songs in the list.
    light(code, on, fromMap = false) {
        this.markOf(code)?.classList.toggle('is-lit', on);
        // When the list holds one village only, lighting every row would only colour the whole list.
        if (!fromMap || this.groups.length === 1) return;
        for (const entry of document.querySelectorAll(`.song-entry[data-place="${CSS.escape(code)}"]`)) {
            entry.classList.toggle('is-lit', on);
        }
    }

    lightFromMark(event, on) {
        const code = event.target instanceof Element ? event.target.querySelector('.place-dot')?.dataset.place : null;
        if (code) this.light(code, on);
    }

    // The village of the open song, ringed on the map.
    setCurrent(code) {
        this.current = code;
        this.scheduleLabels();
    }

    markEntry(id) {
        for (const entry of document.querySelectorAll('.song-entry')) {
            if (entry.dataset.id === id) entry.setAttribute('aria-current', 'true');
            else entry.removeAttribute('aria-current');
        }
    }

    // A village chosen on the map becomes the place filter; choosing the only chosen village again lets it go.
    choosePlace(code) {
        const chosen = this.filters.place_key;
        const again = chosen.size === 1 && chosen.has(code);
        chosen.clear();
        if (!again) chosen.add(code);
        this.update();
        byId('index').scrollTo({ top: 0, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
        if (narrow.matches && !again) this.setSheet(true);
    }

    placeName(key) {
        return key === NO_PLACE ? 'Χωρίς τόπο' : this.placesByCode.get(key)?.topos ?? key;
    }

    placeOf(song) {
        return song.place_code ? this.placesByCode.get(song.place_code) ?? null : null;
    }

    // ----- Index, search and filters -----

    activePairs() {
        return Object.entries(this.filters).map(([field, values]) => [field, [...values]]);
    }

    update() {
        const matches = filterSongs(this.songs, this.placesByCode, {}, this.query);
        const active = this.activePairs();
        this.visible = sortByTitle(matchFilters(matches, active));
        this.groups = groupByPlace(this.visible, this.placesByCode);
        this.mapGroups = groupByPlace(matchFilters(matches, active.filter(([field]) => field !== 'place_key')), this.placesByCode);
        this.shown = PAGE;
        if (this.current && !this.mapGroups.some(group => group.place?.code === this.current)) this.current = null;
        this.renderCounts();
        this.renderFacets(matches);
        this.renderChosen();
        this.renderIndex();
        this.renderPlaces();
    }

    renderCounts() {
        const total = plural(this.songs.length, 'τραγούδι', 'τραγούδια');
        const songs = this.visible.length === this.songs.length ? total : `${this.visible.length} από ${total}`;
        const places = this.groups.filter(group => group.place).length;
        byId('counts').textContent = `${songs} · ${plural(places, 'τόπος', 'τόποι')}`;
    }

    renderFacets(matches) {
        for (const button of document.querySelectorAll('.facet')) {
            const field = button.dataset.field;
            const chosen = this.filters[field].size;
            button.setAttribute('aria-expanded', String(field === this.openFacet));
            button.innerHTML = `${FACETS[field]}${chosen ? ` <span class="facet-n">${chosen}</span>` : ''}`;
        }
        const panel = byId('facet-panel');
        const field = this.openFacet;
        if (!field) {
            panel.hidden = true;
            panel.replaceChildren();
            return;
        }
        const focused = panel.contains(document.activeElement) ? document.activeElement.value : null;
        let sections;
        if (field === 'place_key') {
            // Places: the villages of each area under its name, «Χωρίς τόπο» last.
            sections = placeFacet(matches, this.placesByCode, this.activePairs());
        } else {
            const counts = facetCounts(matches, field, this.activePairs());
            for (const value of this.filters[field]) {
                if (!counts.some(entry => entry.value === value)) counts.push({ value, count: 0 });
            }
            sections = [{ area: null, values: counts.map(({ value, count }) => ({ value, label: value, count })) }];
        }
        const option = ({ value, label, count }) => `
            <label class="facet-value">
                <input type="checkbox" value="${escapeHtml(value)}"${this.filters[field].has(value) ? ' checked' : ''}>
                <span class="facet-label">${escapeHtml(label)}</span>
                <span class="facet-count">${count}</span>
            </label>`;
        panel.hidden = false;
        panel.innerHTML = `
            <fieldset class="facet-values">
                <legend class="sr-only">${FACETS[field]}</legend>
                ${sections.map(({ area, values }, i) => area ? `
                    <div class="facet-section" role="group" aria-labelledby="facet-area-${i}">
                        <p class="facet-area" id="facet-area-${i}">${escapeHtml(area)}</p>
                        ${values.map(option).join('')}
                    </div>` : `<div class="facet-section">${values.map(option).join('')}</div>`).join('')}
            </fieldset>`;
        if (focused !== null) {
            [...panel.querySelectorAll('input')].find(input => input.value === focused)?.focus();
        }
    }

    renderChosen() {
        const chosen = byId('chosen');
        const items = Object.entries(this.filters).flatMap(([field, values]) => [...values].map(value => ({ field, value })));
        chosen.hidden = items.length === 0;
        const label = (field, value) => escapeHtml(field === 'place_key' ? this.placeName(value) : value);
        chosen.innerHTML = items.length ? `
            ${items.map(({ field, value }) => `
                <button class="chosen-value" type="button" data-field="${field}" data-value="${escapeHtml(value)}"
                    aria-label="Αφαίρεση του φίλτρου ${FACETS[field]}: ${label(field, value)}">${label(field, value)}${CLOSE_ICON}</button>`).join('')}
            <button class="text-button" type="button" data-clear>Καθαρισμός</button>` : '';
    }

    // The songs that the search and the filters leave, by title, each with its village beneath; PAGE at a time.
    // Before any search or filter the map is the way in, so the list waits for a choice and does not show everything.
    renderIndex() {
        const index = byId('index');
        if (!this.query && Object.values(this.filters).every(values => values.size === 0)) {
            index.innerHTML = '<p class="index-note">Επιλέξτε τόπο στον χάρτη ή φίλτρο, ή αναζητήστε τίτλο.</p>';
            return;
        }
        if (!this.visible.length) {
            index.innerHTML = `
                <p class="index-note">Κανένα τραγούδι δεν ταιριάζει με την αναζήτηση και τα φίλτρα.</p>
                <button class="text-button" type="button" data-clear>Καθαρισμός</button>`;
            return;
        }
        // When every song in the list comes from one village, its name is not repeated on each row.
        const onePlace = this.groups.length === 1;
        const rows = this.visible.slice(0, this.shown).map(song => {
            const place = this.placeOf(song);
            return `
                <li><a class="song-entry" href="#${song.id}" data-id="${song.id}"${place ? ` data-place="${place.code}"` : ''}${song.id === this.openId ? ' aria-current="true"' : ''}>
                    <span class="song-entry-title">${escapeHtml(song.titlos)}</span>
                    ${onePlace ? '' : `<span class="song-entry-place${place ? '' : ' is-none'}"><span class="sr-only">, </span>${escapeHtml(place ? place.topos : 'Χωρίς τόπο')}</span>`}
                </a></li>`;
        }).join('');
        const rest = this.visible.length - this.shown;
        index.innerHTML = `<ul class="songs">${rows}</ul>`
            + (rest > 0 ? `<button class="text-button more" type="button" data-more>Περισσότερα τραγούδια (${rest})</button>` : '');
    }

    showMore() {
        const from = this.shown;
        this.shown += PAGE;
        this.renderIndex();
        byId('index').querySelectorAll('.song-entry')[from]?.focus();
    }

    clearFilters() {
        for (const values of Object.values(this.filters)) values.clear();
        this.query = '';
        byId('search').value = '';
        this.update();
        this.fitPlaces();
    }

    // ----- Info circles: a mouse shows them on hover, a click or tap keeps them open, Escape or a click elsewhere closes them -----

    setInfo(info, open) {
        info.classList.toggle('is-open', open);
        info.querySelector('.info-button')?.setAttribute('aria-expanded', String(open));
    }

    closeInfos(except = null) {
        let closed = false;
        for (const info of document.querySelectorAll('.info.is-open')) {
            if (info === except) continue;
            this.setInfo(info, false);
            closed = true;
        }
        return closed;
    }

    initInfos() {
        document.addEventListener('click', event => {
            const target = event.target instanceof Element ? event.target : null;
            const info = target?.closest('.info') ?? null;
            this.closeInfos(info);
            const button = target?.closest('.info-button');
            if (button && info) this.setInfo(info, !info.classList.contains('is-open'));
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && !this.dialog.open) this.closeInfos();
        });
        // Escape in the song closes its open info circle first, and the song only at the next press.
        this.dialog.addEventListener('cancel', event => {
            if (this.closeInfos()) event.preventDefault();
        });
    }

    // ----- The sheet on phones -----

    setSheet(open) {
        this.sheetOpen = open;
        byId('sheet').classList.toggle('is-open', open);
        byId('sheet-handle').setAttribute('aria-expanded', String(open));
    }

    // How much of the sheet shows when it is down: the title and the count; the search waits behind the handle.
    measurePeek() {
        const sheet = byId('sheet');
        if (!narrow.matches) {
            this.peek = 0;
            sheet.style.removeProperty('--peek');
            return;
        }
        const top = sheet.getBoundingClientRect().top;
        const bottom = byId('counts').getBoundingClientRect().bottom;
        this.peek = Math.ceil(bottom - top + 16);
        sheet.style.setProperty('--peek', `${this.peek}px`);
        document.documentElement.style.setProperty('--peek', `${this.peek}px`);
    }

    // The head of the sheet follows the finger: a drag or a flick slides the list up or down,
    // a tap on the handle opens or closes it, and a tap on the title or the count opens it.
    initSheetDrag() {
        const sheet = byId('sheet');
        const head = sheet.querySelector('.sheet-head');
        let drag = null;
        let dragEnd = -Infinity;
        // Where the sheet is now, also halfway through its slide, so a grab never jumps.
        const offset = () => new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42;

        head.addEventListener('pointerdown', event => {
            if (!narrow.matches || !event.isPrimary || event.button !== 0) return;
            const closedY = Math.max(0, sheet.offsetHeight - (this.peek ?? 0));
            drag = {
                id: event.pointerId,
                startY: event.clientY,
                from: clampSheet(offset(), closedY),
                closedY,
                samples: [{ t: event.timeStamp, y: event.clientY }],
                moving: false,
            };
        });
        // The window hears the moves, because a mouse leaves the head before the drag is held.
        window.addEventListener('pointermove', event => {
            if (!drag || event.pointerId !== drag.id) return;
            const dy = event.clientY - drag.startY;
            if (!drag.moving) {
                if (Math.abs(dy) < 6) return;
                drag.moving = true;
                try {
                    head.setPointerCapture(event.pointerId);
                } catch {
                    // The pointer is already gone; the drag still ends on its own pointerup.
                }
                sheet.classList.add('is-dragging');
            }
            drag.samples.push({ t: event.timeStamp, y: event.clientY });
            if (drag.samples.length > 16) drag.samples.shift();
            sheet.style.transform = `translateY(${clampSheet(drag.from + dy, drag.closedY)}px)`;
        });
        const release = event => {
            if (!drag || event.pointerId !== drag.id) return;
            const { moving, from, startY, closedY, samples } = drag;
            drag = null;
            if (!moving) return;
            dragEnd = event.timeStamp;
            samples.push({ t: event.timeStamp, y: event.clientY });
            const y = clampSheet(from + event.clientY - startY, closedY);
            const open = event.type === 'pointercancel' ? this.sheetOpen : sheetSnap(y, releaseVelocity(samples), closedY);
            // The slide to rest starts from where the finger left the sheet.
            sheet.classList.remove('is-dragging');
            sheet.style.removeProperty('transform');
            this.setSheet(open);
        };
        window.addEventListener('pointerup', release);
        window.addEventListener('pointercancel', release);
        head.addEventListener('click', event => {
            // The click that ends a drag is not a tap.
            if (!narrow.matches || event.timeStamp - dragEnd < 300) return;
            const onHandle = event.target instanceof Element && event.target.closest('#sheet-handle');
            if (onHandle) this.setSheet(!this.sheetOpen);
            else if (!this.sheetOpen) this.setSheet(true);
        });
    }

    // ----- One song at a time, after Turnstile -----

    whenTurnstileReady() {
        if (window.turnstile) return Promise.resolve();
        const script = byId('turnstile-script');
        return new Promise((resolve, reject) => {
            const timer = window.setTimeout(() => reject(new HttpError(403)), TURNSTILE_WAIT_MS);
            script.addEventListener('load', () => {
                window.clearTimeout(timer);
                if (window.turnstile) resolve();
                else reject(new HttpError(403));
            }, { once: true });
            script.addEventListener('error', () => {
                window.clearTimeout(timer);
                reject(new HttpError(403));
            }, { once: true });
        });
    }

    settleToken(value) {
        const pending = this.pendingToken;
        this.pendingToken = null;
        if (!pending) return;
        if (value) pending.resolve(value);
        else pending.reject(new HttpError(403));
    }

    turnstileToken() {
        return new Promise((resolve, reject) => {
            this.pendingToken = { resolve, reject };
            this.whenTurnstileReady().then(() => {
                if (this.widgetId === undefined) {
                    this.widgetId = window.turnstile.render('#turnstile-box', {
                        sitekey: this.config.turnstileSiteKey,
                        appearance: 'interaction-only',
                        language: 'el',
                        callback: value => this.settleToken(value),
                        'error-callback': () => this.settleToken(null),
                        'timeout-callback': () => this.settleToken(null),
                    });
                } else {
                    window.turnstile.reset(this.widgetId);
                }
            }, () => this.settleToken(null));
        });
    }

    async startSession() {
        const value = await this.turnstileToken();
        const response = await fetch('/api/session', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: value }),
        });
        if (response.status !== 204) throw new HttpError(response.status);
        this.sessionReady = true;
    }

    ensureSession() {
        if (this.sessionReady) return Promise.resolve();
        if (!this.sessionRequest) {
            this.sessionRequest = this.startSession().finally(() => {
                this.sessionRequest = null;
            });
        }
        return this.sessionRequest;
    }

    async fetchSong(id) {
        await this.ensureSession();
        const url = `/api/songs/${encodeURIComponent(id)}`;
        let response = await fetch(url, { credentials: 'same-origin' });
        if (response.status === 401) { // the session expired: renew it once
            this.sessionReady = false;
            await this.ensureSession();
            response = await fetch(url, { credentials: 'same-origin' });
        }
        if (!response.ok) throw new HttpError(response.status);
        return response.json();
    }

    async openSong(id, { push = false } = {}) {
        const opening = !this.dialog.open;
        if (opening) this.returnFocus = document.activeElement;
        this.openId = id;
        if (window.location.hash !== `#${id}`) {
            if (push && opening) {
                window.history.pushState(null, '', `#${id}`);
                this.pushed = true;
            } else {
                window.history.replaceState(window.history.state, '', `#${id}`);
            }
        }
        const summary = this.songById.get(id);
        const place = summary ? this.placeOf(summary) : null;
        if (place) this.setCurrent(place.code);
        this.markEntry(id);
        this.renderHead(summary ? { ...summary, place } : null);
        this.renderLoading();
        this.renderSteps(id);
        if (opening) {
            this.dialog.showModal();
            document.documentElement.classList.add('has-folio');
        }
        this.dialog.scrollTop = 0;
        byId('folio').focus({ preventScroll: true });
        try {
            const song = this.details.get(id) ?? await this.fetchSong(id);
            this.details.set(id, song);
            if (this.openId === id) this.renderSong(song);
        } catch (error) {
            if (this.openId === id) this.renderError(messageFor(statusOf(error)), id, statusOf(error) !== 404);
        }
    }

    closeSong() {
        if (this.dialog.open) this.dialog.close();
    }

    // After the window closes (button, Escape, a click beside the page, or the browser's Back).
    onClosed() {
        this.openId = null;
        this.markEntry(null);
        document.documentElement.classList.remove('has-folio');
        this.unmountPlayer();
        byId('folio-body').replaceChildren();
        byId('folio-head').replaceChildren();
        if (SONG_ID.test(window.location.hash.slice(1))) {
            if (this.pushed) window.history.back();
            else window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
        }
        this.pushed = false;
        if (this.returnFocus instanceof HTMLElement && this.returnFocus.isConnected) this.returnFocus.focus({ preventScroll: true });
        this.returnFocus = null;
    }

    // Previous and next follow the list as the search and the filters leave it, or every song when this one is not in it.
    renderSteps(id) {
        const list = this.visible.some(song => song.id === id) ? this.visible : this.allSongs;
        const { prev, next } = neighbours([{ place: null, songs: list }], id);
        for (const [button, song, label] of [[byId('folio-prev'), prev, 'Προηγούμενο'], [byId('folio-next'), next, 'Επόμενο']]) {
            button.hidden = !prev && !next;
            button.disabled = !song;
            button.dataset.id = song ? song.id : '';
            const text = song ? `${label}: ${song.titlos}` : `${label} τραγούδι`;
            button.setAttribute('aria-label', text);
            button.title = song ? text : '';
        }
    }

    step(button) {
        if (!button.hidden && !button.disabled && button.dataset.id) this.openSong(button.dataset.id);
    }

    // The title with its blue initial, the village with all its names, then the facts under their field names.
    renderHead(song) {
        const head = byId('folio-head');
        if (!song) {
            head.innerHTML = '<h2 class="folio-title" id="folio-title">Τραγούδι</h2>';
            return;
        }
        const [before, letter, rest] = splitInitial(song.titlos);
        const title = letter
            ? `${escapeHtml(before)}<span class="folio-initial">${escapeHtml(letter)}</span>${escapeHtml(rest)}`
            : escapeHtml(song.titlos);
        const categories = [song.kategoria, song.kategoria_deutere, song.kategoria_trite].filter(Boolean).join(', ');
        const fields = [['Κατηγορία', categories], ['Ρυθμός', song.rythmos], ['Χορός', song.choros]].filter(([, value]) => value);
        const facts = fields.map(([label, value], index) => `<span class="field"><span class="field-label">${label}:</span> ${escapeHtml(value)}${index < fields.length - 1 ? '<span class="sep" aria-hidden="true"> ·</span>' : ''}</span>`).join(' ');
        const place = song.place ?? null;
        const others = otherNames(place);
        const area = place ? [place.nesos, place.ypoperioche, place.perioche].filter(Boolean) : [];
        const where = place
            ? `<strong>${escapeHtml(place.topos)}</strong>${others.length ? ` <span class="folio-other">(${escapeHtml(others.join(' · '))})</span>` : ''}`
            : `<strong>${escapeHtml(song.topos || 'Χωρίς τόπο')}</strong>`;
        head.innerHTML = `
            <h2 class="folio-title" id="folio-title">${title}</h2>
            ${song.enallaktikos_titlos ? `<p class="folio-alt">${escapeHtml(song.enallaktikos_titlos)}</p>` : ''}
            <p class="folio-place">${where}${area.map(part => `<span class="sep" aria-hidden="true"> · </span>${escapeHtml(part)}`).join('')}</p>
            ${facts ? `<p class="folio-facts">${facts}</p>` : ''}`;
    }

    setBusy(busy) {
        byId('folio-body').setAttribute('aria-busy', String(busy));
    }

    renderLoading() {
        this.unmountPlayer();
        this.setBusy(true);
        byId('folio-body').innerHTML = '<p class="folio-loading" role="status">Φόρτωση του τραγουδιού…</p>';
    }

    renderError(message, id, canRetry) {
        this.setBusy(false);
        const body = byId('folio-body');
        body.innerHTML = `
            <div class="folio-error" role="alert">
                <p>${escapeHtml(message)}</p>
                ${canRetry ? '<button class="text-button folio-retry" type="button">Δοκιμάστε ξανά</button>' : ''}
            </div>`;
        body.querySelector('.folio-retry')?.addEventListener('click', () => this.openSong(id));
    }

    recordingHtml(song, audio = parseAudio(song.pege_echou)) {
        if (!audio) return song.pege_echou ? `<p class="recording-link">${sourcesToHtml(song.pege_echou)}</p>` : '';
        if (audio.kind === 'link') {
            const url = escapeHtml(audio.url);
            return `<p class="recording-link">Η ηχογράφηση βρίσκεται στο <a class="song-link" href="${url}" title="${url}" ${LINK}>${escapeHtml(hostOf(audio.url))}</a></p>`;
        }
        // Until someone presses play there is no YouTube in the page, only our cover; the press replaces the cover with
        // YouTube's own player, whole and visible, which starts at once. Its buttons are hidden through the documented
        // `controls` parameter and ours sit under it, through the official IFrame Player API; when the song ends the
        // cover comes back. Two sizes: in the margin, or as wide as the page. The info circle says whose the video is
        // and links YouTube's terms and Google's privacy policy.
        const sizeLabel = this.largePlayer ? 'Μικρό βίντεο' : 'Μεγάλο βίντεο';
        const total = audio.end !== undefined ? formatTime(audio.end - (audio.start ?? 0)) : '0:00';
        return `
            <div class="player" id="player-box">
                ${this.coverHtml(audio)}
            </div>
            <div class="player-bar" id="player-bar">
                <button class="player-play" id="player-play" type="button" aria-pressed="false" aria-label="Αναπαραγωγή στο YouTube" title="Αναπαραγωγή στο YouTube">
                    <svg class="icon-play" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 5.8v12.4a.6.6 0 0 0 .9.5l9.9-6.2a.6.6 0 0 0 0-1L9.4 5.3a.6.6 0 0 0-.9.5Z"></path></svg>
                    <svg class="icon-pause" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6.5" y="5" width="4" height="14" rx="0.6"></rect><rect x="13.5" y="5" width="4" height="14" rx="0.6"></rect></svg>
                </button>
                <span class="player-time" id="player-elapsed">0:00</span>
                <input class="player-seek" id="player-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="Θέση στο βίντεο" disabled>
                <span class="player-time" id="player-total">${total}</span>
                <span class="player-brand">YouTube</span>
                <button class="player-size" id="player-size" type="button" aria-pressed="${this.largePlayer}" aria-label="${sizeLabel}" title="${sizeLabel}">
                    <svg class="icon-grow" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M14 4h6v6M10 20H4v-6M20 4l-6 6M4 20l6-6"></path></svg>
                    <svg class="icon-shrink" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20 10h-6V4M4 14h6v6M14 10l6-6M10 14l-6 6"></path></svg>
                </button>
                <span class="info info-below">
                    <button class="info-button" type="button" aria-expanded="false" aria-controls="video-info" aria-label="Πληροφορίες για το βίντεο"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5.5M12 7.6v.1"></path></svg></button>
                    <span class="info-panel" id="video-info">
                        <span class="info-text">Βίντεο από το YouTube. Τα δικαιώματα ανήκουν στον δημιουργό του.</span>
                        <span class="info-text"><a href="${watchUrl(audio)}" ${LINK}>Άνοιγμα στο YouTube</a><span class="sep" aria-hidden="true"> · </span><a href="https://www.youtube.com/t/terms" ${LINK}>Όροι του YouTube</a><span class="sep" aria-hidden="true"> · </span><a href="https://policies.google.com/privacy" ${LINK}>Απόρρητο της Google</a></span>
                    </span>
                </span>
            </div>`;
    }

    // ----- The player: YouTube's, driven from our buttons -----

    // The song's player waits behind its cover; our buttons are ready at once.
    mountPlayer(audio, title) {
        this.unmountPlayer();
        const bar = byId('player-bar');
        if (!bar) return;
        this.clip = { audio, title, range: clipRange(audio, 0) };
        this.wireCover();
        byId('player-play').addEventListener('click', () => this.togglePlay());
        const seek = byId('player-seek');
        seek.addEventListener('input', () => this.previewSeek(seek));
        seek.addEventListener('change', () => this.commitSeek(seek));
        byId('player-size').addEventListener('click', () => this.toggleSize());
    }

    // The cover is the video's own picture from YouTube, as large as the player, with our play disc and a line saying
    // where the recording comes from. A thumbnail that starts the playback is allowed by YouTube's rules (at least
    // 120 x 70 px).
    coverHtml(audio) {
        return `
            <button class="player-cover" id="player-cover" type="button" aria-label="Αναπαραγωγή στο YouTube">
                <img class="player-cover-image" id="player-cover-image" src="https://i.ytimg.com/vi/${audio.id}/hqdefault.jpg" alt="" decoding="async">
                <span class="player-cover-play" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false"><path d="M8.5 5.8v12.4a.6.6 0 0 0 .9.5l9.9-6.2a.6.6 0 0 0 0-1L9.4 5.3a.6.6 0 0 0-.9.5Z"></path></svg></span>
                <span class="player-cover-note" aria-hidden="true">Ηχογράφηση από το YouTube</span>
            </button>`;
    }

    wireCover() {
        byId('player-cover')?.addEventListener('click', () => this.startPlayer());
        this.sharpenCover();
    }

    // The large player asks YouTube for its sharper picture, which not every video has; the small one keeps the default.
    sharpenCover() {
        const image = byId('player-cover-image');
        if (!image || !this.largePlayer || image.dataset.sharp) return;
        image.dataset.sharp = 'tried';
        const sharp = new Image();
        sharp.addEventListener('load', () => {
            if (sharp.naturalWidth > 480 && image.isConnected) image.src = sharp.src;
        });
        sharp.src = `https://i.ytimg.com/vi/${this.clip.audio.id}/maxresdefault.jpg`;
    }

    // The press on the cover or on our play button: the cover gives its place to YouTube's player, which plays at once.
    async startPlayer() {
        const box = byId('player-box');
        if (!box || this.player || this.starting) return;
        const { audio, title } = this.clip;
        const id = this.openId;
        this.starting = true;
        box.innerHTML = '<div class="player-frame" id="player-frame"></div>';
        const frame = byId('player-frame');
        try {
            const YT = await loadYouTube();
            if (this.openId !== id || !frame.isConnected) return;
            const playerVars = { autoplay: 1, controls: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: window.location.origin };
            if (audio.start !== undefined) playerVars.start = audio.start;
            if (audio.end !== undefined) playerVars.end = audio.end;
            this.player = new YT.Player(frame, {
                host: 'https://www.youtube-nocookie.com',
                videoId: audio.id,
                width: '100%',
                height: '100%',
                playerVars,
                events: {
                    onReady: event => {
                        this.playerReady(title);
                        event.target.playVideo();
                    },
                    onStateChange: event => this.playerState(event.data),
                },
            });
        } catch {
            // Without the API: YouTube's own player with its own buttons, and ours step aside.
            if (!frame.isConnected) return;
            const url = embedUrl(audio);
            frame.outerHTML = `<iframe src="${url}${url.includes('?') ? '&' : '?'}autoplay=1" width="640" height="360" title="${escapeHtml(`Ηχογράφηση: ${title}`)}"
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
            byId('player-bar')?.classList.add('is-plain');
        } finally {
            this.starting = false;
        }
    }

    // When the song has played to its end, YouTube's player goes and the cover comes back.
    endPlayer() {
        this.unmountPlayer();
        const box = byId('player-box');
        if (!box) return;
        box.innerHTML = this.coverHtml(this.clip.audio);
        this.wireCover();
        byId('player-seek').disabled = true;
        this.clip.range = clipRange(this.clip.audio, 0);
        const play = byId('player-play');
        play.setAttribute('aria-pressed', 'false');
        play.setAttribute('aria-label', 'Αναπαραγωγή στο YouTube');
        play.title = 'Αναπαραγωγή στο YouTube';
        this.showClock(this.clip.range.start);
    }

    playerReady(title) {
        if (!this.player) return;
        this.player.getIframe().title = `Ηχογράφηση: ${title}`;
        this.clip.range = clipRange(this.clip.audio, this.player.getDuration());
        byId('player-play').disabled = false;
        byId('player-seek').disabled = false;
        this.updateClock();
    }

    playerState(state) {
        const play = byId('player-play');
        if (!play || !this.player) return;
        if (state === YT_ENDED) {
            this.endPlayer();
            return;
        }
        const playing = state === YT_PLAYING || state === YT_BUFFERING;
        const label = playing ? 'Παύση του βίντεο στο YouTube' : 'Αναπαραγωγή στο YouTube';
        play.setAttribute('aria-pressed', String(playing));
        play.setAttribute('aria-label', label);
        play.title = label;
        if (!(this.clip.range.end > this.clip.range.start)) this.clip.range = clipRange(this.clip.audio, this.player.getDuration());
        window.clearInterval(this.clockTimer);
        if (playing) this.clockTimer = window.setInterval(() => this.updateClock(), 250);
        this.updateClock();
    }

    updateClock() {
        if (!this.player || this.seeking) return;
        this.showClock(this.player.getCurrentTime?.() ?? this.clip.range.start);
    }

    showClock(current) {
        const seek = byId('player-seek');
        if (!seek) return;
        const { range } = this.clip;
        const fraction = clipFraction(current, range);
        const elapsed = formatTime(Math.min(current, range.end) - range.start);
        const total = formatTime(range.end - range.start);
        seek.value = String(Math.round(fraction * 1000));
        seek.style.setProperty('--p', `${(fraction * 100).toFixed(2)}%`);
        seek.setAttribute('aria-valuetext', `${elapsed} από ${total}`);
        byId('player-elapsed').textContent = elapsed;
        byId('player-total').textContent = total;
    }

    seekTarget(seek) {
        const { range } = this.clip;
        return range.start + (Number(seek.value) / 1000) * (range.end - range.start);
    }

    previewSeek(seek) {
        if (!this.player) return;
        this.seeking = true;
        this.showClock(this.seekTarget(seek));
    }

    commitSeek(seek) {
        if (!this.player) return;
        this.player.seekTo(this.seekTarget(seek), true);
        this.seeking = false;
    }

    togglePlay() {
        if (!this.player) {
            this.startPlayer();
            return;
        }
        const state = this.player.getPlayerState();
        if (state === YT_PLAYING || state === YT_BUFFERING) {
            this.player.pauseVideo();
            return;
        }
        this.player.playVideo();
    }

    toggleSize() {
        this.largePlayer = !this.largePlayer;
        try {
            window.localStorage.setItem(PLAYER_SIZE_KEY, this.largePlayer ? 'large' : 'small');
        } catch {
            // The size then lasts for this visit only.
        }
        byId('folio-body').querySelector('.folio-grid')?.classList.toggle('is-large', this.largePlayer);
        this.sharpenCover();
        const button = byId('player-size');
        if (!button) return;
        const label = this.largePlayer ? 'Μικρό βίντεο' : 'Μεγάλο βίντεο';
        button.setAttribute('aria-pressed', String(this.largePlayer));
        button.setAttribute('aria-label', label);
        button.title = label;
    }

    unmountPlayer() {
        window.clearInterval(this.clockTimer);
        this.seeking = false;
        try {
            this.player?.destroy();
        } catch {
            // The player went with its page.
        }
        this.player = null;
        this.starting = false;
    }

    // The page and its margin: on the page the song itself (verses, description); in the margin everything about it
    // (the recording, the comments, where it comes from and how to cite it, and the copyright line), so that the
    // margin under the player is never left empty. On phones the two become one column.
    renderSong(song) {
        this.setBusy(false);
        this.renderHead(song);
        const part = (key, title, body, quiet = false) => (body ? `
            <section class="part part-${key}" aria-labelledby="part-${key}">
                <h3 class="part-title${quiet ? ' sr-only' : ''}" id="part-${key}">${title}</h3>
                ${body}
            </section>` : '');
        const lines = value => (value || '').split(/\r?\n/).filter(line => line.trim())
            .map(line => `<span class="about-line">${sourcesToHtml(line)}</span>`).join('');
        const verses = stanzasToHtml(song.stichoe);
        const story = paragraphsToHtml(song.perigraphe);
        const notes = paragraphsToHtml(song.scholia);
        const facts = [
            ['Πηγή', lines(song.pege)],
            ['Βιβλιογραφία', lines(song.bibliographia)],
            ['Καταγραφή', song.katagraphe ? escapeHtml(song.katagraphe) : ''],
            ['Τραγούδι', song.tragoudi ? escapeHtml(song.tragoudi) : ''],
            ['Γλώσσα', song.glossa ? escapeHtml(song.glossa) : ''],
        ].filter(([, value]) => value);
        const [copyright, rights] = splitNotice(song.notice);
        // The copy icon follows the citation's last word and never wraps to a line of its own.
        const [citeHead, citeTail] = splitTail(song.citation ?? '');
        const main = part('verses', 'Στίχοι', verses && `<div class="verses">${verses}</div>`, true)
            + part('story', 'Περιγραφή', story && `<div class="prose">${story}</div>`);
        const audio = parseAudio(song.pege_echou);
        byId('folio-body').innerHTML = `
            <div class="folio-grid${main ? '' : ' is-margin-only'}${this.largePlayer ? ' is-large' : ''}">
                ${part('recording', 'Ηχογράφηση', this.recordingHtml(song, audio), true)}
                ${main ? `<div class="folio-main">${main}</div>` : ''}
                <div class="folio-margin">
                    ${part('notes', 'Σχόλια', notes && `<div class="notes">${notes}</div>`)}
                    <section class="part part-about" aria-labelledby="part-cite">
                        ${facts.length ? `<dl class="about-list">${facts.map(([label, value]) => `
                            <div class="about-row"><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>` : ''}
                        <h3 class="part-title" id="part-cite">Παραπομπή</h3>
                        <p class="citation">${escapeHtml(citeHead)}<span class="cite-end">${escapeHtml(citeTail)}<button class="copy-button" type="button" id="copy-citation" aria-label="Αντιγραφή της παραπομπής" title="Αντιγραφή της παραπομπής"><svg class="icon-copy" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="9" y="9" width="11" height="11" rx="1.5"></rect><path d="M15 5.5V4.5A1.5 1.5 0 0 0 13.5 3h-9A1.5 1.5 0 0 0 3 4.5v9A1.5 1.5 0 0 0 4.5 15h1"></path></svg><svg class="icon-done" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg></button></span></p>
                        <p class="copy-status sr-only" role="status"></p>
                    </section>
                    <p class="folio-legal">
                        <span>${escapeHtml(copyright)}</span>
                        ${rights ? `<span class="info info-above">
                            <button class="info-button" type="button" aria-expanded="false" aria-controls="folio-rights" aria-label="Δικαιώματα"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9"></circle><path d="M12 11v5.5M12 7.6v.1"></path></svg></button>
                            <span class="info-panel" id="folio-rights"><span class="info-text">${escapeHtml(rights)}</span></span>
                        </span>` : ''}
                    </p>
                </div>
            </div>`;
        byId('folio-body').querySelectorAll('.song-stanza').forEach((stanza, index) => stanza.style.setProperty('--i', String(Math.min(index, 12))));
        byId('copy-citation').addEventListener('click', () => this.copyCitation(song.citation));
        if (audio?.kind === 'youtube') this.mountPlayer(audio, song.titlos);
    }

    // The copy icon turns into a tick for a moment; a failure is written under the citation.
    async copyCitation(text) {
        const button = byId('copy-citation');
        const status = document.querySelector('#folio-body .copy-status');
        if (!button || !status) return;
        let copied = true;
        try {
            await navigator.clipboard.writeText(text);
        } catch {
            copied = false;
        }
        button.classList.toggle('is-done', copied);
        status.classList.toggle('sr-only', copied);
        status.textContent = copied
            ? 'Η παραπομπή αντιγράφηκε.'
            : 'Η αντιγραφή δεν έγινε. Επιλέξτε το κείμενο και αντιγράψτε το.';
        window.clearTimeout(this.copyTimer);
        this.copyTimer = window.setTimeout(() => {
            button.classList.remove('is-done');
            status.textContent = '';
        }, copied ? 2000 : 6000);
    }

    // ----- Page controls -----

    showError(message) {
        byId('banner-text').textContent = message;
        byId('banner').hidden = false;
    }

    initEvents() {
        const search = byId('search');
        search.addEventListener('input', () => {
            this.query = search.value.trim();
            this.update();
            this.keepPlacesInView();
        });
        search.addEventListener('focus', () => {
            if (narrow.matches) this.setSheet(true);
        });

        for (const button of document.querySelectorAll('.facet')) {
            button.addEventListener('click', () => {
                this.openFacet = this.openFacet === button.dataset.field ? null : button.dataset.field;
                this.update();
            });
        }
        byId('facet-panel').addEventListener('change', event => {
            const input = event.target;
            if (!(input instanceof HTMLInputElement) || !this.openFacet) return;
            const values = this.filters[this.openFacet];
            if (input.checked) values.add(input.value);
            else values.delete(input.value);
            this.update();
            this.keepPlacesInView();
        });
        byId('facet-panel').addEventListener('keydown', event => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            const field = this.openFacet;
            this.openFacet = null;
            this.update();
            document.querySelector(`.facet[data-field="${field}"]`)?.focus();
        });

        byId('sheet').addEventListener('click', event => {
            const target = event.target instanceof Element ? event.target : null;
            const remove = target?.closest('.chosen-value');
            if (remove) {
                this.filters[remove.dataset.field]?.delete(remove.dataset.value);
                this.update();
                this.keepPlacesInView();
                (document.querySelector('.chosen-value') ?? search).focus();
                return;
            }
            if (target?.closest('[data-clear]')) {
                this.clearFilters();
                search.focus();
                return;
            }
            if (target?.closest('[data-more]')) {
                this.showMore();
                return;
            }
            const entry = target?.closest('.song-entry');
            if (entry && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && event.button === 0) {
                event.preventDefault();
                this.openSong(entry.dataset.id, { push: true });
            }
        });

        const index = byId('index');
        const lightFrom = (event, on) => {
            const code = event.target instanceof Element ? event.target.closest('[data-place]')?.dataset.place : null;
            if (code) this.light(code, on);
        };
        index.addEventListener('mouseover', event => lightFrom(event, true));
        index.addEventListener('mouseout', event => lightFrom(event, false));
        index.addEventListener('focusin', event => lightFrom(event, true));
        index.addEventListener('focusout', event => lightFrom(event, false));

        this.initSheetDrag();
        byId('sheet').addEventListener('focusin', event => {
            if (narrow.matches && !this.sheetOpen && event.target instanceof Element && event.target.closest('#index, .facets, .chosen')) {
                this.setSheet(true);
            }
        });
        document.querySelector('.skip-link').addEventListener('click', () => {
            if (narrow.matches) this.setSheet(true);
        });
        narrow.addEventListener('change', () => {
            this.setSheet(false);
            this.measurePeek();
            this.map.invalidateSize();
        });
        window.addEventListener('resize', () => this.measurePeek());

        const dialog = this.dialog;
        byId('folio-close').addEventListener('click', () => this.closeSong());
        byId('folio-prev').addEventListener('click', event => this.step(event.currentTarget));
        byId('folio-next').addEventListener('click', event => this.step(event.currentTarget));
        dialog.addEventListener('click', event => {
            if (event.target === dialog) this.closeSong();
        });
        dialog.addEventListener('close', () => this.onClosed());
        dialog.addEventListener('keydown', event => {
            if (event.target instanceof HTMLInputElement || event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === 'ArrowLeft') this.step(byId('folio-prev'));
            if (event.key === 'ArrowRight') this.step(byId('folio-next'));
        });

        byId('banner-close').addEventListener('click', () => {
            byId('banner').hidden = true;
        });
        window.addEventListener('hashchange', () => {
            const id = window.location.hash.slice(1);
            if (SONG_ID.test(id)) {
                if (id !== this.openId) this.openSong(id);
            } else if (dialog.open) {
                this.pushed = false;
                this.closeSong();
            }
        });
    }
}

new SongsApp().init();
