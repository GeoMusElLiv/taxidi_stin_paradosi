// A PMTiles source that reads an archive the data pipeline split into parts of equal size
// (split_archive in tools/data/taxidi_data/geo.py). Workers static assets answer a Range request
// with the whole file, so the page asks for the parts it needs instead; each part is fetched once.

const DEFAULT_CHUNK_SIZE = 64 * 1024; // same as CHUNK_SIZE in geo.py

export class ChunkedSource {
    /**
     * @param {string} baseUrl folder of the parts, ending in "/"
     * @param {string} key name of the archive for pmtiles.Protocol
     * @param {{ chunkSize?: number, fetchFn?: typeof fetch }} [options]
     */
    constructor(baseUrl, key, { chunkSize = DEFAULT_CHUNK_SIZE, fetchFn = (input, init) => fetch(input, init) } = {}) {
        this.baseUrl = baseUrl;
        this.key = key;
        this.chunkSize = chunkSize;
        this.fetchFn = fetchFn;
        /** @type {Map<number, Promise<Uint8Array>>} */
        this.parts = new Map();
    }

    getKey() {
        return this.key;
    }

    /** @param {number} index @returns {Promise<Uint8Array>} */
    part(index) {
        let promise = this.parts.get(index);
        if (!promise) {
            promise = this.fetchFn(`${this.baseUrl}${String(index).padStart(5, '0')}.bin`).then(async response => {
                if (response.status === 404) return new Uint8Array(0); // past the end of the archive
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return new Uint8Array(await response.arrayBuffer());
            });
            this.parts.set(index, promise);
            promise.catch(() => this.parts.delete(index)); // a failed part is fetched again next time
        }
        return promise;
    }

    /** @param {number} offset @param {number} length @returns {Promise<{ data: ArrayBuffer }>} */
    async getBytes(offset, length) {
        const first = Math.floor(offset / this.chunkSize);
        const last = Math.floor((offset + length - 1) / this.chunkSize);
        const parts = await Promise.all(Array.from({ length: last - first + 1 }, (_, i) => this.part(first + i)));
        const out = new Uint8Array(length);
        let written = 0;
        for (const [i, part] of parts.entries()) {
            const partStart = (first + i) * this.chunkSize;
            const from = Math.max(offset - partStart, 0);
            const to = Math.min(offset + length - partStart, part.length);
            if (to > from) {
                out.set(part.subarray(from, to), written);
                written += to - from;
            }
            if (part.length < this.chunkSize) break; // the last part of the archive
        }
        return { data: out.buffer.slice(0, written) };
    }
}
