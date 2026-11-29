// Ταξίδι στην παράδοση: the map of the songs, filters, search, statistics, and one song at a time.
import { ChunkedSource } from './lib/chunks.js';
import {
    addLayerOrDiscard,
    escapeHtml,
    filterSongs,
    hostOf,
    matchFilters,
    messageFor,
    paragraphsToHtml,
    parseAudio,
    setLayerVisibility,
    sourcesToHtml,
    stanzasToHtml,
    uniqueValues,
} from './lib/util.js';

const PIN_ICON = '<svg class="lagoon-locality-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
    + '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>';

const SONG_CATEGORY = { key: 'song', label: 'Στον χάρτη', color: '#9a3412', border: '#fed7aa' };
const NO_PLACE = 'none';

// Filter and statistics variables of the shared atlas panels, on the song records (each hidden <select> holds the
// chosen values of one variable, as the panels of the other webgis do).
const FIELD_DEFS = [
    { key: 'kategoria', dataField: 'kategoria', inputId: 'kategoria-filter', label: 'Κατηγορία', group: 'Τραγούδι' },
    { key: 'rythmos', dataField: 'rythmos', inputId: 'rythmos-filter', label: 'Ρυθμός', group: 'Τραγούδι' },
    { key: 'choros', dataField: 'choros', inputId: 'choros-filter', label: 'Χορός', group: 'Τραγούδι' },
    { key: 'place', dataField: 'place_key', inputId: 'place-filter', label: 'Τόπος', group: 'Τόπος' },
    { key: 'ypoperioche', dataField: 'ypoperioche', inputId: 'ypoperioche-filter', label: 'Υποπεριοχή', group: 'Τόπος' },
    { key: 'perioche', dataField: 'perioche', inputId: 'perioche-filter', label: 'Περιοχή', group: 'Τόπος' },
];

// Region outlines in the greys of the shared look, so that the songs are the only colour on the map.
const REGION_LAYERS = [
    { source: 'regions', label: 'Περιοχές', color: '#1f1f1f', width: 1.4, opacity: 0.7, dash: null, visible: true },
    { source: 'subregions', label: 'Υποπεριοχές', color: '#4a4a4a', width: 0.9, opacity: 0.6, dash: [3, 2], visible: true },
    { source: 'subareas', label: 'Επί μέρους υποπεριοχές', color: '#6b6b6b', width: 0.8, opacity: 0.6, dash: [1, 2], visible: false },
];

