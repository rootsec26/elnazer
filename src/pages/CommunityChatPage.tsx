import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCheck,
  Clock,
  Download,
  FileText,
  Flag,
  Info,
  Loader2,
  Megaphone,
  MessageCircle,
  MessageCircleReply,
  Paperclip,
  Pin,
  PinOff,
  Search,
  Send,
  Shield,
  Smile,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { useAcademicSystems } from "../hooks/useAcademicSystems";
import { supabase } from "../lib/supabase";
import {
  COMMUNITY_GROUP_SLUG,
  COMMUNITY_MAX_MESSAGE_LENGTH,
  COMMUNITY_PAGE_SIZE,
  communityGroupDescription,
  communityGroupName,
  formatCommunityFileSize,
  formatCommunityTime,
  isSafeCommunityMediaUrl,
  type CommunityGroupEntry,
  type CommunityGroupInfo,
  type CommunityMemberRow,
  type CommunityMembership,
  type CommunityMessage,
  type CommunityPinnedMessage,
  type CommunityRole,
} from "../lib/community";
import {
  CommunityApiError,
  deleteCommunityMessage,
  ensureCommunityMembership,
  getCommunityGroups,
  getCommunityMembers,
  getCommunityMessages,
  getCommunityMessagesByIds,
  markCommunityMessagesRead,
  moderateCommunityMember,
  removeCommunityMember,
  requestCommunityMembership,
  sendCommunityMessage,
  submitCommunityReport,
  setCommunityAnnouncementMode,
  toggleCommunityMessagePin,
  uploadCommunityFile,
  getCommunityReactions,
  toggleCommunityReaction,
  type CommunityModerationAction,
  type CommunityReactionSummary,
} from "../lib/communityApi";
import { DmPanel, type DmPeer } from "../components/DmPanel";

const REACTION_EMOJIS = ["👍", "❤️", "✅", "💡"];
const EMOJIS = ["😀", "😂", "😍", "🔥", "👍", "🙏", "💪", "📚", "✍️", "🎯", "❤️", "😅", "🤔", "👏", "🎉"];
const ACCEPTED_FILES = "image/png,image/jpeg,image/webp,image/gif,application/pdf";

function VerifiedBadge({ className = "h-4 w-4" }: { className?: string }) {
  return <BadgeCheck className={`${className} shrink-0 text-sky-400`} aria-label="verified" />;
}

function SenderName({ message, language }: { message: CommunityMessage; language: string }) {
  const name =
    message.sender_display_name ||
    (message.sender_username ? `@${message.sender_username}` : language === "ar" ? "طالب" : "Student");
  return (
    <span className="flex items-center gap-1">
      <span
        className={`text-[11px] font-bold ${
          message.sender_is_admin ? "text-amber-300" : "text-sky-300"
        }`}
        dir="ltr"
      >
        {name}
        {message.sender_username ? ` · @${message.sender_username}` : ""}
      </span>
      {message.sender_is_admin && <VerifiedBadge className="h-3.5 w-3.5" />}
      {message.sender_is_moderator && (
        <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-px text-[9px] font-black uppercase tracking-wide text-emerald-300">
          {language === "ar" ? "مشرف طلابي" : "Student Mod"}
        </span>
      )}
    </span>
  );
}

function MessageStatus({ status }: { status: CommunityMessage["status"] }) {
  if (status === "read") return <CheckCheck className="h-3.5 w-3.5 text-sky-300" />;
  if (status === "delivered") return <CheckCheck className="h-3.5 w-3.5 text-slate-300/80" />;
  return <Check className="h-3.5 w-3.5 text-slate-300/80" />;
}

