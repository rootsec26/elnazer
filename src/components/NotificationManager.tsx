import {
  useState,
  useEffect,
  createContext,
  useContext,
  ReactNode,
} from "react";
import { Bell, BellOff, FileText, Newspaper, Clock, MessageSquare, Shield, Zap, Info } from "lucide-react";
import { useLanguage } from "../contexts/LanguageContext";

interface NotificationContextType {
  permission: NotificationPermission;
  requestPermission: () => Promise<NotificationPermission>;
  sendNotification: (title: string, options?: NotificationOptions) => void;
  showNotificationPrompt: boolean;
  dismissPrompt: () => void;
  isSupported: boolean;
}

const NotificationContext = createContext<NotificationContextType | undefined>(
  undefined
);

export function useNotifications() {
  const context = useContext(NotificationContext);
  if (context === undefined) {
    throw new Error(
      "useNotifications must be used within a NotificationProvider"
    );
  }
  return context;
}

interface NotificationProviderProps {
  children: ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const { language, t, dir } = useLanguage();
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [showPrompt, setShowPrompt] = useState(false);
  const [isSupported] = useState(() => "Notification" in window);

  useEffect(() => {
    if (isSupported) {
      setPermission(Notification.permission);

      // If permission is default and not dismissed before, show prompt
      const hasDismissed = localStorage.getItem(
        "notification-prompt-dismissed"
      );
      if (Notification.permission === "default" && !hasDismissed) {
        setShowPrompt(true);
      }

      // Register Service Worker if not already registered (production only to avoid HMR issues)
      if (
        "serviceWorker" in navigator &&
        Notification.permission === "granted" &&
        !import.meta.env.DEV
      ) {
        navigator.serviceWorker
          .register("/sw.js")
          .then((registration) => {
            // Force update service worker to avoid cached issues
            registration.update();
          })
          .catch((error) => {
            console.error("Service Worker registration failed:", error);
          });
      }
    }
  }, [isSupported]);

