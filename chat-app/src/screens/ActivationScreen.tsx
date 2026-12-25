import type { MyActivationStatus } from "../shared";
import { useChatAuth } from "../auth";
import { useLang } from "../lang";
import { ShieldAlert } from "lucide-react";

const PLATFORM_URL = "https://elnazer.vercel.app";

export default function ActivationScreen({ status }: { status: MyActivationStatus }) {
  const { signOut } = useChatAuth();
  const { t } = useLang();

  const message =
    status.account_status === "pending"
      ? t("blockedPending")
      : status.account_status === "rejected"
        ? t("blockedRejected")
        : status.account_status === "suspended"
          ? t("blockedSuspended")
          : t("blockedGeneric");

  return (
    <div className="centered">
      <div className="status-icon" style={{ background: "rgba(251,191,36,0.14)" }}>
        <ShieldAlert size={36} color="var(--amber)" />
      </div>
      <h2 style={{ margin: 0, fontSize: 20 }}>{t("blockedTitle")}</h2>
      <p className="muted" style={{ maxWidth: 340, lineHeight: 1.8, fontSize: 14 }}>
        {message}
      </p>
      <a className="btn btn-primary" href={`${PLATFORM_URL}/verify-account`} target="_blank" rel="noreferrer">
        {t("goToPlatform")}
      </a>
      <button className="btn btn-ghost btn-sm" onClick={() => signOut().catch(() => {})}>
        {t("signOut")}
      </button>
    </div>
  );
}
