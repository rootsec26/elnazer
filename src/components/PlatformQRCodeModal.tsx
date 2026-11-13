import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { X, QrCode, Link2, Check } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useLanguage } from "../contexts/LanguageContext";

const PLATFORM_URL = window.location.origin;

interface PlatformQRCodeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function PlatformQRCodeModal({ isOpen, onClose }: PlatformQRCodeModalProps) {
  const { language, t, dir } = useLanguage();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PLATFORM_URL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-card rounded-3xl border border-border shadow-2xl p-6 sm:p-8 max-w-md w-full overflow-hidden text-center"
            initial={{ opacity: 0, scale: 0.9, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
          >
            {/* Subtle top gradient accent */}
            <div className="absolute -top-12 -left-12 w-40 h-40 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Close Icon */}
            <button
              type="button"
              onClick={onClose}
              aria-label={language === "ar" ? "إغلاق نافذة رمز QR" : "Close QR popup"}
              className="absolute top-4 right-4 p-2 text-slate-400 dark:text-muted-foreground hover:text-slate-600 dark:hover:text-muted-foreground dark:hover:text-foreground hover:bg-muted dark:hover:bg-muted rounded-full transition-all cursor-pointer z-10"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Header */}
            <div className="relative">
              <span className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-500/10 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 dark:text-amber-400 border border-amber-200/60 dark:border-amber-500/60 dark:border-amber-500/30 flex items-center justify-center mx-auto mb-3 shadow-sm">
                <QrCode className="h-6 w-6" />
              </span>
              <h3 className="text-xl font-extrabold text-foreground tracking-tight">
                {language === "ar" ? "افتح المنصة على الموبايل" : "Open the platform on mobile"}
              </h3>
              <p className="text-xs font-semibold text-muted-foreground dark:text-muted-foreground mt-1">
                {language === "ar" ? "امسح الـ QR Code بكاميرا الموبايل للدخول المباشر" : "Scan the QR Code with your phone camera for direct access"}
              </p>
            </div>

            {/* QR Code Frame */}
            <div className="relative">
              <div className="p-4 bg-slate-50 dark:bg-muted dark:bg-muted rounded-2xl border border-border/80 dark:border-border shadow-inner inline-block my-4">
                <QRCodeSVG
                  value={PLATFORM_URL}
                  size={196}
                  level="H"
                  marginSize={2}
                  imageSettings={{
                    src: "/alnazer_logo.png.jpeg",
                    height: 30,
                    width: 30,
                    excavate: true,
                  }}
                />
              </div>
              <div className="absolute -top-1 -right-1 w-5 h-5 rounded-lg border border-border dark:border-border bg-card dark:bg-card shadow-sm" />
            </div>

            {/* Domain Pill */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-muted dark:bg-muted rounded-full text-xs font-mono font-medium text-slate-600 dark:text-muted-foreground dark:text-muted-foreground border border-border dark:border-border mb-2">
              <Link2 className="h-3 w-3 text-slate-400 dark:text-muted-foreground dark:text-muted-foreground" />
              {PLATFORM_URL.replace(/^https?:\/\//, "")}
            </div>

            {/* Copy Link Button */}
            <button
              type="button"
              onClick={handleCopy}
              className="w-full bg-foreground hover:opacity-90 text-background font-bold text-sm py-3 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" />
                  <span>{language === "ar" ? "تم نسخ الرابط!" : "Link copied!"}</span>
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" />
                  <span>{language === "ar" ? "نسخ رابط المنصة" : "Copy platform link"}</span>
                </>
              )}
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default PlatformQRCodeModal;