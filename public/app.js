// Ταξίδι στην παράδοση: the map of the songs, filters, search, statistics, and one song at a time.
import { ChunkedSource } from './lib/chunks.js';
import {
    escapeHtml,
    filterSongs,
    hostOf,
    messageFor,
    otherNames,
    paragraphsToHtml,
    parseAudio,
    sourcesToHtml,
    stanzasToHtml,
    uniqueValues,
} from './lib/util.js';

const PIN_ICON = '<svg class="lagoon-locality-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" '
    + 'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">'
    + '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>';

const SONG_CATEGORY = { key: 'song', label: 'Τραγούδια', color: '#9a3412', border: '#fdba74' };
const FILTERS = [
    { id: 'perioche-filter', key: 'perioche', all: 'Όλες οι περιοχές' },
    { id: 'ypoperioche-filter', key: 'ypoperioche', all: 'Όλες οι υποπεριοχές' },
    { id: 'place-filter', key: 'place_code', all: 'Όλοι οι τόποι' },
    { id: 'kategoria-filter', key: 'kategoria', all: 'Όλες οι κατηγορίες' },
    { id: 'rythmos-filter', key: 'rythmos', all: 'Όλοι οι ρυθμοί' },
    { id: 'choros-filter', key: 'choros', all: 'Όλοι οι χοροί' },
];
const REGION_LAYERS = [
    { source: 'regions', label: 'Περιοχές', color: '#7c2d12', width: 1.6, visible: true },
    { source: 'subregions', label: 'Υποπεριοχές', color: '#c2410c', width: 1, visible: true },
    { source: 'subareas', label: 'Επί μέρους υποπεριοχές', color: '#ea580c', width: 0.8, visible: false },
];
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
        this.visible = [];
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
            iconCreateFunction: cluster => window.NkuaWebGISMap.createCategoryClusterIcon(cluster, [SONG_CATEGORY]),
        });
        this.map.addLayer(this.cluster);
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
            style.layers.push(
                { id: `${layer.source}-fill`, type: 'fill', source: layer.source, 'source-layer': layer.source,
                    layout: { visibility }, paint: { 'fill-color': layer.color, 'fill-opacity': 0.05 } },
                { id: `${layer.source}-line`, type: 'line', source: layer.source, 'source-layer': layer.source,
                    layout: { visibility }, paint: { 'line-color': layer.color, 'line-width': layer.width } },
            );
        }
        const pane = this.map.createPane('regions');
        pane.style.zIndex = '350';
        pane.style.pointerEvents = 'none';
        const outlines = L.maplibreGL({ style, pane: 'regions', interactive: false, attribution: '' });
        try {
            outlines.addTo(this.map);
        } catch (_error) {
            return; // no WebGL: the map works without the outlines
        }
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
        if (!gl) return;
        const apply = () => {
            for (const kind of ['fill', 'line']) gl.setLayoutProperty(`${source}-${kind}`, 'visibility', visible ? 'visible' : 'none');
        };
        if (gl.isStyleLoaded()) apply();
        else gl.once('load', apply);
    }

    placeOf(song) {
        return song.place_code ? this.placesByCode.get(song.place_code) ?? null : null;
    }

    renderMarkers({ fit = false } = {}) {
        this.cluster.clearLayers();
        const markers = [];
        for (const song of this.visible) {
            const place = this.placeOf(song);
            if (!place) continue;
            const marker = L.marker([place.lat, place.lon], {
                icon: window.NkuaWebGISMap.createCategoryMarkerIcon(SONG_CATEGORY),
                title: song.titlos,
                alt: song.titlos,
            });
            marker._mapCategory = SONG_CATEGORY.key;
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

    readFilters() {
        const filters = {};
        for (const filter of FILTERS) {
            const value = document.getElementById(filter.id).value;
            if (value) filters[filter.key] = value;
        }
        return filters;
    }

    applyFilters({ fit = false } = {}) {
        const filters = this.readFilters();
        this.visible = filterSongs(this.songs, this.placesByCode, filters, '');
        this.renderFilterOptions(filters);
        this.renderMarkers({ fit });
        this.renderNoPlace();
        this.renderStatistics();
        this.renderSearch();
        const active = Object.keys(filters).length;
        document.getElementById('mobile-filters-toggle').textContent = active ? `Φίλτρα (${active})` : 'Φίλτρα';
    }

    // Each list offers the values found under the other filters.
    renderFilterOptions(filters) {
        for (const filter of FILTERS) {
            const others = { ...filters };
            delete others[filter.key];
            const options = this.optionsFor(filter.key, filterSongs(this.songs, this.placesByCode, others, ''));
            const current = filters[filter.key] ?? '';
            if (current && !options.some(option => option.value === current)) {
                options.push({ value: current, label: this.labelFor(filter.key, current) });
            }
            const select = document.getElementById(filter.id);
            select.replaceChildren(new Option(filter.all, ''), ...options.map(option => new Option(option.label, option.value)));
            select.value = current;
            select.classList.toggle('has-value', Boolean(current));
        }
    }

    optionsFor(key, songs) {
        if (key === 'place_code') {
            const codes = new Set(songs.map(song => song.place_code).filter(Boolean));
            return [...codes].map(code => this.placesByCode.get(code)).filter(Boolean)
                .sort((a, b) => a.topos.localeCompare(b.topos, 'el'))
                .map(place => ({ value: place.code, label: place.topos }));
        }
        const items = key === 'perioche' || key === 'ypoperioche' ? songs.map(song => this.placeOf(song)).filter(Boolean) : songs;
        return uniqueValues(items, key).map(value => ({ value, label: value }));
    }

    labelFor(key, value) {
        return key === 'place_code' ? this.placesByCode.get(value)?.topos ?? value : value;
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
        button.addEventListener('click', () => {
            if (place) this.map.setView([place.lat, place.lon], Math.max(this.map.getZoom(), 12));
            this.openSong(song.id);
        });
        return button;
    }

    renderNoPlace() {
        const songs = this.visible.filter(song => !this.placeOf(song));
        document.getElementById('no-place-section').classList.toggle('hidden', songs.length === 0);
        document.getElementById('no-place-list').replaceChildren(...songs.map(song => this.resultButton(song)));
    }

    renderSearch() {
        const query = document.getElementById('global-search-input').value.trim();
        const results = document.getElementById('global-search-results');
        if (!query) {
            results.replaceChildren();
            results.classList.add('hidden');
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

    renderStatistics() {
        const places = new Set(this.visible.map(song => song.place_code).filter(Boolean)).size;
        const categories = new Set(this.visible.map(song => song.kategoria).filter(Boolean)).size;
        window.NkuaWebGISUI?.renderStatistics({
            containerId: 'stats-tab',
            records: this.visible,
            field: 'kategoria',
            locale: 'el',
            maxItems: 12,
            figureTitle: 'Τραγούδια ανά κατηγορία',
            axisLabel: 'Κατηγορία',
            countLabel: 'Πλήθος τραγουδιών',
            emptyLabel: 'Κανένα τραγούδι με αυτά τα φίλτρα',
            otherLabel: 'Άλλες',
            summaryRows: [
                { label: 'Τραγούδια της συλλογής', value: this.songs.length },
                { label: 'Τραγούδια με τα φίλτρα', value: this.visible.length },
                { label: 'Τόποι', value: places },
                { label: 'Κατηγορίες', value: categories },
            ],
        });
        const sample = document.querySelector('#stats-tab .stats-sample');
        if (sample) sample.textContent = `${this.visible.length.toLocaleString('el')} τραγούδια`;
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
        const others = otherNames(place);
        document.getElementById('song-modal-titleblock').innerHTML = `
            <h2 class="lagoon-name song-title" id="song-modal-title"><span class="lagoon-name-en">${escapeHtml(titlos)}</span></h2>
            ${alternative ? `<p class="song-alt-title">${escapeHtml(alternative)}</p>` : ''}
            ${showLocality ? `<p class="lagoon-locality song-locality">${PIN_ICON}${locality}</p>` : ''}
            ${others.length ? `<p class="song-other-names">${others.map(escapeHtml).join(' · ')}</p>` : ''}`;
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

    // Category with its second and third category, rhythm, dance and language, side by side.
    factsHtml(song) {
        const categories = [song.kategoria, song.kategoria_deutere, song.kategoria_trite].filter(Boolean);
        const facts = [
            ['Κατηγορία', categories[0], categories.slice(1)],
            ['Ρυθμός', song.rythmos, []],
            ['Χορός', song.choros, []],
            ['Γλώσσα', song.glossa, []],
        ].filter(([, value]) => value);
        if (!facts.length) return '';
        return `<dl class="song-facts">${facts.map(([label, value, more]) => `
            <div class="song-fact">
                <dt>${label}</dt>
                <dd>${escapeHtml(value)}${more.map(extra => `<span class="song-fact-more">${escapeHtml(extra)}</span>`).join('')}</dd>
            </div>`).join('')}</dl>`;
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

    renderSong(song) {
        this.setBusy(false);
        this.renderHeader({ titlos: song.titlos, alternative: song.enallaktikos_titlos, place: song.place, topos: song.topos });
        const part = (title, body, extra = '') => (body ? `
            <section class="song-part ${extra}">
                <h3 class="lagoon-modal-section-title song-part-title">${title}</h3>
                ${body}
            </section>` : '');
        const lyrics = stanzasToHtml(song.stichoe);
        const notes = paragraphsToHtml(song.scholia);
        const story = paragraphsToHtml(song.perigraphe);
        const list = value => {
            const items = (value || '').split(/\r?\n/).filter(line => line.trim()).map(line => `<li>${sourcesToHtml(line)}</li>`).join('');
            return items ? `<ul class="song-source-list">${items}</ul>` : '';
        };
        const credits = [
            ['Πηγή', list(song.pege)],
            ['Βιβλιογραφία', list(song.bibliographia)],
            ['Καταγραφή', song.katagraphe ? `<p class="song-credit">${escapeHtml(song.katagraphe)}</p>` : ''],
            ['Τραγούδι', song.tragoudi ? `<p class="song-credit">${escapeHtml(song.tragoudi)}</p>` : ''],
        ].filter(([, body]) => body).map(([title, body]) => `
            <div class="song-credits-item">
                <h3 class="lagoon-modal-section-title song-part-title">${title}</h3>
                ${body}
            </div>`).join('');
        const details = document.getElementById('song-details');
        details.innerHTML = [
            this.factsHtml(song),
            part('Ηχογράφηση', this.audioHtml(song)),
            // The comments explain words of the lyrics (¹, ²), so they sit under the lyrics as notes.
            part('Στίχοι', lyrics ? `<div class="song-lyrics">${lyrics}</div>${notes
                ? `<aside class="song-notes" aria-label="Σχόλια"><h4>Σχόλια</h4>${notes}</aside>` : ''}` : ''),
            lyrics ? '' : part('Σχόλια', notes ? `<div class="song-prose">${notes}</div>` : ''),
            part('Περιγραφή', story ? `<div class="song-prose">${story}</div>` : ''),
            credits ? `<div class="song-credits">${credits}</div>` : '',
            part('Παραπομπή', `
                <p class="song-citation">${escapeHtml(song.citation)}</p>
                <div class="song-cite-actions">
                    <button class="song-button song-copy" type="button">Αντιγραφή της παραπομπής</button>
                    <span class="song-copy-status" role="status"></span>
                </div>`),
            `<p class="song-notice">${escapeHtml(song.notice)}</p>`,
        ].join('');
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
        for (const filter of FILTERS) {
            document.getElementById(filter.id).addEventListener('change', () => this.applyFilters());
        }
        document.getElementById('clear-filters').addEventListener('click', () => {
            for (const filter of FILTERS) document.getElementById(filter.id).value = '';
            this.applyFilters({ fit: true });
        });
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
