import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useLanguage } from '../contexts/LanguageContext';
import {
  Ban, Unlock, Search, AlertTriangle, UserX, Lock,
  Smartphone, Shield, CheckCircle, X, RefreshCw, Plus, Clock,
  ChevronDown, UserCheck, CalendarClock, Trash2, Archive,
} from 'lucide-react';
import { Button } from './ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/Card';
import { Badge } from './ui/Badge';
import { ConfirmActionModal } from './ui/ConfirmActionModal';
import { isDeveloperEmail } from "../constants/developer";
import toast from 'react-hot-toast';

interface StudentBan {
  id: string;
  student_id: string;
  ban_type: string;
  ban_reason: string;
  banned_at: string;
  ban_expires_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  banned_by: string | null;
  lifted_at: string | null;
  lifted_by: string | null;
  archived_at: string | null;
  archived_by: string | null;
  student_name?: string;
  student_email?: string;
  banned_by_name?: string;
}

type BanStatus = 'active' | 'expired' | 'lifted';

interface StudentOption {
  id: string;
  email: string;
  full_name: string;
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function getExpiry(ban: StudentBan): string | null {
  return ban.expires_at || ban.ban_expires_at;
}

function getStatus(ban: StudentBan): BanStatus {
  if (!ban.is_active) return 'lifted';
  const exp = getExpiry(ban);
  if (exp && new Date(exp).getTime() <= Date.now()) return 'expired';
  return 'active';
}

function daysLeft(exp: string | null): number | null {
  if (!exp) return null;
  return Math.max(0, Math.ceil((new Date(exp).getTime() - Date.now()) / 86400000));
}

export const StudentBansTab: React.FC = () => {
  const { language } = useLanguage();
  const ar = language === 'ar';

  const [bans, setBans] = useState<StudentBan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  // Ban modal state
  const [showBanModal, setShowBanModal] = useState(false);
  const [students, setStudents] = useState<StudentOption[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<StudentOption | null>(null);
  const [studentDropdownOpen, setStudentDropdownOpen] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banDuration, setBanDuration] = useState<number | ''>(7);
  const [isPermanent, setIsPermanent] = useState(false);
  const [banning, setBanning] = useState(false);
  const [pendingBanConfirm, setPendingBanConfirm] = useState(false);

  // Lift modal state
  const [selectedBan, setSelectedBan] = useState<StudentBan | null>(null);
  const [pendingLiftConfirm, setPendingLiftConfirm] = useState(false);
  const [lifting, setLifting] = useState(false);

  // Archive state
  const [pendingArchiveBan, setPendingArchiveBan] = useState<StudentBan | null>(null);
  const [pendingArchiveAll, setPendingArchiveAll] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const debouncedStudentSearch = useDebounce(studentSearch, 300);

  const t = useMemo(() => ({
    title: ar ? 'إدارة حظر الطلاب' : 'Student Bans Management',
    subtitle: ar ? 'إدارة الحظر اليدوي والتلقائي. الحظر يُفرض على مستوى قاعدة البيانات.' : 'Manage manual and automatic bans. Bans are enforced at the database level.',
    banStudent: ar ? 'حظر طالب' : 'Ban Student',
    refresh: ar ? 'تحديث' : 'Refresh',
    searchPlaceholder: ar ? 'ابحث بالاسم أو البريد أو سبب الحظر...' : 'Search by name, email or reason...',
    allTypes: ar ? 'كل الأنواع' : 'All Types',
    allStatus: ar ? 'كل الحالات' : 'All Status',
    statusActive: ar ? 'نشط' : 'Active',
    statusExpired: ar ? 'منتهي' : 'Expired',
    statusLifted: ar ? 'مرفوع' : 'Lifted',
    statusActiveOnly: ar ? 'النشطة فقط' : 'Active only',
    totalBans: ar ? 'إجمالي عمليات الحظر' : 'Total Bans',
    activeBans: ar ? 'حظر نشط' : 'Active Bans',
    permanentBans: ar ? 'حظر دائم' : 'Permanent Bans',
    liftedBans: ar ? 'مرفوع / منتهي' : 'Lifted / Expired',
    banRecords: ar ? 'سجل عمليات الحظر' : 'Ban Records',
    colStudent: ar ? 'الطالب' : 'Student',
    colType: ar ? 'نوع الحظر' : 'Ban Type',
    colReason: ar ? 'السبب' : 'Reason',
    colStatus: ar ? 'الحالة' : 'Status',
    colDuration: ar ? 'المدة' : 'Duration',
    colBannedBy: ar ? 'بواسطة' : 'Banned By',
    colActions: ar ? 'إجراءات' : 'Actions',
    permanent: ar ? 'دائم' : 'Permanent',
    daysLeft: (n: number) => ar ? `${n} يوم متبقي` : `${n} day${n === 1 ? '' : 's'} left`,
    liftBan: ar ? 'رفع الحظر' : 'Lift Ban',
    noBans: ar ? 'لا توجد عمليات حظر' : 'No bans found',
    noBansHint: ar ? 'جرّب تغيير عوامل التصفية أو ابحث بكلمة أخرى.' : 'Try changing the filters or search term.',
    loading: ar ? 'جاري التحميل...' : 'Loading...',
    loadError: ar ? 'فشل تحميل بيانات الحظر' : 'Failed to load ban data',
    retry: ar ? 'إعادة المحاولة' : 'Retry',
    // Modal
    selectStudent: ar ? 'اختر الطالب' : 'Select Student',
    searchStudent: ar ? 'ابحث بالاسم أو البريد...' : 'Search by name or email...',
    noStudents: ar ? 'لا يوجد طلاب' : 'No students found',
    alreadyBanned: ar ? 'محظور' : 'Banned',
    protectedAccount: ar ? 'محمي' : 'Protected',
    reasonLabel: ar ? 'سبب الحظر' : 'Ban Reason',
    reasonPlaceholder: ar ? 'اكتب سبب الحظر (إلزامي)...' : 'Enter the reason for the ban (required)...',
    reasonRequired: ar ? 'سبب الحظر مطلوب' : 'Ban reason is required',
    durationLabel: ar ? 'مدة الحظر' : 'Ban Duration',
    permanentBan: ar ? 'حظر دائم' : 'Permanent Ban',
    daysUnit: ar ? 'يوم' : 'days',
    daysPlaceholder: ar ? 'عدد الأيام' : 'Number of days',
    selectedStudent: ar ? 'الطالب المحدد' : 'Selected Student',
    cancel: ar ? 'إلغاء' : 'Cancel',
    confirmBan: ar ? 'تأكيد الحظر' : 'Confirm Ban',
    banning: ar ? 'جاري الحظر...' : 'Banning...',
    banSuccess: ar ? 'تم حظر الطالب بنجاح' : 'Student banned successfully',
    banError: ar ? 'فشل حظر الطالب' : 'Failed to ban student',
    liftSuccess: ar ? 'تم رفع الحظر بنجاح' : 'Ban lifted successfully',
    liftError: ar ? 'فشل رفع الحظر' : 'Failed to lift ban',
    liftTitle: ar ? 'رفع الحظر' : 'Lift Ban',
    liftDesc: (name: string) => ar ? `سيتمكن ${name} من الوصول إلى المنصة فوراً.` : `${name} will regain access to the platform immediately.`,
    liftConfirm: ar ? 'تأكيد الرفع' : 'Confirm Lift',
    lifting: ar ? 'جاري الرفع...' : 'Lifting...',
    confirmWordHint: ar ? 'اكتب كلمة التأكيد للمتابعة' : 'Type the confirmation word to proceed',
    typeLabel: ar ? 'اكتب' : 'Type',
    toConfirm: ar ? 'للتأكيد' : 'to confirm',
    executing: ar ? 'جاري التنفيذ...' : 'Executing...',
    mismatch: (w: string) => ar ? `النص غير مطابق. اكتب بالضبط: ${w}` : `Text does not match. Please type exactly: ${w}`,
    matches: ar ? 'كلمة التأكيد صحيحة' : 'Confirmation text matches',
    unknown: ar ? 'غير معروف' : 'Unknown',
    never: ar ? 'لا يوجد' : 'Never',
    liftedOn: (d: string) => ar ? `رُفع في ${d}` : `Lifted on ${d}`,
    archivedBadge: ar ? 'مؤرشف' : 'Archived',
    archive: ar ? 'حذف' : 'Delete',
    archiveNeedLift: ar ? 'ارفع الحظر أولاً' : 'Lift the ban first',
    archiveAll: ar ? 'تنظيف المرفوعين' : 'Clean Lifted',
    archiveTitle: ar ? 'حذف سجل الحظر' : 'Delete Ban Record',
    archiveDesc: ar ? 'سيتم إخفاء سجل الحظر من القايمة (يفضل محفوظاً في الأرشيف). متأكد؟' : 'The ban record will be hidden from the list (kept in the archive). Are you sure?',
    archiveAllTitle: ar ? 'تنظيف كل السجلات المنتهية' : 'Clean All Closed Records',
    archiveAllDesc: (n: number) => ar ? `سيتم إخفاء ${n} سجل حظر منتهي/مرفوع من القايمة (تفضل محفوظة في الأرشيف). متأكد؟` : `${n} lifted/expired ban record(s) will be hidden from the list (kept in the archive). Are you sure?`,
    archiveConfirm: ar ? 'تأكيد الحذف' : 'Confirm Delete',
    archiving: ar ? 'جاري الحذف...' : 'Deleting...',
    archiveSuccess: (n: number) => ar ? `تم إخفاء ${n} سجل بنجاح` : `${n} record(s) archived`,
    archiveError: ar ? 'فشل حذف سجل الحظر' : 'Failed to archive ban record',
    dbUpdateNeeded: ar ? 'الميزة محتاجة تحديث الداتابيز' : 'This feature needs a database update',
    filterArchived: ar ? 'المؤرشف' : 'Archived',
  }), [ar]);

  // ---------- Load bans ----------
  const loadBans = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { data, error: qErr } = await supabase
        .from('student_bans')
        .select('*')
        .order('banned_at', { ascending: false })
        .limit(1000);
      if (qErr) throw qErr;

      const rows = (data || []) as StudentBan[];
      const ids = new Set<string>();
      rows.forEach(b => { ids.add(b.student_id); if (b.banned_by) ids.add(b.banned_by); if (b.lifted_by) ids.add(b.lifted_by); });

      const idArr = [...ids];
      const [{ data: profiles }, { data: authView }] = await Promise.all([
        idArr.length
          ? supabase.from('profiles').select('id, full_name, display_name').in('id', idArr)
          : Promise.resolve({ data: [] as any[] }),
        idArr.length
          ? supabase.rpc('admin_all_users').then((r) => ({
              data: ((r.data || []) as any[]).filter((a) => idArr.includes(a.user_id)),
              error: r.error,
            }))
          : Promise.resolve({ data: [] as any[] }),
      ]);

      const profileMap = new Map((profiles || []).map((p: any) => [p.id, p]));
      const authMap = new Map(((authView || []) as any[]).map(a => [a.user_id, a]));

      const nameOf = (uid: string) => {
        const p: any = profileMap.get(uid);
        const a: any = authMap.get(uid);
        if (p?.full_name) return p.full_name;
        if (a?.first_name || a?.last_name) return `${a.first_name || ''} ${a.last_name || ''}`.trim();
        return p?.display_name || a?.email || t.unknown;
      };
      const emailOf = (uid: string) => (authMap.get(uid) as any)?.email || (profileMap.get(uid) as any)?.email || '';

      setBans(rows.map(b => ({
        ...b,
        student_name: nameOf(b.student_id),
        student_email: emailOf(b.student_id),
        banned_by_name: b.banned_by ? nameOf(b.banned_by) : undefined,
      })));
    } catch (err: any) {
      console.error('Error loading bans:', err);
      setError(err?.message || t.loadError);
      toast.error(t.loadError);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => { loadBans(); }, [loadBans]);

