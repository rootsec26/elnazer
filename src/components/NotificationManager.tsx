import {
  useState,
  useEffect,
  createContext,
  useContext,
  ReactNode,
} from "react";
import { Bell, BellOff, FileText, Newspaper, Clock, MessageSquare, Shield, Zap, Info } from "lucide-react";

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
            console.log(
              "Service Worker registered for notifications:",
              registration
            );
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
          console.log(
            "Service Worker registered for notifications:",
            registration
          );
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
      body: "New notification from Al-Nazir",
      icon: "/logo.png",
      badge: "/logo.png",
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
    <div className="fixed bottom-20 left-3 right-3 sm:left-4 sm:right-4 z-40 md:left-auto md:right-4 md:w-96">
      <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg shadow-lg p-3 sm:p-4">
        <div className="flex items-start space-x-3 rtl:space-x-reverse">
          <div className="bg-blue-100 dark:bg-blue-800 p-2 rounded-full">
            <Bell className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="flex-1">
            <h3 className="text-sm font-semibold text-blue-900 dark:text-blue-100">
              Enable Notifications
            </h3>
            <p className="text-xs text-blue-700 dark:text-blue-300 mt-1">
              Get notified when there are new summaries or news
            </p>
          </div>
        </div>
        <div className="mt-3 flex space-x-2 rtl:space-x-reverse">
          <button
            onClick={handleAllow}
            className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium py-2 px-4 rounded-md transition-colors"
          >
            Enable
          </button>
          <button
            onClick={handleDeny}
            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-200 text-sm font-medium py-2 px-4"
          >
            Later
          </button>
        </div>
      </div>
    </div>
  );
}