  const requestPermission = async (): Promise<NotificationPermission> => {
    if (!isSupported) return "denied";

    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setShowPrompt(false);

      if (result === "granted") {
        // Register Service Worker if not registered (production only)
        if ("serviceWorker" in navigator && !import.meta.env.DEV) {
          const registration = await navigator.serviceWorker.register("/sw.js");
        }
      }

      return result;
    } catch (error) {
      console.error("Error requesting notification permission:", error);
      return "denied";
    }
  };

  const sendNotification = (
    title: string,
    options: NotificationOptions = {}
  ) => {
    if (!isSupported || permission !== "granted") return;

    const defaultOptions: NotificationOptions = {
      body:
        language === "ar"
          ? "إشعار جديد من الناظر"
          : "New notification from Al-Nazir",
      icon: "/icon-192x192.png",
      badge: "/icon-192x192.png",
      tag: "alnazir-notification",
      requireInteraction: false,
      ...options,
    };

    // If app is in foreground, use regular notifications
    if (document.visibilityState === "visible") {
      new Notification(title, defaultOptions);
    } else {
      // If app is in background, use Service Worker
      navigator.serviceWorker.controller?.postMessage({
        type: "NOTIFICATION_REQUEST",
        payload: { title, ...defaultOptions },
      });
    }
  };

  const dismissPrompt = () => {
    setShowPrompt(false);
    localStorage.setItem("notification-prompt-dismissed", "true");
  };

  const value: NotificationContextType = {
    permission,
    requestPermission,
    sendNotification,
    showNotificationPrompt: showPrompt,
    dismissPrompt,
    isSupported,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

// Component for requesting notification permission
export function NotificationPrompt() {
  const { language, t, dir } = useLanguage();
  const {
    showNotificationPrompt,
    requestPermission,
    dismissPrompt,
    isSupported,
  } = useNotifications();

  if (!showNotificationPrompt || !isSupported) return null;

  const handleAllow = async () => {
    await requestPermission();
  };

  const handleDeny = () => {
    dismissPrompt();
  };

  return (
    <div className="fixed bottom-20 left-3 right-3 sm:left-4 sm:right-4 z-40 md:left-auto md:right-24 md:w-96">
      <div className="bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-500/30 dark:border-blue-800 rounded-lg shadow-lg p-3 sm:p-4">
        <div className="flex items-start space-x-3 rtl:space-x-reverse">
          <div className="bg-blue-100 dark:bg-blue-500/15 dark:bg-blue-800 p-2 rounded-full">
            <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400 dark:text-blue-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-300 dark:text-blue-100">
              {language === "ar" ? "تفعيل الإشعارات" : "Enable Notifications"}
            </h3>
            <p className="text-xs text-blue-700 dark:text-blue-400 dark:text-blue-300 mt-1">
              {language === "ar"
                ? "احصل على تنبيه عند وجود ملخصات أو أخبار جديدة"
                : "Get notified when there are new summaries or news"}
            </p>
          </div>
        </div>
        <div className="mt-3 flex space-x-2 rtl:space-x-reverse">
          <button
            onClick={handleAllow}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors"
          >
            {language === "ar" ? "تفعيل" : "Enable"}
          </button>
          <button
            onClick={handleDeny}
            className="text-blue-600 dark:text-blue-400 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 dark:hover:text-blue-200 text-sm font-medium py-2 px-4"
          >
            {language === "ar" ? "بعدين" : "Later"}
          </button>
        </div>
      </div>
    </div>
  );
}

// Notification toggle button component for header or settings
export function NotificationToggle() {
  const { language, t, dir } = useLanguage();
  const { permission, requestPermission, sendNotification, dismissPrompt } =
    useNotifications();
  const [isLoading, setIsLoading] = useState(false);

  const handleToggle = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    if (isLoading) {
      return; // Prevent multiple clicks
    }

    setIsLoading(true);
    try {
      if (permission === "default" || permission === "denied") {
        // Request permission directly from browser
        if (!("Notification" in window)) {
          console.error("This browser does not support notifications");
          alert(
            language === "ar"
              ? "متصفحك لا يدعم الإشعارات"
              : "Your browser does not support notifications"
          );
          return;
        }

        const result = await requestPermission();

        if (result === "granted") {
          // Register Service Worker if not already registered (production only)
          if ("serviceWorker" in navigator && !import.meta.env.DEV) {
            try {
              const registration = await navigator.serviceWorker.register(
                "/sw.js"
              );

              // Hide prompt if visible
              dismissPrompt();
            } catch (swError) {
              console.error("Service Worker registration failed:", swError);
            }
          }
        } else if (result === "denied") {
          // Show detailed message to user
          const message = language === "ar"
            ? `تم رفض إذن الإشعارات.

لإعادة تفعيل الإشعارات:
• كروم: انقر على أيقونة القفل في شريط العنوان ← إعدادات الموقع ← الإشعارات
• فايرفوكس: انقر على أيقونة القفل في شريط العنوان ← الإشعارات
• سفاري: سفاري ← التفضيلات ← الخصوصية ← إدارة بيانات المواقع

أو اضغط على أيقونة الجرس مرة أخرى للمحاولة.`
            : `Notification permission denied.

To re-enable notifications:
• Chrome: Click the lock icon in address bar → Site Settings → Notifications
• Firefox: Click the lock icon in address bar → Notifications
• Safari: Safari → Preferences → Privacy → Manage Website Data

Or click the bell icon again to try again.`;

          alert(message);
        }
      } else if (permission === "granted") {
        // Test notifications
        sendNotification(language === "ar" ? "اختبار الإشعارات" : "Notification Test", {
          body: language === "ar"
            ? "ده إشعار تجريبي من الناظر"
            : "This is a test notification from Al-Nazir",
          tag: "test-notification",
        });
      }
    } catch (error) {
      console.error("Error in handleToggle:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getTitle = () => {
    if (isLoading) return language === "ar" ? "بطلب الإذن..." : "Requesting permission...";
    if (permission === "granted")
      return language === "ar"
        ? "الإشعارات مفعّلة - اضغط للاختبار"
        : "Notifications enabled - Click to test";
    if (permission === "denied")
      return language === "ar"
        ? "تم حظر الإشعارات - اضغط لجرّب تاني"
        : "Notifications blocked - Click to try again";
    return language === "ar" ? "اضغط لتفعيل الإشعارات" : "Click to enable notifications";
  };

  const getIconColor = () => {
    if (permission === "granted") return "text-green-600 dark:text-green-400 dark:text-green-400";
    if (permission === "denied") return "text-red-500 dark:text-red-400 dark:text-red-400";
    return "text-gray-400 dark:text-muted-foreground";
  };

  return (
    <button
      onClick={handleToggle}
      disabled={isLoading}
      className={`p-2 rounded-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${
        permission === "granted"
          ? "hover:bg-green-50 dark:hover:bg-green-500/10 dark:hover:bg-green-900/20 text-green-600 dark:text-green-400 dark:text-green-400"
          : "hover:bg-gray-100 dark:hover:bg-muted dark:hover:bg-gray-800 text-gray-400 dark:text-muted-foreground hover:text-gray-600 dark:hover:text-muted-foreground dark:hover:text-gray-300"
      }`}
      title={getTitle()}
      aria-label={getTitle()}
      type="button"
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-gray-400 dark:border-white/15 border-t-transparent rounded-full animate-spin" />
      ) : permission === "granted" ? (
        <Bell className={`w-5 h-5 ${getIconColor()}`} />
      ) : (
        <BellOff className={`w-5 h-5 ${getIconColor()}`} />
      )}
    </button>
  );
}