  // ---------- Students for the ban modal ----------
  const loadStudents = useCallback(async () => {
    setLoadingStudents(true);
    try {
      const [{ data: profiles, error: pErr }, { data: authView }] = await Promise.all([
        supabase.from('profiles').select('id, full_name, display_name').order('created_at', { ascending: false }).limit(2000),
        supabase.rpc('admin_all_users').then((r) => ({
          data: ((r.data || []) as any[])
            .filter((a) => a.user_role === 'student')
            .slice(0, 2000),
          error: r.error,
        })),
      ]);
      if (pErr) throw pErr;
      const authMap = new Map(((authView || []) as any[]).map(a => [a.user_id, a]));
      const list: StudentOption[] = (profiles || []).map((p: any) => {
        const a: any = authMap.get(p.id);
        return {
          id: p.id,
          email: a?.email || p.email || '',
          full_name: p.full_name || p.display_name || (a ? `${a.first_name || ''} ${a.last_name || ''}`.trim() : '') || a?.email || '',
        };
      }).filter(s => s.email || s.full_name);
      setStudents(list);
    } catch (err) {
      console.error('Error loading students:', err);
      toast.error(ar ? 'فشل تحميل قائمة الطلاب' : 'Failed to load students');
    } finally {
      setLoadingStudents(false);
    }
  }, [ar]);

