import React, { useEffect, useRef } from "react";
import { Download, Eye, Edit } from "lucide-react";
import { useAnalytics } from "../hooks/useAnalytics";
import { useAuth } from "../contexts/AuthContext";
import { openSecureLink } from "../utils/sanitize";
import { useLanguage } from "../contexts/LanguageContext";

interface SummaryCardProps {
  id: string;
  title: string;
  description?: string;
  examInfo?: {
    date?: string;
    type?: string;
    subject?: string;
  };
  downloadUrl?: string;
  onDownload?: () => void;
  onEdit?: () => void;
  canEdit?: boolean;
  className?: string;
}

export const SummaryCard: React.FC<SummaryCardProps> = ({
  id,
  title,
  description,
  examInfo,
  downloadUrl,
  onDownload,
  onEdit,
  canEdit = false,
  className = "",
}) => {
  const { language, t, dir } = useLanguage();
  const { trackSummaryView, trackSummaryClick } = useAnalytics();
  const { user } = useAuth();
  const hasTrackedView = useRef(false);

  // Track view when component mounts or becomes visible
  useEffect(() => {
    const trackView = async () => {
      if (!hasTrackedView.current) {
        await trackSummaryView(id, examInfo);
        hasTrackedView.current = true;
      }
    };

    // Use Intersection Observer to track when card becomes visible
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting && !hasTrackedView.current) {
            trackView();
          }
        });
      },
      { threshold: 0.5 } // Track when 50% of the card is visible
    );

    const element = document.getElementById(`summary-card-${id}`);
    if (element) {
      observer.observe(element);
    }

    return () => {
      if (element) {
        observer.unobserve(element);
      }
    };
  }, [id, examInfo, trackSummaryView]);

  const handleDownloadClick = async () => {
    if (!user) {
      window.location.href = `/login?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    await trackSummaryClick(id, "download");

    if (onDownload) {
      onDownload();
    } else if (downloadUrl) {
      openSecureLink(downloadUrl);
    }
  };

  const handleViewClick = async () => {
    await trackSummaryClick(id, "view");
  };

  const handleEditClick = () => {
    if (onEdit) {
      onEdit();
    }
  };

  return (
    <div
      id={`summary-card-${id}`}
      className={`rounded-2xl border-2 border-brand-gold/40 bg-gradient-to-br from-[#0A0F1C] to-[#050505] backdrop-blur-xl p-6 shadow-[0_8px_32px_-8px_rgba(0,0,0,0.6)] hover:border-brand-gold/70 hover:shadow-[0_0_50px_rgba(251,191,36,0.3)] transition-all duration-500 group relative overflow-hidden ${className}`}
    >
      {/* Golden shimmer effect */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-brand-gold/10 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000 ease-in-out" />
      
      <div className="flex items-start justify-between relative z-10">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-lg font-semibold text-white group-hover:text-brand-gold-bright transition-colors duration-300">{title}</h3>
            {canEdit && (
              <button
                onClick={handleEditClick}
                className="text-brand-blue hover:text-brand-gold-bright p-1 rounded hover:bg-brand-blue/20 transition-all duration-300"
                title={language === "ar" ? "تعديل الملخص" : "Edit Summary"}
              >
                <Edit size={16} />
              </button>
            )}
          </div>

          {description && (
            <p className="text-brand-gray text-sm mb-3">{description}</p>
          )}

          {examInfo && (
            <div className="flex flex-wrap gap-2 mb-4">
              {examInfo.date && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-blue/20 text-brand-blue-bright border border-brand-blue/40 shadow-[0_0_10px_rgba(96,165,250,0.2)]">
                  📅 {examInfo.date}
                </span>
              )}
              {examInfo.type && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-gold/20 text-brand-gold-bright border border-brand-gold/40 shadow-[0_0_10px_rgba(251,191,36,0.2)]">
                  📝 {examInfo.type}
                </span>
              )}
              {examInfo.subject && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-brand-charcoal text-white border border-brand-blue/30">
                  📚 {examInfo.subject}
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="flex gap-3 mt-4 relative z-10">
        {downloadUrl && (
          <button
            onClick={handleDownloadClick}
            className="flex items-center gap-2 px-4 py-2 bg-brand-blue text-white rounded-lg hover:bg-brand-blue-bright transition-all shadow-[0_0_20px_rgba(96,165,250,0.4)] hover:shadow-[0_0_30px_rgba(96,165,250,0.6)] border border-brand-blue/50"
          >
            <Download size={16} />
            {language === "ar" ? "تحميل" : "Download"}
          </button>
        )}

        <button
          onClick={handleViewClick}
          className="flex items-center gap-2 px-4 py-2 border-2 border-brand-gold/40 text-brand-gold rounded-lg hover:bg-brand-gold/10 hover:border-brand-gold hover:text-brand-gold-bright hover:shadow-[0_0_20px_rgba(251,191,36,0.3)] transition-all duration-300"
        >
          <Eye size={16} />
          {language === "ar" ? "عرض" : "View"}
        </button>
      </div>
    </div>
  );
};
