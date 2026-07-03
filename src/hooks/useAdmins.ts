import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";

export interface AdminUser {
  id: string;
  user_id: string;
  role: "super_admin" | "admin" | "doctor" | "viewer";
  created_at: string;
  email?: string;
  display_name?: string;
}

interface UseAdminsReturn {
  admins: AdminUser[];
  loading: boolean;
  error: string | null;
  deleteAdmin: (adminId: string) => Promise<void>;
  refreshAdmins: () => Promise<void>;
}

export function useAdmins(): UseAdminsReturn {
  const { user, adminRole, isAdmin } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAdmins = useCallback(async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // Fetch admins with their profile info
      const { data: adminsData, error: adminsError } = await supabase
        .from("admins")
        .select("*")
        .order("created_at", { ascending: false });

      if (adminsError) throw adminsError;

      // Fetch user emails and display names from auth.users (via profiles)
      const userIds = adminsData?.map((a) => a.user_id) || [];
      
      let profilesData: any[] = [];
      if (userIds.length > 0) {
        const { data: profiles, error: profilesError } = await supabase
          .from("profiles")
          .select("id, email, display_name")
          .in("id", userIds);
        
        if (!profilesError && profiles) {
          profilesData = profiles;
        }
      }

      // Merge admin data with profile data
      const mergedAdmins: AdminUser[] = (adminsData || []).map((admin) => {
        const profile = profilesData.find((p) => p.id === admin.user_id);
        return {
          ...admin,
          email: profile?.email || "Unknown",
          display_name: profile?.display_name || "Unknown",
        };
      });

      setAdmins(mergedAdmins);
    } catch (err: any) {
      console.error("Error fetching admins:", err);
      setError(err.message || "Failed to fetch admins");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    fetchAdmins();
  }, [fetchAdmins]);

  const deleteAdmin = async (adminId: string) => {
    if (!isAdmin || adminRole !== "super_admin") {
      throw new Error("Only super admins can delete admins");
    }

    try {
      setError(null);

      // Find the admin to check if it's protected
      const adminToDelete = admins.find((a) => a.id === adminId);
      
      if (!adminToDelete) {
        throw new Error("Admin not found");
      }

      // Check if trying to delete self
      if (adminToDelete.user_id === user?.id) {
        throw new Error("You cannot delete yourself");
      }

      // Check if trying to delete a protected admin (super_admin or admin)
      if (adminToDelete.role === "super_admin" || adminToDelete.role === "admin") {
        throw new Error(`Cannot delete ${adminToDelete.role} accounts. Only viewer and doctor roles can be deleted.`);
      }

      const { error: deleteError } = await supabase
        .from("admins")
        .delete()
        .eq("id", adminId);

      if (deleteError) throw deleteError;

      // Refresh the list
      await fetchAdmins();
    } catch (err: any) {
      console.error("Error deleting admin:", err);
      throw new Error(err.message || "Failed to delete admin");
    }
  };

  return {
    admins,
    loading,
    error,
    deleteAdmin,
    refreshAdmins: fetchAdmins,
  };
}