// Greek text of the shared filter and statistics panels.
const PANEL_TEXT = {
    filterBy: 'φίλτρο κατά',
    resetAll: 'Καθαρισμός',
    searchValues: 'Αναζήτηση:',
    noMatches: 'Καμία τιμή.',
    loadingData: 'Φόρτωση…',
    clear: 'Αφαίρεση',
    clearAll: 'Αφαίρεση όλων',
    close: 'Κλείσιμο',
    chooseFilter: 'Επιλέξτε πεδίο για φίλτρο',
    chooseStatistic: 'Επιλέξτε πεδίο για στατιστικά',
    searchVariables: 'Αναζήτηση πεδίων…',
    noMatchingVariables: 'Κανένα πεδίο',
    variables: 'Πεδία',
    sortBy: 'Ταξινόμηση',
    sortValues: 'Ταξινόμηση τιμών',
    sortCountDesc: 'Περισσότερα τραγούδια πρώτα',
    sortCountAsc: 'Λιγότερα τραγούδια πρώτα',
    sortNameAsc: 'Αλφαβητικά Α–Ω',
    sortNameDesc: 'Αλφαβητικά Ω–Α',
    activeFilter: 'Ενεργό φίλτρο:',
    statisticsHint: 'Τα στατιστικά ακολουθούν τα φίλτρα. Επιλέξτε μια μπάρα για να δείτε τα τραγούδια της.',
    variable: 'Πεδίο:',
    figure: 'Εικ.',
    summaryStatistics: 'Σύνοψη',
    statisticsGuide: 'Τι σημαίνουν τα στατιστικά;',
    whatTheseMean: 'Τι σημαίνουν;',
    statisticsGuideText: 'Τα στατιστικά μετρούν τα τραγούδια που μένουν μετά τα φίλτρα. Όσα δεν έχουν τιμή για το πεδίο δεν μπαίνουν στο διάγραμμα.',
    count: 'Πλήθος',
    frequencyOf: 'Συχνότητα ανά',
    distributionOf: 'Κατανομή ανά',
    otherCategory: 'Άλλα',
    emptyStatistics: 'Κανένα τραγούδι με αυτά τα φίλτρα.',
    visibleRecords: 'Τραγούδια με τα φίλτρα',
    visibleRecordsDefinition: 'Όλα τα τραγούδια που μένουν μετά τα φίλτρα.',
    recordsInSelection: 'Τραγούδια της επιλογής',
    selectionCount: '{count} τραγούδια',
    statisticsCoverage: '{valid} από {total} τραγούδια έχουν τιμή ({percent}).',
    statisticsMissingNote: 'Τα τραγούδια χωρίς τιμή δεν μπαίνουν στο διάγραμμα.',
    sampleSizeDefinition: 'Τραγούδια με τιμή για το επιλεγμένο πεδίο.',
    uniqueValues: 'Διαφορετικές τιμές',
    uniqueValuesDefinition: 'Πλήθος διαφορετικών τιμών.',
    mode: 'Συχνότερη τιμή',
    modeDefinition: 'Η συχνότερη τιμή, με το πλήθος και το ποσοστό της.',
    categoricalType: 'κατηγορίες',
    numericType: 'αριθμοί',
    noVariableDefinition: 'Όπως στο Excel της συλλογής.',
    glossaryVariables: 'Τα πεδία',
    glossaryVariable: 'Πεδίο',
    glossaryType: 'Τύπος',
    glossaryPanelTerms: 'Πώς διαβάζεται το πάνελ',
    glossaryTerm: 'Όρος',
    glossaryMeaning: 'Σημασία',
    loadingStatistics: 'Φόρτωση…',
    statisticsLoadError: 'Τα στοιχεία δεν φόρτωσαν.',
    retry: 'Δοκιμάστε ξανά',
};

// Greek text of the shared map legend.
const LEGEND_TEXT = {
    displaySettings: 'Χρώματα του χάρτη',
    displayTitle: 'Χρώματα του χάρτη',
    colourBy: 'Χρώμα κατά',
    defaultScheme: 'Ένα χρώμα για όλα',
    defaultNote: 'Όλα τα τραγούδια με το ίδιο χρώμα.',
    categoricalNote: 'Κάθε τιμή έχει δικό της χρώμα· οι πιο σπάνιες ενώνονται.',
    records: 'Τραγούδια',
    recordsSubtitle: 'τραγούδια',
    apply: 'Εφαρμογή',
    cancel: 'Άκυρο',
    closeDisplay: 'Κλείσιμο',
    classes: 'Κλάσεις',
    class: 'Κλάση',
    colour: 'Χρώμα',
    colourFor: 'Χρώμα για',
    classTable: 'Χρώματα και πλήθη',
    hideClass: 'Απόκρυψη στον χάρτη',
    showClass: 'Εμφάνιση στον χάρτη',
    noClasses: 'Δεν υπάρχουν κλάσεις.',
    variables: 'Πεδία',
    grouping: 'Ομαδοποίηση',
    boundaries: 'Όρια κλάσεων',
    classSpan: 'Εύρος κλάσης',
    checkSettings: 'Ελέγξτε τις ρυθμίσεις.',
};
const SONG_ID = /^[A-Za-z0-9_-]{12}$/;
const TURNSTILE_WAIT_MS = 15000;

