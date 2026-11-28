import { describe, expect, it } from "vitest";
import { generateUniqueVerificationCode, generateVerificationCode } from "./verificationCode";

describe("generateVerificationCode", () => {
  it("returns a 6-digit code", () => {
    for (let i = 0; i < 200; i += 1) {
      expect(generateVerificationCode()).toMatch(/^[0-9]{6}$/);
    }
  });

  it("produces varied codes", () => {
    const codes = new Set(Array.from({ length: 500 }, () => generateVerificationCode()));
    expect(codes.size).toBeGreaterThan(100);
  });
});

describe("generateUniqueVerificationCode", () => {
  it("retries until a non-existing code is found", async () => {
    const seen = new Set<string>();
    const code = await generateUniqueVerificationCode((c) => {
      if (seen.has(c)) return true;
      seen.add(c);
      return false;
    });
    expect(code).toMatch(/^[0-9]{6}$/);
  });

  it("throws after exhausting retries", async () => {
    await expect(generateUniqueVerificationCode(() => true)).rejects.toThrow("could not allocate unique verification code");
  });
});
