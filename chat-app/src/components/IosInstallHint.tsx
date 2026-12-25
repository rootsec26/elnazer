import { useEffect, useState } from "react";
import { Share, PlusSquare, X } from "lucide-react";

const DISMISS_KEY = "alnazir-chat-ios-hint-dismissed";

function isIosSafari() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isIos = /iphone|ipad|ipod/i.test(ua);
  // iPadOS 13+ reports as Mac — detect multi-touch Macintosh.
  const isIpadOs = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const isStandalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as { standalone?: boolean }).standalone === true;
  return (isIos || isIpadOs) && !isStandalone;
}

export default function IosInstallHint() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      if (isIosSafari() && !localStorage.getItem(DISMISS_KEY)) setVisible(true);
    } catch {
      /* storage unavailable — stay hidden */
    }
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
    setVisible(false);
  };

  return (
    <div className="ios-hint" role="dialog" aria-label="Add to Home Screen">
      <button className="ios-hint-close" onClick={dismiss} aria-label="Close">
        <X size={16} />
      </button>
      <div className="ios-hint-title">ثبّت الناظر شات على الآيفون</div>
      <div className="ios-hint-steps">
        <span className="ios-hint-step">
          <Share size={15} /> اضغط زر المشاركة
        </span>
        <span className="ios-hint-arrow">←</span>
        <span className="ios-hint-step">
          <PlusSquare size={15} /> إضافة إلى الشاشة الرئيسية
        </span>
      </div>
      <div className="ios-hint-sub">هيتفتح كتطبيق مستقل بأيقونته — من غير سفاري</div>
    </div>
  );
}
