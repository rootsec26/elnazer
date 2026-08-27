import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { 
  Ban, Unlock, Search, Filter, AlertTriangle, UserX, 
  Smartphone, Lock, LogOut, Shield, CheckCircle, X,
  RefreshCw, MoreHorizontal, Plus, Calendar, Clock
} from 'lucide-react';
import { Button } from './ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Badge } from './ui/Badge';
import { ConfirmActionModal, CRITICAL_ACTIONS } from './ui/ConfirmActionModal';
import { isDeveloperEmail } from "../constants/developer";

interface StudentBan {
  id: string;
  student_id: string;
  student_name?: string;
  student_email?: string;
  ban_type: string;
  ban_reason: string;
  banned_at: string;
  ban_expires_at: string | null;
  is_active: boolean;
  violation_count: number;
  device_fingerprint: string | null;
  ip_address: string | null;
}

export const StudentBansTab: React.FC = () => {
  const { adminRole, user } = useAuth();
  const [bans, setBans] = useState<StudentBan[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('active');
  const [selectedBan, setSelectedBan] = useState<StudentBan | null>(null);
  const [showLiftModal, setShowLiftModal] = useState(false);
  const [liftingBan, setLiftingBan] = useState(false);
  const [liftResult, setLiftResult] = useState<{ success: boolean; message: string } | null>(null);
  
  // Ban new student modal states
  const [showBanModal, setShowBanModal] = useState(false);
  const [students, setStudents] = useState<Array<{ id: string; email: string; full_name: string; student_phone: string }>>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState<number | ''>('');
  const [isPermanent, setIsPermanent] = useState(false);
  const [banningStudent, setBanningStudent] = useState(false);
  const [banResult, setBanResult] = useState<{ success: boolean; message: string } | null>(null);
  const [searchStudentTerm, setSearchStudentTerm] = useState('');
  const [pendingBanConfirm, setPendingBanConfirm] = useState(false);

  // 'engineer' is not part of the admin role union (super_admin | admin |
  // doctor | viewer); the super_admin is the platform engineer equivalent.
  const isEngineer = adminRole === 'super_admin';

  useEffect(() => {
    loadBans();
  }, [filterType, filterStatus]);

  const loadBans = async () => {
    try {
      setLoading(true);

      // Step 1: Get banned user IDs from profiles (uses is_banned index for fast lookup)
      const { data: bannedProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id')
        .eq('is_banned', true);

      if (profilesError) throw profilesError;

      if (!bannedProfiles || bannedProfiles.length === 0) {
        setBans([]);
        return;
      }

      const bannedUserIds = bannedProfiles.map(p => p.id);

      // Step 2: Fetch ban details from student_bans for banned users
      let banQuery = supabase
        .from('student_bans')
        .select('*')
        .in('student_id', bannedUserIds)
        .order('banned_at', { ascending: false });

      if (filterType !== 'all') {
        banQuery = banQuery.eq('ban_type', filterType);
      }

      if (filterStatus === 'active') {
        banQuery = banQuery.eq('is_active', true);
      } else if (filterStatus === 'expired') {
        banQuery = banQuery.eq('is_active', false);
      }

      const { data: bansData, error: bansError } = await banQuery;

      if (bansError) {
        console.error('[StudentBansTab] Query error:', bansError.message, bansError.details, bansError.hint);
        throw bansError;
      }

      if (!bansData || bansData.length === 0) {
        setBans([]);
        return;
      }

      // Step 3: Fetch profiles and auth users in parallel
      const uniqueStudentIds = [...new Set(bansData.map(b => b.student_id))];
      
      const [
        { data: profilesData },
        { data: authData },
      ] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, full_name, display_name')
          .in('id', uniqueStudentIds),
        supabase
          .from('all_users_view')
          .select('user_id, email, first_name, last_name')
          .in('user_id', uniqueStudentIds)
          .eq('user_role', 'student'),
      ]);

      const processedBans = bansData.map(ban => {
        const profile = profilesData?.find(p => p.id === ban.student_id);
        const authUser = authData?.find((a: any) => a.user_id === ban.student_id);
        const fullName = profile?.full_name || (authUser as any)?.first_name && (authUser as any)?.last_name
          ? `${(authUser as any).first_name} ${(authUser as any).last_name}`
          : profile?.display_name || 'Unknown';
        
        return {
          ...ban,
          student_name: fullName,
          student_email: (authUser as any)?.email || 'N/A',
        };
      });

      setBans(processedBans);
    } catch (err) {
      console.error('Error loading bans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLiftBan = async () => {
    if (!selectedBan || !user) return;

    if (selectedBan.student_email && isDeveloperEmail(selectedBan.student_email)) {
      console.warn("Unauthorized: Developer account ban lifting is strictly protected.");
      setShowLiftModal(false);
      setSelectedBan(null);
      return;
    }

    try {
      setLiftingBan(true);
      setLiftResult(null);

      const { data, error } = await supabase.rpc('admin_lift_ban', {
        p_ban_id: selectedBan.id,
        p_admin_id: user.id,
        p_is_engineer: isEngineer,
      });

      if (error) throw error;

      if (data && data.length > 0) {
        setLiftResult(data[0]);
        if (data[0].success) {
          setTimeout(() => {
            setShowLiftModal(false);
            setSelectedBan(null);
            loadBans();
          }, 2000);
        }
      }
    } catch (err) {
      console.error('Error lifting ban:', err);
      setLiftResult({ success: false, message: 'An error occurred while lifting the ban.' });
    } finally {
      setLiftingBan(false);
    }
  };

  // Load students for ban modal
  const loadStudents = async () => {
    try {
      // Fetch from profiles table directly
      const { data: profilesData, error: profilesError } = await supabase
        .from('profiles')
        .select('id, full_name, display_name')
        .order('updated_at', { ascending: false });

      if (profilesError) throw profilesError;

      // Fetch auth users for email
      const { data: authData } = await supabase
        .from('all_users_view')
        .select('user_id, email, first_name, last_name')
        .eq('user_role', 'student');

      const authMap = new Map((authData || []).map((a: any) => [a.user_id, a]));

      setStudents((profilesData || []).map(p => {
        const authUser = authMap.get(p.id) as any;
        const fullName = p.full_name || (authUser?.first_name && authUser?.last_name
          ? `${authUser.first_name} ${authUser.last_name}`
          : p.display_name || authUser?.email || 'Unknown');
        return {
          id: p.id,
          email: authUser?.email || '',
          full_name: fullName,
          student_phone: null,
        };
      }));
    } catch (err) {
      console.error('Error loading students:', err);
      // Fallback to auth users
      try {
        const { data: usersData, error: usersError } = await supabase
          .from('all_users_view')
          .select('user_id, email, first_name, last_name')
          .eq('user_role', 'student')
          .order('registered_at', { ascending: false });
        
        if (!usersError && usersData) {
          setStudents(usersData.map(u => ({
            id: u.user_id,
            email: u.email,
            full_name: `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email,
            student_phone: 'Not available'
          })));
        }
      } catch (fallbackErr) {
        console.error('Fallback error:', fallbackErr);
      }
    }
  };

  // Handle ban student
  const handleBanStudent = async () => {
    if (!selectedStudentId || !banReason.trim()) return;

    const selectedStudentEmail = students.find(s => s.id === selectedStudentId)?.email;
    if (selectedStudentEmail && isDeveloperEmail(selectedStudentEmail)) {
      console.warn("Unauthorized: Developer account banning is strictly protected.");
      setShowBanModal(false);
      return;
    }

    try {
      setBanningStudent(true);
      setBanResult(null);

      const { data, error } = await supabase.rpc('admin_ban_student', {
        p_student_id: selectedStudentId,
        p_reason: banReason.trim(),
        p_ban_type: 'manual',
        p_duration_days: isPermanent ? null : (banDuration || 7)
      });

      if (error) throw error;

      if (data) {
        setBanResult({
          success: data.success,
          message: data.message || (data.success ? 'Student banned successfully' : 'Failed to ban student')
        });

        if (data.success) {
          // Refresh bans list
          loadBans();
          
          // Clear form after success
          setTimeout(() => {
            setShowBanModal(false);
            setSelectedStudentId('');
            setBanReason('');
            setBanDuration('');
            setIsPermanent(false);
            setBanResult(null);
            setSearchStudentTerm('');
          }, 2000);
        }
      }
    } catch (err: any) {
      console.error('Error banning student:', err);
      setBanResult({ 
        success: false, 
        message: err.message || 'An error occurred while banning the student.' 
      });
    } finally {
      setBanningStudent(false);
    }
  };

  const getBanTypeIcon = (type: string) => {
    switch (type) {
      case 'account_switching': return <LogOut className="w-4 h-4" />;
      case 'wrong_lecture_code': return <Lock className="w-4 h-4" />;
      case 'device_switching': return <Smartphone className="w-4 h-4" />;
      case 'code_sharing': return <Shield className="w-4 h-4" />;
      default: return <Ban className="w-4 h-4" />;
    }
  };

  const getBanTypeLabel = (type: string) => {
    switch (type) {
      case 'account_switching': return 'Account Switching';
      case 'wrong_lecture_code': return 'Wrong Lecture Code';
      case 'device_switching': return 'Device Switching';
      case 'code_sharing': return 'Code Sharing';
      case 'manual': return 'Manual (Admin)';
      default: return type;
    }
  };

  const getBanTypeBadgeColor = (type: string) => {
    switch (type) {
      case 'account_switching': return 'bg-orange-100 text-orange-800';
      case 'wrong_lecture_code': return 'bg-red-100 text-red-800';
      case 'device_switching': return 'bg-purple-100 text-purple-800';
      case 'code_sharing': return 'bg-red-100 text-red-800';
      case 'manual': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredBans = bans.filter(ban => 
    ban.student_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ban.student_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    ban.ban_reason?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center">
            <Ban className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">
              Student Bans Management
            </h2>
            <p className="text-sm text-slate-400">
              Manage automatic and manual bans. Only engineers can lift wrong-lecture-code bans.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button 
            onClick={() => {
              setShowBanModal(true);
              loadStudents();
            }} 
            variant="destructive" 
            className="flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Ban Student
          </Button>
          <Button onClick={loadBans} variant="outline" className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by student name or email..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 placeholder:text-slate-400 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 focus:border-purple-400 transition"
                />
              </div>
            </div>
            <div className="flex gap-2">
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="appearance-none px-3 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
              >
                <option value="all">All Types</option>
                <option value="account_switching">Account Switching</option>
                <option value="wrong_lecture_code">Wrong Lecture Code</option>
                <option value="device_switching">Device Switching</option>
                <option value="code_sharing">Code Sharing</option>
                <option value="manual">Manual</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="appearance-none px-3 py-2.5 rounded-xl text-sm border border-slate-200 bg-white text-slate-700 hover:border-purple-300 focus:outline-none focus:ring-2 focus:ring-purple-500/20 transition cursor-pointer"
              >
                <option value="active">Active Only</option>
                <option value="expired">Expired/Lifted</option>
                <option value="all">All Status</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Total Bans</p>
            <p className="text-2xl font-bold text-gray-900 dark:text-white">{bans.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Active Bans</p>
            <p className="text-2xl font-bold text-red-600">
              {bans.filter(b => b.is_active).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Permanent Bans</p>
            <p className="text-2xl font-bold text-red-700">
              {bans.filter(b => b.is_active && !b.ban_expires_at).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-500 dark:text-gray-400">Require Engineer</p>
            <p className="text-2xl font-bold text-orange-600">
              {bans.filter(b => b.is_active && b.ban_type === 'wrong_lecture_code').length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bans Table */}
      <Card>
        <CardHeader>
          <CardTitle>Ban Records</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin text-gray-400" />
              <span className="ml-2 text-gray-500">Loading bans...</span>
            </div>
          ) : filteredBans.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Ban className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p>No bans found matching your criteria.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">Student</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">Ban Type</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">Duration</th>
                    <th className="px-4 py-3 text-left text-sm font-medium text-gray-700 dark:text-gray-300">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                  {filteredBans.map((ban) => (
                    <tr key={ban.id} className={ban.is_active ? 'bg-red-50/30 dark:bg-red-900/10' : ''}>
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-gray-900 dark:text-white">{ban.student_name}</p>
                          <p className="text-xs text-gray-500">{ban.student_email}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={`flex items-center gap-1 ${getBanTypeBadgeColor(ban.ban_type)}`}>
                          {getBanTypeIcon(ban.ban_type)}
                          {getBanTypeLabel(ban.ban_type)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {ban.is_active ? (
                          <Badge variant="destructive" className="flex items-center gap-1">
                            <Ban className="w-3 h-3" />
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="flex items-center gap-1 text-green-600">
                            <CheckCircle className="w-3 h-3" />
                            Lifted
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {ban.ban_expires_at ? (
                          <div className="text-sm">
                            <p className="text-gray-700 dark:text-gray-300">
                              {Math.max(0, Math.ceil((new Date(ban.ban_expires_at).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))} days left
                            </p>
                            <p className="text-xs text-zinc-500">
                              Until {new Date(ban.ban_expires_at).toLocaleDateString()}
                            </p>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-red-600 font-semibold">
                            <AlertTriangle className="w-4 h-4" />
                            PERMANENT
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {ban.is_active && (
                          ban.student_email && isDeveloperEmail(ban.student_email) ? (
                            <span className="text-green-600 font-semibold text-sm">Protected</span>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedBan(ban);
                                setShowLiftModal(true);
                              }}
                              disabled={ban.ban_type === 'wrong_lecture_code' && !isEngineer}
                              title={ban.ban_type === 'wrong_lecture_code' && !isEngineer ? 'Only engineer can lift this ban' : 'Lift Ban'}
                            >
                              <Unlock className="w-4 h-4" />
                            </Button>
                          )
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Ban New Student Modal */}
      {showBanModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-600">
                <Ban className="w-5 h-5" />
                Ban Student
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Student Selection */}
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">Search & Select Student</label>
                <input
                  type="text"
                  value={searchStudentTerm}
                  onChange={(e) => setSearchStudentTerm(e.target.value)}
                  placeholder="Search by name or email..."
                  className="w-full px-3 py-2 border border-zinc-700 rounded-lg bg-zinc-800 text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 mb-2"
                />
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3 py-2 border border-zinc-700 bg-zinc-800 text-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 rounded-lg"
                  style={{ colorScheme: "dark" }}
                  size={5}
                >
                  <option value="" className="bg-zinc-800 text-gray-400">Select a student...</option>
                  {students
                    .filter(s => 
                      s.full_name?.toLowerCase().includes(searchStudentTerm.toLowerCase()) ||
                      s.email?.toLowerCase().includes(searchStudentTerm.toLowerCase())
                    )
                    .map(s => (
                      <option key={s.id} value={s.id} className="bg-zinc-800 text-white hover:bg-indigo-600">
                        {s.full_name || s.email} ({s.email}){isDeveloperEmail(s.email) ? ' (Protected)' : ''} - {s.student_phone || 'No phone'}
                      </option>
                    ))}
                </select>
              </div>

              {/* Ban Reason */}
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">Ban Reason *</label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder="Enter reason for ban..."
                  className="w-full px-3 py-2 border border-zinc-700 rounded-lg bg-zinc-800 text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  rows={3}
                  required
                />
              </div>

              {/* Duration Selection */}
              <div>
                <label className="block text-sm font-medium mb-2 text-zinc-300">Ban Duration</label>
                <div className="flex gap-4 items-center">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={isPermanent}
                      onChange={(e) => {
                        setIsPermanent(e.target.checked);
                        if (e.target.checked) setBanDuration('');
                      }}
                      className="w-4 h-4"
                    />
                    <span className="text-red-600 font-semibold">Permanent Ban</span>
                  </label>
                </div>
                
                {!isPermanent && (
                  <div className="mt-2 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-500" />
                    <input
                      type="number"
                      value={banDuration}
                      onChange={(e) => setBanDuration(e.target.value ? parseInt(e.target.value) : '')}
                      placeholder="Number of days"
                      min={1}
                      className="w-32 px-3 py-2 border border-zinc-700 rounded-lg bg-zinc-800 text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                    />
                    <span className="text-gray-400">days</span>
                  </div>
                )}
              </div>

              {/* Selected Student Preview */}
              {selectedStudentId && (
                <div className="bg-gray-50 dark:bg-gray-700 p-4 rounded-lg">
                  <p className="font-semibold">Selected Student:</p>
                  {(() => {
                    const student = students.find(s => s.id === selectedStudentId);
                    return student ? (
                      <div className="text-sm">
                        <p><strong>Name:</strong> {student.full_name || 'N/A'}</p>
                        <p><strong>Email:</strong> {student.email}</p>
                        <p><strong>Phone:</strong> {student.student_phone || 'N/A'}</p>
                      </div>
                    ) : null;
                  })()}
                </div>
              )}

              {/* Result Message */}
              {banResult && (
                <div className={`p-4 rounded-lg ${banResult.success ? 'bg-green-50 dark:bg-green-900/20 border border-green-200' : 'bg-red-50 dark:bg-red-900/20 border border-red-200'}`}>
                  <div className="flex items-center gap-2">
                    {banResult.success ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <X className="w-5 h-5 text-red-600" />
                    )}
                    <p className={banResult.success ? 'text-green-800' : 'text-red-800'}>
                      {banResult.message}
                    </p>
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowBanModal(false);
                    setSelectedStudentId('');
                    setBanReason('');
                    setBanDuration('');
                    setIsPermanent(false);
                    setBanResult(null);
                    setSearchStudentTerm('');
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => setPendingBanConfirm(true)}
                  disabled={banningStudent || !selectedStudentId || !banReason.trim()}
                  variant="destructive"
                  className="flex-1"
                >
                  {banningStudent ? 'Banning...' : 'Ban Student'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Lift Ban Modal */}
      {showLiftModal && selectedBan && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Unlock className="w-5 h-5" />
                Lift Ban
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-yellow-900 dark:text-yellow-200">
                      Ban Details
                    </p>
                    <p className="text-sm text-yellow-800 dark:text-yellow-300 mt-1">
                      Student: <strong>{selectedBan.student_name}</strong>
                    </p>
                    <p className="text-sm text-yellow-800 dark:text-yellow-300">
                      Type: <strong>{getBanTypeLabel(selectedBan.ban_type)}</strong>
                    </p>
                    <p className="text-sm text-yellow-800 dark:text-yellow-300">
                      Reason: {selectedBan.ban_reason}
                    </p>
                  </div>
                </div>
              </div>

              {selectedBan.ban_type === 'wrong_lecture_code' && !isEngineer && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 p-4 rounded-lg">
                  <div className="flex items-start gap-2">
                    <Lock className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold text-red-900 dark:text-red-200">
                        Engineer Only
                      </p>
                      <p className="text-sm text-red-800 dark:text-red-300">
                        This is a wrong-lecture-code ban. Only the platform engineer can lift this ban. 
                        Please contact the engineer to request access restoration.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {liftResult && (
                <div className={`p-4 rounded-lg ${liftResult.success ? 'bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800' : 'bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800'}`}>
                  <div className="flex items-center gap-2">
                    {liftResult.success ? (
                      <CheckCircle className="w-5 h-5 text-green-600" />
                    ) : (
                      <X className="w-5 h-5 text-red-600" />
                    )}
                    <p className={liftResult.success ? 'text-green-800 dark:text-green-200' : 'text-red-800 dark:text-red-200'}>
                      {liftResult.message}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowLiftModal(false);
                    setSelectedBan(null);
                    setLiftResult(null);
                  }}
                  className="flex-1"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleLiftBan}
                  disabled={liftingBan || (selectedBan.ban_type === 'wrong_lecture_code' && !isEngineer)}
                  className="flex-1 bg-green-600 hover:bg-green-700"
                >
                  {liftingBan ? 'Processing...' : 'Lift Ban'}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Ban Confirmation Modal */}
      <ConfirmActionModal
        isOpen={pendingBanConfirm}
        onClose={() => setPendingBanConfirm(false)}
        onConfirm={async () => {
          await handleBanStudent();
          setPendingBanConfirm(false);
        }}
        config={{
          ...CRITICAL_ACTIONS.banStudent,
          targetIdentifier: students.find(s => s.id === selectedStudentId)?.full_name || selectedStudentId,
        }}
        isLoading={banningStudent}
      />
    </div>
  );
};
