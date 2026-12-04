import { useState, useEffect, useCallback } from "react";
import {
  Flag, Search, Check, X, RefreshCw, User, Mail, Phone, GraduationCap, Clock, Shield
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import toast from "react-hot-toast";

type AppealProfile = {
  full_name: string | null;
  email: string | null;
  phone: string | null;
  academic_level: string | null;
};

interface BanAppealWithProfile {
  id: string;
  user_id: string;
  reason: string;
  status: string;
  created_at: string;
  profiles: AppealProfile | AppealProfile[];
}

function resolveProfile(profiles: AppealProfile | AppealProfile[]): AppealProfile | null {
  if (Array.isArray(profiles)) return profiles[0] ?? null;
  return profiles;
}

export function AppealsTab() {
  const { user } = useAuth();
  const [appeals, setAppeals] = useState<BanAppealWithProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");

  const fetchAppeals = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("appeals")
        .select("id, user_id, reason, status, created_at, profiles:user_id(full_name, email, phone, academic_level)")
        .eq("appeal_type", "ban")
        .eq("status", "pending")
        .order("created_at", { ascending: false });

      if (error) throw error;
      setAppeals(data || []);
    } catch (err: any) {
      console.error("Error fetching ban appeals:", err);
      toast.error("Failed to load appeals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppeals();
  }, [fetchAppeals]);

  const handleApprove = async (appeal: BanAppealWithProfile) => {
    if (actionLoading) return;
    setActionLoading(appeal.id);
    try {
      const { error: appealError } = await supabase
        .from("appeals")
        .update({ status: "approved", reviewed_by: user?.id })
        .eq("id", appeal.id);
      if (appealError) throw appealError;

      // Lift the student's active ban via the admin RPC so student_bans,
      // profiles.is_banned and the notifications stay in sync. If there is
      // no active student_bans row, there is no server-side ban to lift —
      // do not touch profiles.is_banned directly (column grants block it).
      const { data: activeBan } = await supabase
        .from("student_bans")
        .select("id")
        .eq("student_id", appeal.user_id)
        .eq("is_active", true)
        .order("banned_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      let banLifted = false;
      if (activeBan?.id) {
        const { data: liftResult, error: banError } = await supabase.rpc("lift_ban", { ban_id: activeBan.id });
        if (banError) throw banError;
        if (liftResult && liftResult.success === false) {
          throw new Error(liftResult.message || "Failed to lift ban");
        }
        banLifted = true;
      }

      const profile = resolveProfile(appeal.profiles);
      toast.success(
        banLifted
          ? `Approved: ${profile?.full_name || "Student"} has been unbanned`
          : `Approved: ${profile?.full_name || "Student"}'s appeal`
      );
      setAppeals((prev) => prev.filter((a) => a.id !== appeal.id));
    } catch (err: any) {
      toast.error(err.message || "Failed to approve appeal");
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async (appeal: BanAppealWithProfile) => {
    if (actionLoading) return;
    setActionLoading(appeal.id);
    try {
      const { error } = await supabase
        .from("appeals")
        .update({ status: "rejected", reviewed_by: user?.id })
        .eq("id", appeal.id);
      if (error) throw error;

      const profile = resolveProfile(appeal.profiles);
      toast.success(`Appeal rejected for ${profile?.full_name || "Student"}`);
      setAppeals((prev) => prev.filter((a) => a.id !== appeal.id));
    } catch (err: any) {
      toast.error(err.message || "Failed to reject appeal");
    } finally {
      setActionLoading(null);
    }
  };

  const filteredAppeals = appeals.filter((a) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const profile = resolveProfile(a.profiles);
    return (
      profile?.full_name?.toLowerCase().includes(term) ||
      profile?.email?.toLowerCase().includes(term) ||
      a.reason.toLowerCase().includes(term)
    );
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
            <Flag className="w-6 h-6 text-blue-500" />
            Appeals Management
          </h2>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
            Review and manage student ban appeals
          </p>
        </div>
        <button
          onClick={fetchAppeals}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 dark:text-slate-400 bg-white dark:bg-[#131c2e] border border-slate-200 dark:border-white/10 rounded-xl hover:bg-slate-50 dark:hover:bg-white/[0.04] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          placeholder="Search by student name, email, or appeal reason..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-11 pr-4 py-3 border border-slate-200 dark:border-white/10 rounded-xl text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-[#131c2e] hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition-all"
        />
      </div>

      {filteredAppeals.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-slate-200 dark:border-white/10 rounded-2xl">
          <Shield className="w-12 h-12 text-slate-300 mx-auto mb-4" />
          <p className="text-slate-500 dark:text-slate-400 font-medium text-lg">No Pending Appeals</p>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">
            {appeals.length === 0
              ? "No ban appeals have been submitted yet"
              : "No appeals match your search"}
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          {filteredAppeals.map((appeal) => {
            const profile = resolveProfile(appeal.profiles);
            return (
              <div
                key={appeal.id}
                className="rounded-2xl border border-slate-100 dark:border-white/10 overflow-hidden bg-white dark:bg-[#131c2e]"
              >
                <div className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-blue-50 dark:bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-100 dark:border-blue-400/25">
                          <User className="w-6 h-6 text-blue-500" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                            {profile?.full_name || "Unknown Student"}
                          </h3>
                          <div className="flex flex-wrap gap-2 mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                              <Mail className="w-3 h-3" />
                              {profile?.email || "No email"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                              <Phone className="w-3 h-3" />
                              {profile?.phone || "N/A"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-white/10">
                              <GraduationCap className="w-3 h-3" />
                              {profile?.academic_level || "N/A"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-100 dark:border-white/10">
                        <p className="text-xs text-slate-400 dark:text-slate-500 mb-1.5 font-medium uppercase tracking-wider">Appeal Reason</p>
                        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{appeal.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-400 dark:text-slate-500">
                        <Clock className="w-3.5 h-3.5" />
                        Submitted: {new Date(appeal.created_at).toLocaleDateString("en-US", {
                          year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
                        })}
                      </div>
                    </div>

                    <div className="flex flex-row lg:flex-col gap-3 shrink-0">
                      <button
                        onClick={() => handleApprove(appeal)}
                        disabled={actionLoading === appeal.id}
                        className="flex-1 lg:w-48 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
                      >
                        {actionLoading === appeal.id ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <>
                            <Check className="w-4 h-4" />
                            Approve & Unban
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => handleReject(appeal)}
                        disabled={actionLoading === appeal.id}
                        className="flex-1 lg:w-48 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
                      >
                        <X className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default AppealsTab;
