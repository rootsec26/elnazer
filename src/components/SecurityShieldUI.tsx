import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Fingerprint,
  Smartphone,
  MapPin,
  AlertTriangle,
  CheckCircle,
  X,
  Clock,
  Globe,
  Activity,
} from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

// Types
export type SecurityLevel = "low" | "medium" | "high" | "critical";
export type SecurityStatus = "secure" | "warning" | "danger" | "info";

export interface SecurityNotificationProps {
  id: string;
  title: string;
  message: string;
  level: SecurityLevel;
  status: SecurityStatus;
  icon?: React.ReactNode;
  timestamp?: Date;
  actions?: {
    label: string;
    onClick: () => void;
    variant?: "primary" | "secondary" | "danger";
  }[];
  onDismiss?: () => void;
  autoDismiss?: number; // seconds
}

// Security icon mapper
const getSecurityIcon = (status: SecurityStatus, level: SecurityLevel) => {
  const iconProps = { className: "w-6 h-6" };

  switch (status) {
    case "secure":
      return <ShieldCheck {...iconProps} className="w-6 h-6 text-emerald-400" />;
    case "warning":
      return <ShieldAlert {...iconProps} className="w-6 h-6 text-amber-400" />;
    case "danger":
      return <ShieldX {...iconProps} className="w-6 h-6 text-red-400" />;
    case "info":
    default:
      return <Shield {...iconProps} className="w-6 h-6 text-blue-400" />;
  }
};

// Color scheme mapper
const getSecurityColors = (level: SecurityLevel, status: SecurityStatus) => {
  const schemes = {
    low: {
      secure: {
        bg: "from-emerald-900/90 via-emerald-800/90 to-emerald-900/90",
        border: "border-emerald-500/30",
        glow: "shadow-emerald-500/20",
        iconBg: "bg-emerald-500/20",
      },
      warning: {
        bg: "from-amber-900/90 via-amber-800/90 to-amber-900/90",
        border: "border-amber-500/30",
        glow: "shadow-amber-500/20",
        iconBg: "bg-amber-500/20",
      },
      danger: {
        bg: "from-red-900/90 via-red-800/90 to-red-900/90",
        border: "border-red-500/30",
        glow: "shadow-red-500/20",
        iconBg: "bg-red-500/20",
      },
      info: {
        bg: "from-blue-900/90 via-blue-800/90 to-blue-900/90",
        border: "border-blue-500/30",
        glow: "shadow-blue-500/20",
        iconBg: "bg-blue-500/20",
      },
    },
    medium: {
      secure: {
        bg: "from-emerald-800/95 via-emerald-700/95 to-emerald-800/95",
        border: "border-emerald-400/40",
        glow: "shadow-emerald-500/30",
        iconBg: "bg-emerald-500/30",
      },
      warning: {
        bg: "from-amber-800/95 via-amber-700/95 to-amber-800/95",
        border: "border-amber-400/40",
        glow: "shadow-amber-500/30",
        iconBg: "bg-amber-500/30",
      },
      danger: {
        bg: "from-red-800/95 via-red-700/95 to-red-800/95",
        border: "border-red-400/40",
        glow: "shadow-red-500/30",
        iconBg: "bg-red-500/30",
      },
      info: {
        bg: "from-blue-800/95 via-blue-700/95 to-blue-800/95",
        border: "border-blue-400/40",
        glow: "shadow-blue-500/30",
        iconBg: "bg-blue-500/30",
      },
    },
    high: {
      secure: {
        bg: "from-emerald-950 via-emerald-900 to-emerald-950",
        border: "border-emerald-400/50",
        glow: "shadow-emerald-500/40",
        iconBg: "bg-emerald-500/40",
      },
      warning: {
        bg: "from-amber-950 via-amber-900 to-amber-950",
        border: "border-amber-400/50",
        glow: "shadow-amber-500/40",
        iconBg: "bg-amber-500/40",
      },
      danger: {
        bg: "from-red-950 via-red-900 to-red-950",
        border: "border-red-400/50",
        glow: "shadow-red-500/40",
        iconBg: "bg-red-500/40 animate-pulse",
      },
      info: {
        bg: "from-blue-950 via-blue-900 to-blue-950",
        border: "border-blue-400/50",
        glow: "shadow-blue-500/40",
        iconBg: "bg-blue-500/40",
      },
    },
    critical: {
      secure: {
        bg: "from-emerald-950 via-emerald-900 to-emerald-950",
        border: "border-emerald-400/60",
        glow: "shadow-emerald-500/50",
        iconBg: "bg-emerald-500/50",
      },
      warning: {
        bg: "from-amber-950 via-amber-900 to-amber-950",
        border: "border-amber-400/60",
        glow: "shadow-amber-500/50",
        iconBg: "bg-amber-500/50",
      },
      danger: {
        bg: "from-red-950 via-red-900 to-red-950",
        border: "border-red-500/60",
        glow: "shadow-red-500/50 animate-pulse",
        iconBg: "bg-red-500/50 animate-pulse",
      },
      info: {
        bg: "from-blue-950 via-blue-900 to-blue-950",
        border: "border-blue-400/60",
        glow: "shadow-blue-500/50",
        iconBg: "bg-blue-500/50",
      },
    },
  };

  return schemes[level][status] || schemes.medium.info;
};

