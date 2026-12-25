import { useEffect, useState } from "react";
import { Bell, X } from "lucide-react";
import { useLang } from "../lang";
import { dismissPrompt, notificationPermission, promptDismissed, requestNotificationPermission } from "../notifications/prefs";

// Soft inline card shown on ChatsHome until the user enables notifications
// or dismisses it once ("لاحقاً" -> localStorage).
export default function NotificationPrompt() {
  const { t } = useLang();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Only for undecided permission; "denied" is handled in settings.
    if (notificationPermission() === "default" && !promptDismissed()) setVisible(true);
  }, []);

  if (!visible) return null;

  const enable = async () => {
    if (busy) return;
    setBusy(true);
    await requestNotificationPermission();
    setBusy(false);
    setVisible(false);
  };

  const later = () => {
    dismissPrompt();
    setVisible(false);
  };

  return (
    <div
      className="card"
      style={{
        display: "flex",
        gap: 12,
        alignItems: "flex-start",
        padding: "14px 16px",
        margin: "0 0 14px",
      }}
    >
      <div
        style={{
          width: 38,
          height: 38,
          borderRadius: 12,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "rgba(125,211,252,0.14)",
          color: "#7dd3fc",
        }}
      >
        <Bell size={19} />
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 800, fontSize: 13.5, lineHeight: 1.5 }}>{t("notifPromptText")}</div>
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={enable}>
            {t("notifEnable")}
          </button>
          <button className="btn btn-ghost btn-sm" onClick={later}>
            {t("notifLater")}
          </button>
        </div>
      </div>
      <button
        className="icon-btn"
        style={{ width: 28, height: 28, flexShrink: 0 }}
        onClick={later}
        aria-label={t("close")}
      >
        <X size={15} />
      </button>
    </div>
  );
}
