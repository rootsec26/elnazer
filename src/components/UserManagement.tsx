import { useState, useEffect, useRef, Fragment } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { useStudentDetailedAnalytics } from '../hooks/useStudentDetailedAnalytics';
import {
  Search, Shield, User, UserCheck, GraduationCap, Crown,
  Loader2, ChevronDown, ChevronUp, CreditCard, Key, BookOpen,
  BarChart3, Mail, Link2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { isDeveloperEmail } from "../constants/developer";
import { useLanguage } from "../contexts/LanguageContext";
import { ParentReportLinkDialog, type ParentReportLinkRow } from "./admin/ParentReportLinkDialog";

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
  full_name: string | null;
  academic_level: string | null;
  // Quiz stats (merged client-side from quiz_attempts)
  quiz_avg: number | null;
  quizzes_taken: number;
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

const availableRoles = [
  { value: 'super_admin', label: 'Super Admin', icon: Crown },
  { value: 'admin', label: 'Admin', icon: Shield },
  { value: 'doctor', label: 'Doctor', icon: UserCheck },
  { value: 'viewer', label: 'Viewer', icon: User },
  { value: 'student', label: 'Student', icon: GraduationCap },
];

export function UserManagement() {
  const { user, session, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const { fetchAllStudentsAggregateStats } = useStudentDetailedAnalytics();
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
  // Parent report links (admin-only feature; students never see this)
  const [reportLinks, setReportLinks] = useState<Record<string, ParentReportLinkRow[]>>({});
  const [reportDialogUser, setReportDialogUser] = useState<UserData | null>(null);

  const loadReportLinks = async (userIds: string[]) => {
    if (userIds.length === 0) {
      setReportLinks({});
      return;
    }
    // Explicit safe columns only — token_hash is not granted to authenticated
    const { data } = await supabase
      .from('parent_report_links')
      .select('id, student_id, label, created_at, expires_at, revoked_at, last_viewed_at, view_count')
      .in('student_id', userIds);
    const map: Record<string, ParentReportLinkRow[]> = {};
    (data || []).forEach((r: any) => {
      (map[r.student_id] ||= []).push(r as ParentReportLinkRow);
    });
    setReportLinks(map);
  };

  const refreshReportLinks = () => loadReportLinks(users.map(u => u.user_id));

  const activeReportLinkFor = (userId: string): ParentReportLinkRow | null => {
    const now = Date.now();
    return (reportLinks[userId] || []).find(
      r => !r.revoked_at && new Date(r.expires_at).getTime() > now
    ) || null;
  };

  const reportLinkStatusFor = (userId: string): 'none' | 'active' | 'expired' | 'revoked' => {
    const rows = reportLinks[userId] || [];
    if (activeReportLinkFor(userId)) return 'active';
    const latest = [...rows].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    )[0];
    if (!latest) return 'none';
    return latest.revoked_at ? 'revoked' : 'expired';
  };

  const reportStatusLabels: Record<'none' | 'active' | 'expired' | 'revoked', string> = {
    none: t('parentReportAdmin.badgeNone'),
    active: t('parentReportAdmin.badgeActive'),
    expired: t('parentReportAdmin.badgeExpired'),
    revoked: t('parentReportAdmin.badgeRevoked'),
  };
  const reportStatusLabel = (status: 'none' | 'active' | 'expired' | 'revoked') =>
    reportStatusLabels[status];

  const reportStatusTitle = (userId: string): string => {
    const active = activeReportLinkFor(userId);
    if (!active) return '';
    const fmt = (d: string | null) =>
      d ? new Date(d).toLocaleDateString('en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';
    return [
      `${t('parentReportAdmin.expiresOn')}: ${fmt(active.expires_at)}`,
      `${t('parentReportAdmin.lastViewed')}: ${fmt(active.last_viewed_at)}`,
      `${t('parentReportAdmin.views')}: ${active.view_count}`,
    ].join('\n');
  };

  const fetchUsers = async (signal?: AbortSignal) => {
    try {
      setLoading(true);
      setMessage(null);

      // 1. Secure admin RPC: full student directory (id, full_name, email,
      //    academic_level, created_at). Runs as SECURITY DEFINER so admins can
      //    read every student's real email/name/level without RLS "N/A" values.
      //    Falls back to a direct profiles query if the RPC is unavailable.
      let allProfiles: any[] = [];

      const { data: directoryData, error: directoryError } = await supabase
        .rpc('get_admin_students_directory');

      if (directoryError || !directoryData) {
        const { data: profilesData, error: profilesError } = await supabase
          .from('profiles')
          .select('id, full_name, email, academic_level, created_at')
          .order('created_at', { ascending: false });

        if (signal?.aborted) return;
        if (profilesError) throw profilesError;
        allProfiles = (profilesData || []) as any[];
      } else {
        allProfiles = directoryData as any[];
      }

      if (signal?.aborted) return;

      // Client-side search + pagination (the RPC returns the full directory)
      const term = searchTerm.trim().toLowerCase();
      const filteredProfiles = term
        ? allProfiles.filter(
            (p: any) =>
              (p.full_name || '').toLowerCase().includes(term) ||
              (p.email || '').toLowerCase().includes(term)
          )
        : allProfiles;

      setTotalCount(filteredProfiles.length);

      const from = (currentPage - 1) * itemsPerPage;
      const pageProfiles = filteredProfiles.slice(from, from + itemsPerPage);

      if (pageProfiles.length === 0) {
        setUsers([]);
        return;
      }

      const userIds = pageProfiles.map((p: any) => p.id);

      // Parent report link statuses for this page of students (one query)
      await loadReportLinks(userIds);

      // 1b. Fetch auth user data (roles, sign-in metadata via all_users_view)
      const { data: authUsersData, error: authUsersError } = await supabase
        .from('all_users_view')
        .select(
          'user_id, email, first_name, last_name, academic_level, user_role, registered_at, last_sign_in_at, is_email_confirmed, is_protected_super_admin, phone'
        )
        .in('user_id', userIds);

      const authUsersMap: Record<string, any> = {};
      if (!authUsersError && authUsersData) {
        authUsersData.forEach((u: any) => {
          authUsersMap[u.user_id] = u;
        });
      }

      // 1c. Fetch aggregate quiz stats (average score + quizzes taken) for all users.
      //     Never let analytics failures (empty/blocked quiz_attempts) crash the directory.
      let aggregateStats: Map<string, any> = new Map();
      try {
        aggregateStats = await fetchAllStudentsAggregateStats();
      } catch (statsError) {
        console.warn('Quiz analytics unavailable, continuing with directory only:', statsError);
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

      if (signal?.aborted) return;

      // 4. Fetch course titles for all referenced courses
      const allCourseIds = new Set<string>();
      (enrollmentsData || []).forEach((e: any) => allCourseIds.add(e.course_id));
      (codesData || []).forEach((c: any) => allCourseIds.add(c.course_id));

      const coursesMap: Record<string, string> = {};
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

      if (signal?.aborted) return;

      // 5. Map RPC directory + auth view data into UserData.
      //    Name/Email/Level come straight from the SECURITY DEFINER RPC, so
      //    they are guaranteed real values (never "N/A").
      const enrichedUsers: UserData[] = pageProfiles.map((p: any) => {
        const authUser = authUsersMap[p.id];
        const metadataFullName =
          authUser?.first_name || authUser?.last_name
            ? `${authUser.first_name || ''} ${authUser.last_name || ''}`.trim()
            : null;

        const userEnrollments: EnrollmentInfo[] = (enrollmentsData || [])
          .filter((e: any) => e.student_id === p.id)
          .map((e: any) => ({
            enrollment_id: e.id,
            course_id: e.course_id,
            course_title: coursesMap[e.course_id] || 'Unknown Course',
            status: e.status,
            created_at: e.created_at,
          }));

        const userCodes: AccessCodeInfo[] = (codesData || [])
          .filter((c: any) => c.used_by === p.id)
          .map((c: any) => ({
            code_id: c.id,
            code: c.code,
            course_id: c.course_id,
            course_title: coursesMap[c.course_id] || 'Unknown Course',
            used_at: c.used_at,
          }));

        const stats = aggregateStats.get(p.id);

        return {
          user_id: p.id,
          email: p.email || authUser?.email || 'No Email',
          registered_at: p.created_at || authUser?.registered_at,
          last_sign_in_at: authUser?.last_sign_in_at || null,
          is_email_confirmed: authUser?.is_email_confirmed ?? false,
          user_role: authUser?.user_role || 'student',
          is_admin: authUser?.is_admin === true ||
            (authUser?.user_role === 'admin' || authUser?.user_role === 'super_admin'),
          is_protected_super_admin: authUser?.is_protected_super_admin === true,
          first_name: authUser?.first_name || '',
          last_name: authUser?.last_name || '',
          phone: authUser?.phone || '',
          full_name: p.full_name || metadataFullName || 'Unnamed Student',
          academic_level: p.academic_level || null,
          quiz_avg: stats?.average_quiz_score != null ? Math.round(stats.average_quiz_score) : null,
          quizzes_taken: stats?.total_quizzes_taken || 0,
          enrollments: userEnrollments,
          accessCodes: userCodes,
        };
      });

      setUsers(enrichedUsers);
    } catch (error: any) {
      if (error?.name === 'AbortError' || signal?.aborted) return;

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
  };

  // Initial fetch + refetch on pagination/search changes
  useEffect(() => {
    if (authLoading) return;
    if (!session?.access_token) {
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    fetchUsers(controller.signal);

    return () => {
      controller.abort();
    };
  }, [session?.access_token, authLoading, currentPage, searchTerm]);

  // Real-time subscription: listen for new profiles and refetch
  useEffect(() => {
    if (authLoading || !session?.access_token) return;

    // Unique topic per mount: supabase.channel() reuses an existing channel
    // with the same topic, which throws when .on() is called after subscribe().
    let channel: RealtimeChannel | null = null;
    try {
      channel = supabase
      .channel(`user-management-profiles-${crypto.randomUUID()}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'profiles' },
        () => {
          fetchUsers();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles' },
        () => {
          fetchUsers();
        }
      )
      .subscribe();
    } catch (error) {
      console.error('Failed to set up profiles realtime subscription:', error);
    }

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [session?.access_token, authLoading]);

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
      setMessage({ type: 'error', text: 'Failed to update role. Please try again.' });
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
      setMessage({ type: 'error', text: 'Failed to remove role. Please try again.' });
    } finally {
      setUpdatingUser(null);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const displayName = (userData: UserData): string => {
    const full = (userData.full_name || '').trim();
    if (full.toLowerCase().startsWith('unnamed')) {
      const emailPrefix = (userData.email || '').split('@')[0]?.trim();
      if (emailPrefix && !/^no\s?email$/i.test(emailPrefix)) return emailPrefix;
      return 'Student';
    }
    return full || 'Student';
  };

  // Filter users by search
  const filteredUsers = users.filter(
    (u) =>
      u.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.first_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.last_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.full_name?.toLowerCase().includes(searchQuery.toLowerCase())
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
            <User className="w-4 h-4 text-gray-400 dark:text-gray-500" />
            <span className="text-gray-400 dark:text-gray-500 font-medium">{users.filter(u => u.enrollments.length === 0).length} Regular</span>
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
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 dark:text-slate-500" />
        <input
          type="text"
          placeholder="Search by email or name..."
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchTerm(e.target.value);
            setCurrentPage(1);
          }}
          className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-200 dark:border-white/10 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-xl px-4 py-3 font-medium shadow-sm dark:shadow-none w-full"
        />
      </div>

      {/* Users Table */}
      <div className="w-full overflow-x-auto border border-slate-200 dark:border-white/10 rounded-xl bg-white dark:bg-[#0B1530] shadow-sm dark:shadow-none">
        {loading ? (
          <div className="p-12 text-center">
            <Loader2 className="w-8 h-8 text-amber-500 dark:text-amber-300 animate-spin mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">Loading users...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center">
            <User className="w-12 h-12 text-slate-400 dark:text-slate-500 mx-auto mb-4" />
            <p className="text-slate-500 dark:text-slate-400">No users found</p>
          </div>
        ) : (
          <table className="w-full table-fixed border-collapse min-w-[960px]">
            <colgroup>
              <col className="w-[22%]" />
              <col className="w-[24%]" />
              <col className="w-[14%]" />
              <col className="w-[16%]" />
              <col className="w-[24%]" />
            </colgroup>
            <thead className="bg-slate-50 dark:bg-white/[0.04] border-b border-slate-200 dark:border-white/10">
              <tr>
                <th className="px-6 py-4 text-left text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5" />
                    Student
                  </div>
                </th>
                <th className="px-6 py-4 text-left text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                  <div className="flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5" />
                    Email
                  </div>
                </th>
                <th className="px-6 py-4 text-center text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                  <div className="flex items-center justify-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5" />
                    Quiz Avg / Stats
                  </div>
                </th>
                <th className="px-6 py-4 text-left text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                  Level
                </th>
                <th className="px-6 py-4 text-left text-slate-700 dark:text-slate-200 font-bold text-xs uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white dark:bg-[#0B1530]">
              {users.map((userData) => {
                const isPaid = userData.enrollments.length > 0;
                const isExpanded = expandedUser === userData.user_id;

                return (
                  <Fragment key={userData.user_id}>
                    <tr
                      className={`hover:bg-slate-50 transition-colors cursor-pointer ${
                        userData.is_protected_super_admin ? 'bg-blue-50' : ''
                      }`}
                      onClick={() => isPaid && toggleExpand(userData.user_id)}
                    >
                      {/* STUDENT */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="bg-gradient-to-tr from-amber-500 to-orange-500 text-white font-bold rounded-full w-10 h-10 flex items-center justify-center shrink-0">
                            <span className="text-sm">
                              {displayName(userData)[0]?.toUpperCase()}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span
                                className="block font-semibold text-slate-900 dark:text-slate-100 text-sm truncate"
                                title={userData.full_name || undefined}
                              >
                                {displayName(userData)}
                              </span>
                              {isPaid && (
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleExpand(userData.user_id);
                                  }}
                                  className="shrink-0 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                                  title={isExpanded ? 'Collapse details' : 'View enrollments'}
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-4 h-4" />
                                  ) : (
                                    <ChevronDown className="w-4 h-4" />
                                  )}
                                </button>
                              )}
                            </div>
                            {userData.is_protected_super_admin && (
                              <div className="text-xs text-blue-700 mt-0.5 font-medium">
                                Protected - Main Super Admin
                              </div>
                            )}
                            {userData.user_role === 'student' && (() => {
                              const status = reportLinkStatusFor(userData.user_id);
                              const badgeClass =
                                status === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                status === 'expired' ? 'bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10' :
                                status === 'revoked' ? 'bg-red-50 text-red-700 border-red-200' :
                                'bg-gray-50 dark:bg-white/[0.04] text-gray-500 dark:text-gray-400 border-gray-200 dark:border-white/10';
                              return (
                                <button
                                  onClick={(e) => { e.stopPropagation(); setReportDialogUser(userData); }}
                                  title={reportStatusTitle(userData.user_id) || undefined}
                                  className={`mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold border ${badgeClass} hover:opacity-80 transition-opacity`}
                                >
                                  <Link2 className="w-3 h-3" />
                                  {reportStatusLabel(status)}
                                </button>
                              );
                            })()}
                          </div>
                        </div>
                      </td>

                      {/* EMAIL */}
                      <td className="px-6 py-4 overflow-hidden">
                        <span className="block text-slate-700 dark:text-slate-200 font-mono text-sm truncate" title={userData.email}>
                          {userData.email}
                        </span>
                      </td>

                      {/* QUIZ AVG / STATS */}
                      <td className="px-6 py-4 text-center">
                        <div className="text-slate-900 dark:text-slate-100 font-bold text-sm">
                          {userData.quiz_avg != null ? `${userData.quiz_avg}%` : '—'}
                        </div>
                        <div className="text-xs text-slate-600 dark:text-slate-400">
                          {userData.quizzes_taken} {userData.quizzes_taken === 1 ? 'quiz' : 'quizzes'}
                        </div>
                      </td>

                      {/* LEVEL */}
                      <td className="px-6 py-4 overflow-hidden">
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-500/10 text-indigo-700 border border-indigo-200 dark:border-indigo-400/30 whitespace-nowrap">
                          {userData.academic_level || 'Not Specified'}
                        </span>
                      </td>

                      {/* ACTIONS */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <select
                            value={userData.user_role}
                            disabled={updatingUser === userData.user_id || userData.is_protected_super_admin}
                            onChange={(e) => assignRole(userData.user_id, e.target.value)}
                            className="bg-white dark:bg-[#0B1530] text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-white/10 rounded-lg px-2 py-1.5 text-xs font-medium focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 disabled:opacity-60"
                          >
                            {availableRoles.map((role) => (
                              <option key={role.value} value={role.value}>
                                {role.label}
                              </option>
                            ))}
                          </select>
                          {userData.user_role !== 'student' && (
                            <button
                              onClick={() => removeRole(userData.user_id)}
                              disabled={updatingUser === userData.user_id || userData.is_protected_super_admin}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors disabled:opacity-60"
                            >
                              Make Student
                            </button>
                          )}
                          {userData.user_role === 'student' && (
                            <button
                              onClick={() => setReportDialogUser(userData)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/15 transition-colors"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                              {t('parentReportAdmin.manageBtn')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Expanded Paid User Details */}
                    <AnimatePresence>
                      {isExpanded && isPaid && (
                        <tr>
                          <td colSpan={5} className="p-0">
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                            >
                              <div className="bg-emerald-50 border-y border-emerald-100 px-6 py-4">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                  {/* Enrollments */}
                                  <div>
                                    <h4 className="text-sm font-semibold text-emerald-800 mb-3 flex items-center gap-2">
                                      <BookOpen className="w-4 h-4" />
                                      Enrolled Courses ({userData.enrollments.length})
                                    </h4>
                                    <div className="space-y-2">
                                      {userData.enrollments.map((enrollment) => (
                                        <div
                                          key={enrollment.enrollment_id}
                                          className="flex items-center justify-between bg-white dark:bg-[#0B1530] rounded-lg px-4 py-3 border border-emerald-100"
                                        >
                                          <div>
                                            <div className="text-slate-900 dark:text-slate-100 font-medium text-sm">
                                              {enrollment.course_title}
                                            </div>
                                            <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                              Enrolled: {formatDate(enrollment.created_at)}
                                            </div>
                                          </div>
                                          <span
                                            className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                              enrollment.status === 'active'
                                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                                : 'bg-amber-50 text-amber-700 border border-amber-200'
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
                                    <h4 className="text-sm font-semibold text-emerald-800 mb-3 flex items-center gap-2">
                                      <Key className="w-4 h-4" />
                                      Redemption Codes ({userData.accessCodes.length})
                                    </h4>
                                    {userData.accessCodes.length > 0 ? (
                                      <div className="space-y-2">
                                        {userData.accessCodes.map((codeInfo) => (
                                          <div
                                            key={codeInfo.code_id}
                                            className="flex items-center justify-between bg-white dark:bg-[#0B1530] rounded-lg px-4 py-3 border border-emerald-100"
                                          >
                                            <div>
                                              <div className="text-slate-900 dark:text-slate-100 font-mono font-medium text-sm tracking-wider">
                                                {codeInfo.code}
                                              </div>
                                              <div className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                                                Course: {codeInfo.course_title}
                                              </div>
                                            </div>
                                            <div className="text-xs text-slate-600 dark:text-slate-400 text-left">
                                              {codeInfo.used_at ? (
                                                <span>Redeemed: {formatDate(codeInfo.used_at)}</span>
                                              ) : (
                                                <span className="text-emerald-700">Active</span>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <div className="text-sm text-slate-600 dark:text-slate-400 bg-white dark:bg-[#0B1530] rounded-lg px-4 py-3 border border-slate-200 dark:border-white/10">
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
          <User className="w-4 h-4 text-gray-400 dark:text-gray-500" />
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

      {/* Parent report link dialog (admin-only screen; students never reach it) */}
      {reportDialogUser && (
        <ParentReportLinkDialog
          open
          onClose={() => setReportDialogUser(null)}
          studentId={reportDialogUser.user_id}
          studentDisplayName={displayName(reportDialogUser)}
          activeLink={activeReportLinkFor(reportDialogUser.user_id)}
          onChanged={refreshReportLinks}
        />
      )}
    </div>
  );
}
