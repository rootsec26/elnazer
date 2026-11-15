import { useState } from "react";
import { useAdmins, AdminUser } from "../hooks/useAdmins";
import { useAuth } from "../contexts/AuthContext";
import { isDeveloperEmail } from "../constants/developer";
import { 
  Shield, 
  Trash2, 
  AlertCircle, 
  CheckCircle, 
  X,
  Crown,
  UserCog,
  GraduationCap,
  Eye
} from "lucide-react";

const ROLE_LABELS: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  super_admin: { 
    label: "Super Admin", 
    icon: <Crown className="w-4 h-4" />, 
    color: "text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800" 
  },
  admin: { 
    label: "Admin", 
    icon: <Shield className="w-4 h-4" />, 
    color: "text-blue-600 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800" 
  },
  doctor: { 
    label: "Doctor", 
    icon: <GraduationCap className="w-4 h-4" />, 
    color: "text-green-600 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800" 
  },
  viewer: { 
    label: "Viewer", 
    icon: <Eye className="w-4 h-4" />, 
    color: "text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800" 
  },
};

export function AdminManagementTab() {
  const { admins, loading, error, deleteAdmin, refreshAdmins } = useAdmins();
  const { user, adminRole } = useAuth();
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Only super admins can manage other admins
  const canManageAdmins = adminRole === "super_admin";

  const handleDeleteAdmin = async (admin: AdminUser) => {
    if (admin && isDeveloperEmail(admin.email)) {
      console.warn("Unauthorized: Developer account deletion is strictly protected.");
      return;
    }
    setActionError(null);
    setActionSuccess(null);
    setDeletingId(admin.id);

    try {
      await deleteAdmin(admin.id);
      setActionSuccess(`Successfully removed ${admin.email || admin.display_name}`);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setDeletingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">Loading admins...</p>
      </div>
    );
  }

  // Sort admins: super_admin first, then admin, then doctor, then viewer
  const sortedAdmins = [...admins].sort((a, b) => {
    const roleOrder = { super_admin: 0, admin: 1, doctor: 2, viewer: 3 };
    return roleOrder[a.role] - roleOrder[b.role];
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <UserCog className="w-6 h-6 text-blue-600" />
            Admin Management
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Manage admin roles and permissions
          </p>
        </div>

        {canManageAdmins && (
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Admin roles are managed via the Supabase dashboard console.
          </p>
        )}
      </div>

      {/* Alerts */}
      {actionError && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Error</p>
            <p className="text-sm">{actionError}</p>
          </div>
          <button 
            onClick={() => setActionError(null)}
            className="ml-auto text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Success</p>
            <p className="text-sm">{actionSuccess}</p>
          </div>
          <button 
            onClick={() => setActionSuccess(null)}
            className="ml-auto text-green-600 hover:text-green-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Info Box */}
      <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-300 flex-shrink-0 mt-0.5" />
          <div className="text-sm text-amber-800 dark:text-amber-300">
            <p className="font-medium mb-1">Protection Notice:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>Super Admin and Admin accounts cannot be deleted through the interface</li>
              <li>Only Doctor and Viewer roles can be removed</li>
              <li>You cannot delete your own account</li>
              <li>To delete a Super Admin or Admin, contact database administrator</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Admins Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm dark:shadow-none border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">User</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Role</th>
                <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900 dark:text-white">Added</th>
                <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900 dark:text-white">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {sortedAdmins.map((admin) => {
                const roleStyle = ROLE_LABELS[admin.role];
                const isSelf = admin.user_id === user?.id;
                const isProtected = admin.role === "super_admin" || admin.role === "admin" || isDeveloperEmail(admin.email);
                const canDelete = canManageAdmins && !isSelf && !isProtected;

                return (
                  <tr key={admin.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white font-bold">
                          {(admin.display_name || admin.email || "?").charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {admin.display_name || "Unknown"}
                            {isSelf && (
                              <span className="ml-2 text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-sm text-gray-500 dark:text-gray-400">{admin.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border ${roleStyle.color}`}>
                        {roleStyle.icon}
                        {roleStyle.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                      {new Date(admin.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {canDelete ? (
                        <button
                          onClick={() => handleDeleteAdmin(admin)}
                          disabled={deletingId === admin.id}
                          className="inline-flex items-center gap-1.5 text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded-lg transition-colors text-sm font-medium"
                        >
                          {deletingId === admin.id ? (
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600" />
                          ) : (
                            <Trash2 className="w-4 h-4" />
                          )}
                          Remove
                        </button>
                      ) : (
                        <span className="text-sm text-gray-400 dark:text-gray-500">
                          {isSelf ? "Cannot delete self" : isProtected ? "Protected" : "No permission"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {sortedAdmins.length === 0 && (
          <div className="p-8 text-center">
            <Shield className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No admins found
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              Admins can only be added via the Supabase dashboard console by the database owner.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