// Individual Security Notification Card
export function SecurityNotification({
  title,
  message,
  level,
  status,
  icon,
  timestamp = new Date(),
  actions,
  onDismiss,
  autoDismiss,
}: SecurityNotificationProps) {
  const { language, t, dir } = useLanguage();
  const [isVisible, setIsVisible] = useState(true);
  const [progress, setProgress] = useState(100);
  const colors = getSecurityColors(level, status);

  // Auto dismiss effect
  useEffect(() => {
    if (autoDismiss && autoDismiss > 0) {
      const duration = autoDismiss * 1000;
      const interval = 50;
      const steps = duration / interval;
      let currentStep = 0;

      const timer = setInterval(() => {
        currentStep++;
        const remaining = 100 - (currentStep / steps) * 100;
        setProgress(Math.max(0, remaining));

        if (currentStep >= steps) {
          clearInterval(timer);
          setIsVisible(false);
          setTimeout(() => onDismiss?.(), 300);
        }
      }, interval);

      return () => clearInterval(timer);
    }
  }, [autoDismiss, onDismiss]);

  const handleDismiss = () => {
    setIsVisible(false);
    setTimeout(() => onDismiss?.(), 300);
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          initial={{ opacity: 0, x: 100, scale: 0.9 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, x: 100, scale: 0.9 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className={`relative w-full max-w-md overflow-hidden rounded-xl border ${colors.border} ${colors.glow} shadow-2xl backdrop-blur-xl`}
        >
          {/* Animated background gradient */}
          <div
            className={`absolute inset-0 bg-gradient-to-br ${colors.bg}`}
            style={{ opacity: 0.95 }}
          />

          {/* Scan line animation */}
          <motion.div
            className="absolute inset-0 overflow-hidden pointer-events-none"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div
              className="absolute w-full h-px bg-gradient-to-r from-transparent via-white/20 to-transparent"
              animate={{
                top: ["0%", "100%"],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "linear",
              }}
            />
          </motion.div>

          {/* Progress bar for auto-dismiss */}
          {autoDismiss && (
            <div className="absolute top-0 left-0 right-0 h-1 bg-black/20">
              <motion.div
                className="h-full bg-white/50 dark:bg-white/[0.06]"
                initial={{ width: "100%" }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.05 }}
              />
            </div>
          )}

          {/* Content */}
          <div className="relative p-5">
            {/* Header */}
            <div className="flex items-start gap-4">
              {/* Icon */}
              <div
                className={`flex-shrink-0 w-12 h-12 rounded-xl ${colors.iconBg} backdrop-blur-sm flex items-center justify-center border border-white/10`}
              >
                {icon || getSecurityIcon(status, level)}
              </div>

              {/* Text content */}
              <div className="flex-1 min-w-0">
                <h3 className="text-white font-bold text-lg mb-1 flex items-center gap-2">
                  {title}
                  {level === "critical" && status === "danger" && (
                    <span className="px-2 py-0.5 text-xs bg-red-500/30 text-red-200 rounded-full border border-red-400/30 animate-pulse">
                      {language === "ar" ? "حرج" : "CRITICAL"}
                    </span>
                  )}
                </h3>
                <p className="text-white/70 text-sm leading-relaxed">{message}</p>

                {/* Timestamp */}
                <div className="flex items-center gap-1 mt-2 text-white/40 text-xs">
                  <Clock className="w-3 h-3" />
                  <span>
                    {timestamp.toLocaleTimeString("ar-EG", {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
              </div>

              {/* Dismiss button */}
              {onDismiss && (
                <button
                  onClick={handleDismiss}
                  className="flex-shrink-0 p-1.5 rounded-lg hover:bg-white/10 dark:hover:bg-white/[0.06] transition-colors text-white/50 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>

            {/* Actions */}
            {actions && actions.length > 0 && (
              <div className="flex gap-2 mt-4 pt-4 border-t border-white/10">
                {actions.map((action, index) => (
                  <button
                    key={index}
                    onClick={action.onClick}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                      action.variant === "danger"
                        ? "bg-red-500/20 text-red-200 hover:bg-red-500/30 border border-red-400/30"
                        : action.variant === "primary"
                        ? "bg-white/20 text-white hover:bg-white/30 border border-white/20"
                        : "bg-white/10 text-white/80 hover:bg-white/20 border border-white/10"
                    }`}
                  >
                    {action.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Decorative corner accents */}
          <div className="absolute top-0 left-0 w-20 h-20 bg-gradient-to-br from-white/5 to-transparent rounded-tl-xl pointer-events-none" />
          <div className="absolute bottom-0 right-0 w-20 h-20 bg-gradient-to-tl from-white/5 to-transparent rounded-br-xl pointer-events-none" />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Security Shield Container for multiple notifications
interface SecurityShieldContainerProps {
  notifications: SecurityNotificationProps[];
  position?: "top-right" | "top-left" | "bottom-right" | "bottom-left";
  maxNotifications?: number;
}

export function SecurityShieldContainer({
  notifications,
  position = "top-right",
  maxNotifications = 5,
}: SecurityShieldContainerProps) {
  const positionClasses = {
    "top-right": "top-4 right-4",
    "top-left": "top-4 left-4",
    "bottom-right": "bottom-4 right-4",
    "bottom-left": "bottom-4 left-4",
  };

  const visibleNotifications = notifications.slice(0, maxNotifications);

  return (
    <div
      className={`fixed ${positionClasses[position]} z-[9999] flex flex-col gap-3 pointer-events-none`}
    >
      <AnimatePresence mode="popLayout">
        {visibleNotifications.map((notification) => (
          <div key={notification.id} className="pointer-events-auto">
            <SecurityNotification {...notification} />
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}

// Security Status Badge
interface SecurityStatusBadgeProps {
  status: SecurityStatus;
  level: SecurityLevel;
  text: string;
  showIcon?: boolean;
}

export function SecurityStatusBadge({
  status,
  level,
  text,
  showIcon = true,
}: SecurityStatusBadgeProps) {
  const colors = getSecurityColors(level, status);

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${colors.border} ${colors.iconBg} backdrop-blur-sm`}
    >
      {showIcon && getSecurityIcon(status, level)}
      <span className="text-sm font-medium text-white">{text}</span>
    </div>
  );
}

// Security Shield Banner (for page headers)
interface SecurityShieldBannerProps {
  title: string;
  description: string;
  status: SecurityStatus;
  level: SecurityLevel;
  icon?: React.ReactNode;
}

export function SecurityShieldBanner({
  title,
  description,
  status,
  level,
  icon,
}: SecurityShieldBannerProps) {
  const colors = getSecurityColors(level, status);

  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      className={`relative overflow-hidden rounded-2xl border ${colors.border} ${colors.glow} shadow-xl`}
    >
      <div className={`absolute inset-0 bg-gradient-to-r ${colors.bg}`} />

      <div className="relative p-6">
        <div className="flex items-center gap-4">
          <div
            className={`w-16 h-16 rounded-2xl ${colors.iconBg} backdrop-blur-sm flex items-center justify-center border border-white/10`}
          >
            {icon || getSecurityIcon(status, level)}
          </div>

          <div>
            <h2 className="text-2xl font-bold text-white mb-1">{title}</h2>
            <p className="text-white/70">{description}</p>
          </div>
        </div>
      </div>

      {/* Animated border glow */}
      <motion.div
        className="absolute inset-0 rounded-2xl pointer-events-none"
        style={{
          background: `linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)`,
          backgroundSize: "200% 100%",
        }}
        animate={{
          backgroundPosition: ["200% 0", "-200% 0"],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "linear",
        }}
      />
    </motion.div>
  );
}

// Device Security Card
interface DeviceSecurityCardProps {
  deviceName: string;
  deviceType: "mobile" | "desktop" | "tablet";
  location: string;
  ipAddress: string;
  lastActive: Date;
  isTrusted: boolean;
  isCurrentDevice: boolean;
  onTrustToggle?: () => void;
  onRemove?: () => void;
}

export function DeviceSecurityCard({
  deviceName,
  deviceType,
  location,
  ipAddress,
  lastActive,
  isTrusted,
  isCurrentDevice,
  onTrustToggle,
  onRemove,
}: DeviceSecurityCardProps) {
  const { language, t, dir } = useLanguage();
  const getDeviceIcon = () => {
    const props = { className: "w-5 h-5 text-white/70" };
    switch (deviceType) {
      case "mobile":
        return <Smartphone {...props} />;
      case "tablet":
        return <Smartphone {...props} />;
      case "desktop":
      default:
        return <Globe {...props} />;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="relative overflow-hidden rounded-xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm p-4"
    >
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
            {getDeviceIcon()}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-slate-900 dark:text-white">{deviceName}</h4>
              {isCurrentDevice && (
                <span className="px-2 py-0.5 text-xs bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full border border-emerald-200 dark:border-emerald-500/30">
                  {language === "ar" ? "الجهاز الحالي" : "Current Device"}
                </span>
              )}
              {isTrusted ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              )}
            </div>

            <div className="flex items-center gap-3 mt-1 text-sm text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {location}
              </span>
              <span className="flex items-center gap-1">
                <Fingerprint className="w-3 h-3" />
                {ipAddress}
              </span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
              {language === "ar" ? "آخر نشاط:" : "Last active:"} {lastActive.toLocaleString(language === "ar" ? "ar-EG" : "en-US")}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <button
            onClick={onTrustToggle}
            className={`p-2 rounded-lg transition-colors ${
              isTrusted
                ? "bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                : "bg-slate-800 text-slate-400 hover:bg-slate-700"
            }`}
            title={isTrusted ? (language === "ar" ? "إلغاء توثيق الجهاز" : "Untrust device") : (language === "ar" ? "توثيق الجهاز" : "Mark as trusted")}
          >
            {isTrusted ? (
              <Unlock className="w-4 h-4" />
            ) : (
              <Lock className="w-4 h-4" />
            )}
          </button>

          {!isCurrentDevice && (
            <button
              onClick={onRemove}
              className="p-2 rounded-lg bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
              title={language === "ar" ? "إزالة الجهاز" : "Remove device"}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// Security Activity Timeline Item
interface SecurityActivityItemProps {
  type: "login" | "logout" | "suspicious" | "blocked" | "verified";
  title: string;
  description: string;
  timestamp: Date;
  location?: string;
  device?: string;
}

export function SecurityActivityItem({
  type,
  title,
  description,
  timestamp,
  location,
  device,
}: SecurityActivityItemProps) {
  const getTypeConfig = () => {
    switch (type) {
      case "login":
        return {
          icon: <CheckCircle className="w-4 h-4" />,
          color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        };
      case "logout":
        return {
          icon: <X className="w-4 h-4" />,
          color: "bg-slate-500/20 text-slate-400 dark:text-slate-500 border-slate-500/30",
        };
      case "suspicious":
        return {
          icon: <AlertTriangle className="w-4 h-4" />,
          color: "bg-amber-500/20 text-amber-400 border-amber-500/30",
        };
      case "blocked":
        return {
          icon: <ShieldX className="w-4 h-4" />,
          color: "bg-red-500/20 text-red-400 border-red-500/30",
        };
      case "verified":
        return {
          icon: <ShieldCheck className="w-4 h-4" />,
          color: "bg-blue-500/20 text-blue-400 border-blue-500/30",
        };
    }
  };

  const config = getTypeConfig();

  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <div
          className={`w-8 h-8 rounded-full flex items-center justify-center border ${config.color}`}
        >
          {config.icon}
        </div>
        <div className="w-px h-full bg-slate-800 mt-2" />
      </div>

      <div className="flex-1 pb-6">
        <div className="flex items-start justify-between">
          <div>
            <h4 className="font-medium text-white">{title}</h4>
            <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">{description}</p>

            {(location || device) && (
              <div className="flex items-center gap-3 mt-2 text-xs text-slate-500 dark:text-slate-400">
                {location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {location}
                  </span>
                )}
                {device && (
                  <span className="flex items-center gap-1">
                    <Smartphone className="w-3 h-3" />
                    {device}
                  </span>
                )}
              </div>
            )}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            {timestamp.toLocaleTimeString("ar-EG", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>
        </div>
      </div>
    </div>
  );
}

export default SecurityNotification;