class HttpError extends Error {
    constructor(status) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

const statusOf = error => (error instanceof HttpError ? error.status : 0);

async function getJson(url) {
    const response = await fetch(url, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!response.ok) throw new HttpError(response.status);
    return response.json();
}

class SongsMapApp {
    constructor() {
        this.songs = [];
        this.records = [];
        this.visible = [];
        this.atlas = null;
        this.mapLegend = null;
        this.placesByCode = new Map();
        this.config = null;
        this.details = new Map();
        this.sessionReady = false;
        this.sessionRequest = null;
        this.widgetId = undefined;
        this.pendingToken = null;
        this.openId = null;
    }

    async init() {
        this.initMap();
        this.initEvents();
        try {
            const [config, data] = await Promise.all([getJson('/api/config'), getJson('/api/songs')]);
            this.config = config;
            this.songs = data.songs;
            this.placesByCode = new Map(data.places.map(place => [place.code, place]));
            this.records = data.songs.map(song => this.recordOf(song));
            this.visible = this.records.slice();
            this.initAtlas();
            this.applyFilters({ fit: true });
            const id = window.location.hash.slice(1);
            if (SONG_ID.test(id)) this.openSong(id);
        } catch (error) {
            this.showError(messageFor(statusOf(error)));
        } finally {
            document.getElementById('loading')?.classList.add('hidden');
        }
    }

    // ----- Map -----

    initMap() {
        this.map = L.map('map', {
            maxZoom: 19,
            zoomSnap: 0.25,
            zoomDelta: 0.5,
            wheelPxPerZoomLevel: 80,
        }).setView([40.64, 22.94], 9);
        const basemaps = window.NkuaWebGISMap.createBasemaps();
        const defaultName = window.NkuaWebGISMap.addDefault(this.map, basemaps);
        window.NkuaWebGISMap.addBasemapPicker(this.map, basemaps, { defaultName, label: 'Υπόβαθρο' });
        window.NkuaWebGISMap.addNorthArrow(this.map, { label: 'Β', title: 'Βορράς' });
        this.addRegionOutlines();
        this.cluster = L.markerClusterGroup({
            spiderfyOnMaxZoom: true,
            showCoverageOnHover: false,
            zoomToBoundsOnClick: true,
            maxClusterRadius: 60,
            iconCreateFunction: cluster => window.NkuaWebGISMap.createCategoryClusterIcon(cluster, this.legendCategories()),
        });
        this.map.addLayer(this.cluster);
        // The shared legend: song count, colours by any variable, coordinates and scale.
        this.mapLegend = window.NkuaWebGISDisplay?.create(this.map, {
            storageKey: 'taxidi-display-v1',
            locale: 'el',
            text: LEGEND_TEXT,
            title: 'Τραγούδια',
            subtitle: '',
            defaultLabel: 'Στον χάρτη',
            ariaLabel: 'Υπόμνημα του χάρτη',
            categories: [SONG_CATEGORY],
            classify: () => SONG_CATEGORY,
            onChange: () => this.renderMarkers(),
        }) ?? null;
        // The shared coordinate readout labels its values in English.
        const [latLabel, lngLabel] = document.querySelectorAll('.coord-label');
        if (latLabel) latLabel.textContent = 'Πλάτος';
        if (lngLabel) lngLabel.textContent = 'Μήκος';
    }

    legendCategories() {
        return this.mapLegend ? this.mapLegend.categories() : [SONG_CATEGORY];
    }

