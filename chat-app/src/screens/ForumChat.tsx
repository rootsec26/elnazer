import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowRight,
  BadgeCheck,
  CheckCircle2,
  ChevronLeft,
  Loader2,
  MessageCircle,
  Plus,
  Send,
  X,
} from "lucide-react";
import { useLang } from "../lang";
import {
  COMMUNITY_PAGE_SIZE,
  createCommunityThread,
  formatCommunityTime,
  getCommunityThreadMessages,
  listCommunityThreads,
  sendCommunityMessage,
  solveCommunityThread,
  supabase,
  type CommunityGroupEntry,
  type CommunityMessage,
  type CommunityThread,
} from "../shared";
import { Avatar } from "./ChatsHome";
import ProfileCardModal from "../components/ProfileCard";

// Forum (kind='forum') — Q&A threads. Reuses the encrypted message pipeline:
// titles and replies travel through the community-messages gateway.
export default function ForumChat({
  entry,
  user,
  onBack,
}: {
  entry: CommunityGroupEntry;
  user: User;
  onBack: () => void;
}) {
  const { lang, t } = useLang();
  const ar = lang === "ar";
  const groupId = entry.group.id;
  const canPost = !!entry.membership?.can_send;
  const isStaff = !!entry.membership?.is_admin || !!entry.membership?.can_moderate_messages;

  const [threads, setThreads] = useState<CommunityThread[] | null>(null);
  const [error, setError] = useState(false);
  const [active, setActive] = useState<CommunityThread | null>(null);
  const [newOpen, setNewOpen] = useState(false);
  const [profileUser, setProfileUser] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setThreads(await listCommunityThreads(groupId, COMMUNITY_PAGE_SIZE));
      setError(false);
    } catch {
      setError(true);
    }
  }, [groupId]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`forum-threads-${groupId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "community_threads", filter: `group_id=eq.${groupId}` }, () => load())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "community_messages", filter: `group_id=eq.${groupId}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [groupId, load]);

  const groupName = entry.group.kind === "batch" && entry.group.batch_key
    ? (ar ? `مجموعة ${entry.group.batch_key}` : `${entry.group.batch_key} group`)
    : ar ? entry.group.name_ar : entry.group.name_en;

  if (active) {
    return (
      <ThreadView
        thread={active}
        user={user}
        isStaff={isStaff}
        t={t}
        ar={ar}
        onBack={() => { setActive(null); load(); }}
        onOpenProfile={setProfileUser}
        onSolved={(th) => { setActive(th); load(); }}
      />
    );
  }

  return (
    <div className="screen">
      <header className="chat-header">
        <button className="icon-btn" onClick={onBack}><ArrowRight size={20} /></button>
        <div className="titles">
          <div className="title" style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <MessageCircle size={17} style={{ color: "var(--accent-2)" }} />
            {groupName}
          </div>
          <div className="subtitle">{t("sectionForum")}</div>
        </div>
        {canPost && (
          <button className="icon-btn" onClick={() => setNewOpen(true)} title={t("forumNewThread")}>
            <Plus size={20} />
          </button>
        )}
      </header>

      <div className="msg-scroll" style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
        {threads === null ? (
          <div className="centered" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : error ? (
          <div className="empty-state">
            <p>{t("loadFailed")}</p>
            <button className="btn btn-primary btn-sm" onClick={load}>{t("retry")}</button>
          </div>
        ) : threads.length === 0 ? (
          <div className="empty-state">{t("forumEmpty")}</div>
        ) : (
          threads.map((th) => (
            <button
              key={th.id}
              className="row-item"
              style={{ alignItems: "flex-start", padding: "12px 14px" }}
              onClick={() => setActive(th)}
            >
              <Avatar name={th.author_name || "?"} url={null} size={42} />
              <div className="grow" style={{ textAlign: "start" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 800, fontSize: 14.5 }}>{th.title}</span>
                  {th.is_solved && <span className="badge badge-green"><CheckCircle2 size={10} /> {t("forumSolved")}</span>}
                </div>
                <div className="sub" style={{ marginTop: 4 }}>
                  {th.author_name || th.author_username || "—"}
                  {th.author_username ? ` · @${th.author_username}` : ""}
                  {" · "}{th.reply_count} {t("forumReplies")}
                  {th.last_reply_at ? ` · ${formatCommunityTime(th.last_reply_at, lang)}` : ""}
                </div>
              </div>
              <ChevronLeft size={16} className="muted" />
            </button>
          ))
        )}
      </div>

      {newOpen && (
        <NewThreadSheet
          groupId={groupId}
          onClose={() => setNewOpen(false)}
          onCreated={(th) => { setNewOpen(false); setActive(th); }}
        />
      )}
      <ProfileCardModal userId={profileUser} onClose={() => setProfileUser(null)} />
    </div>
  );
}

