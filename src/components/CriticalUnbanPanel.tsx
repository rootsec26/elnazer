import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { Unlock, Search, AlertTriangle, CheckCircle, XCircle, User, RefreshCw, Shield } from "lucide-react";
import { isDeveloperEmail } from "../constants/developer";

interface BannedUser {
  user_id: string;
  email: string;
  display_name: string;
  ban_type: string;
  ban_reason: string;
  banned_at: string;
  ban_expires_at: string | null;
}

export function CriticalUnbanPanel() {
  const [bannedUsers, setBannedUsers] = useState<BannedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [unbanning, setUnbanning] = useState<string | null>(null);

  const loadBannedUsers = useCallback(async () => {
    setLoading(true);
    try {
      // Fetch banned profiles directly (replaces deprecated get_banned_users_list RPC)
      const { data: profilesData, error: profilesError } = await supabase
        .from("profiles")
        .select("id, full_name, display_name, email")
        .eq("is_banned", true);

      if (profilesError) throw profilesError;

      if (!profilesData || profilesData.length === 0) {
        setBannedUsers([]);
        return;
      }

      // Fetch ban details from student_bans for each banned user
      const userIds = profilesData.map((p: any) => p.id);
      const { data: bansData } = await supabase
        .from("student_bans")
        .select("student_id, ban_type, ban_reason, banned_at, ban_expires_at")
        .in("student_id", userIds)
        .eq("is_active", true)
        .order("banned_at", { ascending: false });

      // Merge profiles with their ban info (take the most recent active ban per user)
      const banMap = new Map<string, any>();
      (bansData || []).forEach((ban: any) => {
        if (!banMap.has(ban.student_id)) {
          banMap.set(ban.student_id, ban);
        }
      });

      const users: BannedUser[] = profilesData.map((p: any) => {
        const ban = banMap.get(p.id);
        return {
          user_id: p.id,
          email: p.email || "",
          display_name: p.full_name || p.display_name || "Unknown",
          ban_type: ban?.ban_type || "unknown",
          ban_reason: ban?.ban_reason || "No reason provided",
          banned_at: ban?.banned_at || "",
          ban_expires_at: ban?.ban_expires_at || null,
        };
      });

      setBannedUsers(users);
    } catch (err) {
      console.error("Error loading banned users:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBannedUsers();
  }, [loadBannedUsers]);

  const handleUnban = async (userId: string) => {
    const targetUser = bannedUsers.find((u) => u.user_id === userId);
    if (targetUser && isDeveloperEmail(targetUser.email)) {
      console.warn("Unauthorized: Developer account cannot be unbanned (already protected).");
      return;
    }
    setUnbanning(userId);
    try {
      const { data, error } = await supabase.rpc("unban_student", {
        p_student_id: userId,
      });
      if (error) throw error;
      setBannedUsers((prev) => prev.filter((u) => u.user_id !== userId));
    } catch (err) {
      console.error("Error unbanning user:", err);
    } finally {
      setUnbanning(null);
    }
  };

  const filteredUsers = bannedUsers.filter(
    (u) =>
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.display_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.user_id?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Unlock className="w-6 h-6 text-red-500" />
            Critical Unban
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review and unban restricted user accounts
          </p>
        </div>
        <button
          onClick={loadBannedUsers}
          className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Refresh
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search by email, name, or user ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-red-500 focus:border-transparent"
        />
      </div>

      {/* Banned Users List */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-red-600" />
        </div>
      ) : filteredUsers.length === 0 ? (
        <div className="text-center py-16 text-gray-500 dark:text-gray-400">
          <CheckCircle className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
          <p className="text-lg font-medium">No banned users found</p>
          <p className="text-sm mt-1">
            {searchTerm ? "Try a different search term" : "All accounts are currently active"}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredUsers.map((user) => (
            <div
              key={user.user_id}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="p-2 bg-red-100 dark:bg-red-900/30 rounded-full shrink-0">
                  <User className="w-5 h-5 text-red-600 dark:text-red-400" />
                </div>
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 dark:text-white truncate">
                    {user.display_name || "Unknown User"}
                  </p>
                  <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                    {user.email || user.user_id.substring(0, 12) + "..."}
                  </p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300">
                      <AlertTriangle className="w-3 h-3" />
                      {user.ban_type}
                    </span>
                    {user.ban_expires_at && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-300">
                        Expires {new Date(user.ban_expires_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  {user.ban_reason && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                      Reason: {user.ban_reason}
                    </p>
                  )}
                </div>
              </div>
              {isDeveloperEmail(user.email) ? (
                <span className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-gray-500 bg-gray-100 dark:bg-gray-700 rounded-lg shrink-0">
                  <Shield className="w-4 h-4" />
                  Protected
                </span>
              ) : (
                <button
                  onClick={() => handleUnban(user.user_id)}
                  disabled={unbanning === user.user_id}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shrink-0"
                >
                  {unbanning === user.user_id ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Unlock className="w-4 h-4" />
                  )}
                  {unbanning === user.user_id ? "Unbanning..." : "Unban"}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