    // The region polygons as PMTiles, drawn by MapLibre above the basemap and below the markers.
    addRegionOutlines() {
        if (!window.maplibregl || !window.pmtiles || typeof L.maplibreGL !== 'function') return;
        const protocol = new pmtiles.Protocol();
        maplibregl.addProtocol('pmtiles', protocol.tile);
        const style = { version: 8, sources: {}, layers: [] };
        for (const layer of REGION_LAYERS) {
            const visibility = layer.visible ? 'visible' : 'none';
            const archive = new pmtiles.PMTiles(new ChunkedSource(`/data/${layer.source}/`, `taxidi-${layer.source}`));
            protocol.add(archive);
            style.sources[layer.source] = { type: 'vector', url: `pmtiles://taxidi-${layer.source}` };
            const paint = { 'line-color': layer.color, 'line-width': layer.width, 'line-opacity': layer.opacity };
            if (layer.dash) paint['line-dasharray'] = layer.dash;
            style.layers.push({
                id: `${layer.source}-line`, type: 'line', source: layer.source, 'source-layer': layer.source,
                layout: { visibility, 'line-join': 'round' }, paint,
            });
        }
        const pane = this.map.createPane('regions');
        pane.style.zIndex = '350';
        pane.style.pointerEvents = 'none';
        const outlines = L.maplibreGL({ style, pane: 'regions', interactive: false, attribution: '' });
        if (!addLayerOrDiscard(this.map, outlines)) return; // no WebGL: the map works without the outlines
        const overlays = {};
        for (const layer of REGION_LAYERS) {
            const toggle = L.layerGroup();
            toggle.on('add', () => this.setRegionVisibility(outlines, layer.source, true));
            toggle.on('remove', () => this.setRegionVisibility(outlines, layer.source, false));
            if (layer.visible) toggle.addTo(this.map);
            overlays[escapeHtml(layer.label)] = toggle;
        }
        L.control.layers(null, overlays, { collapsed: true, position: 'topright' }).addTo(this.map);
    }

    setRegionVisibility(outlines, source, visible) {
        const gl = typeof outlines.getMaplibreMap === 'function' ? outlines.getMaplibreMap() : null;
        if (gl) setLayerVisibility(gl, [`${source}-line`], visible);
    }

    placeOf(song) {
        return song.place_code ? this.placesByCode.get(song.place_code) ?? null : null;
    }

    renderMarkers({ fit = false } = {}) {
        this.cluster.clearLayers();
        const markers = [];
        const shown = this.mapLegend ? this.mapLegend.visible(this.visible) : this.visible;
        for (const song of shown) {
            const place = this.placeOf(song);
            if (!place) continue;
            const category = this.mapLegend ? this.mapLegend.classify(song) : SONG_CATEGORY;
            const marker = L.marker([place.lat, place.lon], {
                icon: window.NkuaWebGISMap.createCategoryMarkerIcon(category),
                title: song.titlos,
                alt: song.titlos,
            });
            marker._mapCategory = category.key;
            marker.bindTooltip(this.tooltipHtml(song, place), {
                direction: 'top',
                offset: [0, -10],
                opacity: 1,
                className: 'custom-tooltip',
            });
            marker.on('click', () => this.openSong(song.id));
            markers.push(marker);
        }
        this.cluster.addLayers(markers);
        const bounds = this.cluster.getBounds();
        if (fit && bounds.isValid()) this.map.fitBounds(bounds.pad(0.3), { maxZoom: 12 });
        this.mapLegend?.update(this.visible.filter(song => this.placeOf(song)));
    }

    tooltipHtml(song, place) {
        const stats = [['Κατηγορία', song.kategoria], ['Ρυθμός', song.rythmos], ['Χορός', song.choros]]
            .filter(([, value]) => value)
            .map(([label, value]) => `
                <div class="lagoon-hover-stat">
                    <span class="lagoon-hover-stat-label">${label}</span>
                    <span class="lagoon-hover-stat-value">${escapeHtml(value)}</span>
                </div>`).join('');
        return `
            <div class="lagoon-hover-card is-text-only">
                <div class="lagoon-hover-body">
                    <div class="lagoon-hover-name"><span class="lagoon-hover-name-en">${escapeHtml(song.titlos)}</span></div>
                    <div class="lagoon-hover-locality">
                        <span class="lagoon-hover-loc-main">${escapeHtml(place.topos)}</span>
                        ${place.ypoperioche ? `<span class="lagoon-hover-loc-dot" aria-hidden="true">·</span><span class="lagoon-hover-loc-island">${escapeHtml(place.ypoperioche)}</span>` : ''}
                    </div>
                    ${stats ? `<div class="lagoon-hover-stats">${stats}</div>` : ''}
                </div>
            </div>`;
    }

    // ----- Filters, search, statistics -----