  useEffect(() => {
    if (showBanModal && students.length === 0) loadStudents();
  }, [showBanModal, students.length, loadStudents]);

  const activeBannedIds = useMemo(() => {
    const set = new Set<string>();
    bans.forEach(b => { if (getStatus(b) === 'active') set.add(b.student_id); });
    return set;
  }, [bans]);

  const studentResults = useMemo(() => {
    const term = debouncedStudentSearch.toLowerCase().trim();
    const list = term
      ? students.filter(s =>
          s.full_name?.toLowerCase().includes(term) ||
          s.email?.toLowerCase().includes(term) ||
          s.id.toLowerCase().includes(term))
      : students.slice(0, 8);
    return list.slice(0, 10);
  }, [students, debouncedStudentSearch]);

  // ---------- Derived stats & filtered list ----------
  const nonArchivedBans = useMemo(() => bans.filter(b => !b.archived_at), [bans]);

  const stats = useMemo(() => {
    let active = 0, permanent = 0, closed = 0;
    nonArchivedBans.forEach(b => {
      const st = getStatus(b);
      if (st === 'active') { active++; if (!getExpiry(b)) permanent++; }
      else closed++;
    });
    return { total: nonArchivedBans.length, active, permanent, closed };
  }, [nonArchivedBans]);

