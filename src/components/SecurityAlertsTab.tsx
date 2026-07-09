import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  AlertTriangle,
  Clock,
  MapPin,
  Smartphone,
  Fingerprint,
  Filter,
  CheckCircle,
  X,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Activity,
  Lock,
  Globe,
  UserX,
  UserCheck,
} from "lucide-react";
import { useSecurityAlerts } from "../hooks/useSecurityAlerts";
import {
  SecurityShieldBanner,
  DeviceSecurityCard,
  SecurityActivityItem,
} from "./SecurityShieldUI";
import { Button } from "./ui/Button";
import { Input } from "./ui/Input";

// Types
interface AlertType {
  value: string;
  label: string;
  icon: React.ReactNode;
  color: string;
}

const ALERT_TYPES: AlertType[] = [
  { value: "all", label: "All Alerts", icon: <Shield className="w-4 h-4" />, color: "text-blue-400" },
  { value: "suspicious_login", label: "Suspicious Login", icon: <AlertTriangle className="w-4 h-4" />, color: "text-amber-400" },
  { value: "brute_force_attack", label: "Brute Force Attack", icon: <ShieldX className="w-4 h-4" />, color: "text-red-400" },
  { value: "new_device_login", label: "New Device", icon: <Smartphone className="w-4 h-4" />, color: "text-purple-400" },
  { value: "unusual_location", label: "Unusual Location", icon: <MapPin className="w-4 h-4" />, color: "text-orange-400" },
];

const SEVERITY_OPTIONS = [
  { value: "all", label: "All Levels", color: "bg-slate-500" },
  { value: "critical", label: "Critical", color: "bg-red-500" },
  { value: "high", label: "High", color: "bg-orange-500" },
  { value: "medium", label: "Medium", color: "bg-amber-500" },
  { value: "low", label: "Low", color: "bg-blue-500" },
];