// Custom Toggle Switch Component
function ToggleSwitch({ checked, onChange, disabled = false }: { checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => !disabled && onChange(!checked)}
      disabled={disabled}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 ${
        checked ? 'bg-blue-600' : 'bg-slate-200 dark:bg-white/10'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:ring-2 hover:ring-blue-300'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-card shadow-lg transition-all duration-300 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

// Notification settings component - UNIQUE DESIGN
export function NotificationSettings() {
  const { language, t, dir } = useLanguage();
  const { permission, requestPermission, isSupported } = useNotifications();
  const [settings, setSettings] = useState({
    newSummaries: true,
    newNews: true,
    appeals: true,
    systemUpdates: false,
    quizReminders: true,
    securityAlerts: true,
  });

  useEffect(() => {
    // Load settings from localStorage
    const savedSettings = localStorage.getItem("notification-settings");
    if (savedSettings) {
      setSettings({ ...settings, ...JSON.parse(savedSettings) });
    }
  }, []);

  const updateSetting = (key: keyof typeof settings, value: boolean) => {
    const newSettings = { ...settings, [key]: value };
    setSettings(newSettings);
    localStorage.setItem("notification-settings", JSON.stringify(newSettings));
  };

  if (!isSupported) {
    return (
      <div className="p-6 bg-amber-500/10 border border-amber-500/30 rounded-xl">
        <div className="flex items-center gap-3">
          <BellOff className="w-6 h-6 text-amber-400 dark:text-amber-300" />
          <p className="text-amber-400 dark:text-amber-300 font-medium">
            {language === "ar"
              ? "متصفحك لا يدعم الإشعارات"
              : "Your browser does not support notifications"}
          </p>
        </div>
      </div>
    );
  }

  const notificationTypes = [
    {
      key: 'newSummaries' as const,
      title: language === 'ar' ? 'ملخصات جديدة' : 'New Summaries',
      description:
        language === 'ar'
          ? 'احصل على تنبيه عند ضيف مواد دراسية جديدة'
          : 'Get notified when new study materials are added',
      icon: FileText,
      bgColor: 'bg-blue-50/50 dark:bg-blue-500/50',
      borderColor: 'border-blue-100/60',
      iconBg: 'bg-blue-100 dark:bg-blue-500/15',
      iconColor: 'text-blue-600 dark:text-blue-400'
    },
    {
      key: 'newNews' as const,
      title: language === 'ar' ? 'أخبار المنصة' : 'Platform News',
      description:
        language === 'ar'
          ? 'إعلانات وتحديثات مهمة'
          : 'Important announcements and updates',
      icon: Newspaper,
      bgColor: 'bg-amber-50/50 dark:bg-amber-500/50',
      borderColor: 'border-amber-100/60',
      iconBg: 'bg-amber-100 dark:bg-amber-500/15',
      iconColor: 'text-amber-600 dark:text-amber-400'
    },
    {
      key: 'quizReminders' as const,
      title: language === 'ar' ? 'تذكيرات الاختبارات' : 'Quiz Reminders',
      description:
        language === 'ar'
          ? 'تذكيرات بالاختبارات الجاية'
          : 'Reminders for upcoming quizzes and exams',
      icon: Clock,
      bgColor: 'bg-purple-50/50 dark:bg-purple-500/50',
      borderColor: 'border-purple-100/60',
      iconBg: 'bg-purple-100 dark:bg-purple-500/15',
      iconColor: 'text-purple-600 dark:text-purple-400'
    },
    {
      key: 'appeals' as const,
      title: language === 'ar' ? 'التظلّمات والدعم' : 'Appeals & Support',
      description:
        language === 'ar'
          ? 'تحديثات حول تذاكر الدعم والتظلّمات'
          : 'Updates on your support tickets and appeals',
      icon: MessageSquare,
      bgColor: 'bg-emerald-50/50 dark:bg-emerald-500/50',
      borderColor: 'border-emerald-100/60',
      iconBg: 'bg-emerald-100 dark:bg-emerald-500/15',
      iconColor: 'text-emerald-600 dark:text-emerald-400'
    },
    {
      key: 'securityAlerts' as const,
      title: language === 'ar' ? 'تنبيهات الأمان' : 'Security Alerts',
      description:
        language === 'ar'
          ? 'إشعارات تسجيل الدخول وتحذيرات الأمان'
          : 'Login notifications and security warnings',
      icon: Shield,
      bgColor: 'bg-rose-50/50 dark:bg-rose-500/50',
      borderColor: 'border-rose-100/60',
      iconBg: 'bg-rose-100 dark:bg-rose-500/15',
      iconColor: 'text-rose-600 dark:text-rose-400'
    },
    {
      key: 'systemUpdates' as const,
      title: language === 'ar' ? 'تحديثات النظام' : 'System Updates',
      description:
        language === 'ar'
          ? 'ميزات جديدة وتحسينات المنصة'
          : 'New features and platform improvements',
      icon: Zap,
      bgColor: 'bg-slate-50 dark:bg-muted',
      borderColor: 'border-border/60',
      iconBg: 'bg-slate-200 dark:bg-white/10',
      iconColor: 'text-slate-600 dark:text-muted-foreground'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Master Toggle */}
      <div className="flex items-center justify-between p-4 bg-emerald-50/60 dark:bg-emerald-500/60 border border-emerald-100 rounded-xl">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg ${permission === 'granted' ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400' : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-muted-foreground'} flex items-center justify-center transition-all`}>
            {permission === 'granted' ? (
              <Bell className="w-5 h-5" />
            ) : (
              <BellOff className="w-5 h-5" />
            )}
          </div>
          <div>
            <h4 className="font-semibold text-slate-800 dark:text-foreground">
              {permission === 'granted'
                ? language === 'ar' ? 'الإشعارات مفعّلة' : 'Notifications Enabled'
                : language === 'ar' ? 'الإشعارات معطّلة' : 'Notifications Disabled'}
            </h4>
            <p className="text-sm text-muted-foreground">
              {permission === 'granted'
                ? language === 'ar' ? 'إنت تتلقى الإشعارات' : 'You are receiving notifications'
                : language === 'ar' ? 'فعّل للحصول على التحديثات' : 'Enable to get updates'}
            </p>
          </div>
        </div>
        <ToggleSwitch
          checked={permission === 'granted'}
          onChange={async (checked) => {
            if (checked) {
              await requestPermission();
            } else {
              alert(language === 'ar'
                ? `لتعطيل الإشعارات، استخدم إعدادات المتصفح:

كروم: انقر على أيقونة القفل في شريط العنوان ← إعدادات الموقع ← الإشعارات
فايرفوكس: انقر على أيقونة القفل ← الأذونات ← الإشعارات
سفاري: التفضيلات ← المواقع ← الإشعارات`
                : 'To disable notifications, please use your browser settings:\n\nChrome: Click the lock icon in the address bar → Site Settings → Notifications\nFirefox: Click the lock icon → Permissions → Notifications\nSafari: Preferences → Websites → Notifications');
            }
          }}
        />
      </div>

      {/* Permission Button (if not granted) */}
      {permission !== 'granted' && (
        <button
          onClick={requestPermission}
          className="w-full py-3 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium rounded-xl transition-all"
        >
          {language === 'ar' ? 'تفعيل الإشعارات' : 'Enable Notifications'}
        </button>
      )}

      {/* Notification Types Grid */}
      {permission === 'granted' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {notificationTypes.map((type) => {
            const Icon = type.icon;
            const isEnabled = settings[type.key];

            return (
              <div
                key={type.key}
                className={`relative p-3.5 rounded-xl border transition-all duration-300 cursor-pointer ${
                  isEnabled
                    ? `${type.bgColor} ${type.borderColor}`
                    : 'bg-slate-50 dark:bg-muted border-border/60'
                }`}
                onClick={() => updateSetting(type.key, !isEnabled)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
                      isEnabled ? `${type.iconBg} ${type.iconColor}` : 'bg-slate-200 dark:bg-white/10 text-slate-600 dark:text-muted-foreground'
                    }`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h5 className={`font-semibold text-sm transition-colors ${isEnabled ? 'text-slate-800 dark:text-foreground' : 'text-muted-foreground'}`}>
                        {type.title}
                      </h5>
                      <p className={`text-xs mt-0.5 transition-colors ${isEnabled ? 'text-muted-foreground' : 'text-slate-400 dark:text-muted-foreground'}`}>
                        {type.description}
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={isEnabled}
                    onChange={(value) => updateSetting(type.key, value)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Info Footer */}
      <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-muted-foreground">
        <Info className="w-4 h-4" />
        <p>
          {language === 'ar'
            ? 'اضغط على أي بطاقة لتبديل نوع الإشعار'
            : 'Click on any card to toggle notification type'}
        </p>
      </div>
    </div>
  );
}

