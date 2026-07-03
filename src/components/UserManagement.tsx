import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Search, Shield, User, UserCog, UserCheck, GraduationCap, Crown, Trash2, Check, X, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

interface UserData {
  user_id: string;
  email: string;
  registered_at: string;
  last_sign_in_at: string | null;
  is_email_confirmed: boolean;
  user_role: string;
  is_admin: boolean;
  is_protected_super_admin: boolean;
  first_name: string;
  last_name: string;
  phone: string;
}

const roleIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  super_admin: Crown,
  admin: Shield,
  doctor: UserCheck,
  viewer: User,
  student: GraduationCap,
};

const roleColors: Record<string, string> = {
  super_admin: 'bg-purple-500/20 text-purple-400 border-purple-500/30',
  admin: 'bg-red-500/20 text-red-400 border-red-500/30',
  doctor: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  viewer: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
  student: 'bg-green-500/20 text-green-400 border-green-500/30',
};

const availableRoles = [
  { value: 'super_admin', label: 'Super Admin', icon: Crown },
  { value: 'admin', label: 'Admin', icon: Shield },
  { value: 'doctor', label: 'Doctor', icon: UserCheck },
  { value: 'viewer', label: 'Viewer', icon: User },
  { value: 'student', label: 'Student', icon: GraduationCap },
];

