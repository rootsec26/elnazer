import { useState, useEffect, useCallback } from 'react';
import { Bell, Send, Users, Mail, Loader2, CheckCircle, AlertCircle, Trash2, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { fetchAdminUserIds } from '../hooks/useNotifications';

type Audience = 'all_students' | 'specific' | 'all_staff';

interface NotificationLog {
  id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  sender_id: string | null;
  sender_name: string | null;
  sender_role: string | null;
  user_id: string;
  user_email: string;
  related_content_title: string | null;
}

export function AdminNotifications() {
  const { user, adminRole } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<Audience>('all_students');
  const [specificInput, setSpecificInput] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const [history, setHistory] = useState<NotificationLog[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const senderName = user?.email?.split('@')[0] || 'Admin';

  useEffect(() => {
    if (submitSuccess || submitError) {
      setSubmitSuccess(false);
      setSubmitError(null);
    }
  }, [title, message, audience, specificInput]);

  const fetchHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('id, title, message, type, created_at, sender_id, sender_name, sender_role, user_id, user_email, related_content_title')
        .not('sender_id', 'is', null)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('Failed to fetch notification history:', error);
        return;
      }

      setHistory((data as NotificationLog[]) || []);
    } catch (err) {
      console.error('Failed to fetch notification history:', err);
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const handleSend = async () => {
    setSubmitError(null);
    setSubmitSuccess(false);

    if (!title.trim()) {
      const msg = 'Notification title is required';
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (!message.trim()) {
      const msg = 'Message body is required';
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    if (audience === 'specific' && !specificInput.trim()) {
      const msg = 'Please enter a student email or ID';
      setSubmitError(msg);
      toast.error(msg);
      return;
    }

    setIsSubmitting(true);

    try {
      let successCount = 0;

      if (audience === 'all_students') {
        const payload = {
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_sender_id: user?.id || null,
          p_sender_name: senderName,
          p_related_content_title: 'all_students'
        };

        console.log('===[NOTIFICATION DISPATCH DEBUG]===');
        console.log('Audience: All Students');
        console.log('Payload sent:', payload);

        const { data, error } = await supabase.rpc('notify_all_active_students', payload);

        if (error) {
          console.error('Supabase Error Context:', error);
          throw error;
        }

        successCount = data || 0;
        console.log('Result:', { recipientsNotified: successCount });

      } else if (audience === 'specific') {
        const input = specificInput.trim();
        const isEmail = input.includes('@');

        console.log('===[NOTIFICATION DISPATCH DEBUG]===');
        console.log('Audience: Specific Student');
        console.log('Lookup input:', input);
        console.log('Lookup by:', isEmail ? 'email' : 'id');

        let targetId: string | null = null;
        let targetEmail: string | null = null;

        if (!isEmail) {
          targetId = input;
          targetEmail = null;
        }

        if (isEmail) {
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('id, email')
            .eq('email', input.toLowerCase())
            .maybeSingle();

          if (profileError) {
            console.error('Supabase Error Context (profile lookup):', profileError);
            throw profileError;
          }

          if (profile) {
            targetId = profile.id;
            targetEmail = profile.email;
            console.log('Resolved via profiles:', { userId: targetId, email: targetEmail });
          }

          if (!targetId) {
            console.log('Not found in profiles, trying admin_all_users fallback...');
            const { data: viewRows, error: viewError } = await supabase
              .rpc('admin_all_users');

            if (viewError) {
              console.error('Supabase Error Context (view lookup):', viewError);
            }

            const viewResult = (viewRows || []).find(
              (r: any) => r.email === input.toLowerCase()
            );

            if (viewResult) {
              targetId = viewResult.user_id;
              targetEmail = viewResult.email;
              console.log('Resolved via admin_all_users:', { userId: targetId, email: targetEmail });
            }
          }
        }

        if (!targetId) {
          const msg = isEmail
            ? 'Student email not found.'
            : 'Student ID not found.';
          console.log('Student lookup returned no match for:', input);
          setSubmitError(msg);
          toast.error(msg);
          setIsSubmitting(false);
          return;
        }

        const payload = {
          p_user_id: targetId,
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_action_type: 'navigate',
          p_related_content_type: null,
          p_related_content_id: null,
          p_related_content_title: input,
          p_sender_id: user?.id || null,
          p_sender_name: senderName,
          p_icon_type: 'default',
          p_image_url: null
        };

        console.log('Payload sent:', payload);

        const { data, error } = await supabase.rpc('create_notification', payload);

        if (error) {
          console.error('Supabase Error Context:', error);
          throw error;
        }

        successCount = data ? 1 : 0;
        console.log('Result:', { notificationId: data });

      } else if (audience === 'all_staff') {
        console.log('===[NOTIFICATION DISPATCH DEBUG]===');
        console.log('Audience: All Staff');

        // SECURITY DEFINER RPC instead of `from('admins')` (RLS recursion guard)
        const userIds = await fetchAdminUserIds();

        console.log('Staff users found:', userIds.length || 0);

        if (!userIds || userIds.length === 0) {
          const msg = 'No staff members found';
          console.log('No admin records exist in the admins table.');
          setSubmitError(msg);
          toast.error(msg);
          setIsSubmitting(false);
          return;
        }

        const payload = {
          p_user_ids: userIds,
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_sender_id: user?.id || null,
          p_sender_name: senderName,
          p_related_content_title: 'all_staff'
        };

        console.log('Payload sent:', payload);

        const { data, error } = await supabase.rpc('send_bulk_notification', payload);

        if (error) {
          console.error('Supabase Error Context:', error);
          throw error;
        }

        successCount = data || 0;
        console.log('Result:', { recipientsNotified: successCount });
      }

      setSubmitSuccess(true);
      toast.success(`Notification sent to ${successCount} recipient(s)`);

      setTitle('');
      setMessage('');
      setSpecificInput('');

      fetchHistory();

    } catch (error: any) {
      console.log('===[NOTIFICATION DISPATCH DEBUG]===');
      console.error('Supabase Error Context:', error);
      const msg = error?.message || 'Failed to send notification. Check console for details.';
      setSubmitError(msg);
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (notificationId: string) => {
    setDeletingId(notificationId);
    const previous = history;

    setHistory(prev => prev.filter(n => n.id !== notificationId));

    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', notificationId);

      if (error) {
        setHistory(previous);
        console.error('Delete error:', error);
        toast.error('Failed to delete notification');
        return;
      }

      toast.success('Notification deleted');
    } catch (err: any) {
      setHistory(previous);
      toast.error('Failed to delete notification');
    } finally {
      setDeletingId(null);
    }
  };

  const getAudienceLabel = (log: NotificationLog) => {
    const rct = log.related_content_title;
    if (rct === 'all_students') return { label: 'All Students', variant: 'blue' as const };
    if (rct === 'all_staff') return { label: 'All Staff', variant: 'purple' as const };
    if (rct && rct.includes('@')) return { label: `Specific: ${rct}`, variant: 'amber' as const };
    return { label: 'Custom', variant: 'gray' as const };
  };

  const audienceOptions: { value: Audience; label: string; icon: typeof Users }[] = [
    { value: 'all_students', label: 'All Students', icon: Users },
    { value: 'specific', label: 'Specific Student', icon: Mail },
    { value: 'all_staff', label: 'All Staff', icon: Users },
  ];

  const badgeStyles: Record<string, string> = {
    blue: 'bg-blue-50 dark:bg-blue-500/10 text-blue-600 border-blue-200 dark:border-blue-400/30',
    purple: 'bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 border-indigo-200 dark:border-indigo-400/30',
    amber: 'bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-200 dark:border-amber-500/30',
    gray: 'bg-slate-100 dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-white/10',
  };

  const formatTimeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    return `${days}d ago`;
  };

  return (
    <div className="space-y-6">
      {/* ── Send Notification Form ── */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-blue-600 flex items-center justify-center">
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100">Send Notification</h2>
          <p className="text-sm text-slate-400 dark:text-slate-500">Send alerts to students or staff</p>
        </div>
      </div>

      <div className="bg-white dark:bg-[#131c2e] rounded-2xl p-6 border border-slate-100 dark:border-white/10 shadow-sm dark:shadow-none space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Notification Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Important Announcement"
            className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            maxLength={200}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Message Body
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your notification message..."
            rows={4}
            className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition resize-none"
            maxLength={1000}
          />
          <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 text-right">{message.length}/1000</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
            Target Audience
          </label>
          <div className="grid grid-cols-3 gap-2">
            {audienceOptions.map((opt) => {
              const Icon = opt.icon;
              const isActive = audience === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setAudience(opt.value)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-blue-50 border-blue-200 text-blue-600'
                      : 'bg-slate-50 border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-700'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {audience === 'specific' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Student Email or ID
            </label>
            <input
              type="text"
              value={specificInput}
              onChange={(e) => setSpecificInput(e.target.value)}
              placeholder="student@example.com or UUID"
              className="w-full px-4 py-2.5 rounded-xl text-sm border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131c2e] text-slate-700 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 hover:border-blue-300 dark:hover:border-blue-400/40 focus:outline-none focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-blue-400/30 focus:border-blue-400 transition"
            />
          </div>
        )}

        {submitError && (
          <div className="flex items-center gap-2 p-3 rounded-xl text-sm bg-red-50 border border-red-200 text-red-600">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        {submitSuccess && (
          <div className="flex items-center gap-2 p-3 rounded-xl text-sm bg-emerald-50 border border-emerald-200 text-emerald-600">
            <CheckCircle className="w-4 h-4 shrink-0" />
            <span>Notification sent successfully</span>
          </div>
        )}

        <button
          onClick={handleSend}
          disabled={isSubmitting || !title.trim() || !message.trim()}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-white bg-gradient-to-r from-indigo-500 to-blue-600 hover:from-indigo-600 hover:to-blue-700 rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-md dark:shadow-none shadow-blue-100"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending Alert...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Send Notification
            </>
          )}
        </button>
      </div>

      {/* ── Divider ── */}
      <div className="h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

      {/* ── Sent Notifications History ── */}
      <div>
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/[0.07] flex items-center justify-center">
            <Clock className="w-5 h-5 text-slate-500 dark:text-slate-400" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-800 dark:text-slate-100">Sent Notifications History</h3>
            <p className="text-sm text-slate-400 dark:text-slate-500">Recently dispatched alerts</p>
          </div>
        </div>

        {historyLoading && history.length === 0 && (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-slate-400 dark:text-slate-500" />
          </div>
        )}

        {!historyLoading && history.length === 0 && (
          <div className="text-center py-12">
            <Bell className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-400 dark:text-slate-500">No notifications sent yet</p>
          </div>
        )}

        {history.length > 0 && (
          <div className="space-y-2">
            {history.map((log) => {
              const target = getAudienceLabel(log);
              const badgeClass = badgeStyles[target.variant];
              const isDeleting = deletingId === log.id;

              return (
                <div
                  key={log.id}
                  className={`group relative flex items-start gap-3 p-4 rounded-xl border transition-all ${
                    isDeleting ? 'opacity-40 pointer-events-none' : ''
                  } bg-white border-slate-100 hover:bg-slate-50 hover:border-slate-200`}
                >
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-700 dark:text-slate-200 truncate max-w-[280px]">
                        {log.title}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${badgeClass}`}>
                        {target.label}
                      </span>
                    </div>

                    <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {log.message}
                    </p>

                    <div className="flex items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500 pt-1">
                      <span className="flex items-center gap-1">
                        Sent by: <span className="text-slate-600 dark:text-slate-400">{log.sender_name || 'Unknown'}</span>
                      </span>
                      <span className="text-slate-200">|</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatTimeAgo(log.created_at)}
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => handleDelete(log.id)}
                    disabled={deletingId !== null}
                    className="shrink-0 p-2 rounded-lg text-slate-400 dark:text-slate-500 hover:text-red-500 hover:bg-red-50 transition-colors disabled:opacity-30"
                    title="Delete notification"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
