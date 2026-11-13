import {
  Shield,
  Eye,
  ArrowLeft,
  ChevronRight,
  CheckCircle,
  Info,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useLanguage, type TranslationKey } from "../contexts/LanguageContext";

type NecessityId =
  | "auth"
  | "personalization"
  | "content"
  | "engagement"
  | "tracking"
  | "optional";

export default function PrivacyDetailsPage() {
  const { t } = useLanguage();

  const dataTypes: {
    id: string;
    icon: string;
    titleKey: TranslationKey;
    purposeKey: TranslationKey;
    necessity: NecessityId;
    detailKeys: TranslationKey[];
  }[] = [
    {
      id: "registration",
      icon: "user",
      titleKey: "privacy.type1.title",
      purposeKey: "privacy.type1.purpose",
      necessity: "auth",
      detailKeys: [
        "privacy.type1.detail1",
        "privacy.type1.detail2",
        "privacy.type1.detail3",
      ],
    },
    {
      id: "academic",
      icon: "graduation",
      titleKey: "privacy.type2.title",
      purposeKey: "privacy.type2.purpose",
      necessity: "personalization",
      detailKeys: [
        "privacy.type2.detail1",
        "privacy.type2.detail2",
        "privacy.type2.detail3",
      ],
    },
    {
      id: "materials",
      icon: "file-text",
      titleKey: "privacy.type3.title",
      purposeKey: "privacy.type3.purpose",
      necessity: "content",
      detailKeys: [
        "privacy.type3.detail1",
        "privacy.type3.detail2",
        "privacy.type3.detail3",
      ],
    },
    {
      id: "interactions",
      icon: "message-circle",
      titleKey: "privacy.type4.title",
      purposeKey: "privacy.type4.purpose",
      necessity: "engagement",
      detailKeys: [
        "privacy.type4.detail1",
        "privacy.type4.detail2",
        "privacy.type4.detail3",
      ],
    },
    {
      id: "performance",
      icon: "bar-chart",
      titleKey: "privacy.type5.title",
      purposeKey: "privacy.type5.purpose",
      necessity: "tracking",
      detailKeys: [
        "privacy.type5.detail1",
        "privacy.type5.detail2",
        "privacy.type5.detail3",
      ],
    },
    {
      id: "photo",
      icon: "camera",
      titleKey: "privacy.type6.title",
      purposeKey: "privacy.type6.purpose",
      necessity: "optional",
      detailKeys: [
        "privacy.type6.detail1",
        "privacy.type6.detail2",
        "privacy.type6.detail3",
      ],
    },
  ];

  const getIcon = (iconName: string) => {
    switch (iconName) {
      case "user":
        return "👤";
      case "graduation":
        return "🎓";
      case "file-text":
        return "📄";
      case "message-circle":
        return "💬";
      case "bar-chart":
        return "📊";
      case "camera":
        return "📸";
      default:
        return "📋";
    }
  };

  const getNecessityColor = (necessity: NecessityId) => {
    switch (necessity) {
      case "auth":
        return "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-500/10 dark:bg-red-900/20";
      case "content":
        return "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-500/10 dark:bg-orange-900/20";
      case "personalization":
        return "text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-900/20";
      case "engagement":
        return "text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-500/10 dark:bg-green-900/20";
      case "tracking":
        return "text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-500/10 dark:bg-purple-900/20";
      default:
        return "text-gray-600 dark:text-muted-foreground bg-gray-50 dark:bg-muted dark:bg-gray-900/20";
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-muted dark:bg-slate-950 py-12 px-4 sm:px-6 lg:px-8 transition-colors duration-300">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-12">
          <Link
            to="/privacy"
            className="inline-flex items-center gap-2 text-brand-blue hover:text-brand-blue/80 transition-colors mb-6 font-medium"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {t("privacy.details.backLink")}
          </Link>

          <div className="text-center">
            <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-brand-blue/10 dark:bg-brand-blue/20 mb-6 shadow-xl shadow-brand-blue/5 animate-in fade-in zoom-in duration-700">
              <Eye className="w-10 h-10 text-brand-blue" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-extrabold text-slate-900 dark:text-foreground dark:text-white mb-4 tracking-tight">
              {t("privacy.details.title")}
            </h1>
            <p className="text-lg text-slate-600 dark:text-muted-foreground dark:text-slate-400 font-medium max-w-3xl mx-auto">
              {t("privacy.details.subtitle")}
            </p>
          </div>
        </div>

        {/* Data Types Grid */}
        <div className="space-y-8">
          {dataTypes.map((dataType, index) => (
            <div
              key={index}
              className="modern-card p-8 sm:p-10 hover:shadow-2xl transition-all duration-500 group"
            >
              <div className="flex items-start gap-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-blue/10 to-brand-blue/20 dark:from-brand-blue/20 dark:to-brand-blue/30 flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform text-2xl">
                  {getIcon(dataType.icon)}
                </div>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-4 mb-4">
                    <h2 className="text-2xl font-bold text-slate-900 dark:text-foreground dark:text-white">
                      {t(dataType.titleKey)}
                    </h2>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${getNecessityColor(
                        dataType.necessity
                      )}`}
                    >
                      {t(
                        `privacy.necessity.${dataType.necessity}` as TranslationKey
                      )}
                    </span>
                  </div>

                  <div className="bg-blue-50 dark:bg-blue-500/10 dark:bg-blue-900/20 rounded-xl p-4 mb-6">
                    <div className="flex items-center gap-2 mb-2">
                      <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 dark:text-blue-400" />
                      <span className="font-semibold text-blue-900 dark:text-blue-300 dark:text-blue-100">
                        {t("privacy.details.purposeLabel")}
                      </span>
                    </div>
                    <p className="text-blue-800 dark:text-blue-300 dark:text-blue-200 font-medium">
                      {t(dataType.purposeKey)}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-lg font-bold text-slate-900 dark:text-foreground dark:text-white mb-4 flex items-center gap-2">
                      <ChevronRight className="w-5 h-5 text-brand-blue rtl:rotate-180" />
                      {t("privacy.details.detailsLabel")}
                    </h3>
                    <ul className="space-y-3">
                      {dataType.detailKeys.map((detailKey, detailIndex) => (
                        <li
                          key={detailIndex}
                          className="flex items-start gap-3 text-slate-600 dark:text-muted-foreground dark:text-slate-400 font-medium"
                        >
                          <CheckCircle className="w-5 h-5 text-green-500 dark:text-green-400 shrink-0 mt-0.5" />
                          <span>{t(detailKey)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Security Notice */}
        <div className="mt-12 modern-card p-8 bg-gradient-to-r from-green-50 to-blue-50 dark:from-green-900/20 dark:to-blue-900/20 border-green-200 dark:border-green-500/30 dark:border-green-800">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-green-100 dark:bg-green-500/15 dark:bg-green-900/40 flex items-center justify-center shrink-0">
              <Shield className="w-6 h-6 text-green-600 dark:text-green-400 dark:text-green-400" />
            </div>
            <div>
              <h3 className="text-xl font-bold text-slate-900 dark:text-foreground dark:text-white mb-3">
                {t("privacy.details.securityTitle")}
              </h3>
              <div className="space-y-2 text-slate-600 dark:text-muted-foreground dark:text-slate-400">
                <p>{t("privacy.details.securityBody1")}</p>
                <p>{t("privacy.details.securityBody2")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
