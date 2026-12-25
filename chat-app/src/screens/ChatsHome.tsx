import { useCallback, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  BadgeCheck,
  ChevronLeft,
  Clock,
  Languages,
  Loader2,
  LogOut,
  MessageCircle,
  Pencil,
  Search,
  Settings,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from "lucide-react";
import { useChatAuth } from "../auth";
import { useLang, type TFunc } from "../lang";
import type { ChatRoute } from "../App";
import {
  chatHelpers,
  communityGroupName,
  ensureCommunityMembership,
  getCommunityGroups,
  listDmConversations,
  requestDmChat,
  useAcademicSystems,
  type CommunityGroupEntry,
  type CommunityJoinStatus,
  type DmConversationSummary,
} from "../shared";
import type { DmPeer } from "./DmChat";
import NotificationPrompt from "../components/NotificationPrompt";
import NotificationSettingsSheet from "../components/NotificationSettingsSheet";
import ProfileSheet from "../components/ProfileSheet";

function VerifiedBadge({ className = "h-4 w-4" }: { className?: string }) {
  return <BadgeCheck className={`${className} shrink-0`} style={{ color: "#7dd3fc" }} aria-label="verified" />;
}

function statusBadge(status: CommunityJoinStatus, t: TFunc) {
  if (status === "pending") return <span className="badge badge-amber"><Clock size={10} /> {t("pendingBadge")}</span>;
  if (status === "rejected") return <span className="badge badge-gray">{t("rejectedGroup")}</span>;
  if (status === "banned") return <span className="badge badge-gray">{t("bannedGroup")}</span>;
  return null;
}

export default function ChatsHome({
  user,
  onNavigate,
}: {
  user: User;
  onNavigate: (r: ChatRoute) => void;
}) {
  const { signOut } = useChatAuth();
  const { lang, t, toggleLang } = useLang();
  const { levelOptions } = useAcademicSystems();

  const [entries, setEntries] = useState<CommunityGroupEntry[] | null>(null);
  const [dms, setDms] = useState<DmConversationSummary[]>([]);
  const [dmsLoaded, setDmsLoaded] = useState(false);
  const [error, setError] = useState(false);
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const [groups, convs] = await Promise.all([getCommunityGroups(), listDmConversations()]);
      setEntries(groups);
      setDms(convs);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setDmsLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    // Poll while any join request is pending so approval shows quickly.
    const timer = window.setInterval(() => {
      getCommunityGroups().then(setEntries).catch(() => {});
      listDmConversations().then(setDms).catch(() => {});
    }, 20000);
    return () => window.clearInterval(timer);
  }, [load]);

  const levelLabel = useCallback(
    (key?: string | null) => {
      if (!key) return "";
      const opt = levelOptions.find((o) => o.value === key);
      return opt ? (lang === "ar" ? opt.ar : opt.en) : key;
    },
    [levelOptions, lang]
  );

  const entryName = useCallback(
    (e: CommunityGroupEntry) => {
      if (e.group.kind === "batch" && e.group.batch_key) {
        return t("batchGroup", { level: levelLabel(e.group.batch_key) });
      }
      if (e.group.kind === "staff") return t("staffRoom");
      return communityGroupName(e.group, lang);
    },
    [levelLabel, lang, t]
  );

  const sortedEntries = useMemo(() => {
    if (!entries) return [];
    const rank = (s: CommunityJoinStatus) => (s === "member" ? 0 : s === "banned" ? 1 : s === "pending" ? 2 : 3);
    return [...entries].sort((a, b) => rank(a.status) - rank(b.status));
  }, [entries]);

  // Sections: official channels -> batch -> forum -> staff (server already
  // orders similarly, but we bucket explicitly for the section headers).
  const groupSections = useMemo(() => {
    const bucket = (k?: string) =>
      k === "announcements" || k === "platform" ? "official"
      : k === "batch" ? "batch"
      : k === "forum" ? "forum"
      : "staff";
    const map: Record<string, CommunityGroupEntry[]> = { official: [], batch: [], forum: [], staff: [] };
    for (const e of sortedEntries) map[bucket(e.group.kind)].push(e);
    return (["official", "batch", "forum", "staff"] as const)
      .map((key) => ({ key, items: map[key] }))
      .filter((s) => s.items.length > 0);
  }, [sortedEntries]);

  const sectionTitle = (key: string) =>
    key === "official" ? t("sectionOfficial")
    : key === "batch" ? t("sectionBatch")
    : key === "forum" ? t("sectionForum")
    : t("sectionStaff");

  const chatDms = useMemo(() => dms.filter((c) => c.status === "active" || c.status === "approved_waiting_code"), [dms]);
  const pendingDms = useMemo(() => dms.filter((c) => !c.i_am_requester && c.status === "pending"), [dms]);
  const totalUnread = useMemo(() => dms.reduce((n, c) => n + (c.unread_count || 0), 0), [dms]);

  const displayName =
    (user.user_metadata?.display_name as string) ||
    (user.user_metadata?.name as string) ||
    user.email?.split("@")[0] ||
    "";

  return (
    <div className="screen">
      <header className="home-header">
        <img src="/chat/icons/icon-192x192.png" alt="" style={{ width: 42, height: 42, borderRadius: 12 }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1>{t("appName")}</h1>
          <div className="muted" style={{ fontSize: 11.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {displayName}
          </div>
        </div>
        {totalUnread > 0 && <span className="unread-dot">{totalUnread > 99 ? "99+" : totalUnread}</span>}
        <button className="icon-btn" onClick={() => setProfileOpen(true)} title={t("myProfile")}>
          <UserIcon size={19} />
        </button>
        <button className="icon-btn" onClick={() => setSettingsOpen(true)} title={t("notifSettings")}>
          <Settings size={19} />
        </button>
        <button className="icon-btn" onClick={toggleLang} title="Language">
          <Languages size={19} />
        </button>
        <button className="icon-btn" onClick={() => signOut().catch(() => {})} title={t("signOut")}>
          <LogOut size={19} />
        </button>
      </header>

      <div className="home-scroll">
        {error && entries === null ? (
          <div className="empty-state">
            <p>{t("loadFailed")}</p>
            <button className="btn btn-primary btn-sm" onClick={load}>{t("retry")}</button>
          </div>
        ) : entries === null ? (
          <div className="centered" style={{ minHeight: 200 }}>
            <div className="spinner" />
          </div>
        ) : (
          <>
            <NotificationPrompt />

            {/* Private messages */}
            <div className="section-title" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <MessageCircle size={13} /> {t("sectionPrivate")}
              </span>
              <button
                className="icon-btn"
                style={{ width: 30, height: 30 }}
                onClick={() => setNewChatOpen(true)}
                title={t("newMessage")}
              >
                <Pencil size={15} />
              </button>
            </div>

            {pendingDms.length > 0 && (
              <>
                <div className="section-title" style={{ marginTop: 4 }}>{t("requestsTab")}</div>
                {pendingDms.map((c) => (
                  <button
                    key={c.id}
                    className="row-item"
                    onClick={() => onNavigate({ name: "dm", conversationId: c.id })}
                  >
                    <Avatar name={c.partner_name} url={c.partner_avatar_url} />
                    <div className="grow">
                      <div className="name">{c.partner_name}</div>
                      <div className="sub">{c.partner_username ? `@${c.partner_username}` : ""}</div>
                    </div>
                    <span className="badge badge-amber">{t("waitingApproval")}</span>
                    <ChevronLeft size={16} className="muted" />
                  </button>
                ))}
              </>
            )}

            {chatDms.length === 0 && pendingDms.length === 0 && dmsLoaded && (
              <div className="empty-state" style={{ padding: "18px 0" }}>{t("noConversations")}</div>
            )}
            {chatDms.map((c) => (
              <button
                key={c.id}
                className="row-item"
                onClick={() => onNavigate({ name: "dm", conversationId: c.id })}
              >
                <Avatar name={c.partner_name} url={c.partner_avatar_url} />
                <div className="grow">
                  <div className="name">{c.partner_name}</div>
                  <div className="sub">
                    {c.last_message
                      ? `${c.last_message_from_me ? `${t("you")}: ` : ""}${c.last_message}`
                      : c.partner_username
                        ? `@${c.partner_username}`
                        : ""}
                  </div>
                </div>
                {c.unread_count > 0 && <span className="unread-dot">{c.unread_count}</span>}
                {c.status === "approved_waiting_code" && (
                  <span className="badge badge-sky">{t("waitingTheirCode")}</span>
                )}
                <ChevronLeft size={16} className="muted" />
              </button>
            ))}

            {/* Groups — sectioned: official / batch / forum / staff */}
            {sortedEntries.length === 0 && (
              <div className="empty-state">{t("noGroups")}</div>
            )}
            {groupSections.map((section) => (
              <div key={section.key}>
                <div className="section-title" style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <Users size={13} /> {sectionTitle(section.key)}
                </div>
                {section.items.map((e) => (
              <button
                key={e.group.id}
                className="row-item"
                onClick={() => {
                  // Ensure membership row exists (staff room is role-driven).
                  ensureCommunityMembership(e.group.slug).catch(() => {});
                  onNavigate({ name: "group", entry: e });
                }}
              >
                <div
                  className="avatar"
                  style={{ width: 46, height: 46, borderRadius: 14, fontSize: 18 }}
                >
                  {e.group.avatar_url ? (
                    <img src={e.group.avatar_url} alt="" />
                  ) : (
                    entryName(e).slice(0, 1)
                  )}
                </div>
                <div className="grow">
                  <div className="name" style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    {entryName(e)}
                    {e.group.is_verified && <VerifiedBadge className="h-3.5 w-3.5" />}
                    {e.group.kind === "staff" && (
                      <span className="badge badge-purple"><ShieldCheck size={10} /> {t("staffBadge")}</span>
                    )}
                  </div>
                  <div className="sub">
                    {e.group.member_count} {t("membersCount")}
                    {e.group.kind === "batch" && e.group.batch_key ? ` · ${levelLabel(e.group.batch_key)}` : ""}
                  </div>
                </div>
                {statusBadge(e.status, t)}
                <ChevronLeft size={16} className="muted" />
              </button>
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      {newChatOpen && (
        <NewChatSheet
          onClose={() => setNewChatOpen(false)}
          onCreated={(id, peer) => {
            setNewChatOpen(false);
            onNavigate({ name: "dm", conversationId: id, peer });
          }}
        />
      )}

      <NotificationSettingsSheet
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        entries={entries ?? []}
        groupName={entryName}
      />
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}

function Avatar({ name, url, size = 46 }: { name: string; url?: string | null; size?: number }) {
  return (
    <div className="avatar" style={{ width: size, height: size, fontSize: size * 0.42, borderRadius: size * 0.32 }}>
      {url ? <img src={url} alt="" /> : (name || "?").slice(0, 1).toUpperCase()}
    </div>
  );
}

export { Avatar };

// New private chat: pick a member by username -> requestDmChat (the platform
// enforces same-group membership + the pending/code verification flow).
function NewChatSheet({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (conversationId: string, peer: DmPeer) => void;
}) {
  const { t } = useLang();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; username: string | null; display_name: string | null; avatar_url: string | null }[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const q = query.trim().replace(/^@/, "");
    if (q.length < 2) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timer = window.setTimeout(() => {
      chatHelpers
        .searchUsers(q, "username")
        .then((rows) => setResults(rows ?? []))
        .catch(() => setResults([]))
        .finally(() => setSearching(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [query]);

  const start = async (u: (typeof results)[number]) => {
    if (busyId) return;
    setBusyId(u.id);
    setError(null);
    try {
      const res = await requestDmChat(u.id);
      onCreated(res.id, {
        userId: u.id,
        name: u.display_name || (u.username ? `@${u.username}` : ""),
        username: u.username,
        avatarUrl: u.avatar_url,
      });
    } catch (e) {
      setError((e as { code?: string }).code === "not_in_same_group" ? t("notInSameGroup") : t("requestFailed"));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-title">
          {t("newChatTitle")}
          <button className="icon-btn" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="sheet-body">
          <div className="search-box">
            <Search size={16} className="muted" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchUserPlaceholder")}
            />
          </div>
          {searching && <div className="centered" style={{ minHeight: 60 }}><div className="spinner" style={{ width: 22, height: 22, borderWidth: 2 }} /></div>}
          {!searching && query.trim().length >= 2 && results.length === 0 && (
            <div className="empty-state">{t("userNotFound")}</div>
          )}
          {results.map((u) => (
            <button key={u.id} className="sheet-item" disabled={busyId === u.id} onClick={() => start(u)}>
              {busyId === u.id ? <Loader2 size={16} className="spin" /> : <MessageCircle size={17} style={{ color: "var(--accent)" }} />}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 800 }}>{u.display_name || "—"}</div>
                {u.username && <div className="muted" style={{ fontSize: 12 }} dir="ltr">@{u.username}</div>}
              </div>
            </button>
          ))}
          {error && <div className="empty-state" style={{ color: "var(--danger)" }}>{error}</div>}
          <p className="muted" style={{ fontSize: 12, textAlign: "center", marginTop: 14 }}>{t("searchUserHint")}</p>
        </div>
      </div>
    </div>
  );
}