export function SecurityAlertsTab() {
  const {
    alerts,
    stats,
    loading,
    statsLoading,
    unreadCount,
    criticalCount,
    highCount,
    fetchAlerts,
    resolveAlert,
    refreshStats,
  } = useSecurityAlerts();

  // Filter states
  const [selectedType, setSelectedType] = useState("all");
  const [selectedSeverity, setSelectedSeverity] = useState("all");
  const [showResolved, setShowResolved] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);
  const [resolvingAlert, setResolvingAlert] = useState<string | null>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");

  // Filter alerts
  const filteredAlerts = alerts.filter((alert) => {
    const matchesType = selectedType === "all" || alert.alert_type === selectedType;
    const matchesSeverity = selectedSeverity === "all" || alert.severity === selectedSeverity;
    const matchesResolved = showResolved || !alert.is_resolved;
    const matchesSearch =
      searchQuery === "" ||
      alert.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      alert.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (alert.user_email && alert.user_email.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (alert.user_name && alert.user_name.toLowerCase().includes(searchQuery.toLowerCase()));

    return matchesType && matchesSeverity && matchesResolved && matchesSearch;
  });

  // Refresh data
  const handleRefresh = async () => {
    await fetchAlerts({
      severity: selectedSeverity === "all" ? undefined : selectedSeverity,
      resolved: showResolved || undefined,
      alertType: selectedType === "all" ? undefined : selectedType,
    });
    await refreshStats();
  };

  // Resolve alert handler
  const handleResolve = async (alertId: string) => {
    const success = await resolveAlert(alertId, resolutionNotes);
    if (success) {
      setResolvingAlert(null);
      setResolutionNotes("");
    }
  };

  // Get severity badge
  const getSeverityBadge = (severity: string) => {
    const colors: Record<string, string> = {
      critical: "bg-red-500/20 text-red-400 border-red-500/30",
      high: "bg-orange-500/20 text-orange-400 border-orange-500/30",
      medium: "bg-amber-500/20 text-amber-400 border-amber-500/30",
      low: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    };

    const labels: Record<string, string> = {
      critical: "Critical",
      high: "High",
      medium: "Medium",
      low: "Low",
    };

    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium border ${colors[severity] || colors.low}`}>
        {labels[severity] || severity}
      </span>
    );
  };

  // Get alert type icon
  const getAlertTypeIcon = (type: string) => {
    const alertType = ALERT_TYPES.find(t => t.value === type);
    return alertType?.icon || <Shield className="w-4 h-4" />;
  };

  // Stats cards
  const statCards = [
    {
      title: "Critical Alerts",
      value: stats?.unresolved_critical || 0,
      icon: <ShieldX className="w-5 h-5" />,
      color: "text-red-400 bg-red-500/20 border-red-500/30",
      trend: criticalCount > 0 ? "+" + criticalCount : "0",
    },
    {
      title: "High Alerts",
      value: stats?.unresolved_high || 0,
      icon: <ShieldAlert className="w-5 h-5" />,
      color: "text-orange-400 bg-orange-500/20 border-orange-500/30",
      trend: highCount > 0 ? "+" + highCount : "0",
    },
    {
      title: "Suspicious Attempts",
      value: stats?.suspicious_logins || 0,
      icon: <AlertTriangle className="w-5 h-5" />,
      color: "text-amber-400 bg-amber-500/20 border-amber-500/30",
      trend: undefined,
    },
    {
      title: "Brute Force Attacks",
      value: stats?.brute_force_attempts || 0,
      icon: <Lock className="w-5 h-5" />,
      color: "text-purple-400 bg-purple-500/20 border-purple-500/30",
      trend: undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Security Shield Banner */}
      <SecurityShieldBanner
        title="Advanced Security System"
        description="Monitor security activities and suspicious alerts in real-time"
        status={criticalCount > 0 ? "danger" : highCount > 0 ? "warning" : "secure"}
        level={criticalCount > 0 ? "critical" : highCount > 0 ? "high" : "medium"}
        icon={<Shield className="w-8 h-8 text-white" />}
      />

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((stat, index) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            className="relative overflow-hidden rounded-xl border border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm p-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-slate-600 dark:text-slate-400 text-sm">{stat.title}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{stat.value}</p>
                {stat.trend && (
                  <p className={`text-xs mt-1 ${stat.trend.startsWith("+") ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"}`}>
                    {stat.trend} Unresolved
                  </p>
                )}
              </div>
              <div className={`p-2 rounded-lg border ${stat.color}`}>
                {stat.icon}
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col lg:flex-row gap-4 items-start lg:items-center justify-between">
        <div className="flex flex-wrap gap-2">
          {/* Alert Type Filter */}
          <div className="relative">
            <select
              value={selectedType}
              onChange={(e) => {
                setSelectedType(e.target.value);
                fetchAlerts({
                  alertType: e.target.value === "all" ? undefined : e.target.value,
                  severity: selectedSeverity === "all" ? undefined : selectedSeverity,
                  resolved: showResolved || undefined,
                });
              }}
              className="appearance-none border border-zinc-800 bg-zinc-900 text-zinc-100 px-4 py-2 pr-10 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            >
              {ALERT_TYPES.map((type) => (
                <option key={type.value} value={type.value} className="bg-zinc-900 text-zinc-100">
                  {type.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Severity Filter */}
          <div className="relative">
            <select
              value={selectedSeverity}
              onChange={(e) => {
                setSelectedSeverity(e.target.value);
                fetchAlerts({
                  severity: e.target.value === "all" ? undefined : e.target.value,
                  alertType: selectedType === "all" ? undefined : selectedType,
                  resolved: showResolved || undefined,
                });
              }}
              className="appearance-none border border-zinc-800 bg-zinc-900 text-zinc-100 px-4 py-2 pr-10 rounded-lg text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 focus:border-indigo-500"
            >
              {SEVERITY_OPTIONS.map((sev) => (
                <option key={sev.value} value={sev.value} className="bg-zinc-900 text-zinc-100">
                  {sev.label}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-600 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Show Resolved Toggle */}
          <button
            onClick={() => {
              setShowResolved(!showResolved);
              fetchAlerts({
                resolved: !showResolved || undefined,
                severity: selectedSeverity === "all" ? undefined : selectedSeverity,
                alertType: selectedType === "all" ? undefined : selectedType,
              });
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
              showResolved
                ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30"
                : "bg-white dark:bg-slate-900/80 text-slate-600 dark:text-slate-400 border border-slate-300 dark:border-slate-700/50 hover:bg-slate-100 dark:hover:bg-slate-800"
            }`}
          >
            {showResolved ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
            {showResolved ? "Show Resolved" : "Hide Resolved"}
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <Input
              type="text"
              placeholder="Search alerts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pr-10 w-64"
            />
          </div>

          {/* Refresh */}
          <Button
            onClick={handleRefresh}
            disabled={loading}
            variant="outline"
            className="flex items-center gap-2"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Alerts List */}
      <div className="space-y-3">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <RefreshCw className="w-8 h-8 text-blue-400 animate-spin" />
          </div>
        ) : filteredAlerts.length === 0 ? (
          <div className="text-center py-12">
            <ShieldCheck className="w-16 h-16 text-emerald-600 dark:text-emerald-400 mx-auto mb-4" />
            <h3 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">No Security Alerts Found</h3>
            <p className="text-slate-600 dark:text-slate-400">The system is operating normally with no security threats detected</p>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            {filteredAlerts.map((alert) => (
              <motion.div
                key={alert.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`relative overflow-hidden rounded-xl border ${
                  alert.is_resolved
                    ? "border-slate-200/60 dark:border-slate-700/30 bg-white/80 dark:bg-slate-900/50"
                    : alert.severity === "critical"
                    ? "border-red-200/60 dark:border-red-500/30 bg-red-50/80 dark:bg-red-900/10"
                    : alert.severity === "high"
                    ? "border-orange-200/60 dark:border-orange-500/30 bg-orange-50/80 dark:bg-orange-900/10"
                    : "border-slate-200/60 dark:border-slate-700/50 bg-white/80 dark:bg-slate-900/80"
                }`}
              >
                <div className="p-4">
                  <div className="flex items-start gap-4">
                    {/* Alert Icon */}
                    <div
                      className={`flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${
                        alert.is_resolved
                          ? "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                          : alert.severity === "critical"
                          ? "bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-400"
                          : alert.severity === "high"
                          ? "bg-orange-100 dark:bg-orange-500/20 text-orange-700 dark:text-orange-400"
                          : alert.severity === "medium"
                          ? "bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400"
                          : "bg-blue-100 dark:bg-blue-500/20 text-blue-700 dark:text-blue-400"
                      }`}
                    >
                      {getAlertTypeIcon(alert.alert_type)}
                    </div>

                    {/* Alert Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className={`font-semibold ${alert.is_resolved ? "text-slate-600 dark:text-slate-400" : "text-slate-900 dark:text-white"}`}>
                            {alert.title}
                            {alert.is_resolved && (
                              <span className="mr-2 px-2 py-0.5 text-xs bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 rounded-full">
                                Resolved
                              </span>
                            )}
                          </h4>
                          <p className={`text-sm mt-1 ${alert.is_resolved ? "text-slate-500 dark:text-slate-500" : "text-slate-600 dark:text-slate-400"}`}>
                            {alert.description}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {getSeverityBadge(alert.severity)}
                          <button
                            onClick={() => setExpandedAlert(expandedAlert === alert.id ? null : alert.id)}
                            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
                          >
                            {expandedAlert === alert.id ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Meta info */}
                      <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(alert.created_at).toLocaleString("en-US")}
                        </span>
                        {alert.user_email && (
                          <span className="flex items-center gap-1">
                            <Fingerprint className="w-3 h-3" />
                            {alert.user_email}
                          </span>
                        )}
                        {alert.ip_address && (
                          <span className="flex items-center gap-1">
                            <Globe className="w-3 h-3" />
                            {alert.ip_address}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {!alert.is_resolved && (
                      <div className="flex-shrink-0">
                        {resolvingAlert === alert.id ? (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Resolution notes..."
                              value={resolutionNotes}
                              onChange={(e) => setResolutionNotes(e.target.value)}
                              className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 w-48"
                            />
                            <button
                              onClick={() => handleResolve(alert.id)}
                              className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors"
                            >
                              <CheckCircle className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                setResolvingAlert(null);
                                setResolutionNotes("");
                              }}
                              className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:bg-slate-700 transition-colors"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            onClick={() => setResolvingAlert(alert.id)}
                            className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30 transition-colors text-sm"
                          >
                            <CheckCircle className="w-4 h-4" />
                            Resolve Alert
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Expanded Details */}
                  <AnimatePresence>
                    {expandedAlert === alert.id && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="mt-4 pt-4 border-t border-slate-700/50"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <h5 className="text-sm font-medium text-zinc-300 mb-2">Additional Details</h5>
                            <pre className="text-xs text-slate-400 bg-slate-900/50 p-3 rounded-lg overflow-auto max-h-40">
                              {JSON.stringify(alert.details, null, 2)}
                            </pre>
                          </div>
                          <div>
                            <h5 className="text-sm font-medium text-zinc-300 mb-2">Device Information</h5>
                            <pre className="text-xs text-slate-400 bg-slate-900/50 p-3 rounded-lg overflow-auto max-h-40">
                              {JSON.stringify(alert.device_info, null, 2)}
                            </pre>
                          </div>
                        </div>
                        {alert.is_resolved && alert.resolution_notes && (
                          <div className="mt-4 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                            <h5 className="text-sm font-medium text-zinc-300 mb-1">Resolution Notes</h5>
                            <p className="text-sm text-emerald-200/70">{alert.resolution_notes}</p>
                            <p className="text-xs text-emerald-400/50 mt-1">
                              Resolved at: {alert.resolved_at && new Date(alert.resolved_at).toLocaleString("en-US")}
                            </p>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

export default SecurityAlertsTab;
