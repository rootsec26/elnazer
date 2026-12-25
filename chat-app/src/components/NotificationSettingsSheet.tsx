import { useEffect, useState } from "react";
import { Bell, BellOff, Loader2, Play, Settings, Volume2, VolumeX, X } from "lucide-react";
import { useLang } from "../lang";
import type { CommunityGroupEntry } from "../shared";
import {
  notificationPermission,
  requestNotificationPermission,
  setGroupMuted,
  setSoundEnabled,
  soundEnabled,
  type PermissionState,
} from "../notifications/prefs";
import { mutedGroupIds } from "../notifications/prefs";
import { playNotifySound } from "../notifications/sound";

interface Props {
  open: boolean;
  onClose: () => void;
  entries: CommunityGroupEntry[];
  groupName: (e: CommunityGroupEntry) => string;
}

function permLabel(state: PermissionState, t: (k: "notifPermGranted" | "notifPermDenied" | "notifPermDefault" | "notifPermUnsupported") => string): string {
  switch (state) {
    case "granted": return t("notifPermGranted");
    case "denied": return t("notifPermDenied");
    case "unsupported": return t("notifPermUnsupported");
    default: return t("notifPermDefault");
  }
}

export default function NotificationSettingsSheet({ open, onClose, entries, groupName }: Props) {
  const { t } = useLang();
  const [perm, setPerm] = useState<PermissionState>("default");
  const [sound, setSound] = useState(true);
  const [muted, setMuted] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPerm(notificationPermission());
    setSound(soundEnabled());
    setMuted(mutedGroupIds());
  }, [open]);

  if (!open) return null;

  const groups = entries.filter((e) => e.status === "member" || e.status === "banned");

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    setPerm(await requestNotificationPermission());
    setBusy(false);
  };

  const toggleSound = () => {
    const next = !sound;
    setSound(next);
    setSoundEnabled(next);
  };

  const toggleMute = (groupId: string) => {
    const next = new Set(muted);
    if (next.has(groupId)) next.delete(groupId);
    else next.add(groupId);
    setMuted(next);
    setGroupMuted(groupId, !muted.has(groupId));
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Settings size={17} style={{ color: "var(--accent-2)" }} />
            {t("notifSettings")}
          </span>
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          {/* Permission */}
          <div className="card" style={{ padding: "14px 16px", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Bell size={18} style={{ color: "var(--accent-2)" }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 13.5 }}>{t("notifPermissionStatus")}</div>
                <div className="muted" style={{ fontSize: 12 }}>{permLabel(perm, t)}</div>
              </div>
              {perm !== "granted" && perm !== "unsupported" && (
                <button className="btn btn-primary btn-sm" disabled={busy} onClick={enable}>
                  {busy ? <Loader2 size={14} className="spin" /> : perm === "denied" ? t("notifRetry") : t("notifEnable")}
                </button>
              )}
            </div>
          </div>

          {/* Sound */}
          <div className="card" style={{ padding: "14px 16px", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              {sound ? <Volume2 size={18} style={{ color: "var(--accent-2)" }} /> : <VolumeX size={18} className="muted" />}
              <div style={{ flex: 1, fontWeight: 800, fontSize: 13.5 }}>{t("notifSound")}</div>
              <button
                role="switch"
                aria-checked={sound}
                onClick={toggleSound}
                className="icon-btn"
                style={{
                  width: 46,
                  height: 26,
                  borderRadius: 999,
                  background: sound ? "var(--own)" : "rgba(148,180,255,0.2)",
                  position: "relative",
                }}
              >
                <span
                  style={{
                    position: "absolute",
                    top: 3,
                    insetInlineStart: sound ? 23 : 3,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    background: "#fff",
                    transition: "inset-inline-start 0.15s ease",
                  }}
                />
              </button>
            </div>
            <button
              className="btn btn-ghost btn-sm"
              style={{ marginTop: 10, width: "100%", justifyContent: "center" }}
              onClick={() => playNotifySound()}
            >
              <Play size={13} /> {t("notifTestSound")}
            </button>
          </div>

          {/* Per-group mute */}
          <div className="section-title" style={{ marginTop: 4 }}>{t("notifMutedGroups")}</div>
          {groups.length === 0 && <div className="empty-state" style={{ padding: "16px 0" }}>{t("noGroups")}</div>}
          {groups.map((e) => {
            const isMuted = muted.has(e.group.id);
            return (
              <div key={e.group.id} className="sheet-item" style={{ cursor: "default" }}>
                <BellOff size={16} className={isMuted ? "" : "muted"} style={{ color: isMuted ? "var(--danger)" : undefined }} />
                <div style={{ flex: 1, minWidth: 0, fontWeight: 700, fontSize: 14 }}>{groupName(e)}</div>
                <button
                  className={`badge ${isMuted ? "badge-gray" : "badge-green"}`}
                  onClick={() => toggleMute(e.group.id)}
                  style={{ cursor: "pointer", border: "none" }}
                >
                  {isMuted ? t("notifUnmute") : t("notifMute")}
                </button>
              </div>
            );
          })}
          <p className="muted" style={{ fontSize: 11.5, textAlign: "center", marginTop: 12 }}>
            {t("notifMuteHint")}
          </p>
        </div>
      </div>
    </div>
  );
}