// Notification toggle button component for header or settings
export function NotificationToggle() {
  const { permission, requestPermission, sendNotification, dismissPrompt } =
    useNotifications();
  const [isLoading, setIsLoading] = useState(false);

  const handleToggle = async (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    console.log(
      "NotificationToggle clicked, permission:",
      permission,
      "isLoading:",
      isLoading
    );

    if (isLoading) {
      console.log("Already loading, ignoring click");
      return; // Prevent multiple clicks
    }

    setIsLoading(true);
    try {
      if (permission === "default" || permission === "denied") {
        console.log("Requesting notification permission directly...");

        // Request permission directly from browser
        if (!("Notification" in window)) {
          console.error("This browser does not support notifications");
          alert("Your browser does not support notifications");
          return;
        }

        const result = await requestPermission();
        console.log("Permission request result:", result);

        if (result === "granted") {
          console.log("Notifications granted, registering service worker...");

          // Register Service Worker if not already registered (production only)
          if ("serviceWorker" in navigator && !import.meta.env.DEV) {
            try {
              const registration = await navigator.serviceWorker.register(
                "/sw.js"
              );
              console.log(
                "Service Worker registered for notifications:",
                registration
              );

              // Hide prompt if visible
              dismissPrompt();
            } catch (swError) {
              console.error("Service Worker registration failed:", swError);
            }
          }
        } else if (result === "denied") {
          console.log("Notifications denied by user");

          // Show detailed message to user
          const message = `Notification permission denied.

To re-enable notifications:
• Chrome: Click the lock icon in address bar → Site Settings → Notifications
• Firefox: Click the lock icon in address bar → Notifications
• Safari: Safari → Preferences → Privacy → Manage Website Data

Or click the bell icon again to try again.`;

          alert(message);
        } else {
          console.log("Notification permission:", result);
        }
      } else if (permission === "granted") {
        console.log("Sending test notification...");
        // Test notifications
        sendNotification("Notification Test", {
          body: "This is a test notification from Al-Nazir",
          tag: "test-notification",
        });
        console.log("Test notification sent");
      }
    } catch (error) {
      console.error("Error in handleToggle:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const getTitle = () => {
    if (isLoading) return "Requesting permission...";
    if (permission === "granted") return "Notifications enabled - Click to test";
    if (permission === "denied")
      return "Notifications blocked - Click to try again";
    return "Click to enable notifications";
  };

  const getIconColor = () => {
    if (permission === "granted") return "text-green-600 dark:text-green-400";
    if (permission === "denied") return "text-red-500 dark:text-red-400";
    return "text-gray-400";
  };

  return (
    <button
      onClick={handleToggle}
      disabled={isLoading}
      className={`p-2 rounded-md transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-800 ${
        permission === "granted"
          ? "hover:bg-green-50 dark:hover:bg-green-900/20 text-green-600 dark:text-green-400"
          : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
      }`}
      title={getTitle()}
      aria-label={getTitle()}
      type="button"
    >
      {isLoading ? (
        <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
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
        checked ? 'bg-brand-gold' : 'bg-gray-700'
      } ${disabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer hover:ring-2 hover:ring-brand-gold/30'}`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition-all duration-300 ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

// Notification settings component - UNIQUE DESIGN
export function NotificationSettings() {
  const { permission, requestPermission, isSupported } = useNotifications();
  const [settings, setSettings] = useState({
    newSummaries: true,
    newNews: true,
    appeals: true,
    systemUpdates: false,
    quizReminders: true,
    securityAlerts: true,
  });
  const [hoveredCard, setHoveredCard] = useState<string | null>(null);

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
          <BellOff className="w-6 h-6 text-amber-400" />
          <p className="text-amber-400 font-medium">
            Your browser does not support notifications
          </p>
        </div>
      </div>
    );
  }

  const notificationTypes = [
    {
      key: 'newSummaries' as const,
      title: 'New Summaries',
      description: 'Get notified when new study materials are added',
      icon: FileText,
      color: 'brand-blue',
      bgColor: 'bg-brand-blue/10',
      borderColor: 'border-brand-blue/30',
      iconColor: 'text-brand-blue'
    },
    {
      key: 'newNews' as const,
      title: 'Platform News',
      description: 'Important announcements and updates',
      icon: Newspaper,
      color: 'brand-gold',
      bgColor: 'bg-brand-gold/10',
      borderColor: 'border-brand-gold/30',
      iconColor: 'text-brand-gold'
    },
    {
      key: 'quizReminders' as const,
      title: 'Quiz Reminders',
      description: 'Reminders for upcoming quizzes and exams',
      icon: Clock,
      color: 'purple',
      bgColor: 'bg-purple-500/10',
      borderColor: 'border-purple-500/30',
      iconColor: 'text-purple-400'
    },
    {
      key: 'appeals' as const,
      title: 'Appeals & Support',
      description: 'Updates on your support tickets and appeals',
      icon: MessageSquare,
      color: 'emerald',
      bgColor: 'bg-emerald-500/10',
      borderColor: 'border-emerald-500/30',
      iconColor: 'text-emerald-400'
    },
    {
      key: 'securityAlerts' as const,
      title: 'Security Alerts',
      description: 'Login notifications and security warnings',
      icon: Shield,
      color: 'rose',
      bgColor: 'bg-rose-500/10',
      borderColor: 'border-rose-500/30',
      iconColor: 'text-rose-400'
    },
    {
      key: 'systemUpdates' as const,
      title: 'System Updates',
      description: 'New features and platform improvements',
      icon: Zap,
      color: 'cyan',
      bgColor: 'bg-cyan-500/10',
      borderColor: 'border-cyan-500/30',
      iconColor: 'text-cyan-400'
    }
  ];

  return (
    <div className="space-y-6">
      {/* Master Toggle */}
      <div className="flex items-center justify-between p-4 bg-[#0a0a0a] border border-gray-800 rounded-xl">
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-lg ${permission === 'granted' ? 'bg-emerald-500/20' : 'bg-gray-700'} flex items-center justify-center transition-all`}>
            {permission === 'granted' ? (
              <Bell className="w-5 h-5 text-emerald-400" />
            ) : (
              <BellOff className="w-5 h-5 text-gray-400" />
            )}
          </div>
          <div>
            <h4 className="font-semibold text-white">
              {permission === 'granted' ? 'Notifications Enabled' : 'Notifications Disabled'}
            </h4>
            <p className="text-sm text-brand-gray">
              {permission === 'granted' ? 'You are receiving notifications' : 'Enable to get updates'}
            </p>
          </div>
        </div>
        <ToggleSwitch
          checked={permission === 'granted'}
          onChange={async (checked) => {
            if (checked) {
              await requestPermission();
            } else {
              // Show info on how to disable in browser
              alert('To disable notifications, please use your browser settings:\n\nChrome: Click the lock icon in the address bar → Site Settings → Notifications\nFirefox: Click the lock icon → Permissions → Notifications\nSafari: Preferences → Websites → Notifications');
            }
          }}
        />
      </div>

      {/* Permission Button (if not granted) */}
      {permission !== 'granted' && (
        <button
          onClick={requestPermission}
          className="w-full py-3 bg-brand-gold text-black font-bold rounded-xl hover:bg-brand-gold-bright transition-all shadow-lg shadow-brand-gold/20"
        >
          Enable Notifications
        </button>
      )}

      {/* Notification Types Grid */}
      {permission === 'granted' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {notificationTypes.map((type) => {
            const Icon = type.icon;
            const isHovered = hoveredCard === type.key;
            const isEnabled = settings[type.key];

            return (
              <div
                key={type.key}
                onMouseEnter={() => setHoveredCard(type.key)}
                onMouseLeave={() => setHoveredCard(null)}
                className={`relative p-4 rounded-xl border transition-all duration-300 cursor-pointer ${
                  isEnabled
                    ? `${type.bgColor} ${type.borderColor} ${isHovered ? 'ring-2 ring-opacity-50 ' + type.iconColor.replace('text-', 'ring-') : ''}`
                    : 'bg-[#0a0a0a] border-gray-800 hover:border-gray-700'
                }`}
                onClick={() => updateSetting(type.key, !isEnabled)}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center transition-all ${
                      isEnabled ? type.bgColor : 'bg-gray-800'
                    }`}>
                      <Icon className={`w-5 h-5 transition-colors ${isEnabled ? type.iconColor : 'text-gray-500'}`} />
                    </div>
                    <div>
                      <h5 className={`font-semibold text-sm transition-colors ${isEnabled ? 'text-white' : 'text-gray-500'}`}>
                        {type.title}
                      </h5>
                      <p className={`text-xs mt-0.5 transition-colors ${isEnabled ? 'text-brand-gray' : 'text-gray-600'}`}>
                        {type.description}
                      </p>
                    </div>
                  </div>
                  <ToggleSwitch
                    checked={isEnabled}
                    onChange={(value) => updateSetting(type.key, value)}
                  />
                </div>

                {/* Active indicator line */}
                {isEnabled && (
                  <div className={`absolute bottom-0 left-4 right-4 h-0.5 rounded-full ${type.iconColor.replace('text-', 'bg-')} opacity-50`} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Info Footer */}
      <div className="flex items-center gap-2 text-xs text-gray-500">
        <Info className="w-4 h-4" />
        <p>Click on any card to toggle notification type</p>
      </div>
    </div>
  );
}

