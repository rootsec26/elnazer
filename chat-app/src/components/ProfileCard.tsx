import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, X } from "lucide-react";
import { useLang } from "../lang";
import { getChatProfileCard, type ChatProfileCard } from "../shared";
import { PresetAvatar } from "./PresetAvatar";
import { Avatar } from "../screens/ChatsHome";

const BADGE_STYLES: Record<string, { key: "badgeFounder" | "badgeMaster" | "badgeStaff" | "badgeStudentMod"; cls: string }> = {
  founder: { key: "badgeFounder", cls: "badge-purple" },
  master: { key: "badgeMaster", cls: "badge-purple" },
  staff: { key: "badgeStaff", cls: "badge-sky" },
  student_mod: { key: "badgeStudentMod", cls: "badge-amber" },
};

const CHIP_KEYS: Record<string, "chipStudying" | "chipOpenToQuestions" | "chipFinalReview"> = {
  studying: "chipStudying",
  open_to_questions: "chipOpenToQuestions",
  final_review: "chipFinalReview",
};

// Compact profile card — name, @username, badges, status chip, bio.
// No personal photos: preset avatar or initial fallback.
export default function ProfileCardModal({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const { t } = useLang();
  const [card, setCard] = useState<ChatProfileCard | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!userId) {
      setCard(null);
      return;
    }
    let alive = true;
    setLoading(true);
    getChatProfileCard(userId)
      .then((c) => { if (alive) setCard(c); })
      .catch(() => { if (alive) setCard(null); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [userId]);

  if (!userId) return null;

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" style={{ maxHeight: "55vh" }} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {t("profileCardTitle")}
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          {loading ? (
            <div className="centered" style={{ minHeight: 120 }}><Loader2 size={24} className="spin" /></div>
          ) : !card ? (
            <div className="empty-state">{t("loadFailed")}</div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "8px 0 16px", textAlign: "center" }}>
              {card.avatar_preset ? (
                <PresetAvatar preset={card.avatar_preset} size={72} />
              ) : (
                <Avatar name={card.display_name || "?"} url={null} size={72} />
              )}
              <div style={{ fontWeight: 900, fontSize: 17 }}>{card.display_name || "—"}</div>
              {card.username && <div className="muted" dir="ltr" style={{ fontSize: 13 }}>@{card.username}</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>
                {(card.badges ?? []).map((b) => {
                  const meta = BADGE_STYLES[b];
                  return meta ? <span key={b} className={`badge ${meta.cls}`}><BadgeCheck size={10} /> {t(meta.key)}</span> : null;
                })}
                {card.status_chip && CHIP_KEYS[card.status_chip] && (
                  <span className="badge badge-green">{t(CHIP_KEYS[card.status_chip])}</span>
                )}
              </div>
              {card.bio && (
                <p style={{ fontSize: 13.5, lineHeight: 1.7, color: "var(--muted)", marginTop: 6, whiteSpace: "pre-wrap" }}>
                  {card.bio}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