    // A song with the place fields the panels filter and count on; songs without place get the value «Χωρίς τόπο».
    recordOf(song) {
        const place = this.placeOf(song);
        return {
            ...song,
            place_key: place ? place.code : NO_PLACE,
            topos: place ? place.topos : null,
            ypoperioche: place ? place.ypoperioche : null,
            perioche: place ? place.perioche : null,
        };
    }

    atlasFields() {
        const placeNames = { [NO_PLACE]: 'Χωρίς τόπο' };
        for (const place of this.placesByCode.values()) placeNames[place.code] = place.topos;
        return FIELD_DEFS.map(field => (field.key === 'place' ? { ...field, valueLabels: placeNames } : { ...field }));
    }

    // The filter and statistics panels shared by the team's webgis (NkuaWebGISUI), as on the other sites.
    initAtlas() {
        const ui = window.NkuaWebGISUI;
        if (!ui?.createAtlasInterface) return;
        const fields = this.atlasFields();
        this.atlas = ui.createAtlasInterface({
            locale: 'el',
            text: PANEL_TEXT,
            enableAdvancedQuery: false,
            getRecords: () => this.visible,
            getOptions: field => uniqueValues(this.records, field.dataField),
            onApply: () => this.applyFilters(),
            filterFields: fields,
            statisticsFields: fields.map(field => ({ ...field, type: 'categorical', maxItems: 12 })),
            statisticsRecordLabel: record => record.titlos,
            statisticsRecordMeta: record => [record.topos || 'Χωρίς τόπο', record.kategoria].filter(Boolean).join(' · '),
            onStatisticsRecordSelect: record => this.openRecord(record),
        });
        this.mapLegend?.attach(this.atlas);
    }

    activeFilters() {
        const ui = window.NkuaWebGISUI;
        return FIELD_DEFS.map(field => [
            field.dataField,
            ui ? ui.parseFilterValue(ui.readFilterInput(document.getElementById(field.inputId))) : [],
        ]);
    }

    applyFilters({ fit = false } = {}) {
        const active = this.activeFilters();
        this.visible = matchFilters(this.records, active);
        this.renderMarkers({ fit });
        this.atlas?.setRecords(this.visible);
        this.renderSearch();
        const count = active.reduce((sum, [, values]) => sum + values.length, 0);
        document.getElementById('mobile-filters-toggle').textContent = count ? `Φίλτρα (${count})` : 'Φίλτρα';
    }

    clearFilters() {
        for (const field of FIELD_DEFS) window.NkuaWebGISUI?.writeFilterInput(document.getElementById(field.inputId), '');
        this.applyFilters({ fit: true });
        this.atlas?.filterPanel.render();
    }

    openRecord(record) {
        const place = this.placeOf(record);
        if (place) this.map.setView([place.lat, place.lon], Math.max(this.map.getZoom(), 12));
        this.openSong(record.id);
    }

    resultButton(song) {
        const place = this.placeOf(song);
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'search-result search-result-item';
        const name = document.createElement('strong');
        name.className = 'search-result-name';
        name.textContent = song.titlos;
        const meta = document.createElement('span');
        meta.className = 'search-result-meta';
        meta.textContent = [place ? place.topos : 'Χωρίς τόπο', song.kategoria].filter(Boolean).join(' · ');
        button.append(name, meta);
        button.addEventListener('click', () => this.openRecord(song));
        return button;
    }

    // Without a query the search tab lists the songs that have no place on the map.
    renderSearch() {
        const query = document.getElementById('global-search-input').value.trim();
        const results = document.getElementById('global-search-results');
        if (!query) {
            const withoutPlace = this.visible.filter(song => !this.placeOf(song));
            results.classList.toggle('hidden', withoutPlace.length === 0);
            const title = document.createElement('h2');
            title.className = 'no-place-title';
            title.textContent = 'Χωρίς τόπο';
            results.replaceChildren(...(withoutPlace.length ? [title, ...withoutPlace.map(song => this.resultButton(song))] : []));
            return;
        }
        results.classList.remove('hidden');
        const matches = filterSongs(this.visible, this.placesByCode, {}, query);
        if (!matches.length) {
            const empty = document.createElement('p');
            empty.className = 'search-no-results';
            empty.textContent = 'Δεν βρέθηκαν τραγούδια.';
            results.replaceChildren(empty);
            return;
        }
        results.replaceChildren(...matches.slice(0, 50).map(song => this.resultButton(song)));
    }