export default function CommunityChatPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const { language, t, dir } = useLanguage();
  const { levelOptions } = useAcademicSystems();

  const [entries, setEntries] = useState<CommunityGroupEntry[] | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [joinBusy, setJoinBusy] = useState(false);
  const [infoDismissed, setInfoDismissed] = useState(false);

  const [group, setGroup] = useState<CommunityGroupInfo | null>(null);
  const [membership, setMembership] = useState<CommunityMembership | null>(null);
  const [pinned, setPinned] = useState<CommunityPinnedMessage | null>(null);
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<CommunityMessage | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [members, setMembers] = useState<CommunityMemberRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [reportTarget, setReportTarget] = useState<{ userId: string; name: string; messageId?: string | null } | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [removeBusy, setRemoveBusy] = useState<string | null>(null);
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [moderationBusy, setModerationBusy] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [dmOpen, setDmOpen] = useState(false);
  const [dmPeer, setDmPeer] = useState<DmPeer | null>(null);
  const [reactionsByMessage, setReactionsByMessage] = useState<Record<string, CommunityReactionSummary[]>>({});
  const [reactionPickerFor, setReactionPickerFor] = useState<string | null>(null);
  const [reactionBusy, setReactionBusy] = useState<string | null>(null);
  const [typingUsers, setTypingUsers] = useState<{ id: string; name: string }[]>([]);
  const [mentionMembers, setMentionMembers] = useState<CommunityMemberRow[] | null>(null);
  const [mentionDismissed, setMentionDismissed] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const messagesScrollRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const markReadTimer = useRef<number | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimers = useRef<Map<string, number>>(new Map());
  const lastTypingSentAt = useRef(0);

  const activeEntry = useMemo(
    () => entries?.find((e) => e.group.slug === selectedSlug) ?? entries?.[0] ?? null,
    [entries, selectedSlug]
  );
  const activeStatus = activeEntry?.status ?? "none";
  const canChat = activeStatus === "member" || activeStatus === "banned";

  const groupId = group?.id ?? null;
  const isAdminMember = !!membership?.is_admin;
  // student_mod: pin/unpin + soft-delete only — never mute/ban/settings.
  const canModerateMessages = isAdminMember || !!membership?.can_moderate_messages;
  const canSend = !!membership?.can_send;

  const levelLabel = useCallback(
    (key?: string | null) => {
      if (!key) return "";
      const opt = levelOptions.find((o) => o.value === key);
      return opt ? (language === "ar" ? opt.ar : opt.en) : key;
    },
    [levelOptions, language]
  );

  const entryName = useCallback(
    (entry: CommunityGroupEntry) => {
      if (entry.group.kind === "batch" && entry.group.batch_key) {
        return t("community.batchGroup").replace("{level}", levelLabel(entry.group.batch_key));
      }
      return communityGroupName(entry.group, language);
    },
    [language, levelLabel, t]
  );

  const refreshMembershipState = useCallback(async () => {
    const slug = group?.slug ?? COMMUNITY_GROUP_SLUG;
    const state = await ensureCommunityMembership(slug);
    setGroup(state.group);
    setMembership(state.membership);
    setPinned(state.pinned_message);
    return state;
  }, [group?.slug]);

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
  }, []);

  const scheduleMarkRead = useCallback(() => {
    if (!groupId) return;
    if (markReadTimer.current) window.clearTimeout(markReadTimer.current);
    markReadTimer.current = window.setTimeout(() => {
      markCommunityMessagesRead(groupId).catch(() => {});
    }, 600);
  }, [groupId]);

  // Deep link: /community?dm=1 (or ?dm=requests) opens the DM panel —
  // used by dm_request/dm_respond notifications.
  useEffect(() => {
    if (new URLSearchParams(location.search).get("dm")) {
      setDmPeer(null);
      setDmOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.search]);

  // Load the groups this student can see (platform + own batch)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await getCommunityGroups();
        if (cancelled) return;
        setEntries(list);
        const preferred =
          list.find((e) => e.status === "member" || e.status === "banned") ?? list[0] ?? null;
        setSelectedSlug(preferred?.group.slug ?? null);
      } catch {
        if (!cancelled) setError(t("community.error"));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll while a join request is pending so approval reflects quickly
  useEffect(() => {
    if (!entries?.some((e) => e.status === "pending")) return;
    const timer = window.setInterval(() => {
      getCommunityGroups()
        .then((list) => setEntries(list))
        .catch(() => {});
    }, 15000);
    return () => window.clearInterval(timer);
  }, [entries]);

  // Load chat state whenever the active group / status changes
  useEffect(() => {
    if (!activeEntry || !canChat) {
      setGroup(null);
      setMembership(null);
      setPinned(null);
      setMessages([]);
      setHasMore(true);
      setLoading(false);
      return;
    }

    const slug = activeEntry.group.slug;
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        setMessages([]);
        setPinned(null);
        setReplyTo(null);
        const state = await ensureCommunityMembership(slug);
        if (cancelled) return;
        setGroup(state.group);
        setMembership(state.membership);
        setPinned(state.pinned_message);
        const rows = await getCommunityMessages(state.group.id);
        if (cancelled) return;
        setMessages(rows);
        setHasMore(rows.length >= COMMUNITY_PAGE_SIZE);
        scheduleMarkRead();
      } catch {
        if (!cancelled) setError(t("community.error"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEntry?.group.slug, activeStatus]);

  // Message content is encrypted at rest, so realtime payloads only carry
  // ids and metadata. INSERTs fetch their decrypted text through the
  // gateway; one small authenticated call per new message.
  const fetchDecryptedMessages = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    try {
      const fetched = await getCommunityMessagesByIds(ids);
      if (fetched.length === 0) return;
      setMessages((prev) => {
        const merged = [...prev];
        for (const message of fetched) {
          const idx = merged.findIndex((m) => m.id === message.id);
          if (idx === -1) merged.push(message);
          else merged[idx] = message;
        }
        // Keep chat order stable regardless of fetch completion order.
        merged.sort((a, b) => a.created_at.localeCompare(b.created_at));
        return merged;
      });
    } catch {
      // Transient failure — the message appears on the next refresh.
    }
  }, []);

  // Realtime: messages + group announcement flag
  useEffect(() => {
    if (!groupId) return;
    const channel = supabase
      .channel(`community-${groupId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_messages", filter: `group_id=eq.${groupId}` },
        (payload) => {
          const next = payload.new as CommunityMessage | undefined;
          const old = payload.old as { id?: string } | undefined;
          if (payload.eventType === "DELETE") {
            if (old?.id) setMessages((prev) => prev.filter((m) => m.id !== old.id));
            return;
          }
          if (!next?.id) return;
          if (payload.eventType === "UPDATE") {
            if (next.is_deleted) {
              setMessages((prev) => prev.filter((m) => m.id !== next.id));
            } else {
              // Merge metadata only — payload content is ciphertext at rest.
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === next.id
                    ? { ...m, is_pinned: next.is_pinned, status: next.status, updated_at: next.updated_at }
                    : m
                )
              );
            }
            return;
          }
          // INSERT: fetch the decrypted message text through the gateway.
          fetchDecryptedMessages([next.id]);
          if (next.sender_id !== user?.id) scheduleMarkRead();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "community_groups", filter: `id=eq.${groupId}` },
        () => {
          refreshMembershipState().catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_message_reactions", filter: `group_id=eq.${groupId}` },
        (payload) => {
          const row = (payload.new ?? payload.old) as { message_id?: string; emoji?: string; user_id?: string } | undefined;
          if (!row?.message_id || !row.emoji || !row.user_id) return;
          setReactionsByMessage((prev) => {
            const list = [...(prev[row.message_id!] ?? [])];
            const idx = list.findIndex((r) => r.emoji === row.emoji);
            if (payload.eventType === "DELETE") {
              if (idx === -1) return prev;
              const next = { ...list[idx] };
              next.user_ids = next.user_ids.filter((id) => id !== row.user_id);
              next.count = next.user_ids.length;
              const updated = next.count > 0 ? list.map((r, i) => (i === idx ? next : r)) : list.filter((_, i) => i !== idx);
              return { ...prev, [row.message_id!]: updated };
            }
            if (idx === -1) {
              list.push({ emoji: row.emoji!, count: 1, user_ids: [row.user_id!] });
            } else {
              const next = { ...list[idx] };
              if (!next.user_ids.includes(row.user_id!)) {
                next.user_ids = [...next.user_ids, row.user_id!];
                next.count = next.user_ids.length;
              }
              list[idx] = next;
            }
            return { ...prev, [row.message_id!]: list };
          });
        }
      )
      .on("broadcast", { event: "typing" }, ({ payload }) => {
        const p = payload as { user_id?: string; name?: string } | undefined;
        if (!p?.user_id || p.user_id === user?.id) return;
        const name = p.name || "member";
        setTypingUsers((prev) => (prev.some((u) => u.id === p.user_id) ? prev : [...prev, { id: p.user_id!, name }]));
        const existing = typingTimers.current.get(p.user_id!);
        if (existing) window.clearTimeout(existing);
        typingTimers.current.set(
          p.user_id!,
          window.setTimeout(() => {
            setTypingUsers((prev) => prev.filter((u) => u.id !== p.user_id));
            typingTimers.current.delete(p.user_id!);
          }, 3500)
        );
      })
      .subscribe();

    channelRef.current = channel;
    return () => {
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [groupId, fetchDecryptedMessages, refreshMembershipState, scheduleMarkRead, user?.id]);

  // Initial reactions fetch for the active group.
  useEffect(() => {
    if (!groupId) {
      setReactionsByMessage({});
      return;
    }
    let cancelled = false;
    getCommunityReactions(groupId)
      .then((map) => {
        if (!cancelled) setReactionsByMessage(map);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  // Keep pinned banner in sync with message updates
  useEffect(() => {
    if (!pinned) return;
    const updated = messages.find((m) => m.id === pinned.id);
    if (!updated || updated.is_deleted || !updated.is_pinned) setPinned(null);
  }, [messages, pinned]);

  // Auto-scroll on new messages — but only when the user is already near
  // the bottom (or on first load), so history paging doesn't yank them down.
  const prevMessageCountRef = useRef(0);
  useEffect(() => {
    const prev = prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;
    if (messages.length === 0 || messages.length === prev) return;
    const el = messagesScrollRef.current;
    const nearBottom = !!el && el.scrollHeight - el.scrollTop - el.clientHeight < 320;
    if (prev === 0 || nearBottom) scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  const loadOlder = useCallback(async () => {
    if (!groupId || loadingOlder || !hasMore || messages.length === 0) return;
    const oldest = messages[0];
    const scrollEl = messagesScrollRef.current;
    const prevHeight = scrollEl?.scrollHeight ?? 0;
    const prevTop = scrollEl?.scrollTop ?? 0;
    setLoadingOlder(true);
    try {
      const rows = await getCommunityMessages(groupId, oldest.created_at);
      if (rows.length === 0) {
        setHasMore(false);
      } else {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...rows.filter((m) => !seen.has(m.id)), ...prev];
        });
        setHasMore(rows.length >= COMMUNITY_PAGE_SIZE);
        requestAnimationFrame(() => {
          if (scrollEl) scrollEl.scrollTop = prevTop + (scrollEl.scrollHeight - prevHeight);
        });
      }
    } catch {
      // ignore pagination errors
    } finally {
      setLoadingOlder(false);
    }
  }, [groupId, hasMore, loadingOlder, messages]);

  const handleScroll = useCallback(() => {
    const el = messagesScrollRef.current;
    if (el && el.scrollTop < 80 && hasMore && !loadingOlder) loadOlder();
  }, [hasMore, loadOlder, loadingOlder]);

  // Parse @username mentions from the plaintext draft. The stored content is
  // an AES-256-GCM envelope, so mentions are extracted client-side and sent
  // as RPC params; @all is admin-only (enforced again server-side).
  const extractMentions = useCallback(
    (text: string): { mentionUsernames: string[]; mentionAll: boolean } => {
      const usernames = new Set<string>();
      const re = /@([A-Za-z0-9_]{2,32})/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) usernames.add(m[1]);
      return {
        mentionUsernames: [...usernames],
        mentionAll: isAdminMember && /@الكل/.test(text),
      };
    },
    [isAdminMember]
  );

  // @mention autocomplete: active when the draft ends with "@partial".
  const mentionQuery = useMemo(() => {
    const m = /@([A-Za-z0-9_]*)$/.exec(input);
    return m ? m[1].toLowerCase() : null;
  }, [input]);
  const mentionAllQuery = useMemo(() => /@ا?$/.test(input), [input]);

  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null && !mentionAllQuery) return [];
    const list = mentionMembers ?? [];
    const filtered = mentionQuery
      ? list.filter((m) => (m.username ?? "").toLowerCase().startsWith(mentionQuery))
      : list.slice(0, 8);
    return filtered.slice(0, 8);
  }, [mentionQuery, mentionAllQuery, mentionMembers]);

  const showMentionDropdown =
    canSend && !mentionDismissed && (mentionQuery !== null || (isAdminMember && mentionAllQuery));

  const ensureMentionMembers = useCallback(() => {
    if (mentionMembers !== null || !groupId) return;
    getCommunityMembers(groupId)
      .then((res) => setMentionMembers(res.members.filter((m) => m.username)))
      .catch(() => setMentionMembers([]));
  }, [groupId, mentionMembers]);

  const applyMention = useCallback(
    (username: string | null) => {
      if (username === null) {
        setInput((prev) => prev.replace(/@[^\s]*$/, "@الكل "));
      } else {
        setInput((prev) => prev.replace(/@([A-Za-z0-9_]*)$/, `@${username} `));
      }
      setMentionDismissed(true);
      window.setTimeout(() => setMentionDismissed(false), 400);
      inputRef.current?.focus();
    },
    []
  );

  useEffect(() => {
    if (showMentionDropdown) ensureMentionMembers();
  }, [showMentionDropdown, ensureMentionMembers]);

  const emitTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSentAt.current < 2000) return;
    lastTypingSentAt.current = now;
    const name =
      user?.user_metadata?.display_name ||
      user?.user_metadata?.name ||
      user?.user_metadata?.username ||
      user?.email?.split("@")[0] ||
      "member";
    channelRef.current
      ?.send({ type: "broadcast", event: "typing", payload: { user_id: user?.id, name } })
      .catch(() => {});
  }, [user]);

  const handleReactionToggle = useCallback(
    async (messageId: string, emoji: string) => {
      if (reactionBusy) return;
      setReactionBusy(messageId);
      setReactionPickerFor(null);
      try {
        const res = await toggleCommunityReaction(messageId, emoji);
        setReactionsByMessage((prev) => ({ ...prev, [messageId]: res.reactions }));
      } catch {
        // ignore — reaction is best-effort
      } finally {
        setReactionBusy(null);
      }
    },
    [reactionBusy]
  );

  const scrollToMessage = useCallback((messageId: string) => {
    const el = document.querySelector(`[data-community-message="${messageId}"]`);
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, []);

  const sendText = useCallback(
    async (override?: string) => {
      const text = (override ?? input).trim();
      if (!groupId || !canSend || sending || uploading) return;
      if (!text) return;
      setSending(true);
      setComposerError(null);
      try {
        const { mentionUsernames, mentionAll } = extractMentions(text);
        const message = await sendCommunityMessage({
          groupId,
          content: text,
          messageType: "text",
          replyToId: replyTo?.id ?? null,
          mentionUsernames,
          mentionAll,
        });
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
        setInput("");
        setReplyTo(null);
        setEmojiOpen(false);
        scrollToBottom(true);
      } catch (e) {
        const code = e instanceof CommunityApiError ? e.code : "unknown";
        if (code === "banned" || code === "muted" || code === "announcement_mode") {
          refreshMembershipState().catch(() => {});
          setComposerError(
            code === "banned"
              ? t("community.bannedBanner")
              : code === "muted"
                ? t("community.mutedBanner")
                : t("community.announcementBanner")
          );
        } else if (code === "join_required") {
          getCommunityGroups().then(setEntries).catch(() => {});
        } else {
          setComposerError(t("community.error"));
        }
      } finally {
        setSending(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canSend, groupId, input, replyTo, scrollToBottom, sending, uploading, refreshMembershipState, extractMentions]
  );

  const handleFileSelected = useCallback(
    async (file: File | null) => {
      if (!file || !groupId || !canSend || !user?.id) return;
      setUploading(true);
      setComposerError(null);
      try {
        const uploaded = await uploadCommunityFile(file, user.id);
        const messageType = file.type.startsWith("image/") ? "image" : "file";
        const message = await sendCommunityMessage({
          groupId,
          content: input.trim(),
          messageType,
          mediaUrl: uploaded.url,
          fileName: file.name,
          fileSize: file.size,
          mimeType: file.type,
          replyToId: replyTo?.id ?? null,
          mentionUsernames: extractMentions(input.trim()).mentionUsernames,
          mentionAll: extractMentions(input.trim()).mentionAll,
        });
        setMessages((prev) => (prev.some((m) => m.id === message.id) ? prev : [...prev, message]));
        setInput("");
        setReplyTo(null);
        scrollToBottom(true);
      } catch {
        setComposerError(t("community.error"));
      } finally {
        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [canSend, groupId, input, replyTo, scrollToBottom, user?.id, extractMentions]
  );

  const handleJoinRequest = useCallback(async () => {
    if (!activeEntry || joinBusy) return;
    setJoinBusy(true);
    try {
      const res = await requestCommunityMembership(activeEntry.group.id);
      const list = await getCommunityGroups();
      setEntries(list);
      if (res.status === "member") {
        // Status flipped -> chat loader effect picks it up automatically.
      }
    } catch (e) {
      const code = e instanceof CommunityApiError ? e.code : "unknown";
      if (code === "banned" || code === "forbidden") {
        const list = await getCommunityGroups().catch(() => null);
        if (list) setEntries(list);
      }
    } finally {
      setJoinBusy(false);
    }
  }, [activeEntry, joinBusy]);

  const handleModeration = useCallback(
    async (messageId: string, kind: "pin" | "delete") => {
      try {
        if (kind === "pin") {
          const res = await toggleCommunityMessagePin(messageId);
          const target = messages.find((m) => m.id === messageId);
          if (target) {
            const updated: CommunityMessage = { ...target, is_pinned: res.pinned };
            setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
            if (res.pinned) {
              setPinned({
                id: target.id,
                content: target.content,
                sender_username: target.sender_username,
                sender_display_name: target.sender_display_name,
                created_at: target.created_at,
              });
            } else {
              setPinned(null);
            }
          }
        } else {
          await deleteCommunityMessage(messageId);
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          setPinned((p) => (p?.id === messageId ? null : p));
        }
      } catch {
        // ignore
      }
    },
    [messages]
  );

  const openMembers = useCallback(async () => {
    if (!groupId) return;
    setMembersOpen(true);
    setMembersLoading(true);
    try {
      const res = await getCommunityMembers(groupId);
      setMembers(res.members);
    } catch {
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [groupId]);

  const refreshMembers = useCallback(async () => {
    if (!groupId) return;
    try {
      const res = await getCommunityMembers(groupId);
      setMembers(res.members);
    } catch {
      // ignore
    }
  }, [groupId]);

  const handleAnnouncementToggle = useCallback(async (enabled: boolean) => {
    if (!groupId || announcementSaving) return;
    setAnnouncementSaving(true);
    try {
      await setCommunityAnnouncementMode(groupId, enabled);
      setGroup((g) => (g ? { ...g, announcement_mode: enabled } : g));
      if (membership && !membership.is_admin) {
        setMembership((m) =>
          m
            ? {
                ...m,
                can_send: enabled ? false : m.send_block_reason === "announcement" ? true : m.can_send,
                send_block_reason: enabled ? "announcement" : m.send_block_reason === "announcement" ? "none" : m.send_block_reason,
              }
            : m
        );
      }
    } catch {
      // ignore
    } finally {
      setAnnouncementSaving(false);
    }
  }, [announcementSaving, groupId, membership]);

  const handleMemberAction = useCallback(
    async (member: CommunityMemberRow, action: CommunityModerationAction, durationHours?: number) => {
      if (!groupId || moderationBusy) return;
      setModerationBusy(`${member.user_id}:${action}`);
      try {
        await moderateCommunityMember(groupId, member.user_id, action, null, durationHours ?? null);
        await refreshMembers();
      } catch {
        // ignore
      } finally {
        setModerationBusy(null);
      }
    },
    [groupId, moderationBusy, refreshMembers]
  );

  const handleRemoveMember = useCallback(
    async (member: CommunityMemberRow) => {
      if (!groupId || removeBusy) return;
      setRemoveBusy(member.user_id);
      try {
        await removeCommunityMember(groupId, member.user_id);
        await refreshMembers();
      } catch {
        // ignore
      } finally {
        setRemoveBusy(null);
      }
    },
    [groupId, removeBusy, refreshMembers]
  );

  const openReport = useCallback((userId: string, name: string, messageId?: string | null) => {
    setReportTarget({ userId, name, messageId: messageId ?? null });
    setReportReason("spam");
    setReportDetails("");
    setReportSent(false);
  }, []);

  const closeReport = useCallback(() => {
    if (reportBusy) return;
    setReportTarget(null);
  }, [reportBusy]);

  const submitReport = useCallback(async () => {
    if (!groupId || !reportTarget || reportBusy) return;
    setReportBusy(true);
    try {
      await submitCommunityReport({
        groupId,
        reportedUserId: reportTarget.userId,
        reason: reportReason,
        details: reportDetails.trim() || null,
        messageId: reportTarget.messageId ?? null,
      });
      setReportSent(true);
      window.setTimeout(() => setReportTarget(null), 1200);
    } catch (e) {
      const code = e instanceof CommunityApiError ? e.code : "unknown";
      if (code === "already_reported") {
        setReportSent(true);
        window.setTimeout(() => setReportTarget(null), 1200);
      }
      // other errors: keep modal open silently
    } finally {
      setReportBusy(false);
    }
  }, [groupId, reportBusy, reportDetails, reportReason, reportTarget]);

  const groupTitle = activeEntry ? entryName(activeEntry) : communityGroupName(group, language);
  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        (m.display_name || "").toLowerCase().includes(q) ||
        (m.username || "").toLowerCase().includes(q)
    );
  }, [members, memberSearch]);
  const groupDesc = useMemo(() => {
    if (!activeEntry) return communityGroupDescription(group, language);
    if (activeEntry.group.kind === "batch" && activeEntry.group.batch_key) {
      return t("community.batchSubtitle").replace("{level}", levelLabel(activeEntry.group.batch_key));
    }
    return communityGroupDescription(activeEntry.group, language) || t("community.homeDesc");
  }, [activeEntry, group, language, levelLabel, t]);
  const blockReason = membership?.send_block_reason;

  const memberActionButtons = (member: CommunityMemberRow) => {
    const isSelf = member.user_id === user?.id;
    if (isSelf) return null;
    const memberName =
      member.display_name || (member.username ? `@${member.username}` : language === "ar" ? "طالب" : "Student");
    const banned = !!member.banned_at && (!member.banned_until || new Date(member.banned_until) > new Date());
    const muted = !!member.muted_until && new Date(member.muted_until) > new Date();
    return (
      <div className="mt-2 flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => {
            setMembersOpen(false);
            openReport(member.user_id, memberName);
          }}
          className="flex items-center gap-1 rounded-lg bg-red-500/10 px-2.5 py-1 text-[11px] font-bold text-red-500 hover:bg-red-500/20 dark:text-red-300"
        >
          <Flag className="h-3 w-3" />
          {t("community.report")}
        </button>
        <button
          type="button"
          onClick={() => {
            setMembersOpen(false);
            setDmPeer({
              userId: member.user_id,
              name: memberName,
              username: member.username,
              avatarUrl: member.avatar_url,
            });
            setDmOpen(true);
          }}
          className="flex items-center gap-1 rounded-lg bg-sky-500/10 px-2.5 py-1 text-[11px] font-bold text-sky-600 hover:bg-sky-500/20 dark:text-sky-300"
        >
          <MessageCircle className="h-3 w-3" />
          {language === "ar" ? "رسالة خاصة" : "Private chat"}
        </button>
        {isAdminMember && (
          <>
            {banned ? (
              <button
                type="button"
                onClick={() => handleMemberAction(member, "unban")}
                className="rounded-lg bg-emerald-500/15 px-2.5 py-1 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/25"
              >
                {t("community.unban")}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleMemberAction(member, "mute", 1)}
                  className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  {t("community.mute1h")}
                </button>
                <button
                  type="button"
                  onClick={() => handleMemberAction(member, "mute", 24)}
                  className="rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-500/25"
                >
                  {t("community.mute24h")}
                </button>
                <button
                  type="button"
                  onClick={() => handleMemberAction(member, "ban")}
                  className="rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-300 hover:bg-red-500/25"
                >
                  {t("community.ban")}
                </button>
              </>
            )}
            {!banned && muted && (
              <button
                type="button"
                onClick={() => handleMemberAction(member, "unmute")}
                className="rounded-lg bg-sky-500/15 px-2.5 py-1 text-[11px] font-bold text-sky-300 hover:bg-sky-500/25"
              >
                {t("community.unmute")}
              </button>
            )}
            <button
              type="button"
              disabled={removeBusy === member.user_id}
              onClick={() => handleRemoveMember(member)}
              className="flex items-center gap-1 rounded-lg bg-red-600/20 px-2.5 py-1 text-[11px] font-bold text-red-600 hover:bg-red-600/30 disabled:opacity-50 dark:text-red-300"
            >
              {removeBusy === member.user_id ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Trash2 className="h-3 w-3" />
              )}
              {t("community.removeMember")}
            </button>
          </>
        )}
      </div>
    );
  };

  if (entries === null) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400 dark:text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
          <p className="text-sm font-semibold">{t("community.loading")}</p>
        </div>
      </div>
    );
  }

  if (!activeEntry) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{error || t("community.error")}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  // ---------- Join gate: student must request access first ----------
  if (!canChat) {
    const entryGroup = activeEntry.group;
    return (
      <div className="mx-auto flex min-h-[70vh] w-full max-w-2xl flex-col">
        {/* Group tabs */}
        {entries.length > 1 && (
          <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
            {entries.map((e) => {
              const active = e.group.slug === activeEntry.group.slug;
              return (
                <button
                  key={e.group.id}
                  type="button"
                  onClick={() => setSelectedSlug(e.group.slug)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-2xl border px-4 py-2 text-xs font-bold transition ${
                    active
                      ? "border-sky-400 bg-sky-500/15 text-sky-700 dark:border-sky-400/50 dark:bg-sky-500/15 dark:text-sky-200"
                      : "border-slate-200 bg-white/70 text-slate-500 hover:border-sky-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                  }`}
                >
                  {entryName(e)}
                  {e.status === "pending" && <Clock className="h-3.5 w-3.5" />}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-1 flex-col items-center justify-center rounded-[28px] border border-sky-100/70 bg-[#F5F8FF]/80 p-8 text-center shadow-[0_20px_60px_rgba(37,99,235,0.10)] backdrop-blur dark:border-white/10 dark:bg-[#131c2e]/80 dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
          <div className="relative mb-5 h-20 w-20 overflow-hidden rounded-[26px] bg-sky-100 ring-2 ring-sky-200/70 dark:bg-sky-500/15 dark:ring-sky-400/30">
            {entryGroup.avatar_url ? (
              <img src={entryGroup.avatar_url} alt={groupTitle} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-2xl font-black text-sky-600 dark:text-sky-300">
                {groupTitle.slice(0, 1)}
              </div>
            )}
            {entryGroup.is_verified && (
              <span className="absolute -bottom-1 -end-1 flex h-7 w-7 items-center justify-center rounded-full bg-[#131c2e] ring-2 ring-white dark:ring-[#131c2e]">
                <VerifiedBadge className="h-4 w-4" />
              </span>
            )}
          </div>

          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {groupTitle}
            {entryGroup.is_verified && <VerifiedBadge className="h-5 w-5" />}
          </h1>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {groupDesc}
            {" · "}
            {entryGroup.member_count} {t("community.members")}
          </p>

          <div className="mt-8 w-full max-w-md space-y-4">
            {activeStatus === "pending" && (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-700 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-300">
                <Clock className="h-4 w-4" />
                {t("community.joinPending")}
              </div>
            )}
            {activeStatus === "rejected" && (
              <div className="flex items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                <XCircle className="h-4 w-4" />
                {t("community.joinRejected")}
              </div>
            )}
            {(activeStatus === "none" || activeStatus === "rejected") && (
              <button
                type="button"
                onClick={handleJoinRequest}
                disabled={joinBusy}
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110 disabled:opacity-60"
              >
                {joinBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <UserPlus className="h-5 w-5" />
                )}
                {activeStatus === "rejected" ? t("community.rejoin") : t("community.requestJoin")}
              </button>
            )}

            {/* Why username + private messaging notice */}
            <div className="rounded-2xl border border-sky-100 bg-white/70 p-4 text-start dark:border-white/10 dark:bg-white/[0.04]">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-sky-700 dark:text-sky-300">
                <Info className="h-3.5 w-3.5" />
                {t("community.whyUsernameTitle")}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t("community.whyUsernameDesc")}
              </p>
              <p className="mt-2.5 flex items-center gap-1.5 text-xs font-extrabold text-slate-600 dark:text-slate-300">
                <Clock className="h-3.5 w-3.5 text-slate-400" />
                {t("community.privateSoonTitle")}
              </p>
              <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t("community.privateSoonDesc")}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (loading || !group || !membership) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-400 dark:text-slate-400">
          <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
          <p className="text-sm font-semibold">{t("community.loading")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">{error}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-bold text-white hover:bg-sky-600"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] min-h-[560px] w-full max-w-5xl flex-col overflow-hidden rounded-[28px] border border-sky-100/70 bg-[#F5F8FF]/80 shadow-[0_20px_60px_rgba(37,99,235,0.10)] backdrop-blur dark:border-white/10 dark:bg-[#131c2e]/80 dark:shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
      {/* Group switcher tabs */}
      {entries.length > 1 && (
        <div className="flex shrink-0 gap-2 overflow-x-auto border-b border-sky-100/80 bg-gradient-to-b from-white/70 to-white/30 px-3 py-2.5 backdrop-blur dark:border-white/10 dark:from-[#131c2e]/70 dark:to-[#131c2e]/30">
          {entries.map((e) => {
            const active = e.group.slug === activeEntry.group.slug;
            return (
              <button
                key={e.group.id}
                type="button"
                onClick={() => setSelectedSlug(e.group.slug)}
                className={`group/tab flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs font-bold transition-all duration-200 ${
                  active
                    ? "border-sky-400/60 bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30"
                    : "border-slate-200/80 bg-white/80 text-slate-500 hover:-translate-y-px hover:border-sky-300 hover:text-sky-700 hover:shadow-md dark:border-white/10 dark:bg-white/5 dark:text-slate-400 dark:hover:border-sky-400/40 dark:hover:text-sky-200"
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-lg text-[10px] font-black ${
                    active
                      ? "bg-white/20 text-white"
                      : "bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-300"
                  }`}
                >
                  {e.group.avatar_url ? (
                    <img src={e.group.avatar_url} alt="" className="h-full w-full object-cover" />
                  ) : (
                    entryName(e).slice(0, 1)
                  )}
                </span>
                <span className="max-w-[140px] truncate">{entryName(e)}</span>
                {e.group.kind === "staff" && (
                  <span className={`flex items-center gap-0.5 rounded-full px-1.5 py-px text-[9px] font-black uppercase tracking-wide ${active ? "bg-white/25 text-white" : "bg-violet-500/15 text-violet-500 dark:text-violet-300"}`}>
                    <Shield className="h-2.5 w-2.5" />
                    {t("community.staffRoom")}
                  </span>
                )}
                {e.group.kind === "batch" && (
                  <span className={`rounded-full px-1.5 py-px text-[9px] font-black uppercase tracking-wide ${active ? "bg-white/25 text-white" : "bg-violet-500/15 text-violet-500 dark:text-violet-300"}`}>
                    {language === "ar" ? "دفعة" : "B"}
                  </span>
                )}
                {e.status === "pending" && <Clock className={`h-3.5 w-3.5 ${active ? "text-white/80" : "text-amber-500"}`} />}
              </button>
            );
          })}
        </div>
      )}

      {/* Header */}
      <header className="flex shrink-0 items-center gap-3 border-b border-sky-100/80 bg-white/70 px-4 py-3 backdrop-blur dark:border-white/10 dark:bg-[#131c2e]/70">
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:text-slate-400 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
          aria-label={t("community.back")}
        >
          <ArrowRight className={`h-5 w-5 ${dir === "rtl" ? "" : "rotate-180"}`} />
        </button>
        <div className="relative shrink-0">
          <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-[18px] bg-gradient-to-br from-sky-400 via-sky-500 to-blue-600 text-lg font-black text-white shadow-lg shadow-sky-500/30 ring-2 ring-sky-200/80 dark:ring-sky-400/30">
            {group.avatar_url ? (
              <img src={group.avatar_url} alt={groupTitle} className="h-full w-full object-cover" />
            ) : (
              groupTitle.slice(0, 1)
            )}
          </div>
          {group.is_verified && (
            <span className="absolute -bottom-1 -end-1 flex h-5 w-5 items-center justify-center rounded-full bg-[#131c2e] ring-2 ring-white dark:ring-[#131c2e]">
              <VerifiedBadge className="h-3 w-3" />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <h1 className="truncate text-base font-extrabold text-slate-900 dark:text-white">{groupTitle}</h1>
            {group.kind === "staff" && (
              <span className="flex items-center gap-1 rounded-full bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-600 dark:text-violet-300">
                <Shield className="h-3 w-3" />
                {t("community.staffRoom")}
              </span>
            )}
            {group.announcement_mode && (
              <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-300">
                <Megaphone className="h-3 w-3" />
                {t("community.announcementMode")}
              </span>
            )}
          </div>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
            {groupDesc}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-slate-400">
            <Users className="h-3 w-3" />
            {group.member_count} {t("community.members")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDmPeer(null);
            setDmOpen(true);
          }}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-sky-500 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:text-sky-300 dark:hover:bg-sky-500/10"
          aria-label={language === "ar" ? "الرسائل الخاصة" : "Private messages"}
          title={language === "ar" ? "الرسائل الخاصة" : "Private messages"}
        >
          <MessageCircle className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={openMembers}
          className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:text-slate-400 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
          aria-label={t("community.members")}
        >
          <Users className="h-5 w-5" />
        </button>
        {isAdminMember && (
          <button
            type="button"
            onClick={openMembers}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-amber-500 transition-colors hover:bg-amber-500/10 dark:text-amber-300"
            aria-label={t("community.adminPanel")}
          >
            <Shield className="h-5 w-5" />
          </button>
        )}
      </header>

      {/* Pinned message */}
      {pinned && (
        <div className="flex shrink-0 items-center gap-2 border-b border-amber-200/70 bg-amber-50/80 px-4 py-2 dark:border-amber-400/20 dark:bg-amber-500/10">
          <Pin className="h-4 w-4 shrink-0 text-amber-500" />
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wide text-amber-600 dark:text-amber-300">
              {t("community.pinned")}
            </p>
            <p className="truncate text-xs font-semibold text-slate-700 dark:text-slate-200" dir="auto">
              {pinned.content || t("community.file")}
              {pinned.sender_username ? ` — @${pinned.sender_username}` : ""}
            </p>
          </div>
          {canModerateMessages && (
            <button
              type="button"
              onClick={() => handleModeration(pinned.id, "pin")}
              className="rounded-lg p-1.5 text-amber-600 hover:bg-amber-500/15 dark:text-amber-300"
              aria-label={t("community.unpin")}
            >
              <PinOff className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Restriction banners */}
      {blockReason === "banned" && (
        <div className="shrink-0 border-b border-red-200 bg-red-50 px-4 py-2 text-center text-xs font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
          {t("community.bannedBanner")}
        </div>
      )}
      {blockReason === "muted" && (
        <div className="shrink-0 border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs font-bold text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
          {t("community.mutedBanner")}
        </div>
      )}
      {blockReason === "announcement" && (
        <div className="flex shrink-0 items-center justify-center gap-2 border-b border-sky-200 bg-sky-50 px-4 py-2 text-xs font-bold text-sky-700 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300">
          <Megaphone className="h-3.5 w-3.5" />
          {t("community.announcementBanner")}
        </div>
      )}

      {/* Username + private messaging info banner */}
      {!infoDismissed && (
        <div className="flex shrink-0 items-start gap-2 border-b border-sky-100 bg-sky-50/70 px-4 py-2.5 dark:border-white/10 dark:bg-sky-500/[0.07]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-500" />
          <p className="min-w-0 flex-1 text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
            <span className="font-bold text-sky-700 dark:text-sky-300">{t("community.whyUsernameTitle")} </span>
            {t("community.whyUsernameDesc")}{" "}
            <span className="font-bold text-slate-700 dark:text-slate-200">{t("community.privateSoonTitle")} </span>
            {t("community.privateSoonDesc")}
          </p>
          <button
            type="button"
            onClick={() => setInfoDismissed(true)}
            className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-sky-100 hover:text-slate-600 dark:hover:bg-white/10"
            aria-label={t("common.close")}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Messages */}
      <div
        ref={messagesScrollRef}
        onScroll={handleScroll}
        className="flex-1 space-y-3 overflow-y-auto px-3 py-4 sm:px-5"
        style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(56,189,248,0.08) 1px, transparent 0)", backgroundSize: "22px 22px" }}
      >
        {loadingOlder && (
          <div className="flex justify-center py-2">
            <Loader2 className="h-5 w-5 animate-spin text-sky-400" />
          </div>
        )}
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-3xl bg-sky-100 text-sky-500 dark:bg-sky-500/15 dark:text-sky-300">
              <Send className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-600 dark:text-slate-300">{t("community.empty")}</p>
          </div>
        ) : (
          messages.map((message) => {
            const isOwn = message.sender_id === user?.id;
            const isImage = message.message_type === "image" && isSafeCommunityMediaUrl(message.media_url);
            const isFile = message.message_type === "file" && isSafeCommunityMediaUrl(message.media_url);
            return (
              <div key={message.id} data-community-message={message.id} className={`group flex ${isOwn ? "justify-end" : "justify-start"}`}>
                <div className={`relative max-w-[85%] sm:max-w-[70%] ${isOwn ? "items-end" : "items-start"} flex flex-col`}>
                  {!isOwn && (
                    <div className="mb-1 px-1">
                      <SenderName message={message} language={language} />
                    </div>
                  )}
                  {message.reply_to_id && (
                    <button
                      type="button"
                      onClick={() => scrollToMessage(message.reply_to_id!)}
                      className="mb-1 flex w-full items-center gap-1.5 rounded-xl border-s-2 border-sky-400 bg-sky-50/80 px-2.5 py-1.5 text-start text-[11px] text-slate-600 transition hover:bg-sky-100 dark:border-sky-400/60 dark:bg-sky-500/10 dark:text-slate-300 dark:hover:bg-sky-500/20"
                    >
                      <MessageCircleReply className="h-3 w-3 shrink-0" />
                      <span className="truncate font-semibold" dir="auto">
                        {message.reply_to_sender_username ? `@${message.reply_to_sender_username}: ` : ""}
                        {message.reply_to_content || t("community.file")}
                      </span>
                    </button>
                  )}
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 shadow-sm ${
                      isOwn
                        ? "rounded-br-md bg-gradient-to-br from-sky-500 to-blue-600 text-white"
                        : message.sender_is_admin
                          ? "rounded-bl-md border border-amber-300/50 bg-gradient-to-br from-amber-50 to-amber-100/80 text-slate-800 dark:border-amber-400/30 dark:from-amber-500/15 dark:to-amber-500/5 dark:text-slate-100"
                          : "rounded-bl-md border border-sky-100 bg-white/90 text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100"
                    }`}
                  >
                    {isOwn && (
                      <div className="mb-1">
                        <SenderName message={message} language={language} />
                      </div>
                    )}
                    {isImage && (
                      <a href={message.media_url!} target="_blank" rel="noreferrer" className="mb-1 block overflow-hidden rounded-xl">
                        <img src={message.media_url!} alt={message.file_name || "image"} className="max-h-64 w-full object-cover" loading="lazy" />
                      </a>
                    )}
                    {isFile && (
                      <a
                        href={message.media_url!}
                        target="_blank"
                        rel="noreferrer"
                        className="mb-1 flex items-center gap-2 rounded-xl bg-black/5 px-3 py-2 text-xs font-bold text-sky-700 hover:bg-black/10 dark:bg-white/10 dark:text-sky-200"
                      >
                        <FileText className="h-4 w-4 shrink-0" />
                        <span className="min-w-0 flex-1 truncate">{message.file_name || t("community.file")}</span>
                        {message.file_size ? <span className="shrink-0 opacity-70">{formatCommunityFileSize(message.file_size)}</span> : null}
                        <Download className="h-4 w-4 shrink-0" />
                      </a>
                    )}
                    {message.content && (
                      <p className="whitespace-pre-wrap break-words text-sm leading-relaxed" dir="auto">
                        {message.content}
                      </p>
                    )}
                    <div className={`mt-1 flex items-center gap-1 text-[10px] ${isOwn ? "text-white/80" : "text-slate-400 dark:text-slate-400"}`}>
                      <span>{formatCommunityTime(message.created_at, language)}</span>
                      {isOwn && <MessageStatus status={message.status} />}
                    </div>
                  </div>

                  {/* Reactions */}
                  {(reactionsByMessage[message.id]?.length ?? 0) > 0 && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {reactionsByMessage[message.id].map((r) => {
                        const mine = !!user?.id && r.user_ids.includes(user.id);
                        return (
                          <button
                            key={r.emoji}
                            type="button"
                            onClick={() => handleReactionToggle(message.id, r.emoji)}
                            className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold transition ${
                              mine
                                ? "border-sky-300 bg-sky-100 text-sky-700 dark:border-sky-400/50 dark:bg-sky-500/20 dark:text-sky-200"
                                : "border-slate-200 bg-white/80 text-slate-500 hover:border-sky-300 dark:border-white/10 dark:bg-white/5 dark:text-slate-300"
                            }`}
                          >
                            <span>{r.emoji}</span>
                            <span>{r.count}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Hover actions */}
                  <div className="relative mt-1 flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    {reactionPickerFor === message.id && (
                      <div className="absolute bottom-full start-0 z-20 mb-1 flex gap-1 rounded-2xl border border-sky-100 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-[#131c2e]">
                        {REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            disabled={reactionBusy === message.id}
                            onClick={() => handleReactionToggle(message.id, emoji)}
                            className="flex h-8 w-8 items-center justify-center rounded-xl text-base hover:bg-sky-50 disabled:opacity-50 dark:hover:bg-sky-500/10"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => setReactionPickerFor((v) => (v === message.id ? null : message.id))}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
                      aria-label={t("community.addReaction")}
                    >
                      <span className="text-sm leading-none">☺</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyTo(message)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-sky-50 hover:text-sky-600 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
                      aria-label={t("community.reply")}
                    >
                      <MessageCircleReply className="h-3.5 w-3.5" />
                    </button>
                    {isOwn && (
                      <button
                        type="button"
                        onClick={() => handleModeration(message.id, "delete")}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                        aria-label={t("community.deleteMessage")}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {!isOwn && (
                      <button
                        type="button"
                        onClick={() =>
                          openReport(
                            message.sender_id,
                            message.sender_display_name ||
                              (message.sender_username ? `@${message.sender_username}` : t("community.report")),
                            message.id
                          )
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                        aria-label={t("community.report")}
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>
                    )}
                    {canModerateMessages && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleModeration(message.id, "pin")}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-amber-50 hover:text-amber-600 dark:hover:bg-amber-500/10 dark:hover:text-amber-300"
                          aria-label={message.is_pinned ? t("community.unpin") : t("community.pin")}
                        >
                          {message.is_pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleModeration(message.id, "delete")}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                          aria-label={t("community.deleteMessage")}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      {typingUsers.length > 0 && (
        <div className="flex shrink-0 items-center gap-2 border-t border-sky-100/60 bg-sky-50/50 px-4 py-1.5 text-[11px] font-bold text-sky-600 dark:border-white/10 dark:bg-sky-500/5 dark:text-sky-300">
          <span className="flex gap-0.5">
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400 [animation-delay:0ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400 [animation-delay:150ms]" />
            <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-400 [animation-delay:300ms]" />
          </span>
          {t("community.typingNow").replace("{name}", typingUsers.slice(0, 2).map((u) => u.name).join("، "))}
        </div>
      )}

      {/* Composer */}
      {canSend ? (
        <div className="shrink-0 border-t border-sky-100/80 bg-white/80 p-3 backdrop-blur dark:border-white/10 dark:bg-[#131c2e]/80">
          {composerError && (
            <div className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
              {composerError}
            </div>
          )}
          {replyTo && (
            <div className="mb-2 flex items-center gap-2 rounded-xl border-s-2 border-sky-400 bg-sky-50 px-3 py-2 text-xs dark:border-sky-400/60 dark:bg-sky-500/10">
              <MessageCircleReply className="h-3.5 w-3.5 shrink-0 text-sky-500" />
              <span className="min-w-0 flex-1 truncate font-semibold text-slate-600 dark:text-slate-300" dir="auto">
                {replyTo.reply_to_sender_username || replyTo.sender_username
                  ? `@${replyTo.sender_username ?? replyTo.reply_to_sender_username}: `
                  : ""}
                {replyTo.content || t("community.file")}
              </span>
              <button type="button" onClick={() => setReplyTo(null)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200" aria-label={t("community.cancelReply")}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}
          <div className="flex items-end gap-2">
            <input ref={fileInputRef} type="file" accept={ACCEPTED_FILES} className="hidden" onChange={(e) => handleFileSelected(e.target.files?.[0] ?? null)} />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || sending}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-sky-50 hover:text-sky-600 disabled:opacity-50 dark:text-slate-400 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
              aria-label={t("community.attach")}
              title={`${t("community.photo")} / ${t("community.file")}`}
            >
              {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Paperclip className="h-5 w-5" />}
            </button>
            <div className="relative flex-1">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  emitTyping();
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendText();
                  }
                }}
                maxLength={COMMUNITY_MAX_MESSAGE_LENGTH}
                rows={1}
                placeholder={t("community.placeholder")}
                className="max-h-32 min-h-[44px] w-full resize-none rounded-2xl border border-sky-100 bg-white/90 px-4 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-sky-300 focus:ring-2 focus:ring-sky-200/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400/60 dark:focus:ring-sky-400/20"
              />
              {showMentionDropdown && (mentionSuggestions.length > 0 || isAdminMember) && (
                <div className="absolute bottom-full start-0 z-20 mb-2 w-64 overflow-hidden rounded-2xl border border-sky-100 bg-white shadow-xl dark:border-white/10 dark:bg-[#131c2e]">
                  {isAdminMember && (
                    <button
                      type="button"
                      onClick={() => applyMention(null)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-bold text-amber-600 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
                    >
                      <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-black dark:bg-amber-500/20">@</span>
                      {t("community.mentionAll")}
                    </button>
                  )}
                  {mentionSuggestions.map((m) => (
                    <button
                      key={m.user_id}
                      type="button"
                      onClick={() => applyMention(m.username)}
                      className="flex w-full items-center gap-2 px-3 py-2 text-start text-xs font-semibold text-slate-600 hover:bg-sky-50 dark:text-slate-300 dark:hover:bg-sky-500/10"
                    >
                      <span className="rounded-md bg-sky-100 px-1.5 py-0.5 text-[10px] font-black text-sky-700 dark:bg-sky-500/20 dark:text-sky-200" dir="ltr">
                        @{m.username}
                      </span>
                      <span className="truncate text-slate-400 dark:text-slate-500">{m.display_name ?? ""}</span>
                    </button>
                  ))}
                </div>
              )}
              {emojiOpen && (
                <div className="absolute bottom-full start-0 z-20 mb-2 grid grid-cols-5 gap-1 rounded-2xl border border-sky-100 bg-white p-2 shadow-xl dark:border-white/10 dark:bg-[#131c2e]">
                  {EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setInput((prev) => prev + emoji);
                        inputRef.current?.focus();
                      }}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-lg hover:bg-sky-50 dark:hover:bg-sky-500/10"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEmojiOpen((v) => !v)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-slate-500 transition-colors hover:bg-sky-50 hover:text-sky-600 dark:text-slate-400 dark:hover:bg-sky-500/10 dark:hover:text-sky-300"
              aria-label="emoji"
            >
              <Smile className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => sendText()}
              disabled={!input.trim() || sending || uploading}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={t("community.send")}
            >
              {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className={`h-5 w-5 ${dir === "rtl" ? "-scale-x-100" : ""}`} />}
            </button>
          </div>
        </div>
      ) : (
        <div className="shrink-0 border-t border-sky-100/80 bg-white/60 px-4 py-3 text-center text-xs font-bold text-slate-500 dark:border-white/10 dark:bg-[#131c2e]/60 dark:text-slate-400">
          {blockReason === "banned"
            ? t("community.bannedBanner")
            : blockReason === "muted"
              ? t("community.mutedBanner")
              : t("community.announcementBanner")}
        </div>
      )}

      {/* Members / admin modal */}
      {membersOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={() => setMembersOpen(false)}>
          <div
            className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[28px] border border-sky-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131c2e]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative shrink-0 border-b border-slate-100 px-5 pb-4 pt-5 dark:border-white/10">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-sky-500/[0.07] to-transparent dark:from-sky-400/[0.08]" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30">
                    <Users className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                      {t("community.members")}
                    </h2>
                    <p className="text-[11px] font-bold text-slate-400">
                      {members.length} {language === "ar" ? "عضو" : members.length === 1 ? "member" : "members"}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMembersOpen(false)}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
                  aria-label={t("common.close")}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Search */}
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder={language === "ar" ? "دوّر على عضو بالاسم أو الـ @username" : "Search by name or @username"}
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2.5 ps-9 pe-3 text-sm font-semibold text-slate-700 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-sky-300 focus:bg-white focus:ring-2 focus:ring-sky-200/60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:focus:border-sky-400/50"
                />
              </div>
            </div>

            {/* Announcement toggle (admins) */}
            {isAdminMember && (
              <div className="shrink-0 border-b border-slate-100 px-5 py-3 dark:border-white/10">
                <label className="flex items-center justify-between gap-3 rounded-2xl bg-amber-50/80 px-3.5 py-2.5 text-xs font-bold text-slate-600 dark:bg-amber-500/[0.08] dark:text-slate-300">
                  <span className="flex items-center gap-2">
                    <Megaphone className="h-4 w-4 text-amber-500" />
                    {t("community.announcementMode")}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={!!group.announcement_mode}
                    disabled={announcementSaving}
                    onClick={() => handleAnnouncementToggle(!group.announcement_mode)}
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${group.announcement_mode ? "bg-amber-500" : "bg-slate-300 dark:bg-slate-600"}`}
                  >
                    <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition ${group.announcement_mode ? (dir === "rtl" ? "left-0.5" : "right-0.5") : dir === "rtl" ? "right-0.5" : "left-0.5"}`} />
                  </button>
                </label>
              </div>
            )}

            {/* List */}
            <div className="min-h-0 flex-1 overflow-y-auto p-3">
              {membersLoading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
                </div>
              ) : filteredMembers.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12 text-center">
                  <Users className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm text-slate-400">{memberSearch ? (language === "ar" ? "مفيش نتايج" : "No results") : t("community.noMembers")}</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {filteredMembers.map((member) => {
                    const role: CommunityRole = member.role;
                    const isSelf = member.user_id === user?.id;
                    const isStaff = role === "admin" || role === "owner";
                    const banned = !!member.banned_at && (!member.banned_until || new Date(member.banned_until) > new Date());
                    const muted = !!member.muted_until && new Date(member.muted_until) > new Date();
                    return (
                      <div
                        key={member.user_id}
                        className={`rounded-2xl px-3 py-2.5 transition ${
                          isStaff ? "bg-gradient-to-r from-amber-50/70 to-transparent dark:from-amber-500/[0.06]" : "hover:bg-sky-50/60 dark:hover:bg-white/5"
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={() => {
                              if (isSelf) return;
                              setMembersOpen(false);
                              setDmPeer({
                                userId: member.user_id,
                                name: member.display_name || (member.username ? `@${member.username}` : "Student"),
                                username: member.username,
                                avatarUrl: member.avatar_url,
                              });
                              setDmOpen(true);
                            }}
                            className={`relative shrink-0 rounded-full transition ${isSelf ? "cursor-default" : "cursor-pointer hover:ring-2 hover:ring-sky-300/70 dark:hover:ring-sky-400/40"}`}
                            title={isSelf ? undefined : (language === "ar" ? "محادثة خاصة" : "Private chat")}
                            aria-label={language === "ar" ? "محادثة خاصة" : "Private chat"}
                          >
                            <div
                              className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full text-sm font-black ${
                                isStaff
                                  ? "bg-gradient-to-br from-amber-400 to-orange-500 text-white ring-2 ring-amber-300/60 dark:ring-amber-400/30"
                                  : "bg-gradient-to-br from-sky-400 to-blue-600 text-white ring-2 ring-sky-200/70 dark:ring-sky-400/20"
                              }`}
                            >
                              {member.avatar_url ? (
                                <img src={member.avatar_url} alt="" className="h-full w-full object-cover" />
                              ) : (
                                (member.username || member.display_name || "?").slice(0, 1).toUpperCase()
                              )}
                            </div>
                            {isStaff && (
                              <span className="absolute -bottom-0.5 -end-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 text-white ring-2 ring-white dark:ring-[#131c2e]">
                                <Shield className="h-2.5 w-2.5" />
                              </span>
                            )}
                          </button>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 truncate text-sm font-bold text-slate-800 dark:text-slate-100" dir="auto">
                              <span className="truncate">{member.display_name || member.username || "Student"}</span>
                              {isStaff && (
                                <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-px text-[9px] font-black uppercase tracking-wide text-amber-600 dark:text-amber-300">
                                  {role === "owner" ? "Owner" : "Admin"}
                                </span>
                              )}
                              {member.is_moderator && (
                                <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-px text-[9px] font-black uppercase tracking-wide text-emerald-600 dark:text-emerald-300">
                                  {language === "ar" ? "مشرف طلابي" : "Student Mod"}
                                </span>
                              )}
                              {isSelf && (
                                <span className="shrink-0 rounded-full bg-sky-500/15 px-1.5 py-px text-[9px] font-black text-sky-600 dark:text-sky-300">
                                  {language === "ar" ? "أنت" : "you"}
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold">
                              {member.username ? (
                                <span className="text-sky-500" dir="ltr">@{member.username}</span>
                              ) : (
                                <span className="text-slate-400">{language === "ar" ? "بدون اسم مستخدم" : "no handle"}</span>
                              )}
                              {banned && <span className="text-red-500">· {t("community.ban")}</span>}
                              {!banned && muted && <span className="text-amber-500">· {t("community.mute24h")}</span>}
                            </p>
                          </div>
                        </div>
                        {memberActionButtons(member)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Report modal */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm" onClick={closeReport}>
          <div
            className="w-full max-w-md overflow-hidden rounded-[28px] border border-sky-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131c2e]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="relative border-b border-slate-100 px-5 pb-4 pt-5 dark:border-white/10">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-red-500/[0.06] to-transparent" />
              <div className="relative flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-red-500 to-rose-600 text-white shadow-lg shadow-red-500/30">
                    <Flag className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t("community.reportTitle")}</h2>
                    <p className="text-[11px] font-semibold text-slate-400">{t("community.reportAgainst")} <span className="text-slate-600 dark:text-slate-200">{reportTarget.name}</span></p>
                  </div>
                </div>
                <button type="button" onClick={closeReport} className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200" aria-label={t("common.close")}>
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {reportSent ? (
              <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15">
                  <Check className="h-7 w-7 text-emerald-500" />
                </div>
                <p className="text-sm font-bold text-slate-700 dark:text-slate-200">{t("community.reportSent")}</p>
              </div>
            ) : (
              <div className="space-y-4 p-5">
                {/* Reason chips */}
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {t("community.reportReason")}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ["spam", t("community.reasonSpam")],
                        ["harassment", t("community.reasonHarassment")],
                        ["impersonation", t("community.reasonImpersonation")],
                        ["inappropriate", t("community.reasonInappropriate")],
                        ["other", t("community.reasonOther")],
                      ] as const
                    ).map(([value, label]) => {
                      const selected = reportReason === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setReportReason(value)}
                          className={`rounded-xl border px-3 py-2 text-start text-xs font-bold transition ${
                            selected
                              ? "border-red-400 bg-red-500/10 text-red-600 dark:border-red-400/50 dark:bg-red-500/15 dark:text-red-300"
                              : "border-slate-200 bg-slate-50 text-slate-500 hover:border-red-200 hover:text-red-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-400 dark:hover:border-red-400/30"
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <label className="mb-2 block text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {t("community.reportDetails")}
                  </label>
                  <textarea
                    value={reportDetails}
                    onChange={(e) => setReportDetails(e.target.value)}
                    maxLength={2000}
                    rows={4}
                    placeholder={t("community.reportDetailsPlaceholder")}
                    className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-red-300 focus:bg-white focus:ring-2 focus:ring-red-200/60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:focus:border-red-400/50"
                  />
                </div>
                <button
                  type="button"
                  onClick={submitReport}
                  disabled={reportBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-red-500 to-rose-600 px-4 py-3 text-sm font-extrabold text-white shadow-lg shadow-red-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {reportBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Flag className="h-4 w-4" />}
                  {t("community.reportSubmit")}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Private DM panel */}
      <DmPanel
        open={dmOpen}
        peer={dmPeer}
        onClose={() => {
          setDmOpen(false);
          setDmPeer(null);
        }}
      />
    </div>
  );
}
