import { afterEach, describe, expect, it } from "vitest";
import { createSessionToken, verifySessionToken } from "./session";

afterEach(() => {
  delete process.env.SESSION_SECRET;
});

describe("signed session tokens", () => {
  it("round-trips a valid user session", () => {
    process.env.SESSION_SECRET = "test-only-session-secret";
    const token = createSessionToken("user-123");
    expect(verifySessionToken(token)).toBe("user-123");
  });

  it("rejects a modified token", () => {
    process.env.SESSION_SECRET = "test-only-session-secret";
    const token = createSessionToken("user-123");
    const modified = `${token.slice(0, -1)}${token.endsWith("a") ? "b" : "a"}`;
    expect(verifySessionToken(modified)).toBeNull();
  });

  it("rejects malformed tokens", () => {
    expect(verifySessionToken("not-a-valid-token")).toBeNull();
  });
});
