import { useChatAuth } from "../auth";
import { useLang } from "../lang";

const PLATFORM_URL = "https://elnazer.vercel.app";

export default function LoginScreen() {
  const { signInWithGoogle } = useChatAuth();
  const { t } = useLang();

  return (
    <div className="login-wrap">
      <img src="/chat/brand-logo.png" alt="Al-Nazir" className="login-logo" />
      <div>
        <div className="login-title">{t("appName")}</div>
        <div className="login-sub">{t("appTagline")}</div>
      </div>
      <h2 style={{ fontSize: 18, margin: "8px 0 0" }}>{t("loginTitle")}</h2>
      <p className="login-sub" style={{ marginTop: 4 }}>{t("loginSubtitle")}</p>
      <button className="btn btn-primary" style={{ minWidth: 260 }} onClick={() => signInWithGoogle().catch(() => {})}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.6 16 19 13 24 13c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.4 0 10.3-2.1 14-5.5l-6.5-5.4C29.5 35.2 26.9 36 24 36c-5.2 0-9.6-3.3-11.3-8.1l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.5 5.4C41 35.4 44 30.2 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {t("loginButton")}
      </button>
      <a
        href={PLATFORM_URL}
        target="_blank"
        rel="noreferrer"
        style={{ color: "var(--muted)", fontSize: 13, textDecoration: "none", marginTop: 8 }}
      >
        {t("goToPlatform")}
      </a>
    </div>
  );
}
