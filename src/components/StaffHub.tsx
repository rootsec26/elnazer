import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import {
  ShieldAlert,
  Shield,
  Users,
  Search,
  RefreshCw,
  LogOut,
  Crown,
  Calendar,
  Clock,
} from "lucide-react";
import { isDeveloperEmail } from "../constants/developer";

interface StaffMember {
  id: string;
  user_id: string;
  email: string;
  role: "super_admin" | "admin" | "doctor" | "viewer";
  admin_since: string;
  updated_at: string;
  first_name: string;
  last_name: string;
  last_sign_in_at: string | null;
}

const roleBadgeStyle: Record<string, string> = {
  super_admin: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  admin: "bg-blue-500/20 text-blue-300 border-blue-500/40",
  doctor: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
  viewer: "bg-gray-500/20 text-gray-300 border-gray-500/40",
};

const roleIcons: Record<string, React.ElementType> = {
  super_admin: Crown,
  admin: Shield,
  doctor: Shield,
  viewer: Shield,
};

function extractNameFromEmail(email: string): string {
  const prefix = email.split("@")[0];
  return prefix.charAt(0).toUpperCase() + prefix.slice(1);
}

function getDisplayName(member: StaffMember): string {
  const first = member.first_name?.trim();
  const last = member.last_name?.trim();
  if (first || last) return `${first || ""} ${last || ""}`.trim();
  if (member.email) return extractNameFromEmail(member.email);
  return "مستخدم";
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

export function StaffHub() {
  const { user } = useAuth();
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.rpc("admin_list_staff");

      if (error) throw error;

      const rows: StaffMember[] = ((data || []) as any[])
        .sort((a, b) => {
          const roleCmp = String(a.role ?? "").localeCompare(String(b.role ?? ""));
          if (roleCmp !== 0) return roleCmp;
          return String(b.admin_since ?? "").localeCompare(String(a.admin_since ?? ""));
        });

      // Supplement names from profiles table (admins rarely have student_profiles rows)
      const userIds = rows.map((r: any) => r.user_id).filter(Boolean);
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("id, full_name, display_name")
          .in("id", userIds);

        const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
        for (const row of rows) {
          const p = profileMap.get(row.user_id);
          if (p) {
            if (!row.first_name?.trim()) row.first_name = p.full_name || p.display_name || "";
          }
        }
      }

      setStaff(rows);
    } catch {
      // silently ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  const handleForceLogout = async (staffMember: StaffMember) => {
    if (isDeveloperEmail(staffMember.email)) {
      console.warn("Unauthorized: Developer account force-logout is strictly protected.");
      return;
    }
    if (staffMember.user_id === user?.id) {
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to force logout "${getDisplayName(staffMember)}"? They will be immediately signed out and must re-authenticate to access admin tools.`
    );
    if (!confirmed) return;

    setRevoking(staffMember.user_id);
    try {
      const { error } = await supabase.rpc("admin_force_logout", {
        p_target_user_id: staffMember.user_id,
      });
      if (error) throw error;

      setStaff((prev) => prev.filter((s) => s.user_id !== staffMember.user_id));
    } catch {
      try {
        const { error: removeError } = await supabase.rpc(
          "remove_admin_by_super_admin",
          { p_user_id: staffMember.user_id }
        );
        if (removeError) throw removeError;

        setStaff((prev) => prev.filter((s) => s.user_id !== staffMember.user_id));
      } catch {
        // silently ignore
      }
    } finally {
      setRevoking(null);
    }
  };

  const superAdminCount = staff.filter(
    (s) => s.role === "super_admin"
  ).length;
  const adminCount = staff.filter((s) => s.role === "admin").length;

  const filteredStaff = staff.filter(
    (s) =>
      s.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      getDisplayName(s).toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2">
            <ShieldAlert className="w-6 h-6 text-gold" />
            Staff Infrastructure
          </h2>
          <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
            Manage administrative personnel and access controls
          </p>
        </div>
        <button
          onClick={loadStaff}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-300 bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-lg hover:bg-white/10 dark:hover:bg-white/[0.06] transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Crown className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Total Super Admins
              </p>
              <p className="text-2xl font-bold text-white mt-0.5">
                {loading ? "..." : superAdminCount}
              </p>
            </div>
          </div>
        </div>
        <div className="glass-premium rounded-xl p-5 border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-blue-500/10 border border-blue-500/20">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">
                Total Admins
              </p>
              <p className="text-2xl font-bold text-white mt-0.5">
                {loading ? "..." : adminCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 dark:text-gray-400" />
        <input
          type="text"
          placeholder="Search by name or email..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white/5 dark:bg-white/[0.06] border border-white/10 rounded-lg text-sm text-white placeholder-gray-500 focus:ring-2 focus:ring-gold/40 focus:border-transparent"
        />
      </div>

      {/* Staff Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-gold/30 border-t-gold" />
        </div>
      ) : filteredStaff.length === 0 ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">
          <Users className="w-12 h-12 mx-auto mb-3 text-gray-600 dark:text-gray-400" />
          <p className="text-lg font-medium">No staff found</p>
          <p className="text-sm mt-1">
            {searchTerm
              ? "Try a different search term"
              : "No administrative users exist"}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-white/[0.06]">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.02]">
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Name &amp; Email
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Role
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <Calendar className="w-3 h-3 inline mr-1" />
                  Registered
                </th>
                <th className="text-left px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  <Clock className="w-3 h-3 inline mr-1" />
                  Last Login
                </th>
                <th className="text-right px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {filteredStaff.map((member) => {
                const RoleIcon = roleIcons[member.role];
                const isSelf = member.user_id === user?.id;
                return (
                  <tr
                    key={member.id}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-white/5 dark:bg-white/[0.06] border border-white/10 flex items-center justify-center text-xs font-medium text-gray-300">
                          {getDisplayName(member).charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-white truncate">
                            {getDisplayName(member)}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                            {member.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${roleBadgeStyle[member.role] || roleBadgeStyle.viewer}`}
                      >
                        <RoleIcon className="w-3 h-3" />
                        {member.role === "super_admin"
                          ? "Super Admin"
                          : member.role.charAt(0).toUpperCase() +
                            member.role.slice(1)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-gray-400 dark:text-gray-500 whitespace-nowrap">
                      {formatDate(member.admin_since)}
                    </td>
                    <td className="px-4 py-3 text-gray-400 dark:text-gray-500 whitespace-nowrap">
                      {formatDateTime(member.last_sign_in_at)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {isDeveloperEmail(member.email) ? (
                        <span className="text-xs text-blue-400 italic">
                          Protected
                        </span>
                      ) : member.role === "super_admin" && isSelf ? (
                        <span className="text-xs text-gray-600 dark:text-gray-400 italic">
                          Current session
                        </span>
                      ) : (
                        <button
                          onClick={() => handleForceLogout(member)}
                          disabled={revoking === member.user_id}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg hover:bg-red-500/20 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                          title="Force Logout / Revoke Access"
                        >
                          {revoking === member.user_id ? (
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <LogOut className="w-3.5 h-3.5" />
                          )}
                          {revoking === member.user_id
                            ? "Revoking..."
                            : "Force Logout"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
