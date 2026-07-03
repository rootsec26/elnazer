import React, { useState, useEffect } from "react";
import { Users, MessageSquare, Eye, MousePointer, Sparkles, Home } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { chatHelpers } from "../lib/supabase";

interface AdminAnalyticsPageProps {
  onNavigate: (page: string) => void;
}

interface AnalyticsSummary {
  totalUsers: number;
  totalMessages: number;
  totalViews: number;
  totalClicks: number;
  topContentTypes: Array<{
    type: string;
    count: number;
  }>;
  recentActivity: Array<{
    action: string;
    content_type: string;
    created_at: string;
  }>;
}

export const AdminAnalyticsPage: React.FC<AdminAnalyticsPageProps> = ({
  onNavigate,
}) => {
  const { isAdmin, isAdminLoading } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadAnalytics();
  }, []);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if user is admin
      if (!isAdmin) {
        setError("You are not authorized to access this page");
        return;
      }

      // Fetch real analytics data from the stored procedure
      const summary = await chatHelpers.getAdminAnalyticsSummary();

      if (summary) {
        setAnalytics({
          totalUsers: summary.totalUsers || 0,
          totalMessages: summary.totalMessages || 0,
          totalViews: summary.totalViews || 0,
          totalClicks: summary.totalClicks || 0,
          topContentTypes: summary.topContentTypes || [],
          recentActivity: summary.recentActivity || [],
        });
      } else {
        // Fallback to placeholder data if procedure returns null
        const placeholderSummary = {
          totalUsers: 0,
          totalMessages: 0,
          totalViews: 0,
          totalClicks: 0,
          topContentTypes: [],
          recentActivity: [],
        };
        setAnalytics(placeholderSummary);
      }
    } catch (err) {
      console.error("Error loading analytics:", err);
      setError("An error occurred while loading analytics");
    } finally {
      setLoading(false);
    }
  };

  if (isAdminLoading || loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="relative">
          <div className="animate-spin rounded-full h-14 w-14 border-2 border-gold/30 border-t-gold" />
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-gold" />
          </div>
        </div>
        <div className="text-sm text-gray-400">Loading analytics...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-4">
        <div className="p-4 rounded-full bg-red-500/10">
          <div className="text-red-400 text-sm">{error}</div>
        </div>
        <button
          onClick={loadAnalytics}
          className="btn-gold-outline px-5 py-2 rounded-lg text-sm font-medium"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6" dir="ltr">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-gold/20 to-gold/5 border border-gold/20 flex items-center justify-center">
          <Sparkles className="w-5 h-5 text-gold" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">
            Admin Analytics Dashboard
          </h1>
          <p className="text-sm text-gray-500">
            Monitor app usage and user interactions
          </p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-gray-400 font-medium">Active Users</span>
            <div className="p-2 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Users className="w-4 h-4 text-blue-400" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            {analytics?.totalUsers || 0}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">Total registered users</div>
        </div>

        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-gray-400 font-medium">Assistant Messages</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
              <MessageSquare className="w-4 h-4 text-emerald-400" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            {analytics?.totalMessages || 0}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">Total AI interactions</div>
        </div>

        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-gray-400 font-medium">Views</span>
            <div className="p-2 rounded-lg bg-purple-500/10 border border-purple-500/20">
              <Eye className="w-4 h-4 text-purple-400" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            {analytics?.totalViews || 0}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">Content page views</div>
        </div>

        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs text-gray-400 font-medium">Clicks</span>
            <div className="p-2 rounded-lg bg-gold/10 border border-gold/20">
              <MousePointer className="w-4 h-4 text-gold" />
            </div>
          </div>
          <div className="text-2xl font-bold text-white">
            {analytics?.totalClicks || 0}
          </div>
          <div className="text-[10px] text-gray-500 mt-1">User click interactions</div>
        </div>
      </div>

      {/* Top Content Types */}
      <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
        <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-gold shadow-[0_0_6px_rgba(226,183,85,0.5)]" />
          Most Popular Content
        </h2>
        <div className="space-y-2">
          {analytics?.topContentTypes?.map((item, index) => (
            <div
              key={item.type}
              className="flex items-center justify-between p-3 rounded-lg bg-white/[0.02] hover:bg-white/[0.04] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  index === 0 ? 'bg-gold/20 text-gold' :
                  index === 1 ? 'bg-gray-400/20 text-gray-400' :
                  'bg-amber-600/20 text-amber-600'
                }`}>
                  #{index + 1}
                </span>
                <span className="text-sm text-gray-300">
                  {item.type}
                </span>
              </div>
              <span className="px-3 py-1 bg-gold/10 text-gold rounded-full text-xs font-medium border border-gold/20">
                {item.count}
              </span>
            </div>
          )) || (
            <p className="text-gray-500 text-center py-4 text-sm">
              No data available
            </p>
          )}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
        <h2 className="text-base font-semibold text-white mb-4 flex items-center gap-2">
          <div className="w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_rgba(96,165,250,0.5)]" />
          Recent Activity
        </h2>
        <div className="space-y-1">
          {analytics?.recentActivity?.map((activity, index) => (
            <div
              key={index}
              className="flex items-center justify-between py-3 px-3 border-b border-white/[0.04] last:border-b-0 hover:bg-white/[0.02] rounded-lg transition-colors"
            >
              <div>
                <p className="text-sm text-gray-300">
                  <span className="font-medium text-white">{activity.action}</span>
                  <span className="text-gray-500"> on </span>
                  <span className="font-medium text-gold">{activity.content_type}</span>
                </p>
                <p className="text-xs text-gray-600 mt-0.5">
                  {new Date(activity.created_at).toLocaleString("en-US")}
                </p>
              </div>
            </div>
          )) || (
            <p className="text-gray-500 text-center py-4 text-sm">
              No recent activity
            </p>
          )}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex justify-center">
        <button
          onClick={() => onNavigate("home")}
          className="btn-gold-outline px-6 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2"
        >
          <Home className="w-4 h-4" />
          Return to Home
        </button>
      </div>
    </div>
  );
};