  const closedCount = useMemo(
    () => nonArchivedBans.filter(b => getStatus(b) !== 'active').length,
    [nonArchivedBans]
  );

  const filteredBans = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return bans.filter(b => {
      const isArchived = !!b.archived_at;
      if (filterStatus === 'archived') {
        if (!isArchived) return false;
      } else {
        if (isArchived) return false;
        if (filterType !== 'all' && b.ban_type !== filterType) return false;
        if (filterStatus !== 'all') {
          const st = filterStatus === 'active_only' ? 'active' : filterStatus;
          if (getStatus(b) !== st) return false;
        }
      }
      if (term) {
        const hay = `${b.student_name || ''} ${b.student_email || ''} ${b.ban_reason || ''}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [bans, searchTerm, filterType, filterStatus]);

  // ---------- Actions ----------
  const openBanModal = () => {
    setShowBanModal(true);
    setSelectedStudent(null);
    setStudentSearch('');
    setBanReason('');
    setBanDuration(7);
    setIsPermanent(false);
    setStudentDropdownOpen(false);
  };

  const closeBanModal = () => {
    setShowBanModal(false);
    setSelectedStudent(null);
    setStudentSearch('');
    setBanReason('');
    setIsPermanent(false);
    setStudentDropdownOpen(false);
  };

  const handleBanStudent = async () => {
    if (!selectedStudent || !banReason.trim()) {
      toast.error(t.reasonRequired);
      return;
    }
    if (isDeveloperEmail(selectedStudent.email)) {
      toast.error(ar ? 'لا يمكن حظر هذا الحساب' : 'This account cannot be banned');
      return;
    }
    setBanning(true);
    try {
      const { data, error } = await supabase.rpc('ban_student', {
        target_user: selectedStudent.id,
        ban_reason: banReason.trim(),
        duration_days: isPermanent ? null : (typeof banDuration === 'number' ? banDuration : null),
        is_permanent: isPermanent,
      });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || t.banError);
      toast.success(t.banSuccess);
      closeBanModal();
      await loadBans();
    } catch (err: any) {
      toast.error(err?.message || t.banError);
    } finally {
      setBanning(false);
    }
  };

  const handleLiftBan = async () => {
    if (!selectedBan) return;
    setLifting(true);
    try {
      const { data, error } = await supabase.rpc('lift_ban', { ban_id: selectedBan.id });
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || t.liftError);
      toast.success(t.liftSuccess);
      setSelectedBan(null);
      setPendingLiftConfirm(false);
      await loadBans();
    } catch (err: any) {
      toast.error(err?.message || t.liftError);
    } finally {
      setLifting(false);
    }
  };

  const isMissingRpc = (err: any) =>
    err?.code === 'PGRST202' ||
    /could not find the function|does not exist/i.test(err?.message || '');

  const handleArchiveBan = async () => {
    if (!pendingArchiveBan) return;
    setArchiving(true);
    try {
      const { data, error } = await supabase.rpc('admin_archive_student_bans', {
        p_ban_ids: [pendingArchiveBan.id],
      });
      if (error) throw error;
      toast.success(t.archiveSuccess(typeof data === 'number' ? data : 1));
      setPendingArchiveBan(null);
      await loadBans();
    } catch (err: any) {
      toast.error(isMissingRpc(err) ? t.dbUpdateNeeded : (err?.message || t.archiveError));
    } finally {
      setArchiving(false);
    }
  };

  const handleArchiveAll = async () => {
    setArchiving(true);
    try {
      const { data, error } = await supabase.rpc('admin_archive_all_lifted_bans');
      if (error) throw error;
      toast.success(t.archiveSuccess(typeof data === 'number' ? data : 0));
      setPendingArchiveAll(false);
      await loadBans();
    } catch (err: any) {
      toast.error(isMissingRpc(err) ? t.dbUpdateNeeded : (err?.message || t.archiveError));
    } finally {
      setArchiving(false);
    }
  };

  const banTypeLabel = (type: string) => {
    const map: Record<string, string> = {
      account_switching: ar ? 'تبديل الحساب' : 'Account Switching',
      wrong_lecture_code: ar ? 'كود محاضرة خاطئ' : 'Wrong Lecture Code',
      device_switching: ar ? 'تبديل الجهاز' : 'Device Switching',
      code_sharing: ar ? 'مشاركة الأكواد' : 'Code Sharing',
      manual: ar ? 'يدوي (الإدارة)' : 'Manual (Admin)',
    };
    return map[type] || type;
  };

  const banTypeBadge = (type: string) => {
    const map: Record<string, string> = {
      account_switching: 'bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/30',
      wrong_lecture_code: 'bg-red-100 text-red-800 border-red-200',
      device_switching: 'bg-violet-100 text-violet-800 border-violet-200',
      code_sharing: 'bg-rose-100 text-rose-800 border-rose-200',
      manual: 'bg-sky-100 text-sky-800 border-sky-200',
    };
    return map[type] || 'bg-slate-100 dark:bg-white/[0.07] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/10';
  };

  const statusBadge = (st: BanStatus) => {
    if (st === 'active') return <Badge className="bg-red-100 text-red-700 border border-red-200 hover:bg-red-100"><Ban className="w-3 h-3" />{t.statusActive}</Badge>;
    if (st === 'expired') return <Badge className="bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/[0.07]"><Clock className="w-3 h-3" />{t.statusExpired}</Badge>;
    return <Badge className="bg-emerald-100 text-emerald-700 border border-emerald-200 hover:bg-emerald-100"><CheckCircle className="w-3 h-3" />{t.statusLifted}</Badge>;
  };

  const confirmLabels = {
    riskSuffix: ar ? 'إجراء خطر' : 'RISK ACTION',
    manualConfirm: ar ? 'هذا الإجراء يحتاج تأكيداً يدوياً' : 'This action requires manual confirmation',
    typeToConfirm: t.toConfirm,
    mismatch: t.mismatch,
    matches: t.matches,
    cancel: t.cancel,
    executing: t.executing,
  };

  const durationValid = isPermanent || (typeof banDuration === 'number' && banDuration > 0);
  const canSubmitBan = !!selectedStudent && banReason.trim().length > 0 && durationValid && !banning;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-100 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-500/30">
            <Ban className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">{t.title}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t.subtitle}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button onClick={openBanModal} className="flex items-center gap-2 bg-amber-600 hover:bg-amber-700 text-white">
            <Plus className="w-4 h-4" />
            {t.banStudent}
          </Button>
          <Button
            onClick={() => setPendingArchiveAll(true)}
            disabled={closedCount === 0 || archiving}
            variant="outline"
            className="flex items-center gap-2 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
          >
            <Archive className="w-4 h-4" />
            {t.archiveAll}
          </Button>
          <Button onClick={loadBans} variant="outline" className="flex items-center gap-2 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            {t.refresh}
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card className="border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
        <CardContent className="p-4">
          <div className="flex flex-col md:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full ps-10 pe-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-amber-300 dark:hover:border-amber-500/40 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
              />
            </div>
            <div className="flex gap-2">
              <div className="relative">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="appearance-none ps-3 pe-9 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-amber-300 dark:hover:border-amber-500/40 focus:outline-none focus:ring-2 focus:ring-amber-400/40 transition cursor-pointer"
                >
                  <option value="all">{t.allTypes}</option>
                  <option value="account_switching">{banTypeLabel('account_switching')}</option>
                  <option value="wrong_lecture_code">{banTypeLabel('wrong_lecture_code')}</option>
                  <option value="device_switching">{banTypeLabel('device_switching')}</option>
                  <option value="code_sharing">{banTypeLabel('code_sharing')}</option>
                  <option value="manual">{banTypeLabel('manual')}</option>
                </select>
                <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
              </div>
              <div className="relative">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  className="appearance-none ps-3 pe-9 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 hover:border-amber-300 dark:hover:border-amber-500/40 focus:outline-none focus:ring-2 focus:ring-amber-400/40 transition cursor-pointer"
                >
                  <option value="all">{t.allStatus}</option>
                  <option value="active">{t.statusActive}</option>
                  <option value="expired">{t.statusExpired}</option>
                  <option value="lifted">{t.statusLifted}</option>
                  <option value="archived">{t.filterArchived}</option>
                </select>
                <ChevronDown className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500 pointer-events-none" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: t.totalBans, value: stats.total, icon: Ban, cls: 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-white/[0.07]' },
          { label: t.activeBans, value: stats.active, icon: UserX, cls: 'text-red-600 bg-red-100' },
          { label: t.permanentBans, value: stats.permanent, icon: AlertTriangle, cls: 'text-amber-700 dark:text-amber-200 bg-amber-100 dark:bg-amber-500/15' },
          { label: t.liftedBans, value: stats.closed, icon: Unlock, cls: 'text-emerald-700 bg-emerald-100' },
        ].map((s, i) => (
          <Card key={i} className="border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
            <CardContent className="p-4 flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${s.cls}`}>
                <s.icon className="w-5 h-5" />
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">{s.value}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">{s.label}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Bans table */}
      <Card className="border-slate-200 dark:border-white/10 shadow-sm dark:shadow-none">
        <CardHeader className="pb-2">
          <CardTitle className="text-base text-slate-800 dark:text-slate-100">{t.banRecords}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-500 dark:text-slate-400 gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-amber-500 dark:text-amber-300" />
              {t.loading}
            </div>
          ) : error ? (
            <div className="text-center py-12">
              <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-red-400" />
              <p className="text-slate-600 dark:text-slate-400 font-medium">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={loadBans}>{t.retry}</Button>
            </div>
          ) : filteredBans.length === 0 ? (
            <div className="text-center py-12">
              <Ban className="w-12 h-12 mx-auto mb-3 text-slate-300" />
              <p className="text-slate-600 dark:text-slate-400 font-medium">{t.noBans}</p>
              <p className="text-sm text-slate-400 dark:text-slate-500 mt-1">{t.noBansHint}</p>
            </div>
          ) : (
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-white/10 text-start">
                    {[t.colStudent, t.colType, t.colReason, t.colStatus, t.colDuration, t.colBannedBy, t.colActions].map(h => (
                      <th key={h} className="px-3 py-3 text-start text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredBans.map(ban => {
                    const st = getStatus(ban);
                    const exp = getExpiry(ban);
                    const dl = daysLeft(exp);
                    return (
                      <tr key={ban.id} className={st === 'active' ? 'bg-red-50/40' : ''}>
                        <td className="px-3 py-3">
                          <p className="font-medium text-slate-900 dark:text-slate-100">{ban.student_name}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">{ban.student_email || '—'}</p>
                        </td>
                        <td className="px-3 py-3">
                          <Badge className={`${banTypeBadge(ban.ban_type)} border`}>
                            {ban.ban_type === 'account_switching' && <Smartphone className="w-3 h-3" />}
                            {ban.ban_type === 'wrong_lecture_code' && <Lock className="w-3 h-3" />}
                            {ban.ban_type === 'device_switching' && <Smartphone className="w-3 h-3" />}
                            {ban.ban_type === 'code_sharing' && <Shield className="w-3 h-3" />}
                            {banTypeLabel(ban.ban_type)}
                          </Badge>
                        </td>
                        <td className="px-3 py-3 max-w-[220px]">
                          <p className="text-slate-700 dark:text-slate-200 truncate" title={ban.ban_reason}>{ban.ban_reason}</p>
                        </td>
                        <td className="px-3 py-3">{statusBadge(st)}</td>
                        <td className="px-3 py-3 whitespace-nowrap">
                          {exp ? (
                            <div>
                              <p className="text-slate-700 dark:text-slate-200">{st === 'active' && dl !== null ? t.daysLeft(dl) : new Date(exp).toLocaleDateString()}</p>
                              <p className="text-[11px] text-slate-400 dark:text-slate-500 flex items-center gap-1">
                                <CalendarClock className="w-3 h-3" />
                                {new Date(exp).toLocaleDateString()}
                              </p>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
                              <AlertTriangle className="w-4 h-4" />{t.permanent}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">{ban.banned_by_name || t.never}</td>
                        <td className="px-3 py-3">
                          {st === 'active' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => { setSelectedBan(ban); setPendingLiftConfirm(true); }}
                              className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                            >
                              <Unlock className="w-4 h-4" />
                              {t.liftBan}
                            </Button>
                          )}
                          {st === 'lifted' && ban.lifted_at && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">{t.liftedOn(new Date(ban.lifted_at).toLocaleDateString())}</span>
                          )}
                          {!ban.archived_at && st !== 'active' && (
                            <button
                              onClick={() => setPendingArchiveBan(ban)}
                              title={t.archive}
                              className="ms-2 p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-400 dark:text-slate-500 hover:text-red-600 hover:border-red-200 hover:bg-red-50 transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {!ban.archived_at && st === 'active' && (
                            <button
                              disabled
                              title={t.archiveNeedLift}
                              className="ms-2 p-1.5 rounded-lg border border-slate-200 dark:border-white/10 text-slate-300 cursor-not-allowed"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                          {ban.archived_at && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">{t.archivedBadge}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ===== Ban Student Modal ===== */}
      {showBanModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-lg max-h-[90vh] overflow-y-auto border-slate-200 dark:border-white/10 shadow-2xl dark:shadow-none">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                  <Ban className="w-4 h-4" />
                </div>
                {t.banStudent}
              </CardTitle>
              <button onClick={closeBanModal} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-400 dark:text-slate-500">
                <X className="w-5 h-5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-5 pt-2">
              {/* Student picker */}
              <div className="relative">
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">{t.selectStudent} *</label>
                {selectedStudent ? (
                  <div className="flex items-center justify-between gap-2 p-3 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{selectedStudent.full_name || selectedStudent.email}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">{selectedStudent.email}</p>
                    </div>
                    <button
                      onClick={() => setSelectedStudent(null)}
                      className="p-1.5 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-500/15 text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-400 shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 dark:text-slate-500" />
                      <input
                        type="text"
                        value={studentSearch}
                        onChange={(e) => { setStudentSearch(e.target.value); setStudentDropdownOpen(true); }}
                        onFocus={() => setStudentDropdownOpen(true)}
                        placeholder={t.searchStudent}
                        className="w-full ps-10 pe-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
                      />
                    </div>
                    {studentDropdownOpen && (
                      <div className="absolute z-20 top-full mt-1 inset-x-0 max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] shadow-xl dark:shadow-none">
                        {loadingStudents ? (
                          <div className="p-4 text-center text-sm text-slate-400 dark:text-slate-500 flex items-center justify-center gap-2">
                            <RefreshCw className="w-4 h-4 animate-spin" />{t.loading}
                          </div>
                        ) : studentResults.length === 0 ? (
                          <div className="p-4 text-center text-sm text-slate-400 dark:text-slate-500">{t.noStudents}</div>
                        ) : (
                          studentResults.map(s => {
                            const isBanned = activeBannedIds.has(s.id);
                            const protectedAcc = isDeveloperEmail(s.email);
                            return (
                              <button
                                key={s.id}
                                disabled={isBanned}
                                onClick={() => { setSelectedStudent(s); setStudentDropdownOpen(false); setStudentSearch(''); }}
                                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-start transition-colors ${
                                  isBanned ? 'opacity-50 cursor-not-allowed bg-slate-50' : 'hover:bg-amber-50'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{s.full_name || s.email}</p>
                                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate" dir="ltr">{s.email}</p>
                                </div>
                                {isBanned ? (
                                  <Badge className="bg-red-100 text-red-700 border border-red-200 shrink-0"><Ban className="w-3 h-3" />{t.alreadyBanned}</Badge>
                                ) : protectedAcc ? (
                                  <Badge className="bg-blue-100 dark:bg-blue-500/15 text-blue-700 border border-blue-200 dark:border-blue-400/30 shrink-0"><Shield className="w-3 h-3" />{t.protectedAccount}</Badge>
                                ) : (
                                  <UserCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                                )}
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Reason */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">{t.reasonLabel} *</label>
                <textarea
                  value={banReason}
                  onChange={(e) => setBanReason(e.target.value)}
                  placeholder={t.reasonPlaceholder}
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition resize-none"
                />
              </div>

              {/* Duration */}
              <div>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-2">{t.durationLabel}</label>
                <label className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] cursor-pointer hover:border-amber-300 dark:hover:border-amber-500/40 transition">
                  <input
                    type="checkbox"
                    checked={isPermanent}
                    onChange={(e) => {
                      setIsPermanent(e.target.checked);
                      if (e.target.checked) setBanDuration('');
                      else setBanDuration(7);
                    }}
                    className="w-4 h-4 accent-red-600"
                  />
                  <span className="text-sm font-semibold text-red-600">{t.permanentBan}</span>
                </label>
                {!isPermanent && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                      <input
                        type="number"
                        value={banDuration}
                        onChange={(e) => setBanDuration(e.target.value === '' ? '' : Math.max(1, parseInt(e.target.value, 10) || 0))}
                        min={1}
                        placeholder={t.daysPlaceholder}
                        className="w-full px-3 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400/40 focus:border-amber-400 transition"
                      />
                      <span className="text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">{t.daysUnit}</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-1">
                <Button variant="outline" onClick={closeBanModal} className="flex-1 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
                  {t.cancel}
                </Button>
                <Button
                  onClick={() => setPendingBanConfirm(true)}
                  disabled={!canSubmitBan}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {banning ? t.banning : t.confirmBan}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===== Archive Confirm ===== */}
      {(pendingArchiveBan || pendingArchiveAll) && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <Card className="w-full max-w-md border-slate-200 dark:border-white/10 shadow-2xl dark:shadow-none">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center">
                  <Trash2 className="w-4 h-4" />
                </div>
                {pendingArchiveBan ? t.archiveTitle : t.archiveAllTitle}
              </CardTitle>
              <button
                onClick={() => { setPendingArchiveBan(null); setPendingArchiveAll(false); }}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-400 dark:text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </CardHeader>
            <CardContent className="space-y-5 pt-2">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                {pendingArchiveBan
                  ? t.archiveDesc
                  : t.archiveAllDesc(closedCount)}
              </p>
              {pendingArchiveBan && (
                <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] text-sm">
                  <p className="font-medium text-slate-900 dark:text-slate-100">{pendingArchiveBan.student_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{pendingArchiveBan.ban_reason}</p>
                </div>
              )}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={() => { setPendingArchiveBan(null); setPendingArchiveAll(false); }}
                  className="flex-1 border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                >
                  {t.cancel}
                </Button>
                <Button
                  onClick={pendingArchiveBan ? handleArchiveBan : handleArchiveAll}
                  disabled={archiving}
                  className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                >
                  {archiving ? t.archiving : t.archiveConfirm}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* ===== Lift Ban Confirm ===== */}
      <ConfirmActionModal
        isOpen={pendingLiftConfirm}
        onClose={() => { setPendingLiftConfirm(false); setSelectedBan(null); }}
        onConfirm={handleLiftBan}
        isLoading={lifting}
        labels={confirmLabels}
        config={{
          actionType: 'lift_ban',
          actionLabel: t.liftTitle,
          description: selectedBan ? t.liftDesc(selectedBan.student_name || '') : '',
          confirmWord: 'CONFIRM',
          riskLevel: 'medium',
          targetIdentifier: selectedBan?.student_name,
        }}
      />

      {/* ===== Ban Confirm ===== */}
      <ConfirmActionModal
        isOpen={pendingBanConfirm}
        onClose={() => setPendingBanConfirm(false)}
        onConfirm={async () => { await handleBanStudent(); setPendingBanConfirm(false); }}
        isLoading={banning}
        labels={confirmLabels}
        config={{
          actionType: 'ban_user',
          actionLabel: t.banStudent,
          description: selectedStudent
            ? `${selectedStudent.full_name || selectedStudent.email} — ${banReason.trim()}${isPermanent ? ` (${t.permanent})` : ` (${banDuration} ${t.daysUnit})`}`
            : '',
          confirmWord: 'CONFIRM',
          riskLevel: 'critical',
          targetIdentifier: selectedStudent ? `${selectedStudent.full_name || ''} (${selectedStudent.email})` : undefined,
        }}
      />
    </div>
  );
};