function NewThreadSheet({
  groupId,
  onClose,
  onCreated,
}: {
  groupId: string;
  onClose: () => void;
  onCreated: (th: CommunityThread) => void;
}) {
  const { t } = useLang();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (busy || title.trim().length < 3) return;
    setBusy(true);
    setError(null);
    try {
      onCreated(await createCommunityThread(groupId, title));
    } catch {
      setError(t("requestFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {t("forumNewThread")}
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          <div className="section-title">{t("forumThreadTitle")}</div>
          <textarea
            autoFocus
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, 140))}
            placeholder={t("forumThreadPlaceholder")}
            rows={3}
            style={{
              width: "100%", background: "var(--panel)", border: "1px solid var(--line)",
              borderRadius: 14, padding: "10px 14px", fontSize: 14, resize: "none",
              outline: "none", color: "inherit", fontFamily: "inherit",
            }}
          />
          <div className="muted" style={{ fontSize: 11, textAlign: "end", marginTop: 4 }} dir="ltr">{title.length}/140</div>
          {error && <div className="empty-state" style={{ color: "var(--danger)" }}>{error}</div>}
          <button className="btn btn-primary" style={{ width: "100%", marginTop: 10 }} disabled={busy || title.trim().length < 3} onClick={submit}>
            {busy ? <Loader2 size={16} className="spin" /> : t("send")}
          </button>
        </div>
      </div>
    </div>
  );
}

function ThreadView({
  thread,
  user,
  isStaff,
  t,
  ar,
  onBack,
  onOpenProfile,
  onSolved,
}: {
  thread: CommunityThread;
  user: User;
  isStaff: boolean;
  t: ReturnType<typeof useLang>["t"];
  ar: boolean;
  onBack: () => void;
  onOpenProfile: (id: string) => void;
  onSolved: (th: CommunityThread) => void;
}) {
  const [messages, setMessages] = useState<CommunityMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [busySolve, setBusySolve] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const canSolve = isStaff || thread.author_id === user.id;

  const load = useCallback(async () => {
    try {
      const rows = await getCommunityThreadMessages(thread.id);
      setMessages(rows);
    } catch { /* best-effort */ } finally {
      setLoading(false);
    }
  }, [thread.id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const ch = supabase
      .channel(`thread-${thread.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "community_messages", filter: `thread_id=eq.${thread.id}` }, () => load())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [thread.id, load]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages.length]);

  const send = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      await sendCommunityMessage({ groupId: thread.group_id, content: text, threadId: thread.id });
      setInput("");
      load();
    } catch {
      /* ignore */
    } finally {
      setSending(false);
    }
  };

  const toggleSolve = async () => {
    if (busySolve) return;
    setBusySolve(true);
    try {
      const th = await solveCommunityThread(thread.id, !thread.is_solved);
      if (th) onSolved(th);
    } catch { /* ignore */ } finally {
      setBusySolve(false);
    }
  };

  return (
    <div className="screen">
      <header className="chat-header">
        <button className="icon-btn" onClick={onBack}><ArrowRight size={20} /></button>
        <div className="titles">
          <div className="title" style={{ fontSize: 15 }}>{thread.title}</div>
          <div className="subtitle">
            {thread.author_name || thread.author_username || "—"}
            {" · "}{thread.reply_count} {t("forumReplies")}
          </div>
        </div>
        {canSolve && (
          <button
            className={`badge ${thread.is_solved ? "badge-green" : "badge-gray"}`}
            style={{ cursor: "pointer", border: "none", padding: "6px 10px" }}
            disabled={busySolve}
            onClick={toggleSolve}
          >
            {thread.is_solved ? t("forumUnsolve") : t("forumMarkSolved")}
          </button>
        )}
      </header>

      {thread.is_solved && (
        <div className="pin-banner" style={{ background: "rgba(74,222,128,0.12)" }}>
          <CheckCircle2 size={15} style={{ color: "#4ade80" }} />
          <span className="pin-txt">{t("forumSolved")}</span>
        </div>
      )}

      <div className="msg-scroll" style={{ flex: 1, overflowY: "auto", padding: "12px 14px" }}>
        {loading ? (
          <div className="centered" style={{ minHeight: 200 }}><div className="spinner" /></div>
        ) : messages.length === 0 ? (
          <div className="empty-state">{t("forumEmpty")}</div>
        ) : (
          messages.map((m) => {
            const own = m.sender_id === user.id;
            return (
              <div key={m.id} className={`msg ${own ? "own" : "other"}`}>
                <div className="bubble-wrap">
                  {!own && (
                    <button
                      className="sender-line"
                      style={{ background: "none", border: "none", padding: 0, cursor: "pointer", textAlign: "start" }}
                      onClick={() => onOpenProfile(m.sender_id)}
                    >
                      <span className="sender-name">{m.sender_display_name || m.sender_username || "—"}</span>
                      {m.sender_username && <span className="muted" style={{ fontSize: 11 }} dir="ltr"> @{m.sender_username}</span>}
                    </button>
                  )}
                  <div className="bubble">{m.content}</div>
                  <div className="msg-meta">{formatCommunityTime(m.created_at, ar ? "ar" : "en")}</div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <div className="composer-wrap">
        <div className="composer">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder={t("typeMessage")}
            disabled={sending}
          />
          <button className="send-btn" onClick={send} disabled={sending || !input.trim()}>
            {sending ? <Loader2 size={17} className="spin" /> : <Send size={17} />}
          </button>
        </div>
      </div>
    </div>
  );
}
