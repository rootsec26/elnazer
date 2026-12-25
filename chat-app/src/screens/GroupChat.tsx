import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowRight,
  BadgeCheck,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Download,
  FileText,
  Flag,
  Loader2,
  Megaphone,
  MessageCircle,
  MessageCircleReply,
  MoreVertical,
  Paperclip,
  Pin,
  PinOff,
  Search,
  Send,
  Smile,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { useLang, type TFunc } from "../lang";
import {
  COMMUNITY_MAX_MESSAGE_LENGTH,
  COMMUNITY_PAGE_SIZE,
  CommunityApiError,
  communityGroupDescription,
  communityGroupName,
  deleteCommunityMessage,
  ensureCommunityMembership,
  formatCommunityFileSize,
  formatCommunityTime,
  getCommunityGroups,
  getCommunityMembers,
  getCommunityMessages,
  getCommunityMessagesByIds,
  getCommunityReactions,
  isSafeCommunityMediaUrl,
  markCommunityMessagesRead,
  moderateCommunityMember,
  removeCommunityMember,
  requestCommunityMembership,
  sendCommunityMessage,
  setCommunityAnnouncementMode,
  submitCommunityReport,
  supabase,
  toggleCommunityMessagePin,
  toggleCommunityReaction,
  uploadCommunityFile,
  useAcademicSystems,
  type CommunityGroupEntry,
  type CommunityGroupInfo,
  type CommunityMemberRow,
  type CommunityMembership,
  type CommunityMessage,
  type CommunityModerationAction,
  type CommunityPinnedMessage,
  type CommunityReactionSummary,
} from "../shared";
import type { DmPeer } from "./DmChat";
import { Avatar } from "./ChatsHome";
import ProfileCardModal from "../components/ProfileCard";

const REACTION_EMOJIS = ["👍", "❤️", "✅", "💡"];
const EMOJIS = ["😀", "😂", "😍", "🔥", "👍", "🙏", "💪", "📚", "✍️", "🎯", "❤️", "😅", "🤔", "👏", "🎉"];
const ACCEPTED_FILES = "image/png,image/jpeg,image/webp,image/gif,application/pdf";

interface Props {
  entry: CommunityGroupEntry;
  user: User;
  onBack: () => void;
  onOpenDm?: (peer: DmPeer) => void;
}

type SheetState =
  | { kind: "none" }
  | { kind: "actions"; message: CommunityMessage }
  | { kind: "members" }
  | { kind: "menu" }
  | { kind: "report"; userId: string; name: string; messageId?: string | null };