export function UserManagement() {
  const { user, session } = useAuth();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Fetch all users
  const fetchUsers = useCallback(async () => {
    try {
      setLoading(true);
      setMessage(null);

      if (!session?.access_token) {
        throw new Error('No authenticated session');
      }

      const { data, error } = await supabase
        .from('all_users_view')
        .select('*')
        .order('is_protected_super_admin', { ascending: false })
        .order('is_admin', { ascending: false })
        .order('registered_at', { ascending: false });

      if (error) {
        console.error('Supabase query error:', error);
        throw error;
      }

      if (!data || data.length === 0) {
        console.warn('No users returned from query');
      }

      setUsers(data || []);
    } catch (error: any) {
      console.error('Error fetching users:', error);
      setMessage({
        type: 'error',
        text: error?.message?.includes('Failed to fetch')
          ? 'Network error - check your connection'
          : `Failed to load users: ${error?.message || 'Unknown error'}`,
      });
    } finally {
      setLoading(false);
    }
  }, [session?.access_token]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Assign role
  const assignRole = async (userId: string, role: string) => {
    try {
      setUpdatingUser(userId);
      const { data, error } = await supabase.rpc('assign_user_role', {
        p_user_id: userId,
        p_role: role,
      });

      if (error) throw error;

      if (data?.success) {
        setMessage({ type: 'success', text: data.message || 'Role updated successfully' });
        fetchUsers();
      } else {
        setMessage({ type: 'error', text: data?.error || 'Failed to update role' });
      }
    } catch (error: any) {
      console.error('Error assigning role:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to update role' });
    } finally {
      setUpdatingUser(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  // Remove role
  const removeRole = async (userId: string) => {
    try {
      setUpdatingUser(userId);
      const { data, error } = await supabase.rpc('remove_user_role', {
        p_user_id: userId,
      });

      if (error) throw error;

      if (data?.success) {
        setMessage({ type: 'success', text: data.message || 'Role removed successfully' });
        fetchUsers();
      } else {
        setMessage({ type: 'error', text: data?.error || 'Failed to remove role' });
      }
    } catch (error: any) {
      console.error('Error removing role:', error);
      setMessage({ type: 'error', text: error.message || 'Failed to remove role' });
    } finally {
      setUpdatingUser(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  // Filter users by search
  const filteredUsers = users.filter(
    (user) =>
      user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.first_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.last_name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (date: string | null) => {
    if (!date) return 'Never logged in';
    return new Date(date).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">User Management</h2>
          <p className="text-brand-gray mt-1">View all registered users and manage their roles</p>
        </div>
        <div className="text-sm text-brand-gray">
          Total Users: <span className="text-brand-gold font-bold">{users.length}</span>
        </div>
      </div>

      {/* Message */}
      <AnimatePresence>
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className={`p-4 rounded-xl ${
              message.type === 'success'
                ? 'bg-green-500/10 border border-green-500/30 text-green-400'
                : 'bg-red-500/10 border border-red-500/30 text-red-400'
            }`}
          >
            {message.text}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
        <input
          type="text"
          placeholder="Search by email or name..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#111111] border border-gray-800 rounded-xl py-3 pr-12 pl-4 text-white placeholder-gray-500 focus:border-brand-gold focus:outline-none transition-colors"
        />
      </div>

      {/* Users Table */}
      <div className="bg-[#111111] border border-gray-800 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 text-brand-gold animate-spin mx-auto mb-4" />
            <p className="text-brand-gray">Loading users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-12 text-center">
            <User className="w-12 h-12 text-gray-600 mx-auto mb-4" />
            <p className="text-brand-gray">No users found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0a0a0a] border-b border-gray-800">
                <tr>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">User</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Current Role</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Registered</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Last Login</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Manage Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {filteredUsers.map((user) => {
                  const RoleIcon = roleIcons[user.user_role] || User;
                  const isUpdating = updatingUser === user.user_id;

                  return (
                    <tr
                      key={user.user_id}
                      className={`hover:bg-white/5 transition-colors ${
                        user.is_protected_super_admin ? 'bg-purple-500/5' : ''
                      }`}
                    >
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                              user.is_protected_super_admin
                                ? 'bg-purple-500/20'
                                : user.is_admin
                                ? 'bg-brand-gold/20'
                                : 'bg-gray-800'
                            }`}
                          >
                            <RoleIcon
                              className={`w-5 h-5 ${
                                user.is_protected_super_admin
                                  ? 'text-purple-400'
                                  : user.is_admin
                                  ? 'text-brand-gold'
                                  : 'text-gray-400'
                              }`}
                            />
                          </div>
                          <div>
                            <div className="font-medium text-white">{user.email}</div>
                            {user.first_name && (
                              <div className="text-sm text-brand-gray">
                                {user.first_name} {user.last_name}
                              </div>
                            )}
                            {user.is_protected_super_admin && (
                              <div className="text-xs text-purple-400 mt-1">Protected - Main Super Admin</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border ${
                            roleColors[user.user_role] || roleColors.student
                          }`}
                        >
                          <RoleIcon className="w-4 h-4" />
                          {availableRoles.find((r) => r.value === user.user_role)?.label ||
                            user.user_role}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-brand-gray text-sm">
                        {formatDate(user.registered_at)}
                      </td>
                      <td className="py-4 px-6 text-brand-gray text-sm">
                        {formatDate(user.last_sign_in_at)}
                      </td>
                      <td className="py-4 px-6">
                        {user.is_protected_super_admin ? (
                          <span className="text-purple-400 text-sm">Cannot be modified</span>
                        ) : (
                          <div className="flex items-center gap-2 flex-wrap">
                            {availableRoles.map((role) => (
                              <button
                                key={role.value}
                                onClick={() => assignRole(user.user_id, role.value)}
                                disabled={isUpdating || user.user_role === role.value}
                                className={`p-2 rounded-lg transition-all ${
                                  user.user_role === role.value
                                    ? 'bg-brand-gold/20 text-brand-gold'
                                    : 'bg-gray-800 text-gray-400 hover:bg-brand-gold/10 hover:text-brand-gold'
                                } ${isUpdating ? 'opacity-50 cursor-not-allowed' : ''}`}
                                title={`Set as ${role.label}`}
                              >
                                {isUpdating ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <role.icon className="w-4 h-4" />
                                )}
                              </button>
                            ))}
                            {user.is_admin && (
                              <button
                                onClick={() => removeRole(user.user_id)}
                                disabled={isUpdating}
                                className="p-2 rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all"
                                title="Remove role"
                              >
                                {isUpdating ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <Trash2 className="w-4 h-4" />
                                )}
                              </button>
                            )}
                          </div>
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

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm">
        {availableRoles.map((role) => (
          <div key={role.value} className="flex items-center gap-2">
            <role.icon className="w-4 h-4 text-brand-gray" />
            <span className="text-brand-gray">{role.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
