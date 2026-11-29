import { describe, expect, it } from "vitest";
import { ChunkedSource } from "../public/lib/chunks.js";

const DATA = Uint8Array.from({ length: 250 }, (_, i) => i);

function servePartsOf(data: Uint8Array, chunkSize: number, seen: string[] = []): typeof fetch {
  return (async (input: RequestInfo | URL) => {
    const url = String(input);
    seen.push(url);
    const index = Number(/(\d{5})\.bin$/.exec(url)?.[1]);
    const part = data.slice(index * chunkSize, (index + 1) * chunkSize);
    return part.length ? new Response(part) : new Response("not found", { status: 404 });
  }) as typeof fetch;
}

const bytes = async (promise: Promise<{ data: ArrayBuffer }>) => [...new Uint8Array((await promise).data)];

describe("ChunkedSource", () => {
  it("reads a range inside one part and across parts, fetching each part once", async () => {
    const seen: string[] = [];
    const source = new ChunkedSource("/data/regions/", "taxidi-regions", { chunkSize: 100, fetchFn: servePartsOf(DATA, 100, seen) });
    expect(source.getKey()).toBe("taxidi-regions");
    expect(await bytes(source.getBytes(10, 20))).toEqual([...DATA.slice(10, 30)]);
    expect(await bytes(source.getBytes(90, 120))).toEqual([...DATA.slice(90, 210)]);
    expect(seen).toEqual(["/data/regions/00000.bin", "/data/regions/00001.bin", "/data/regions/00002.bin"]);
  });

  it("returns the bytes that exist when a range passes the end", async () => {
    const source = new ChunkedSource("/data/regions/", "taxidi-regions", { chunkSize: 100, fetchFn: servePartsOf(DATA, 100) });
    expect(await bytes(source.getBytes(200, 120))).toEqual([...DATA.slice(200, 250)]);
  });

  it("fails on a server error and tries again on the next read", async () => {
    let calls = 0;
    const flaky = (async () => (++calls === 1 ? new Response("", { status: 500 }) : new Response(DATA.slice(0, 100)))) as typeof fetch;
    const source = new ChunkedSource("/data/regions/", "taxidi-regions", { chunkSize: 100, fetchFn: flaky });
    await expect(source.getBytes(0, 10)).rejects.toThrow();
    expect(await bytes(source.getBytes(0, 10))).toEqual([...DATA.slice(0, 10)]);
  });
});
