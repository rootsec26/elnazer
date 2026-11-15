import { useState } from "react";
import { useSuperAdminAdmins } from "../hooks/useSuperAdminAdmins";
import { useAuth } from "../contexts/AuthContext";
import { UserManagement } from "./UserManagement";
import {
  Shield,
  Trash2,
  AlertCircle,
  CheckCircle,
  X,
  Crown,
  UserCog,
  GraduationCap,
  Eye,
  RefreshCw,
  Edit3,
  Save,
  Mail,
  Users,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { StudentOverrideHub } from "./StudentOverrideHub";

const ROLE_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; badge: string }> = {
  super_admin: {
    label: "Super Admin",
    icon: <Crown className="w-4 h-4" />,
    color: "text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800",
    badge: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  },
  admin: {
    label: "Assistant Admin",
    icon: <Shield className="w-4 h-4" />,
    color: "text-blue-600 bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800",
    badge: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  },
  doctor: {
    label: "Doctor Admin",
    icon: <GraduationCap className="w-4 h-4" />,
    color: "text-green-600 bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800",
    badge: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
  },
  viewer: {
    label: "Viewer",
    icon: <Eye className="w-4 h-4" />,
    color: "text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 border-gray-200 dark:border-gray-800",
    badge: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
  },
};

export function SuperAdminPanel() {
  const navigate = useNavigate();
  const { admins, loading, error, refreshAdmins, removeAdmin, updateRole } =
    useSuperAdminAdmins();
  const { user, adminRole, isRoot } = useAuth();

  const [editingAdmin, setEditingAdmin] = useState<string | null>(null);
  const [editRole, setEditRole] = useState("");

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  
  // View toggle state: 'admins' | 'users'
  const [activeView, setActiveView] = useState<'admins' | 'users'>('admins');

  // Only super admins can access this panel
  const isSuperAdmin = adminRole === "super_admin";

  if (!isSuperAdmin) {
    return (
      <div className="p-8 text-center">
        <Shield className="w-16 h-16 text-red-500 mx-auto mb-4" />
        <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">
          Access Denied
        </h2>
        <p className="text-gray-600 dark:text-gray-400">
          Only Super Admin can access this panel.
        </p>
      </div>
    );
  }

  const handleRemoveAdmin = async (admin: any) => {
    if (!confirm(`Are you sure you want to remove ${admin.email}?`)) return;

    setActionError(null);
    setActionSuccess(null);
    setProcessingId(admin.user_id);

    try {
      const result = await removeAdmin(admin.user_id);
      setActionSuccess(result.message);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const handleUpdateRole = async (admin: any) => {
    if (!editRole || editRole === admin.role) {
      setEditingAdmin(null);
      return;
    }

    setActionError(null);
    setActionSuccess(null);
    setProcessingId(admin.user_id);

    try {
      const result = await updateRole(admin.user_id, editRole);
      setActionSuccess(result.message);
      setEditingAdmin(null);
    } catch (err: any) {
      setActionError(err.message);
    } finally {
      setProcessingId(null);
    }
  };

  const startEditing = (admin: any) => {
    setEditingAdmin(admin.user_id);
    setEditRole(admin.role);
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-amber-600 mx-auto"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">Loading admin panel...</p>
      </div>
    );
  }

  // Non-root super admins see the Student Override Hub instead of admin management
  if (!isRoot) {
    return <StudentOverrideHub />;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Crown className="w-8 h-8 text-amber-600 dark:text-amber-300" />
            Super Admin Panel
          </h2>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Manage admins and their permissions
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={refreshAdmins}
            className="flex items-center gap-2 px-3 py-2 text-sm text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 border border-gray-300 dark:border-gray-600 rounded-lg transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats - Fixed overflow with scroll on mobile */}
      <div className="overflow-x-auto pb-2">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 min-w-[500px]">
        {["super_admin", "admin", "doctor", "viewer"].map((role) => {
          const count = admins.filter((a) => a.role === role).length;
          const config = ROLE_CONFIG[role];
          return (
            <div
              key={role}
              className={`p-4 rounded-lg border ${config.color}`}
            >
              <div className="flex items-center gap-2 mb-1">
                {config.icon}
                <span className="text-sm font-medium">{config.label}</span>
              </div>
              <p className="text-2xl font-bold">{count}</p>
            </div>
          );
        })}
        </div>
      </div>

      {/* Alerts */}
      {actionError && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-800 dark:text-red-300 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">Error</p>
            <p className="text-sm">{actionError}</p>
          </div>
          <button
            onClick={() => setActionError(null)}
            className="text-red-600 hover:text-red-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-800 dark:text-green-300 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">Success</p>
            <p className="text-sm">{actionSuccess}</p>
          </div>
          <button
            onClick={() => setActionSuccess(null)}
            className="text-green-600 hover:text-green-800"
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
            <p className="font-medium mb-2">Role Definitions:</p>
            <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <li><span className="font-semibold">Super Admin:</span> Full access + Manage other admins</li>
              <li><span className="font-semibold">Assistant Admin:</span> Can add content (news, files)</li>
              <li><span className="font-semibold">Doctor:</span> Can manage courses and enrollments</li>
              <li><span className="font-semibold">Viewer:</span> View-only access</li>
            </ul>
          </div>
        </div>
      </div>

      {/* View Toggle */}
      <div className="flex gap-2 border-b border-gray-200 dark:border-gray-700">
        <button
          onClick={() => setActiveView('admins')}
          className={`flex items-center gap-2 px-4 py-3 font-medium border-b-2 transition-colors ${
            activeView === 'admins'
              ? 'border-amber-500 text-amber-600 dark:text-amber-400'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <Crown className="w-4 h-4" />
          Admins Management
        </button>
        <button
          onClick={() => setActiveView('users')}
          className={`flex items-center gap-2 px-4 py-3 font-medium border-b-2 transition-colors ${
            activeView === 'users'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
          }`}
        >
          <Users className="w-4 h-4" />
          All Users & Roles
        </button>
      </div>

      {activeView === 'users' ? (
        <UserManagement />
      ) : (
        <>
      {/* Admins Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm dark:shadow-none border border-gray-200 dark:border-gray-700 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
              <tr>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 dark:text-white">
                  Admin
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 dark:text-white">
                  Role
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 dark:text-white">
                  Contact
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-gray-900 dark:text-white">
                  Last Login
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-gray-900 dark:text-white">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {admins.map((admin) => {
                const roleConfig = ROLE_CONFIG[admin.role];
                const isSelf = admin.user_id === user?.id;
                const isEditing = editingAdmin === admin.user_id;
                const isProcessing = processingId === admin.user_id;

                return (
                  <tr
                    key={admin.user_id}
                    className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-blue-600 flex items-center justify-center text-white font-bold">
                          {admin.first_name?.charAt(0) ||
                            admin.email.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {admin.first_name && admin.last_name
                              ? `${admin.first_name} ${admin.last_name}`
                              : admin.email}
                            {isSelf && (
                              <span className="ml-2 text-xs bg-amber-100 dark:bg-amber-900 text-amber-700 dark:text-amber-300 px-2 py-0.5 rounded-full">
                                You
                              </span>
                            )}
                          </p>
                          {admin.first_name && (
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                              {admin.email}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={editRole}
                            onChange={(e) => setEditRole(e.target.value)}
                            className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700"
                          >
                            <option value="super_admin">Super Admin</option>
                            <option value="admin">Assistant Admin</option>
                            <option value="doctor">Doctor</option>
                            <option value="viewer">Viewer</option>
                          </select>
                          <button
                            onClick={() => handleUpdateRole(admin)}
                            disabled={isProcessing}
                            className="text-green-600 hover:text-green-700"
                          >
                            <Save className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setEditingAdmin(null)}
                            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-400"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border ${roleConfig.color}`}
                        >
                          {roleConfig.icon}
                          {roleConfig.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
                        <Mail className="w-3 h-3" />
                        {admin.email}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400">
                      {admin.last_sign_in_at
                        ? new Date(admin.last_sign_in_at).toLocaleDateString("en-GB")
                        : "Never"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!isEditing && (
                          <button
                            onClick={() => startEditing(admin)}
                            disabled={isProcessing}
                            className="text-blue-600 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-900/20 px-2 py-1 rounded transition-colors"
                            title="Change Role"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                        )}
                        {!isSelf && (
                          <button
                            onClick={() => handleRemoveAdmin(admin)}
                            disabled={isProcessing}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20 px-2 py-1 rounded transition-colors"
                            title="Remove Admin"
                          >
                            {isProcessing ? (
                              <div className="animate-spin h-4 w-4 border-b-2 border-red-600 rounded-full" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {admins.length === 0 && (
          <div className="p-8 text-center">
            <UserCog className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-2">
              No admins found
            </h3>
            <p className="text-gray-600 dark:text-gray-400 mb-4">
              New admins can only be added via the Supabase dashboard console by the database owner.
            </p>
          </div>
        )}
      </div>
        </>
      )}

    </div>
  );
}
