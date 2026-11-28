import { describe, expect, it } from "vitest";
import {
  formatEgyptianPhoneForDisplay,
  isValidEgyptianPhone,
  normalizeEgyptianPhone,
  phonesAreDifferent,
  validateEgyptianPhone,
} from "./egyptianPhone";

describe("normalizeEgyptianPhone", () => {
  it("normalizes local, international and 00 formats", () => {
    expect(normalizeEgyptianPhone("01012345678")).toBe("201012345678");
    expect(normalizeEgyptianPhone("+201012345678")).toBe("201012345678");
    expect(normalizeEgyptianPhone("00201012345678")).toBe("201012345678");
    expect(normalizeEgyptianPhone("201012345678")).toBe("201012345678");
    expect(normalizeEgyptianPhone("1012345678")).toBe("201012345678");
  });

  it("returns null for empty input", () => {
    expect(normalizeEgyptianPhone("")).toBeNull();
    expect(normalizeEgyptianPhone(null)).toBeNull();
    expect(normalizeEgyptianPhone("abc")).toBeNull();
  });
});

describe("isValidEgyptianPhone", () => {
  it("accepts valid Egyptian mobile prefixes", () => {
    expect(isValidEgyptianPhone("01012345678")).toBe(true);
    expect(isValidEgyptianPhone("01112345678")).toBe(true);
    expect(isValidEgyptianPhone("01212345678")).toBe(true);
    expect(isValidEgyptianPhone("01512345678")).toBe(true);
    expect(isValidEgyptianPhone("+201512345678")).toBe(true);
  });

  it("rejects invalid numbers", () => {
    expect(isValidEgyptianPhone("0101234567")).toBe(false); // too short
    expect(isValidEgyptianPhone("01312345678")).toBe(false); // bad prefix
    expect(isValidEgyptianPhone("02012345678")).toBe(false);
    expect(isValidEgyptianPhone("")).toBe(false);
  });
});

describe("validateEgyptianPhone", () => {
  it("returns normalized phone for valid input", () => {
    expect(validateEgyptianPhone("01012345678")).toEqual({ ok: true, normalized: "201012345678" });
  });

  it("returns clear errors", () => {
    expect(validateEgyptianPhone("   ")).toEqual({ ok: false, error: "empty" });
    expect(validateEgyptianPhone("123")).toEqual({ ok: false, error: "invalid" });
  });
});

describe("phonesAreDifferent", () => {
  it("detects same normalized numbers in different formats", () => {
    expect(phonesAreDifferent("01012345678", "+201012345678")).toBe(false);
    expect(phonesAreDifferent("01012345678", "01112345678")).toBe(true);
  });
});

describe("formatEgyptianPhoneForDisplay", () => {
  it("formats normalized numbers for display", () => {
    expect(formatEgyptianPhoneForDisplay("201012345678")).toBe("010 1234 5678");
    expect(formatEgyptianPhoneForDisplay("not-a-phone")).toBe("not-a-phone");
  });
});
