import { describe, expect, it, vi } from "vitest";

vi.mock("./supabase", () => ({
  supabase: { rpc: vi.fn() },
}));

import {
  buildWhatsAppUrl,
  getActivationRedirect,
  isPublicActivationPath,
  MyActivationStatus,
  parentWhatsAppMessage,
  verificationWhatsAppMessage,
} from "./accountActivation";
import { SUPPORT_CONTACT_LIST } from "../config/supportContacts";

const base: MyActivationStatus = {
  account_status: "pending",
  student_phone: "201012345678",
  parent_phone: "201112345678",
  verification_code: "123456",
  student_phone_verified: false,
  parent_phone_verified: false,
  admin_notes: null,
  activated_at: null,
  has_activation_row: true,
  needs_setup: false,
  is_admin: false,
};

describe("isPublicActivationPath", () => {
  it("allows public pages", () => {
    expect(isPublicActivationPath("/")).toBe(true);
    expect(isPublicActivationPath("/news")).toBe(true);
    expect(isPublicActivationPath("/courses")).toBe(true);
    expect(isPublicActivationPath("/verify-account")).toBe(true);
    expect(isPublicActivationPath("/auth/callback")).toBe(true);
    expect(isPublicActivationPath("/parent-report/abc")).toBe(true);
  });

  it("blocks protected/content pages", () => {
    expect(isPublicActivationPath("/courses/123")).toBe(false);
    expect(isPublicActivationPath("/quizzes")).toBe(false);
    expect(isPublicActivationPath("/student-dashboard")).toBe(false);
    expect(isPublicActivationPath("/level/sec/1")).toBe(false);
    expect(isPublicActivationPath("/summary/abc")).toBe(false);
    expect(isPublicActivationPath("/subjects/math")).toBe(false);
  });
});

describe("getActivationRedirect", () => {
  it("redirects pending users away from protected paths", () => {
    expect(getActivationRedirect(base, "/quizzes")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/courses/123")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/")).toBeNull();
    expect(getActivationRedirect(base, "/verify-account")).toBeNull();
  });

  it("redirects rejected/suspended users too", () => {
    expect(getActivationRedirect({ ...base, account_status: "rejected" }, "/profile")).toBe("/verify-account");
    expect(getActivationRedirect({ ...base, account_status: "suspended" }, "/aura")).toBe("/verify-account");
  });

  it("allows active users and admins", () => {
    expect(getActivationRedirect({ ...base, account_status: "active" }, "/quizzes")).toBeNull();
    expect(getActivationRedirect({ ...base, is_admin: true }, "/admin")).toBeNull();
    expect(getActivationRedirect(null, "/quizzes")).toBeNull();
  });
});

describe("WhatsApp helpers", () => {
  it("builds wa.me links with encoded message", () => {
    const url = buildWhatsAppUrl("01012345678", verificationWhatsAppMessage("123456"));
    expect(url.startsWith("https://wa.me/201012345678?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toBe("كود التفعيل: 123456");
  });

  it("builds a parent message with code, both support numbers, and verification link", () => {
    const msg = parentWhatsAppMessage("123456", "https://app.example.com/verify-account");
    expect(msg).toContain("كود التفعيل: 123456");
    for (const contact of SUPPORT_CONTACT_LIST) {
      expect(msg).toContain(contact.phone);
    }
    expect(msg).toContain("https://app.example.com/verify-account");
  });
});
