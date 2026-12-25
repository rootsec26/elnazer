import { useEffect, useState } from "react";
import { Check, Loader2, User, X } from "lucide-react";
import { useLang } from "../lang";
import {
  AVATAR_PRESETS,
  STATUS_CHIPS,
  updateMyChatProfile,
  type AvatarPreset,
  type StatusChip,
} from "../shared";
import { supabase } from "../shared";
import { PresetAvatar, PRESET_GRADIENTS } from "./PresetAvatar";

const CHIP_LABELS: Record<StatusChip, "chipStudying" | "chipOpenToQuestions" | "chipFinalReview"> = {
  studying: "chipStudying",
  open_to_questions: "chipOpenToQuestions",
  final_review: "chipFinalReview",
};

// "ملفي الشخصي" editor — bio (120 chars, server-validated), preset avatar,
// quick status chip. No photo uploads.
export default function ProfileSheet({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved?: () => void }) {
  const { t } = useLang();
  const [bio, setBio] = useState("");
  const [preset, setPreset] = useState<AvatarPreset | null>(null);
  const [chip, setChip] = useState<StatusChip | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSaved(false);
    supabase.auth.getUser().then(({ data }) => {
      // Profiles row is the source of truth; fetch via REST with user JWT.
      const uid = data.user?.id;
      if (!uid) return;
      supabase
        .from("profiles")
        .select("bio, avatar_preset, status_chip")
        .eq("id", uid)
        .maybeSingle()
        .then(({ data: row }) => {
          if (row) {
            setBio(row.bio ?? "");
            setPreset((row.avatar_preset as AvatarPreset) ?? null);
            setChip((row.status_chip as StatusChip) ?? null);
          }
        });
    });
  }, [open]);

  if (!open) return null;

  const save = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await updateMyChatProfile({
        bio: bio.trim() || null,
        avatarPreset: preset,
        statusChip: chip,
      });
      setSaved(true);
      onSaved?.();
      window.setTimeout(onClose, 700);
    } catch (e) {
      const code = (e as Error).message;
      setError(
        code === "bio_too_long" ? t("profileBioTooLong")
        : code === "bio_links_not_allowed" || code === "bio_phone_not_allowed" ? t("profileBioInvalid")
        : t("requestFailed")
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <User size={17} style={{ color: "var(--accent-2)" }} />
            {t("myProfile")}
          </span>
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          <div style={{ display: "flex", justifyContent: "center", margin: "6px 0 14px" }}>
            {preset ? <PresetAvatar preset={preset} size={84} /> : <PresetAvatar preset="ocean" size={84} />}
          </div>

          <div className="section-title">{t("profilePresets")}</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 10, marginBottom: 16 }}>
            {AVATAR_PRESETS.map((p) => (
              <button
                key={p}
                onClick={() => setPreset(p)}
                style={{
                  border: preset === p ? "2px solid var(--accent-2)" : "2px solid transparent",
                  borderRadius: 16,
                  padding: 4,
                  background: "none",
                  cursor: "pointer",
                }}
              >
                <PresetAvatar preset={p} size={52} />
              </button>
            ))}
          </div>

          <div className="section-title">{t("profileChips")}</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
            <button
              className={`badge ${chip === null ? "badge-sky" : "badge-gray"}`}
              style={{ cursor: "pointer", border: "none", padding: "8px 14px", fontSize: 12.5 }}
              onClick={() => setChip(null)}
            >
              {t("chipNone")}
            </button>
            {STATUS_CHIPS.map((c) => (
              <button
                key={c}
                className={`badge ${chip === c ? "badge-green" : "badge-gray"}`}
                style={{ cursor: "pointer", border: "none", padding: "8px 14px", fontSize: 12.5 }}
                onClick={() => setChip(c)}
              >
                {t(CHIP_LABELS[c])}
              </button>
            ))}
          </div>

          <div className="section-title">{t("profileBio")}</div>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 120))}
            placeholder={t("profileBioHint")}
            rows={3}
            style={{
              width: "100%",
              background: "var(--panel)",
              border: "1px solid var(--line)",
              borderRadius: 14,
              padding: "10px 14px",
              fontSize: 14,
              resize: "none",
              outline: "none",
              color: "inherit",
              fontFamily: "inherit",
            }}
          />
          <div className="muted" style={{ fontSize: 11, textAlign: "end", marginTop: 4 }} dir="ltr">
            {bio.length}/120
          </div>

          {error && <div className="empty-state" style={{ color: "var(--danger)", padding: "10px 0" }}>{error}</div>}
          {saved && (
            <div className="empty-state" style={{ color: "#4ade80", padding: "10px 0", display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
              <Check size={15} /> {t("profileSaved")}
            </div>
          )}

          <button className="btn btn-primary" style={{ width: "100%", marginTop: 8 }} disabled={busy} onClick={save}>
            {busy ? <Loader2 size={16} className="spin" /> : t("confirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