export default function GroupChat({ entry, user, onBack, onOpenDm }: Props) {
  const { lang, t } = useLang();
  const { levelOptions } = useAcademicSystems();
  const ar = lang === "ar";

  const [entryState, setEntryState] = useState<CommunityGroupEntry>(entry);
  const [membership, setMembership] = useState<CommunityMembership | null>(null);
  const [pinned, setPinned] = useState<CommunityPinnedMessage | null>(null);
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [replyTo, setReplyTo] = useState<CommunityMessage | null>(null);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [reactionsByMessage, setReactionsByMessage] = useState<Record<string, CommunityReactionSummary[]>>({});
  const [reactionPickerFor, setReactionPickerFor] = useState<string | null>(null);
  const [reactionBusy, setReactionBusy] = useState(false);
  const [typingUsers, setTypingUsers] = useState<{ id: string; name: string }[]>([]);
  const [mentionMembers, setMentionMembers] = useState<CommunityMemberRow[] | null>(null);
  const [mentionDismissed, setMentionDismissed] = useState(false);
  const [sheet, setSheet] = useState<SheetState>({ kind: "none" });
  const [members, setMembers] = useState<CommunityMemberRow[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);
  const [memberSearch, setMemberSearch] = useState("");
  const [announcementSaving, setAnnouncementSaving] = useState(false);
  const [moderationBusy, setModerationBusy] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState("spam");
  const [reportDetails, setReportDetails] = useState("");
  const [reportBusy, setReportBusy] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [profileUser, setProfileUser] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const markReadTimer = useRef<number | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const typingTimers = useRef<Map<string, number>>(new Map());
  const lastTypingSentAt = useRef(0);
  const prevCountRef = useRef(0);

  const canChat = entryState.status === "member" || entryState.status === "banned";

  const [groupInfo, setGroupInfo] = useState<CommunityGroupInfo | null>(null);

  const isAdminMember = !!membership?.is_admin;
  const canModerateMessages = isAdminMember || !!membership?.can_moderate_messages;
  const canSend = !!membership?.can_send;
  const gid = groupInfo?.id ?? null;

  const levelLabel = useCallback(
    (key?: string | null) => {
      if (!key) return "";
      const opt = levelOptions.find((o) => o.value === key);
      return opt ? (lang === "ar" ? opt.ar : opt.en) : key;
    },
    [levelOptions, lang]
  );

  const groupName = useMemo(() => {
    if (entryState.group.kind === "batch" && entryState.group.batch_key) {
      return t("batchGroup", { level: levelLabel(entryState.group.batch_key) });
    }
    if (entryState.group.kind === "staff") return t("staffRoom");
    return communityGroupName(groupInfo ?? entryState.group, lang);
  }, [entryState, groupInfo, levelLabel, lang, t]);

  const groupDesc = useMemo(() => {
    const g = groupInfo ?? entryState.group;
    if (entryState.group.kind === "batch" && entryState.group.batch_key) {
      return levelLabel(entryState.group.batch_key);
    }
    return communityGroupDescription(g, lang) || "";
  }, [entryState, groupInfo, levelLabel, lang]);

  const refreshState = useCallback(async () => {
    const state = await ensureCommunityMembership(entryState.group.slug);
    setGroupInfo(state.group);
    setMembership(state.membership);
    setPinned(state.pinned_message);
    return state;
  }, [entryState.group.slug]);

  const scheduleMarkRead = useCallback(() => {
    if (!gid) return;
    if (markReadTimer.current) window.clearTimeout(markReadTimer.current);
    markReadTimer.current = window.setTimeout(() => {
      markCommunityMessagesRead(gid).catch(() => {});
    }, 600);
  }, [gid]);

  const scrollToBottom = useCallback((smooth = true) => {
    endRef.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "end" });
  }, []);

  // Initial load + reload on slug change
  useEffect(() => {
    if (!canChat) {
      setGroupInfo(null);
      setMembership(null);
      setPinned(null);
      setMessages([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        setError(false);
        setMessages([]);
        setPinned(null);
        setReplyTo(null);
        const state = await ensureCommunityMembership(entryState.group.slug);
        if (cancelled) return;
        setGroupInfo(state.group);
        setMembership(state.membership);
        setPinned(state.pinned_message);
        const rows = await getCommunityMessages(state.group.id);
        if (cancelled) return;
        setMessages(rows);
        setHasMore(rows.length >= COMMUNITY_PAGE_SIZE);
        scheduleMarkRead();
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryState.group.slug, canChat]);

  // Realtime channel: messages, reactions, typing broadcast, group updates
  const fetchDecrypted = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    try {
      const fetched = await getCommunityMessagesByIds(ids);
      if (fetched.length === 0) return;
      setMessages((prev) => {
        const merged = [...prev];
        for (const m of fetched) {
          const idx = merged.findIndex((x) => x.id === m.id);
          if (idx === -1) merged.push(m);
          else merged[idx] = m;
        }
        merged.sort((a, b) => a.created_at.localeCompare(b.created_at));
        return merged;
      });
    } catch { /* best-effort */ }
  }, []);

  useEffect(() => {
    if (!gid) return;
    const channel = supabase
      .channel(`community-${gid}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_messages", filter: `group_id=eq.${gid}` },
        (payload) => {
          const next = payload.new as CommunityMessage | undefined;
          const old = payload.old as { id?: string } | undefined;
          if (payload.eventType === "DELETE") {
            if (old?.id) setMessages((prev) => prev.filter((m) => m.id !== old.id));
            return;
          }
          if (!next?.id) return;
          if (payload.eventType === "UPDATE") {
            if (next.is_deleted) setMessages((prev) => prev.filter((m) => m.id !== next.id));
            else
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === next.id
                    ? { ...m, is_pinned: next.is_pinned, status: next.status, updated_at: next.updated_at }
                    : m
                )
              );
            return;
          }
          fetchDecrypted([next.id]);
          if (next.sender_id !== user.id) scheduleMarkRead();
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "community_groups", filter: `id=eq.${gid}` },
        () => {
          refreshState().catch(() => {});
        }
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "community_message_reactions", filter: `group_id=eq.${gid}` },
        (payload) => {
          const row = (payload.new ?? payload.old) as
            | { message_id?: string; emoji?: string; user_id?: string }
            | undefined;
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
            if (idx === -1) list.push({ emoji: row.emoji!, count: 1, user_ids: [row.user_id!] });
            else {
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
        if (!p?.user_id || p.user_id === user.id) return;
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
  }, [gid, fetchDecrypted, refreshState, scheduleMarkRead, user.id]);

  useEffect(() => {
    if (!gid) {
      setReactionsByMessage({});
      return;
    }
    let cancelled = false;
    getCommunityReactions(gid).then((map) => {
      if (!cancelled) setReactionsByMessage(map);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [gid]);

  useEffect(() => {
    if (!pinned) return;
    const updated = messages.find((m) => m.id === pinned.id);
    if (!updated || updated.is_deleted || !updated.is_pinned) setPinned(null);
  }, [messages, pinned]);

  // auto-scroll on new messages only when near bottom
  useEffect(() => {
    const prev = prevCountRef.current;
    prevCountRef.current = messages.length;
    if (messages.length === 0 || messages.length === prev) return;
    const el = scrollRef.current;
    const nearBottom = !!el && el.scrollHeight - el.scrollTop - el.clientHeight < 320;
    if (prev === 0 || nearBottom) scrollToBottom(true);
  }, [messages.length, scrollToBottom]);

  // Mentions
  const extractMentions = useCallback(
    (text: string) => {
      const usernames = new Set<string>();
      const re = /@([A-Za-z0-9_]{2,32})/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(text)) !== null) usernames.add(m[1]);
      return { mentionUsernames: [...usernames], mentionAll: isAdminMember && /@الكل/.test(text) };
    },
    [isAdminMember]
  );

  const mentionQuery = useMemo(() => {
    const m = /@([A-Za-z0-9_]*)$/.exec(input);
    return m ? m[1].toLowerCase() : null;
  }, [input]);
  const mentionAllQuery = useMemo(() => /@ا?$/.test(input), [input]);
  const mentionSuggestions = useMemo(() => {
    if (mentionQuery === null && !mentionAllQuery) return [] as CommunityMemberRow[];
    const list = mentionMembers ?? [];
    const filtered = mentionQuery
      ? list.filter((m) => (m.username ?? "").toLowerCase().startsWith(mentionQuery))
      : list.slice(0, 8);
    return filtered.slice(0, 8);
  }, [mentionQuery, mentionAllQuery, mentionMembers]);
  const showMentionDropdown =
    canSend && !mentionDismissed && (mentionQuery !== null || (isAdminMember && mentionAllQuery));

  const ensureMentionMembers = useCallback(() => {
    if (mentionMembers !== null || !gid) return;
    getCommunityMembers(gid)
      .then((res) => setMentionMembers(res.members.filter((m) => m.username)))
      .catch(() => setMentionMembers([]));
  }, [gid, mentionMembers]);

  useEffect(() => {
    if (showMentionDropdown) ensureMentionMembers();
  }, [showMentionDropdown, ensureMentionMembers]);

  const applyMention = useCallback((username: string | null) => {
    if (username === null) setInput((prev) => prev.replace(/@[^\s]*$/, "@الكل "));
    else setInput((prev) => prev.replace(/@([A-Za-z0-9_]*)$/, `@${username} `));
    setMentionDismissed(true);
    window.setTimeout(() => setMentionDismissed(false), 400);
    inputRef.current?.focus();
  }, []);

  const emitTyping = useCallback(() => {
    const now = Date.now();
    if (now - lastTypingSentAt.current < 2000) return;
    lastTypingSentAt.current = now;
    const name =
      user.user_metadata?.display_name ||
      user.user_metadata?.name ||
      user.user_metadata?.username ||
      user.email?.split("@")[0] ||
      "member";
    channelRef.current?.send({ type: "broadcast", event: "typing", payload: { user_id: user.id, name } }).catch(() => {});
  }, [user]);

  const loadOlder = useCallback(async () => {
    if (!gid || loadingOlder || !hasMore || messages.length === 0) return;
    const oldest = messages[0];
    const el = scrollRef.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const prevTop = el?.scrollTop ?? 0;
    setLoadingOlder(true);
    try {
      const rows = await getCommunityMessages(gid, oldest.created_at);
      if (rows.length === 0) setHasMore(false);
      else {
        setMessages((prev) => {
          const seen = new Set(prev.map((m) => m.id));
          return [...rows.filter((m) => !seen.has(m.id)), ...prev];
        });
        setHasMore(rows.length >= COMMUNITY_PAGE_SIZE);
        requestAnimationFrame(() => {
          if (el) el.scrollTop = prevTop + (el.scrollHeight - prevHeight);
        });
      }
    } catch { /* best-effort */ } finally {
      setLoadingOlder(false);
    }
  }, [gid, hasMore, loadingOlder, messages]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (el && el.scrollTop < 80 && hasMore && !loadingOlder) loadOlder();
  }, [hasMore, loadOlder, loadingOlder]);

  const sendText = useCallback(
    async (override?: string) => {
      const text = (override ?? input).trim();
      if (!gid || !canSend || sending || uploading || !text) return;
      setSending(true);
      setComposerError(null);
      try {
        const { mentionUsernames, mentionAll } = extractMentions(text);
        const message = await sendCommunityMessage({
          groupId: gid,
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
        if (code === "banned") { refreshState().catch(() => {}); setComposerError(t("bannedBanner")); }
        else if (code === "muted") { refreshState().catch(() => {}); setComposerError(t("mutedBanner")); }
        else if (code === "announcement_mode") setComposerError(t("announcementBanner"));
        else setComposerError(t("msgFailed"));
      } finally {
        setSending(false);
      }
    },
    [canSend, gid, input, replyTo, sending, uploading, scrollToBottom, refreshState, extractMentions, t]
  );

  const handleFile = useCallback(
    async (file: File | null) => {
      if (!file || !gid || !canSend || !user.id) return;
      setUploading(true);
      setComposerError(null);
      try {
        const uploaded = await uploadCommunityFile(file, user.id);
        const messageType = file.type.startsWith("image/") ? "image" : "file";
        const message = await sendCommunityMessage({
          groupId: gid,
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
        setComposerError(t("uploadFailed"));
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [canSend, gid, input, replyTo, scrollToBottom, user.id, extractMentions, t]
  );

  const handleJoin = useCallback(async () => {
    try {
      await requestCommunityMembership(entryState.group.id);
      const list = await getCommunityGroups().catch(() => null);
      if (list) {
        const updated = list.find((e) => e.group.id === entryState.group.id);
        if (updated) setEntryState(updated);
      }
      await refreshState().catch(() => {});
    } catch { /* best-effort */ }
  }, [entryState.group.id, refreshState]);

  const handleModeration = useCallback(
    async (messageId: string, kind: "pin" | "delete") => {
      try {
        if (kind === "pin") {
          const res = await toggleCommunityMessagePin(messageId);
          const target = messages.find((m) => m.id === messageId);
          if (target) {
            const updated = { ...target, is_pinned: res.pinned };
            setMessages((prev) => prev.map((m) => (m.id === messageId ? updated : m)));
            if (res.pinned)
              setPinned({ id: target.id, content: target.content, sender_username: target.sender_username, sender_display_name: target.sender_display_name, created_at: target.created_at });
            else setPinned(null);
          }
        } else {
          await deleteCommunityMessage(messageId);
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          setPinned((p) => (p?.id === messageId ? null : p));
        }
      } catch { /* best-effort */ }
      setSheet({ kind: "none" });
    },
    [messages]
  );

  const scrollToMessage = useCallback((id: string) => {
    setFlashId(id);
    window.setTimeout(() => setFlashId((f) => (f === id ? null : f)), 1600);
    requestAnimationFrame(() => {
      document.querySelector(`[data-msg="${id}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }, []);

  const handleReaction = useCallback(
    async (messageId: string, emoji: string) => {
      if (reactionBusy) return;
      setReactionBusy(true);
      setReactionPickerFor(null);
      try {
        const res = await toggleCommunityReaction(messageId, emoji);
        setReactionsByMessage((prev) => ({ ...prev, [messageId]: res.reactions }));
      } catch { /* best-effort */ } finally {
        setReactionBusy(false);
      }
    },
    [reactionBusy]
  );

  const openMembers = useCallback(async () => {
    if (!gid) return;
    setSheet({ kind: "members" });
    setMembersLoading(true);
    try {
      const res = await getCommunityMembers(gid);
      setMembers(res.members);
    } catch {
      setMembers([]);
    } finally {
      setMembersLoading(false);
    }
  }, [gid]);

  const handleAnnouncement = useCallback(async (enabled: boolean) => {
    if (!gid || announcementSaving) return;
    setAnnouncementSaving(true);
    try {
      await setCommunityAnnouncementMode(gid, enabled);
      setGroupInfo((g) => (g ? { ...g, announcement_mode: enabled } : g));
      setMembership((m) =>
        m
          ? {
              ...m,
              can_send: enabled ? false : m.send_block_reason === "announcement" ? true : m.can_send,
              send_block_reason: enabled ? "announcement" : m.send_block_reason === "announcement" ? "none" : m.send_block_reason,
            }
          : m
      );
    } catch { /* best-effort */ } finally {
      setAnnouncementSaving(false);
    }
  }, [gid, announcementSaving]);

  const handleMemberAction = useCallback(
    async (member: CommunityMemberRow, action: CommunityModerationAction, hours?: number) => {
      if (!gid || moderationBusy) return;
      setModerationBusy(`${member.user_id}:${action}`);
      try {
        await moderateCommunityMember(gid, member.user_id, action, null, hours ?? null);
        const res = await getCommunityMembers(gid);
        setMembers(res.members);
      } catch { /* best-effort */ } finally {
        setModerationBusy(null);
      }
    },
    [gid, moderationBusy]
  );

  const handleRemoveMember = useCallback(
    async (member: CommunityMemberRow) => {
      if (!gid || moderationBusy) return;
      setModerationBusy(member.user_id);
      try {
        await removeCommunityMember(gid, member.user_id);
        const res = await getCommunityMembers(gid);
        setMembers(res.members);
      } catch { /* best-effort */ } finally {
        setModerationBusy(null);
      }
    },
    [gid, moderationBusy]
  );

  const submitReport = useCallback(async () => {
    if (!gid || sheet.kind !== "report" || reportBusy) return;
    setReportBusy(true);
    try {
      await submitCommunityReport({
        groupId: gid,
        reportedUserId: sheet.userId,
        reason: reportReason,
        details: reportDetails.trim() || null,
        messageId: sheet.messageId ?? null,
      });
      setReportSent(true);
      window.setTimeout(() => setSheet({ kind: "none" }), 1200);
    } catch (e) {
      if (e instanceof CommunityApiError && e.code === "already_reported") {
        setReportSent(true);
        window.setTimeout(() => setSheet({ kind: "none" }), 1200);
      }
    } finally {
      setReportBusy(false);
    }
  }, [gid, sheet, reportBusy, reportReason, reportDetails]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) => (m.display_name || "").toLowerCase().includes(q) || (m.username || "").toLowerCase().includes(q)
    );
  }, [members, memberSearch]);

  const typingLabel = useMemo(() => {
    if (typingUsers.length === 0) return null;
    if (typingUsers.length === 1) return `${typingUsers[0].name} ${t("typing")}`;
    return t("severalTyping");
  }, [typingUsers, t]);

  const blockReason = membership?.send_block_reason;

  /* ---------------- Join / gate states ---------------- */
  if (!canChat) {
    return (
      <div className="screen">
        <ChatHeader
          title={groupName}
          subtitle={groupDesc}
          onBack={onBack}
          badge={entryState.group.kind === "staff" ? t("staffBadge") : null}
        />
        <div className="gate-wrap">
          <div className="gate-card">
            <div className="gate-avatar avatar" style={{ width: 84, height: 84, fontSize: 34, borderRadius: 24 }}>
              {entryState.group.avatar_url ? <img src={entryState.group.avatar_url} alt="" /> : groupName.slice(0, 1)}
            </div>
            <div className="gate-title">
              {groupName}
              {entryState.group.is_verified && <BadgeCheck size={18} style={{ color: "#7dd3fc" }} />}
            </div>
            <p className="gate-desc">
              {groupDesc}
              {" · "}
              {entryState.group.member_count} {t("membersCount")}
            </p>
            {entryState.status === "pending" && (
              <div className="badge badge-amber" style={{ fontSize: 13, padding: "8px 16px" }}>
                <Clock size={13} /> {t("joinSent")}
              </div>
            )}
            {entryState.status === "rejected" && (
              <div className="badge badge-gray" style={{ fontSize: 13, padding: "8px 16px" }}>{t("rejectedGroup")}</div>
            )}
            {entryState.status === "banned" && (
              <div className="badge badge-gray" style={{ fontSize: 13, padding: "8px 16px" }}>{t("bannedGroup")}</div>
            )}
            {(entryState.status === "none" || entryState.status === "rejected") && (
              <button className="btn btn-primary" style={{ width: "100%" }} onClick={handleJoin}>
                {t("joinGroup")}
              </button>
            )}
            {entryState.status === "pending" && (
              <button className="btn btn-ghost" style={{ width: "100%", marginTop: 10 }} onClick={async () => {
                const list = await getCommunityGroups().catch(() => null);
                if (list) {
                  const updated = list.find((e) => e.group.id === entryState.group.id);
                  if (updated) setEntryState(updated);
                }
              }}>
                {t("retry")}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- Chat ---------------- */
  return (
    <div className="screen">
      <ChatHeader
        title={groupName}
        subtitle={groupDesc}
        typing={typingLabel}
        onBack={onBack}
        badge={entryState.group.kind === "staff" ? t("staffBadge") : null}
        verified={entryState.group.is_verified}
        onMenu={() => setSheet({ kind: "menu" })}
        onMembers={openMembers}
      />

      {pinned && (
        <button className="pin-banner" onClick={() => scrollToMessage(pinned.id)}>
          <Pin size={14} style={{ color: "#c4b5fd", flexShrink: 0 }} />
          <span className="pin-txt">
            <b>{t("pinnedLabel")}</b> — {pinned.content || pinned.sender_display_name || pinned.sender_username || ""}
          </span>
          <ChevronDown size={14} className="muted" style={{ transform: "rotate(-90deg)" }} />
        </button>
      )}

      <div className="msg-scroll" ref={scrollRef} onScroll={handleScroll}>
        {loading ? (
          <div className="centered" style={{ minHeight: 200 }}>
            <div className="spinner" />
          </div>
        ) : error ? (
          <div className="empty-state">
            <p>{t("loadFailed")}</p>
            <button className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>{t("retry")}</button>
          </div>
        ) : messages.length === 0 ? (
          <div className="empty-state">{t("noConversations")}</div>
        ) : (
          <>
            {loadingOlder && (
              <div className="centered" style={{ minHeight: 40 }}>
                <div className="spinner" style={{ width: 22, height: 22, borderWidth: 2 }} />
              </div>
            )}
            {!hasMore && messages.length > 0 && (
              <div className="day-sep">{t("pullToLoad")}</div>
            )}
            {messages.map((m, i) => {
              const prev = messages[i - 1];
              const showDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
              const isOwn = m.sender_id === user.id;
              const reactions = reactionsByMessage[m.id] ?? [];
              return (
                <div key={m.id}>
                  {showDay && (
                    <div className="day-sep">
                      {new Date(m.created_at).toDateString() === new Date().toDateString()
                        ? t("today")
                        : new Date(m.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short" })}
                    </div>
                  )}
                  <div className={`msg ${isOwn ? "own" : "other"} ${flashId === m.id ? "flash" : ""}`} data-msg={m.id}>
                    <div className="bubble-wrap">
                      {!isOwn && (
                        <button
                          className="sender-line"
                          style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "start", width: "100%" }}
                          onClick={() => setProfileUser(m.sender_id)}
                        >
                          <span className={`sender-name ${m.sender_is_admin ? "admin" : ""}`}>
                            {m.sender_display_name || (m.sender_username ? `@${m.sender_username}` : ar ? "طالب" : "Student")}
                          </span>
                          {m.sender_is_admin && <BadgeCheck size={12} style={{ color: "#fcd34d" }} />}
                          {m.sender_is_moderator && <span className="mini-badge badge-green">{t("studentMod")}</span>}
                        </button>
                      )}
                      {isOwn && m.is_pinned && (
                        <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 2 }}>
                          <Pin size={11} style={{ color: "rgba(255,255,255,0.8)" }} />
                        </div>
                      )}
                      <div className="bubble">
                        {(m.reply_to_id || m.reply_to_content) && (
                          <div className="reply-quote" onClick={() => m.reply_to_id && scrollToMessage(m.reply_to_id)}>
                            <div className="rq-name">
                              {m.reply_to_sender_username ? `@${m.reply_to_sender_username}` : ar ? "رسالة" : "Message"}
                            </div>
                            <div>{m.reply_to_content || "…"}</div>
                          </div>
                        )}
                        {m.message_type === "image" && isSafeCommunityMediaUrl(m.media_url) && (
                          <a href={m.media_url} target="_blank" rel="noreferrer">
                            <img src={m.media_url} alt={m.file_name || ""} className="msg-img" loading="lazy" />
                          </a>
                        )}
                        {m.message_type === "file" && isSafeCommunityMediaUrl(m.media_url) && (
                          <a href={m.media_url} target="_blank" rel="noreferrer" className="msg-file">
                            {m.mime_type === "application/pdf" ? <FileText size={16} /> : <Download size={16} />}
                            <span style={{ maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                              {m.file_name || "file"}
                            </span>
                            <span style={{ opacity: 0.7, fontSize: 11 }}>{formatCommunityFileSize(m.file_size)}</span>
                          </a>
                        )}
                        {m.content && <div>{m.content}</div>}
                      </div>
                      <div className="msg-meta">
                        <span>{formatCommunityTime(m.created_at, lang)}</span>
                        {isOwn && (m.status === "read" ? <CheckCheck size={13} style={{ color: "#7dd3fc" }} /> : m.status === "delivered" ? <CheckCheck size={13} /> : <Check size={13} />)}
                      </div>
                      <div className="msg-actions">
                        <button className="msg-action" title={t("reply")} onClick={() => { setReplyTo(m); inputRef.current?.focus(); }}>
                          <MessageCircleReply size={15} />
                        </button>
                        <button className="msg-action" title={t("react")} onClick={() => setReactionPickerFor(reactionPickerFor === m.id ? null : m.id)}>
                          <Smile size={15} />
                        </button>
                        <button className="msg-action" title="⋯" onClick={() => setSheet({ kind: "actions", message: m })}>
                          <MoreVertical size={15} />
                        </button>
                      </div>
                      {reactions.length > 0 && (
                        <div className="reactions-row">
                          {reactions.map((r) => (
                            <button
                              key={r.emoji}
                              className={`reaction-chip ${r.user_ids.includes(user.id) ? "mine" : ""}`}
                              onClick={() => handleReaction(m.id, r.emoji)}
                            >
                              {r.emoji} {r.count > 1 ? r.count : ""}
                            </button>
                          ))}
                        </div>
                      )}
                      {reactionPickerFor === m.id && (
                        <div className="reaction-picker" style={{ position: "relative", marginTop: 4 }}>
                          {REACTION_EMOJIS.map((e) => (
                            <button key={e} onClick={() => handleReaction(m.id, e)}>{e}</button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Composer */}
      <div className="composer-zone">
        {showMentionDropdown && (
          <div className="mention-drop">
            {isAdminMember && mentionAllQuery && (
              <button className="mention-item" onClick={() => applyMention(null)}>
                <span className="badge badge-purple">{t("mentionAll")}</span>
                <span>{ar ? "ذكر الجميع" : "Mention everyone"}</span>
              </button>
            )}
            {mentionSuggestions.map((m) => (
              <button key={m.user_id} className="mention-item" onClick={() => applyMention(m.username)}>
                <Avatar name={m.display_name || m.username || "?"} url={m.avatar_url} size={30} />
                <span>
                  {m.display_name || "—"}
                  {m.username && <span className="muted" style={{ fontSize: 11 }} dir="ltr"> @{m.username}</span>}
                </span>
              </button>
            ))}
          </div>
        )}
        {replyTo && (
          <div className="reply-bar">
            <MessageCircleReply size={15} style={{ color: "var(--accent)", flexShrink: 0 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="rb-name">{replyTo.sender_display_name || replyTo.sender_username || ""}</div>
              <div className="rb-txt">{replyTo.content || replyTo.file_name || ""}</div>
            </div>
            <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setReplyTo(null)}>
              <X size={15} />
            </button>
          </div>
        )}
        {composerError && <div className="empty-state" style={{ color: "var(--danger)", padding: "6px 0", fontSize: 12 }}>{composerError}</div>}
        {blockReason === "announcement" && !isAdminMember && (
          <div className="empty-state" style={{ color: "var(--amber)", padding: "6px 0", fontSize: 12 }}>{t("announcementBanner")}</div>
        )}
        <div className="composer">
          <input ref={fileRef} type="file" accept={ACCEPTED_FILES} hidden onChange={(e) => handleFile(e.target.files?.[0] ?? null)} />
          {canSend ? (
            <>
              <button className="icon-btn" onClick={() => setEmojiOpen((v) => !v)} title={t("emoji")}>
                <Smile size={20} />
              </button>
              <button className="icon-btn" onClick={() => fileRef.current?.click()} disabled={uploading} title={t("attach")}>
                {uploading ? <Loader2 size={18} className="spin" /> : <Paperclip size={19} />}
              </button>
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                maxLength={COMMUNITY_MAX_MESSAGE_LENGTH}
                placeholder={t("typeMessage")}
                onChange={(e) => {
                  setInput(e.target.value);
                  emitTyping();
                  // autoresize
                  e.target.style.height = "auto";
                  e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendText();
                  }
                }}
              />
              <button className="send-btn" onClick={() => sendText()} disabled={sending || uploading || !input.trim()}>
                {sending ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
              </button>
            </>
          ) : (
            <div className="empty-state" style={{ flex: 1, padding: "10px 0", fontSize: 13 }}>
              {blockReason === "banned" ? t("bannedBanner") : blockReason === "muted" ? t("mutedBanner") : t("announcementBanner")}
            </div>
          )}
        </div>
        {emojiOpen && (
          <div className="card" style={{ display: "flex", flexWrap: "wrap", gap: 2, padding: 8, marginTop: 8 }}>
            {EMOJIS.map((e) => (
              <button key={e} style={{ fontSize: 20, padding: 6 }} onClick={() => { setInput((p) => p + e); setEmojiOpen(false); inputRef.current?.focus(); }}>
                {e}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Sheets */}
      {sheet.kind === "actions" && (
        <MessageActionsSheet
          message={sheet.message}
          isOwn={sheet.message.sender_id === user.id}
          canModerate={canModerateMessages || sheet.message.sender_id === user.id}
          canPin={canModerateMessages}
          onClose={() => setSheet({ kind: "none" })}
          onReply={() => { setReplyTo(sheet.message); setSheet({ kind: "none" }); inputRef.current?.focus(); }}
          onReact={(emoji) => handleReaction(sheet.message.id, emoji)}
          onPin={() => handleModeration(sheet.message.id, "pin")}
          onDelete={() => handleModeration(sheet.message.id, "delete")}
          onReport={() => setSheet({ kind: "report", userId: sheet.message.sender_id, name: sheet.message.sender_display_name || sheet.message.sender_username || "", messageId: sheet.message.id })}
          onDm={() => {
            if (onOpenDm && sheet.message.sender_id !== user.id) {
              onOpenDm({
                userId: sheet.message.sender_id,
                name: sheet.message.sender_display_name || (sheet.message.sender_username ? `@${sheet.message.sender_username}` : ""),
                username: sheet.message.sender_username,
                avatarUrl: sheet.message.sender_avatar_url,
              });
              setSheet({ kind: "none" });
            }
          }}
        />
      )}

      {sheet.kind === "menu" && (
        <div className="sheet-backdrop" onClick={() => setSheet({ kind: "none" })}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-title">
              {groupName}
              <button className="icon-btn" onClick={() => setSheet({ kind: "none" })}><X size={18} /></button>
            </div>
            <div className="sheet-body">
              <button className="sheet-item" onClick={() => { setSheet({ kind: "none" }); openMembers(); }}>
                <Users size={18} /> {t("members")}
              </button>
              {isAdminMember && (
                <button className="sheet-item" onClick={() => handleAnnouncement(!(groupInfo?.announcement_mode ?? false))}>
                  <Megaphone size={18} /> {t("announcementMode")}
                  <span style={{ marginInlineStart: "auto" }} className={`badge ${groupInfo?.announcement_mode ? "badge-green" : "badge-gray"}`}>
                    {groupInfo?.announcement_mode ? "ON" : "OFF"}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {sheet.kind === "members" && (
        <MembersSheet
          members={filteredMembers}
          loading={membersLoading}
          search={memberSearch}
          onSearch={setMemberSearch}
          isAdmin={isAdminMember}
          currentUserId={user.id}
          moderationBusy={moderationBusy}
          t={t}
          ar={ar}
          onClose={() => setSheet({ kind: "none" })}
          onReport={(m) => setSheet({ kind: "report", userId: m.user_id, name: m.display_name || (m.username ? `@${m.username}` : "") })}
          onDm={(m) => {
            setSheet({ kind: "none" });
            onOpenDm?.({
              userId: m.user_id,
              name: m.display_name || (m.username ? `@${m.username}` : ""),
              username: m.username,
              avatarUrl: m.avatar_url,
            });
          }}
          onAction={handleMemberAction}
          onRemove={handleRemoveMember}
        />
      )}

      {sheet.kind === "report" && (
        <ReportSheet
          reason={reportReason}
          details={reportDetails}
          sent={reportSent}
          busy={reportBusy}
          t={t}
          onReason={setReportReason}
          onDetails={setReportDetails}
          onSubmit={submitReport}
          onClose={() => setSheet({ kind: "none" })}
        />
      )}

      <ProfileCardModal userId={profileUser} onClose={() => setProfileUser(null)} />
    </div>
  );
}

/* ---------------- Header ---------------- */
function ChatHeader({
  title,
  subtitle,
  typing,
  onBack,
  badge,
  verified,
  onMenu,
  onMembers,
}: {
  title: string;
  subtitle?: string;
  typing?: string | null;
  onBack: () => void;
  badge?: string | null;
  verified?: boolean;
  onMenu?: () => void;
  onMembers?: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="chat-header">
      <button className="icon-btn" onClick={onBack} aria-label={t("back")}>
        <ArrowRight size={20} style={{ transform: "scaleX(-1)" }} />
      </button>
      <div className="titles">
        <div className="title">
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
          {verified && <BadgeCheck size={15} style={{ color: "#7dd3fc", flexShrink: 0 }} />}
          {badge && <span className="badge badge-purple" style={{ flexShrink: 0 }}>{badge}</span>}
        </div>
        <div className={`subtitle ${typing ? "typing-line" : ""}`}>{typing || subtitle || ""}</div>
      </div>
      {onMembers && (
        <button className="icon-btn" onClick={onMembers} aria-label={t("members")}>
          <Users size={19} />
        </button>
      )}
      {onMenu && (
        <button className="icon-btn" onClick={onMenu} aria-label="menu">
          <MoreVertical size={19} />
        </button>
      )}
    </div>
  );
}

/* ---------------- Message actions sheet ---------------- */
function MessageActionsSheet({
  message,
  isOwn,
  canModerate,
  canPin,
  onClose,
  onReply,
  onReact,
  onPin,
  onDelete,
  onReport,
  onDm,
}: {
  message: CommunityMessage;
  isOwn: boolean;
  canModerate: boolean;
  canPin: boolean;
  onClose: () => void;
  onReply: () => void;
  onReact: (emoji: string) => void;
  onPin: () => void;
  onDelete: () => void;
  onReport: () => void;
  onDm: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} style={{ maxHeight: "60vh" }}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {message.content?.slice(0, 60) || "…"}
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          <div style={{ display: "flex", gap: 6, justifyContent: "center", padding: "4px 0 14px" }}>
            {REACTION_EMOJIS.map((e) => (
              <button key={e} style={{ fontSize: 24, padding: 8, borderRadius: "50%", background: "rgba(148,180,255,0.1)" }} onClick={onReact.bind(null, e)}>
                {e}
              </button>
            ))}
          </div>
          <button className="sheet-item" onClick={onReply}><MessageCircleReply size={18} /> {t("reply")}</button>
          {!isOwn && onDm && (
            <button className="sheet-item" onClick={onDm}><MessageCircle size={18} /> {t("privateChat")}</button>
          )}
          {canPin && (
            <button className="sheet-item" onClick={onPin}>
              {message.is_pinned ? <PinOff size={18} /> : <Pin size={18} />} {message.is_pinned ? t("unpin") : t("pin")}
            </button>
          )}
          {canModerate && (
            <button className="sheet-item danger" onClick={onDelete}><Trash2 size={18} /> {t("deleteMsg")}</button>
          )}
          {!isOwn && (
            <button className="sheet-item danger" onClick={onReport}><Flag size={18} /> {t("report")}</button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Members sheet ---------------- */
function MembersSheet({
  members,
  loading,
  search,
  onSearch,
  isAdmin,
  currentUserId,
  moderationBusy,
  t,
  ar,
  onClose,
  onReport,
  onDm,
  onAction,
  onRemove,
}: {
  members: CommunityMemberRow[];
  loading: boolean;
  search: string;
  onSearch: (s: string) => void;
  isAdmin: boolean;
  currentUserId: string;
  moderationBusy: string | null;
  t: TFunc;
  ar: boolean;
  onClose: () => void;
  onReport: (m: CommunityMemberRow) => void;
  onDm: (m: CommunityMemberRow) => void;
  onAction: (m: CommunityMemberRow, a: CommunityModerationAction, h?: number) => void;
  onRemove: (m: CommunityMemberRow) => void;
}) {
  const [expanded, setExpanded] = useState<string | null>(null);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {t("members")} ({members.length})
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          <div className="search-box">
            <Search size={15} className="muted" />
            <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder={ar ? "بحث..." : "Search..."} />
          </div>
          {loading ? (
            <div className="centered" style={{ minHeight: 120 }}><div className="spinner" /></div>
          ) : (
            members.map((m) => {
              const isSelf = m.user_id === currentUserId;
              const banned = !!m.banned_at && (!m.banned_until || new Date(m.banned_until) > new Date());
              const muted = !!m.muted_until && new Date(m.muted_until) > new Date();
              return (
                <div key={m.user_id} style={{ borderBottom: "1px solid var(--line)" }}>
                  <button className="sheet-item" onClick={() => !isSelf && setExpanded(expanded === m.user_id ? null : m.user_id)}>
                    <Avatar name={m.display_name || m.username || "?"} url={m.avatar_url} size={38} />
                    <div style={{ flex: 1, minWidth: 0, textAlign: "start" }}>
                      <div style={{ fontWeight: 800, display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap" }}>
                        {m.display_name || (m.username ? `@${m.username}` : "—")}
                        {m.role !== "member" && <span className="badge badge-sky">{t("admin")}</span>}
                        {m.is_moderator && <span className="badge badge-green">{t("studentMod")}</span>}
                        {banned && <span className="badge badge-gray">{t("ban")}</span>}
                        {muted && <span className="badge badge-amber">{t("mute1h")}</span>}
                      </div>
                      {m.username && <div className="muted" style={{ fontSize: 11 }} dir="ltr">@{m.username}</div>}
                    </div>
                  </button>
                  {expanded === m.user_id && !isSelf && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, padding: "0 10px 12px" }}>
                      <button className="btn btn-ghost btn-sm" onClick={() => { onClose(); onReport(m); }}>
                        <Flag size={13} /> {t("report")}
                      </button>
                      <button className="btn btn-ghost btn-sm" onClick={() => { onDm(m); }}>
                        <MessageCircle size={13} /> {t("privateChat")}
                      </button>
                      {isAdmin && (
                        <>
                          {banned ? (
                            <button className="btn btn-ghost btn-sm" onClick={() => onAction(m, "unban")}>{t("unban")}</button>
                          ) : (
                            <>
                              <button className="btn btn-ghost btn-sm" onClick={() => onAction(m, "mute", 1)}>{t("mute1h")}</button>
                              <button className="btn btn-ghost btn-sm" onClick={() => onAction(m, "mute", 24)}>{t("mute24h")}</button>
                              <button className="btn btn-danger btn-sm" onClick={() => onAction(m, "ban")}>{t("ban")}</button>
                            </>
                          )}
                          {!banned && muted && (
                            <button className="btn btn-ghost btn-sm" onClick={() => onAction(m, "unmute")}>{t("unmute")}</button>
                          )}
                          <button className="btn btn-danger btn-sm" disabled={moderationBusy === m.user_id} onClick={() => onRemove(m)}>
                            {t("removeMember")}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- Report sheet ---------------- */
function ReportSheet({
  reason,
  details,
  sent,
  busy,
  t,
  onReason,
  onDetails,
  onSubmit,
  onClose,
}: {
  reason: string;
  details: string;
  sent: boolean;
  busy: boolean;
  t: TFunc;
  onReason: (r: string) => void;
  onDetails: (d: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const reasons = [
    { id: "spam", label: t("reportSpam") },
    { id: "harassment", label: t("reportHarassment") },
    { id: "other", label: t("reportOther") },
  ];
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {t("report")}
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          {sent ? (
            <div className="centered" style={{ minHeight: 120, color: "var(--green)" }}>
              <Check size={34} /> {t("reportSent")}
            </div>
          ) : (
            <>
              <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
                {reasons.map((r) => (
                  <button
                    key={r.id}
                    className={`btn btn-sm ${reason === r.id ? "btn-primary" : "btn-ghost"}`}
                    onClick={() => onReason(r.id)}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              <textarea
                value={details}
                onChange={(e) => onDetails(e.target.value)}
                placeholder={t("reportDetails")}
                rows={3}
                style={{
                  width: "100%",
                  background: "var(--panel)",
                  border: "1px solid var(--line)",
                  borderRadius: 14,
                  padding: 12,
                  fontSize: 14,
                  resize: "none",
                  outline: "none",
                }}
              />
              <button className="btn btn-primary" style={{ width: "100%", marginTop: 12 }} disabled={busy} onClick={onSubmit}>
                {busy ? <Loader2 size={16} className="spin" /> : <Flag size={16} />} {t("confirm")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
