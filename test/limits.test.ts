import { describe, expect, it } from "vitest";
import { limitKey } from "../src/limits";

describe("limitKey", () => {
  it("counts an IPv6 address by its /64 network and an IPv4 address by itself", () => {
    expect(limitKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(limitKey("2001:DB8:0001:0002::1")).toBe("2001:db8:1:2::/64");
    expect(limitKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(limitKey("::1")).toBe("0:0:0:0::/64");
    expect(limitKey("203.0.113.7")).toBe("203.0.113.7");
    expect(limitKey("local")).toBe("local");
  });
});
