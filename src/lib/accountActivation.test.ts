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
  it("gates pending users from EVERY path except the verification allowlist", () => {
    expect(getActivationRedirect(base, "/quizzes")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/courses/123")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/courses")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/home")).toBe("/verify-account");
    expect(getActivationRedirect(base, "/verify-account")).toBeNull();
    expect(getActivationRedirect(base, "/banned")).toBeNull();
    expect(getActivationRedirect(base, "/auth/callback")).toBeNull();
  });

  it("gates rejected/suspended users too", () => {
    expect(getActivationRedirect({ ...base, account_status: "rejected" }, "/profile")).toBe("/verify-account");
    expect(getActivationRedirect({ ...base, account_status: "suspended" }, "/aura")).toBe("/verify-account");
    expect(getActivationRedirect({ ...base, account_status: "rejected" }, "/")).toBe("/verify-account");
  });

  it("gates 'active' accounts that have no activation row (verification never completed)", () => {
    const noRow: MyActivationStatus = { ...base, account_status: "active", has_activation_row: false };
    expect(getActivationRedirect(noRow, "/")).toBe("/verify-account");
    expect(getActivationRedirect(noRow, "/quizzes")).toBe("/verify-account");
    expect(getActivationRedirect(noRow, "/verify-account")).toBeNull();
  });

  it("gates 'active' accounts missing student or parent phone (global phone gate)", () => {
    const noStudent: MyActivationStatus = { ...base, account_status: "active", student_phone: null };
    const noParent: MyActivationStatus = { ...base, account_status: "active", parent_phone: "  " };
    expect(getActivationRedirect(noStudent, "/")).toBe("/verify-account");
    expect(getActivationRedirect(noStudent, "/quizzes")).toBe("/verify-account");
    expect(getActivationRedirect(noParent, "/profile")).toBe("/verify-account");
    expect(getActivationRedirect(noStudent, "/verify-account")).toBeNull();
  });

  it("allows fully verified users, admins, and unknown status", () => {
    expect(getActivationRedirect({ ...base, account_status: "active" }, "/quizzes")).toBeNull();
    expect(getActivationRedirect({ ...base, is_admin: true }, "/admin")).toBeNull();
    expect(getActivationRedirect({ ...base, account_status: "unknown" }, "/quizzes")).toBeNull();
    expect(getActivationRedirect(null, "/quizzes")).toBeNull();
  });
});

describe("WhatsApp helpers", () => {
  it("builds wa.me links with encoded student-confirmation message", () => {
    const url = buildWhatsAppUrl("01012345678", verificationWhatsAppMessage("123456", "أحمد", "01012345678"));
    expect(url.startsWith("https://wa.me/201012345678?text=")).toBe(true);
    const msg = decodeURIComponent(url.split("text=")[1]);
    expect(msg).toContain("تأكيد رقم الطالب");
    expect(msg).toContain("كود التفعيل: 123456");
    expect(msg).toContain("رقم الطالب: 01012345678");
    expect(msg).not.toContain("ولي الأمر");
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
