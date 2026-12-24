import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";

export interface AdminUser {
  user_id: string;
  email: string;
  role: "super_admin" | "admin" | "doctor" | "viewer";
  admin_since: string;
  updated_at: string;
  first_name: string;
  last_name: string;
  last_sign_in_at: string;
}

export function useSuperAdminAdmins() {
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const { data, error: fetchError } = await supabase.rpc("admin_list_staff");

      if (fetchError) throw fetchError;

      const sorted = ((data || []) as AdminUser[]).sort((a, b) =>
        String(a.role ?? "").localeCompare(String(b.role ?? ""))
      );

      setAdmins(sorted);
    } catch (err: any) {
      setError(err.message || "Failed to fetch admins");
    } finally {
      setLoading(false);
    }
  }, []);

  const removeAdmin = async (userId: string) => {
    try {
      const { data, error } = await supabase.rpc(
        "remove_admin_by_super_admin",
        {
          p_user_id: userId,
        }
      );

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || "Failed to remove admin");
      }

      await fetchAdmins();
      return data;
    } catch (err: any) {
      throw new Error(err.message || "Failed to remove admin");
    }
  };

  const updateRole = async (userId: string, newRole: string) => {
    try {
      const { data, error } = await supabase.rpc("update_admin_role", {
        p_user_id: userId,
        p_new_role: newRole,
      });

      if (error) throw error;

      if (!data.success) {
        throw new Error(data.error || "Failed to update role");
      }

      await fetchAdmins();
      return data;
    } catch (err: any) {
      throw new Error(err.message || "Failed to update role");
    }
  };

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  return {
    admins,
    loading,
    error,
    refreshAdmins: fetchAdmins,
    removeAdmin,
    updateRole,
  };
}