    // ----- One song at a time, after Turnstile -----

    whenTurnstileReady() {
        if (window.turnstile) return Promise.resolve();
        const script = document.getElementById('turnstile-script');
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

    settleToken(token) {
        const pending = this.pendingToken;
        this.pendingToken = null;
        if (!pending) return;
        if (token) pending.resolve(token);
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
                        callback: token => this.settleToken(token),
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
        const token = await this.turnstileToken();
        const response = await fetch('/api/session', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token }),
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

    async openSong(id) {
        const modal = document.getElementById('song-modal');
        if (!modal.classList.contains('active')) this.returnFocus = document.activeElement;
        this.openId = id;
        if (window.location.hash !== `#${id}`) window.history.replaceState(null, '', `#${id}`);
        const summary = this.songs.find(song => song.id === id);
        this.renderHeader({
            titlos: summary ? summary.titlos : 'Τραγούδι',
            place: summary ? this.placeOf(summary) : null,
            showLocality: Boolean(summary),
        });
        this.renderLoading();
        modal.classList.add('active');
        document.body.classList.add('modal-open');
        modal.querySelector('.modal-content').focus({ preventScroll: true });
        try {
            const song = this.details.get(id) ?? await this.fetchSong(id);
            this.details.set(id, song);
            if (this.openId === id) this.renderSong(song);
        } catch (error) {
            if (this.openId === id) this.renderError(messageFor(statusOf(error)), id, statusOf(error) !== 404);
        }
    }

    closeSong() {
        this.openId = null;
        document.getElementById('song-modal').classList.remove('active');
        document.body.classList.remove('modal-open');
        document.getElementById('song-details').replaceChildren(); // stops the player
        if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
        if (this.returnFocus instanceof HTMLElement && this.returnFocus.isConnected) this.returnFocus.focus();
        this.returnFocus = null;
    }

    // Title, then the village with its subregion and region, then the village's other names.
    renderHeader({ titlos, alternative = null, place = null, topos = null, showLocality = true }) {
        const parts = place ? [place.topos, place.nesos, place.ypoperioche, place.perioche] : [topos || 'Χωρίς τόπο'];
        const locality = parts.filter(Boolean).map((part, index) => `
            ${index ? '<span class="lagoon-locality-dot" aria-hidden="true">·</span>' : ''}
            <span class="${index === 0 ? 'lagoon-locality-main' : 'lagoon-locality-island'}">${escapeHtml(part)}</span>`).join('');
        document.getElementById('song-modal-titleblock').innerHTML = `
            <h2 class="lagoon-name song-title" id="song-modal-title"><span class="lagoon-name-en">${escapeHtml(titlos)}</span></h2>
            ${alternative ? `<p class="song-alt-title">${escapeHtml(alternative)}</p>` : ''}
            ${showLocality ? `<p class="lagoon-locality song-locality">${PIN_ICON}${locality}</p>` : ''}`;
    }

    setBusy(busy) {
        document.getElementById('song-details').setAttribute('aria-busy', String(busy));
    }

    renderLoading() {
        this.setBusy(true);
        document.getElementById('song-details').innerHTML = `
            <div class="song-loading" role="status">
                <span class="spinner-small" aria-hidden="true"></span>
                <span>Φόρτωση του τραγουδιού…</span>
            </div>`;
    }

    renderError(message, id, canRetry) {
        this.setBusy(false);
        const details = document.getElementById('song-details');
        details.innerHTML = `
            <div class="song-error" role="alert">
                <p>${escapeHtml(message)}</p>
                ${canRetry ? '<button class="song-button song-retry" type="button">Δοκιμάστε ξανά</button>' : ''}
            </div>`;
        details.querySelector('.song-retry')?.addEventListener('click', () => this.openSong(id));
    }

    // The attributes in the journal rows of the team's other webgis, one row per field that has a value.
    detailsHtml(song) {
        const place = song.place;
        const rows = [
            ['Κατηγορία', song.kategoria],
            ['Δεύτερη κατηγορία', song.kategoria_deutere],
            ['Τρίτη κατηγορία', song.kategoria_trite],
            ['Ρυθμός', song.rythmos],
            ['Χορός', song.choros],
            ['Τόπος', place ? place.topos : song.topos || 'Χωρίς τόπο'],
            ['Παλαιά ονομασία', place?.palaia_onomasia],
            ['Τοπική ονομασία', place?.topike_onomasia],
            ['Σημερινή ονομασία', place?.semerine_onomasia],
            ['Νησί', place ? place.nesos : song.nesos],
            ['Υποπεριοχή', place ? place.ypoperioche : song.ypoperioche],
            ['Περιοχή', place ? place.perioche : song.perioche],
            ['Καταγραφή', song.katagraphe],
            ['Τραγούδι', song.tragoudi],
            ['Γλώσσα', song.glossa],
        ].filter(([, value]) => value);
        return `<div class="lagoon-modal-details-grid">${rows.map(([label, value]) => `
            <div class="detail-item">
                <div class="detail-label">${label}</div>
                <div class="detail-value">${escapeHtml(value)}</div>
            </div>`).join('')}</div>`;
    }

    audioHtml(song) {
        const audio = parseAudio(song.pege_echou);
        if (!audio) return song.pege_echou ? `<p class="song-audio-link">${sourcesToHtml(song.pege_echou)}</p>` : '';
        if (audio.kind === 'link') {
            const url = escapeHtml(audio.url);
            return `<p class="song-audio-link">Η ηχογράφηση βρίσκεται στο
                <a class="song-link" href="${url}" title="${url}" target="_blank" rel="noopener noreferrer">${escapeHtml(hostOf(audio.url))}</a></p>`;
        }
        const params = new URLSearchParams();
        if (audio.start !== undefined) params.set('start', String(audio.start));
        if (audio.end !== undefined) params.set('end', String(audio.end));
        const query = params.size ? `?${params}` : '';
        return `
            <div class="song-player">
                <iframe src="https://www.youtube.com/embed/${audio.id}${query}" width="640" height="360"
                    title="${escapeHtml(`Ηχογράφηση: ${song.titlos}`)}" loading="lazy"
                    allow="encrypted-media; picture-in-picture; fullscreen"
                    referrerpolicy="strict-origin-when-cross-origin"></iframe>
            </div>`;
    }

    // Two columns on wide screens: the attributes, the recording, the sources and the citation on the right, the
    // lyrics and the description on the left. On narrow screens the same parts follow one another in that order.
    renderSong(song) {
        this.setBusy(false);
        this.renderHeader({ titlos: song.titlos, alternative: song.enallaktikos_titlos, place: song.place, topos: song.topos });
        const part = (title, body) => (body ? `
            <section class="lagoon-modal-section song-part">
                <header class="lagoon-modal-section-head"><h3 class="lagoon-modal-section-title">${title}</h3></header>
                <div class="song-part-body">${body}</div>
            </section>` : '');
        const lyrics = stanzasToHtml(song.stichoe);
        const notes = paragraphsToHtml(song.scholia);
        const story = paragraphsToHtml(song.perigraphe);
        const list = value => {
            const items = (value || '').split(/\r?\n/).filter(line => line.trim()).map(line => `<li>${sourcesToHtml(line)}</li>`).join('');
            return items ? `<ul class="song-source-list">${items}</ul>` : '';
        };
        const details = document.getElementById('song-details');
        details.innerHTML = `
            <div class="song-layout">
                <div class="song-side song-side-top">
                    ${part('Στοιχεία', this.detailsHtml(song))}
                    ${part('Ηχογράφηση', this.audioHtml(song))}
                </div>
                <div class="song-main">
                    ${part('Στίχοι', lyrics ? `<div class="song-lyrics">${lyrics}</div>${notes
                        ? `<aside class="song-notes" aria-label="Σχόλια"><h4>Σχόλια</h4>${notes}</aside>` : ''}` : '')}
                    ${lyrics ? '' : part('Σχόλια', notes ? `<div class="song-prose">${notes}</div>` : '')}
                    ${part('Περιγραφή', story ? `<div class="song-prose">${story}</div>` : '')}
                </div>
                <div class="song-side song-side-bottom">
                    ${part('Πηγή', list(song.pege))}
                    ${part('Βιβλιογραφία', list(song.bibliographia))}
                    ${part('Παραπομπή', `
                        <p class="song-citation">${escapeHtml(song.citation)}</p>
                        <div class="song-cite-actions">
                            <button class="song-button song-copy" type="button">Αντιγραφή της παραπομπής</button>
                            <span class="song-copy-status" role="status"></span>
                        </div>`)}
                </div>
            </div>
            <p class="song-notice">${escapeHtml(song.notice)}</p>`;
        details.querySelector('.song-copy').addEventListener('click', () => this.copyCitation(song.citation));
    }

    async copyCitation(text) {
        const status = document.querySelector('#song-details .song-copy-status');
        if (!status) return;
        try {
            await navigator.clipboard.writeText(text);
            status.textContent = 'Η παραπομπή αντιγράφηκε.';
        } catch {
            status.textContent = 'Η αντιγραφή δεν έγινε. Επιλέξτε το κείμενο και αντιγράψτε το.';
        }
        window.clearTimeout(this.copyTimer);
        this.copyTimer = window.setTimeout(() => {
            status.textContent = '';
        }, 4000);
    }

    // ----- Page controls -----

    showError(message) {
        document.getElementById('error-banner-message').textContent = message;
        document.getElementById('error-banner').classList.remove('hidden');
    }

    showTab(name) {
        document.querySelectorAll('.tab-button').forEach(button => button.classList.toggle('active', button.dataset.tab === name));
        document.querySelectorAll('.sidebar .tab-content').forEach(tab => tab.classList.toggle('active', tab.id === `${name}-tab`));
    }

    initEvents() {
        document.getElementById('clear-filters').addEventListener('click', () => this.clearFilters());
        document.getElementById('global-search-input').addEventListener('input', () => this.renderSearch());
        document.querySelectorAll('.tab-button').forEach(button => {
            button.addEventListener('click', () => this.showTab(button.dataset.tab));
        });

        const sidebar = document.getElementById('sidebar');
        for (const [buttonId, tab] of [['mobile-filters-toggle', 'filters'], ['mobile-search-toggle', 'search'], ['mobile-stats-toggle', 'stats']]) {
            document.getElementById(buttonId).addEventListener('click', () => {
                sidebar.classList.toggle('active');
                this.showTab(tab);
            });
        }
        document.getElementById('mobile-sidebar-close').addEventListener('click', () => sidebar.classList.remove('active'));

        const modal = document.getElementById('song-modal');
        modal.querySelector('.modal-close').addEventListener('click', () => this.closeSong());
        modal.addEventListener('click', event => {
            if (event.target === modal) this.closeSong();
        });
        document.addEventListener('keydown', event => {
            if (event.key === 'Escape' && modal.classList.contains('active')) this.closeSong();
        });
        // Keep keyboard focus inside the open song window.
        modal.addEventListener('keydown', event => {
            if (event.key !== 'Tab') return;
            const content = modal.querySelector('.modal-content');
            const focusable = [...modal.querySelectorAll('a[href], button:not([disabled]), iframe, input, select')]
                .filter(element => element.getClientRects().length);
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === content)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        });
        document.getElementById('error-banner-close').addEventListener('click', () => {
            document.getElementById('error-banner').classList.add('hidden');
        });
        window.addEventListener('hashchange', () => {
            const id = window.location.hash.slice(1);
            if (SONG_ID.test(id) && id !== this.openId) this.openSong(id);
        });
    }
}

new SongsMapApp().init();
