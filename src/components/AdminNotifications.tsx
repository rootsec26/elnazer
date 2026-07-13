import { useState, useEffect } from 'react';
import { Bell, Send, Users, Mail, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';

type Audience = 'all_students' | 'specific' | 'all_staff';

export function AdminNotifications() {
  const { user, adminRole } = useAuth();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState<Audience>('all_students');
  const [specificInput, setSpecificInput] = useState('');
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ success: number; total: number } | null>(null);

  // Reset result when form changes
  useEffect(() => {
    setSendResult(null);
  }, [title, message, audience, specificInput]);

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      toast.error('Please fill in both title and message');
      return;
    }

    if (audience === 'specific' && !specificInput.trim()) {
      toast.error('Please enter a student email or ID');
      return;
    }

    setSending(true);
    setSendResult(null);

    try {
      let successCount = 0;
      let totalCount = 0;

      if (audience === 'all_students') {
        const { data, error } = await supabase.rpc('notify_all_active_students', {
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_sender_id: user?.id || null,
          p_sender_name: user?.email?.split('@')[0] || 'Admin'
        });

        if (error) throw error;
        successCount = data || 0;
        totalCount = data || 0;
      } else if (audience === 'specific') {
        const input = specificInput.trim();
        let targetUser;

        if (input.includes('@')) {
          const { data } = await supabase
            .from('profiles')
            .select('id, email')
            .eq('email', input)
            .maybeSingle();
          targetUser = data;
        } else {
          const { data } = await supabase
            .from('profiles')
            .select('id, email')
            .eq('id', input)
            .maybeSingle();
          targetUser = data;
        }

        if (!targetUser) {
          toast.error('Student not found. Check the email or ID.');
          setSending(false);
          return;
        }

        const { data, error } = await supabase.rpc('create_notification', {
          p_user_id: targetUser.id,
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_action_type: 'navigate',
          p_related_content_type: null,
          p_related_content_id: null,
          p_related_content_title: null,
          p_sender_id: user?.id || null,
          p_sender_name: user?.email?.split('@')[0] || 'Admin',
          p_icon_type: 'default',
          p_image_url: null
        });

        if (error) throw error;
        successCount = data ? 1 : 0;
        totalCount = 1;
      } else if (audience === 'all_staff') {
        const { data: staffUsers } = await supabase
          .from('admins')
          .select('user_id');

        if (!staffUsers || staffUsers.length === 0) {
          toast.error('No staff members found');
          setSending(false);
          return;
        }

        const userIds = staffUsers.map(a => a.user_id);
        totalCount = userIds.length;

        const { data, error } = await supabase.rpc('send_bulk_notification', {
          p_user_ids: userIds,
          p_title: title.trim(),
          p_message: message.trim(),
          p_type: 'custom',
          p_priority: 'normal',
          p_action_url: null,
          p_sender_id: user?.id || null,
          p_sender_name: user?.email?.split('@')[0] || 'Admin'
        });

        if (error) throw error;
        successCount = data || 0;
      }

      setSendResult({ success: successCount, total: totalCount });
      toast.success(`Notification sent to ${successCount} recipient(s)`);
      setTitle('');
      setMessage('');
      setSpecificInput('');
    } catch (error: any) {
      toast.error(error?.message || 'Failed to send notification');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gold/20 border border-gold/30 flex items-center justify-center">
          <Bell className="w-5 h-5 text-gold" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-white">Send Notification</h2>
          <p className="text-sm text-gray-400">Send alerts to students or staff</p>
        </div>
      </div>

      <div className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Notification Title
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Important Announcement"
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/30 transition-colors"
            maxLength={200}
          />
        </div>

        {/* Message */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Message Body
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write your notification message..."
            rows={4}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/30 transition-colors resize-none"
            maxLength={1000}
          />
          <p className="text-xs text-gray-600 mt-1 text-right">{message.length}/1000</p>
        </div>

        {/* Audience */}
        <div>
          <label className="block text-xs font-medium text-gray-500 mb-1.5">
            Target Audience
          </label>
          <div className="grid grid-cols-3 gap-2">
            {([
              { value: 'all_students' as const, label: 'All Students', icon: Users },
              { value: 'specific' as const, label: 'Specific Student', icon: Mail },
              { value: 'all_staff' as const, label: 'All Staff', icon: Users },
            ]).map((opt) => {
              const Icon = opt.icon;
              const isActive = audience === opt.value;
              return (
                <button
                  key={opt.value}
                  onClick={() => setAudience(opt.value)}
                  className={`flex flex-col items-center gap-1.5 p-3 rounded-xl border text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-gold/10 border-gold/40 text-gold'
                      : 'bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-gray-200'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Specific input */}
        {audience === 'specific' && (
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1.5">
              Student Email or ID
            </label>
            <input
              type="text"
              value={specificInput}
              onChange={(e) => setSpecificInput(e.target.value)}
              placeholder="student@example.com or UUID"
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-gold/50 focus:ring-1 focus:ring-gold/30 transition-colors"
            />
          </div>
        )}

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={sending || !title.trim() || !message.trim()}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-bold text-black bg-gradient-to-r from-gold to-gold/80 rounded-xl hover:from-gold/90 hover:to-gold/70 disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-[0_0_20px_rgba(226,183,85,0.15)]"
        >
          {sending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              Send Notification
            </>
          )}
        </button>

        {/* Result banner */}
        {sendResult && (
          <div className={`flex items-center gap-2 p-3 rounded-xl text-sm ${
            sendResult.success > 0
              ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
              : 'bg-red-500/10 border border-red-500/20 text-red-400'
          }`}>
            {sendResult.success > 0 ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>
              {sendResult.success > 0
                ? `Successfully sent to ${sendResult.success} of ${sendResult.total} recipient(s)`
                : 'No notifications were sent'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
