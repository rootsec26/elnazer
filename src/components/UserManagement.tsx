import { useState, useEffect, useRef, Fragment } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import {
  Search, Shield, User, UserCheck, GraduationCap, Crown, Trash2,
  Loader2, ChevronDown, ChevronUp, CreditCard, Key, BookOpen,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { isDeveloperEmail } from "../constants/developer";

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
  // Enrollment & access code data (merged client-side)
  enrollments: EnrollmentInfo[];
  accessCodes: AccessCodeInfo[];
}

interface EnrollmentInfo {
  enrollment_id: string;
  course_id: string;
  course_title: string;
  status: string;
  created_at: string;
}

interface AccessCodeInfo {
  code_id: string;
  code: string;
  course_id: string;
  course_title: string;
  used_at: string | null;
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
  const { user, session, loading: authLoading } = useAuth();
  const [users, setUsers] = useState<UserData[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingUser, setUpdatingUser] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [expandedUser, setExpandedUser] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const itemsPerPage = 20;

  // Fetch users with server-side pagination
  useEffect(() => {
    if (authLoading) return;
    if (!session?.access_token) {
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const fetchUsers = async () => {
      try {
        setLoading(true);
        setMessage(null);

        // Calculate range for server-side pagination
        const from = (currentPage - 1) * itemsPerPage;
        const to = from + itemsPerPage - 1;

        // 1. Fetch users with pagination
        let query = supabase
          .from('all_users_view')
          .select('*', { count: 'exact' })
          .order('is_protected_super_admin', { ascending: false })
          .order('is_admin', { ascending: false })
          .order('registered_at', { ascending: false });

        // Apply search filter
        if (searchTerm) {
          query = query.or(`email.ilike.%${searchTerm}%,first_name.ilike.%${searchTerm}%,last_name.ilike.%${searchTerm}%`);
        }

        const { data: usersData, error: usersError, count } = await query.range(from, to);

        if (controller.signal.aborted) return;
        if (usersError) throw usersError;

        const allUsers = usersData || [];
        setTotalCount(count || 0);

        const userIds = allUsers.map((u: any) => u.user_id);

        if (userIds.length === 0) {
          setUsers([]);
          return;
        }

        // 2. Fetch active enrollments with course titles
        const { data: enrollmentsData } = await supabase
          .from('enrollments')
          .select('id, student_id, course_id, status, created_at')
          .in('student_id', userIds)
          .in('status', ['active', 'pending']);

        // 3. Fetch course_access_codes with course titles
        const { data: codesData } = await supabase
          .from('course_access_codes')
          .select('id, code, course_id, used_by, used_at')
          .in('used_by', userIds);

        if (controller.signal.aborted) return;

        // 4. Fetch course titles for all referenced courses
        const allCourseIds = new Set<string>();
        (enrollmentsData || []).forEach((e: any) => allCourseIds.add(e.course_id));
        (codesData || []).forEach((c: any) => allCourseIds.add(c.course_id));

        let coursesMap: Record<string, string> = {};
        if (allCourseIds.size > 0) {
          const { data: coursesData } = await supabase
            .from('courses')
            .select('id, title')
            .in('id', [...allCourseIds]);

          if (coursesData) {
            coursesData.forEach((c: any) => {
              coursesMap[c.id] = c.title;
            });
          }
        }

        if (controller.signal.aborted) return;

        // 5. Merge data client-side
        const enrichedUsers: UserData[] = allUsers.map((u: any) => {
          const userEnrollments: EnrollmentInfo[] = (enrollmentsData || [])
            .filter((e: any) => e.student_id === u.user_id)
            .map((e: any) => ({
              enrollment_id: e.id,
              course_id: e.course_id,
              course_title: coursesMap[e.course_id] || 'Unknown Course',
              status: e.status,
              created_at: e.created_at,
            }));

          const userCodes: AccessCodeInfo[] = (codesData || [])
            .filter((c: any) => c.used_by === u.user_id)
            .map((c: any) => ({
              code_id: c.id,
              code: c.code,
              course_id: c.course_id,
              course_title: coursesMap[c.course_id] || 'Unknown Course',
              used_at: c.used_at,
            }));

          return {
            user_id: u.user_id,
            email: u.email,
            registered_at: u.registered_at,
            last_sign_in_at: u.last_sign_in_at,
            is_email_confirmed: u.is_email_confirmed,
            user_role: u.user_role,
            is_admin: u.is_admin,
            is_protected_super_admin: u.is_protected_super_admin,
            first_name: u.first_name,
            last_name: u.last_name,
            phone: u.phone,
            enrollments: userEnrollments,
            accessCodes: userCodes,
          };
        });

        setUsers(enrichedUsers);
      } catch (error: any) {
        if (error?.name === 'AbortError' || controller.signal.aborted) return;

        console.error('Error fetching users:', error);
        setMessage({
          type: 'error',
          text: error?.message?.includes('Failed to fetch')
            ? 'Network error - check your connection'
            : `Failed to load users: ${error?.message || 'Unknown error'}`,
        });
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    };

    fetchUsers();

    return () => {
      controller.abort();
    };
  }, [session?.access_token, authLoading, currentPage, searchTerm]);

  // Assign role
  const assignRole = async (userId: string, role: string) => {
    const userData = users.find(u => u.user_id === userId);
    if (userData && isDeveloperEmail(userData.email)) {
      console.warn("Unauthorized: Developer account role change is strictly protected.");
      return;
    }
    try {
      setUpdatingUser(userId);
      const { data, error } = await supabase.rpc('assign_user_role', {
        p_user_id: userId,
        p_role: role,
      });

      if (error) throw error;

      if (data?.success) {
        setUsers(prev =>
          prev.map(u =>
            u.user_id === userId ? { ...u, user_role: role } : u
          )
        );
        setMessage({ type: 'success', text: data.message || 'Role updated successfully' });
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
    const userData = users.find(u => u.user_id === userId);
    if (userData && isDeveloperEmail(userData.email)) {
      console.warn("Unauthorized: Developer account role change is strictly protected.");
      return;
    }
    try {
      setUpdatingUser(userId);
      const { data, error } = await supabase.rpc('remove_user_role', {
        p_user_id: userId,
      });

      if (error) throw error;

      if (data?.success) {
        setUsers(prev =>
          prev.map(u =>
            u.user_id === userId ? { ...u, user_role: 'student', is_admin: false } : u
          )
        );
        setMessage({ type: 'success', text: data.message || 'Role removed successfully' });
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
    (u) =>
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.last_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const formatDate = (date: string | null) => {
    if (!date) return 'Never logged in';
    return new Date(date).toLocaleDateString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const toggleExpand = (userId: string) => {
    setExpandedUser(prev => (prev === userId ? null : userId));
  };

  const paidUsers = filteredUsers.filter(u => u.enrollments.length > 0);
  const regularUsers = filteredUsers.filter(u => u.enrollments.length === 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white">Student Management</h2>
          <p className="text-brand-gray mt-1">View all users, manage roles, and track course enrollments</p>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
            <CreditCard className="w-4 h-4 text-emerald-400" />
            <span className="text-emerald-400 font-medium">{users.filter(u => u.enrollments.length > 0).length} Paid</span>
          </div>
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-500/10 border border-gray-500/20">
            <User className="w-4 h-4 text-gray-400" />
            <span className="text-gray-400 font-medium">{users.filter(u => u.enrollments.length === 0).length} Regular</span>
          </div>
          <div className="text-brand-gray">
            Total: <span className="text-brand-gold font-bold">{totalCount}</span>
          </div>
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
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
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
        ) : users.length === 0 ? (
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
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Status</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Role</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Registered</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Last Login</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-brand-gray">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {users.map((userData) => {
                  const RoleIcon = roleIcons[userData.user_role] || User;
                  const isUpdating = updatingUser === userData.user_id;
                  const isPaid = userData.enrollments.length > 0;
                  const isExpanded = expandedUser === userData.user_id;

                  return (
                    <Fragment key={userData.user_id}>
                      <tr
                        className={`hover:bg-white/5 transition-colors cursor-pointer ${
                          userData.is_protected_super_admin ? 'bg-purple-500/5' : ''
                        }`}
                        onClick={() => isPaid && toggleExpand(userData.user_id)}
                      >
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                                userData.is_protected_super_admin
                                  ? 'bg-purple-500/20'
                                  : userData.is_admin
                                  ? 'bg-brand-gold/20'
                                  : 'bg-gray-800'
                              }`}
                            >
                              <RoleIcon
                                className={`w-5 h-5 ${
                                  userData.is_protected_super_admin
                                    ? 'text-purple-400'
                                    : userData.is_admin
                                    ? 'text-brand-gold'
                                    : 'text-gray-400'
                                }`}
                              />
                            </div>
                            <div>
                              <div className="font-medium text-white">{userData.email}</div>
                              {userData.first_name && (
                                <div className="text-sm text-brand-gray">
                                  {userData.first_name} {userData.last_name}
                                </div>
                              )}
                              {userData.is_protected_super_admin && (
                                <div className="text-xs text-purple-400 mt-1">Protected - Main Super Admin</div>
                              )}
                            </div>
                            {isPaid && (
                              <div className="mr-2">
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-emerald-400" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-emerald-400" />
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          {isPaid ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                              <CreditCard className="w-3.5 h-3.5" />
                              Paid Course User
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-gray-500/10 border border-gray-500/30 text-gray-400">
                              <User className="w-3.5 h-3.5" />
                              Regular User
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium border ${
                              roleColors[userData.user_role] || roleColors.student
                            }`}
                          >
                            <RoleIcon className="w-4 h-4" />
                            {availableRoles.find((r) => r.value === userData.user_role)?.label ||
                              userData.user_role}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-brand-gray text-sm">
                          {formatDate(userData.registered_at)}
                        </td>
                        <td className="py-4 px-6 text-brand-gray text-sm">
                          {formatDate(userData.last_sign_in_at)}
                        </td>
                        <td className="py-4 px-6" onClick={(e) => e.stopPropagation()}>
                          {isDeveloperEmail(userData.email) ? (
                            <span className="text-purple-400 text-sm font-semibold">🔒 Developer</span>
                          ) : userData.is_protected_super_admin ? (
                            <span className="text-purple-400 text-sm">Protected</span>
                          ) : (
                            <div className="flex items-center gap-2 flex-wrap">
                              {availableRoles.map((role) => (
                                <button
                                  key={role.value}
                                  onClick={() => assignRole(userData.user_id, role.value)}
                                  disabled={isUpdating || userData.user_role === role.value}
                                  className={`p-2 rounded-lg transition-all ${
                                    userData.user_role === role.value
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
                              {userData.is_admin && (
                                <button
                                  onClick={() => removeRole(userData.user_id)}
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

                      {/* Expanded Paid User Details */}
                      <AnimatePresence>
                        {isExpanded && isPaid && (
                          <tr>
                            <td colSpan={6} className="p-0">
                              <motion.div
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="bg-emerald-500/5 border-y border-emerald-500/10 px-6 py-4">
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Enrollments */}
                                    <div>
                                      <h4 className="text-sm font-semibold text-emerald-400 mb-3 flex items-center gap-2">
                                        <BookOpen className="w-4 h-4" />
                                        Enrolled Courses ({userData.enrollments.length})
                                      </h4>
                                      <div className="space-y-2">
                                        {userData.enrollments.map((enrollment) => (
                                          <div
                                            key={enrollment.enrollment_id}
                                            className="flex items-center justify-between bg-[#0a0a0a] rounded-lg px-4 py-3 border border-emerald-500/10"
                                          >
                                            <div>
                                              <div className="text-white font-medium text-sm">
                                                {enrollment.course_title}
                                              </div>
                                              <div className="text-xs text-brand-gray mt-0.5">
                                                Enrolled: {formatDate(enrollment.created_at)}
                                              </div>
                                            </div>
                                            <span
                                              className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                                enrollment.status === 'active'
                                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                                  : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20'
                                              }`}
                                            >
                                              {enrollment.status}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>

                                    {/* Access Codes */}
                                    <div>
                                      <h4 className="text-sm font-semibold text-emerald-400 mb-3 flex items-center gap-2">
                                        <Key className="w-4 h-4" />
                                        Redemption Codes ({userData.accessCodes.length})
                                      </h4>
                                      {userData.accessCodes.length > 0 ? (
                                        <div className="space-y-2">
                                          {userData.accessCodes.map((codeInfo) => (
                                            <div
                                              key={codeInfo.code_id}
                                              className="flex items-center justify-between bg-[#0a0a0a] rounded-lg px-4 py-3 border border-emerald-500/10"
                                            >
                                              <div>
                                                <div className="text-white font-mono font-medium text-sm tracking-wider">
                                                  {codeInfo.code}
                                                </div>
                                                <div className="text-xs text-brand-gray mt-0.5">
                                                  Course: {codeInfo.course_title}
                                                </div>
                                              </div>
                                              <div className="text-xs text-brand-gray text-left">
                                                {codeInfo.used_at ? (
                                                  <span>Redeemed: {formatDate(codeInfo.used_at)}</span>
                                                ) : (
                                                  <span className="text-emerald-400">Active</span>
                                                )}
                                              </div>
                                            </div>
                                          ))}
                                        </div>
                                      ) : (
                                        <div className="text-sm text-brand-gray bg-[#0a0a0a] rounded-lg px-4 py-3 border border-gray-800">
                                          No redemption codes found
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              </motion.div>
                            </td>
                          </tr>
                        )}
                      </AnimatePresence>
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalCount > itemsPerPage && (
        <div className="bg-[#111111] border border-gray-800 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div className="text-sm text-brand-gray">
              Showing {((currentPage - 1) * itemsPerPage) + 1}-
              {Math.min(currentPage * itemsPerPage, totalCount)} of {totalCount} users
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm font-medium"
              >
                Previous
              </button>
              <span className="text-sm text-brand-gray px-3">
                Page {currentPage} of {Math.ceil(totalCount / itemsPerPage)}
              </span>
              <button
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, Math.ceil(totalCount / itemsPerPage)))}
                disabled={currentPage === Math.ceil(totalCount / itemsPerPage)}
                className="px-4 py-2 rounded-lg bg-gray-800 text-gray-300 hover:bg-gray-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors text-sm font-medium"
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-emerald-400" />
          <span className="text-brand-gray">Paid Course User</span>
        </div>
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-gray-400" />
          <span className="text-brand-gray">Regular User</span>
        </div>
        <div className="w-px h-4 bg-gray-700" />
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
