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

      const { error: profileError } = await supabase
        .from("profiles")
        .update({ is_banned: false })
        .eq("id", appeal.user_id);
      if (profileError) throw profileError;

      const profile = resolveProfile(appeal.profiles);
      toast.success(`Approved: ${profile?.full_name || "Student"} has been unbanned`);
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
        <RefreshCw className="w-8 h-8 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <Flag className="w-6 h-6 text-amber-500" />
            Appeals Management
          </h2>
          <p className="text-sm text-gray-400 mt-1">
            Review and manage student ban appeals
          </p>
        </div>
        <button
          onClick={fetchAppeals}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-300 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input
          type="text"
          placeholder="Search by student name, email, or appeal reason..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-11 pr-4 py-3 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500/50 focus:border-amber-500/50 transition-all"
        />
      </div>

      {filteredAppeals.length === 0 ? (
        <div className="text-center py-16 border border-dashed border-white/10 rounded-2xl">
          <Shield className="w-12 h-12 text-gray-600 mx-auto mb-4" />
          <p className="text-gray-400 font-medium text-lg">No Pending Appeals</p>
          <p className="text-sm text-gray-500 mt-1">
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
                className="rounded-2xl border border-white/10 overflow-hidden"
                style={{
                  background: "linear-gradient(135deg, rgba(255,255,255,0.03), rgba(255,255,255,0.01))",
                }}
              >
                <div className="p-6">
                  <div className="flex flex-col lg:flex-row lg:items-start gap-6">
                    <div className="flex-1 space-y-4">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-amber-500/20 flex items-center justify-center shrink-0 border border-amber-500/20">
                          <User className="w-6 h-6 text-amber-400" />
                        </div>
                        <div>
                          <h3 className="text-base font-bold text-white">
                            {profile?.full_name || "Unknown Student"}
                          </h3>
                          <div className="flex flex-wrap gap-2 mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-500/20 text-gray-400 border border-white/5">
                              <Mail className="w-3 h-3" />
                              {profile?.email || "No email"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-500/20 text-gray-400 border border-white/5">
                              <Phone className="w-3 h-3" />
                              {profile?.phone || "N/A"}
                            </span>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-gray-500/20 text-gray-400 border border-white/5">
                              <GraduationCap className="w-3 h-3" />
                              {profile?.academic_level || "N/A"}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-xl bg-white/[0.02] border border-white/5">
                        <p className="text-xs text-gray-400 mb-1.5 font-medium uppercase tracking-wider">Appeal Reason</p>
                        <p className="text-sm text-gray-200 leading-relaxed">{appeal.reason}</p>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-gray-500">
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
                        className="flex-1 lg:w-48 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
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
                        className="flex-1 lg:w-48 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600/80 hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-bold transition-colors"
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
