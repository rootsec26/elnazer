import { useEffect, useRef } from "react";
import type { User } from "@supabase/supabase-js";
import { useLang } from "../lang";
import {
  getCommunityGroups,
  listDmConversations,
  supabase,
  useAcademicSystems,
  type CommunityGroupEntry,
  type CommunityGroupInfo,
} from "../shared";
import { dispatchNotice, type IncomingNotice } from "./engine";
import { onSwMessage, parseOpenParam, requestChatOpen } from "./deeplink";

export interface ActiveChatRef {
  type: "group" | "dm";
  id: string;
}

interface GroupCacheEntry {
  slug: string;
  nameAr: string;
  nameEn: string;
  kind?: string;
  batchKey?: string | null;
}

// Mounts once inside the authenticated shell. Subscribes to Supabase
// Realtime for every chat surface and turns new activity into a sound +
// system notification — unless the user is already looking at that chat.
export default function NotificationCenter({
  user,
  activeChat,
}: {
  user: User;
  activeChat: ActiveChatRef | null;
}) {
  const { lang, t } = useLang();
  const { levelOptions } = useAcademicSystems();
  const activeRef = useRef<ActiveChatRef | null>(activeChat);
  activeRef.current = activeChat;
  const tRef = useRef(t);
  tRef.current = t;
  const langRef = useRef(lang);
  langRef.current = lang;
  const levelRef = useRef(levelOptions);
  levelRef.current = levelOptions;

  const groupsRef = useRef<Map<string, GroupCacheEntry>>(new Map());
  const dmsRef = useRef<Map<string, string>>(new Map());

  const isViewing = (type: "group" | "dm", id: string): boolean => {
    const active = activeRef.current;
    if (!active || active.type !== type || active.id !== id) return false;
    return document.visibilityState === "visible";
  };

  const groupName = (g: GroupCacheEntry): string => {
    const ar = langRef.current === "ar";
    if (g.kind === "batch" && g.batchKey) {
      const opt = levelRef.current.find((o) => o.value === g.batchKey);
      const level = opt ? (ar ? opt.ar : opt.en) : g.batchKey;
      return tRef.current("batchGroup", { level });
    }
    if (g.kind === "staff") return tRef.current("staffRoom");
    return ar ? g.nameAr || g.nameEn : g.nameEn || g.nameAr;
  };

  const rememberGroups = (entries: CommunityGroupEntry[]) => {
    for (const e of entries) {
      const g: CommunityGroupInfo = e.group;
      groupsRef.current.set(g.id, {
        slug: g.slug,
        nameAr: g.name_ar,
        nameEn: g.name_en,
        kind: g.kind,
        batchKey: g.batch_key ?? null,
      });
    }
  };

  const ensureGroup = async (groupId: string): Promise<GroupCacheEntry | null> => {
    const cached = groupsRef.current.get(groupId);
    if (cached) return cached;
    try {
      const { data } = await supabase
        .from("community_groups")
        .select("id,slug,name_ar,name_en,kind,batch_key")
        .eq("id", groupId)
        .maybeSingle();
      if (data) {
        const entry: GroupCacheEntry = {
          slug: data.slug,
          nameAr: data.name_ar,
          nameEn: data.name_en,
          kind: data.kind,
          batchKey: data.batch_key,
        };
        groupsRef.current.set(groupId, entry);
        return entry;
      }
    } catch {
      /* RLS or offline — fall through */
    }
    return null;
  };

  const rememberDms = (convs: { id: string; partner_name: string }[]) => {
    for (const c of convs) dmsRef.current.set(c.id, c.partner_name);
  };

  const notify = (n: IncomingNotice) => {
    dispatchNotice(n).catch(() => {});
  };

  // Boot: service worker + caches + deep-link handling (?open= / SW messages)
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: "/chat/" }).catch(() => {});
    }

    getCommunityGroups().then(rememberGroups).catch(() => {});
    listDmConversations().then(rememberDms).catch(() => {});

    // Cold start via ?open=
    const initial = parseOpenParam(window.location.search);
    if (initial) requestChatOpen(initial);
    // Strip the param so refreshes don't re-navigate.
    if (window.location.search.includes("open=")) {
      window.history.replaceState({}, "", "/chat/");
    }

    const offSw = onSwMessage((data) => {
      const msg = data as { type?: string; url?: string } | null;
      if (msg?.type !== "al-nazir-chat-open-url" || typeof msg.url !== "string") return;
      try {
        const u = new URL(msg.url, window.location.origin);
        const open = u.searchParams.get("open");
        if (open?.startsWith("g:")) requestChatOpen({ type: "group", slug: decodeURIComponent(open.slice(2)) });
        else if (open?.startsWith("d:")) requestChatOpen({ type: "dm", conversationId: open.slice(2) });
        else requestChatOpen({ type: "home" });
      } catch {
        requestChatOpen({ type: "home" });
      }
    });
    return offSw;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // Realtime: community group messages (all groups the user can read)
  useEffect(() => {
    const channel = supabase
      .channel(`chat-notify-messages-${user.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "community_messages" },
        (payload) => {
          const m = payload.new as {
            id?: string;
            group_id?: string;
            sender_id?: string;
            is_deleted?: boolean;
            sender_display_name?: string | null;
            sender_username?: string | null;
          };
          if (!m?.id || !m.group_id || m.is_deleted) return;
          if (m.sender_id === user.id) return;
          if (isViewing("group", m.group_id)) return;

          void (async () => {
            const g = await ensureGroup(m.group_id!);
            const sender =
              m.sender_display_name ||
              (m.sender_username ? `@${m.sender_username}` : null) ||
              tRef.current("admin");
            const title = g ? groupName(g) : tRef.current("sectionGroups");
            notify({
              kind: "group",
              title,
              body: sender,
              link: g ? { type: "group", slug: g.slug } : { type: "home" },
              groupId: m.group_id,
            });
          })();
        }
      )
      // Platform notifications table — mention / @everyone alerts carry no
      // message text (content is encrypted), only who pinged and where.
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications" },
        (payload) => {
          const n = payload.new as {
            user_id?: string;
            type?: string;
            title?: string;
            message?: string;
            related_content_id?: string | null;
            action_url?: string | null;
          };
          if (!n || n.user_id !== user.id || n.type !== "mention") return;

          void (async () => {
            let slug: string | null = null;
            const groupId = n.related_content_id ?? null;
            if (groupId) {
              const g = await ensureGroup(groupId);
              slug = g?.slug ?? null;
            }
            if (!slug && typeof n.action_url === "string") {
              const m = /[?&]group=([^&]+)/.exec(n.action_url);
              if (m) slug = decodeURIComponent(m[1]);
            }
            const title = n.title || tRef.current("notifMention");
            const body = n.message || undefined;
            notify({
              kind: "mention",
              title,
              body,
              link: slug ? { type: "group", slug } : { type: "home" },
              groupId,
            });
          })();
        }
      )
      // DM messages
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "private_messages" },
        (payload) => {
          const m = payload.new as {
            conversation_id?: string;
            sender_id?: string;
          };
          if (!m?.conversation_id || m.sender_id === user.id) return;
          if (isViewing("dm", m.conversation_id)) return;
          const partner = dmsRef.current.get(m.conversation_id) || tRef.current("privateChat");
          notify({
            kind: "dm",
            title: partner,
            body: tRef.current("notifNewMessage"),
            link: { type: "dm", conversationId: m.conversation_id },
          });
        }
      )
      // DM requests / conversation lifecycle
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dm_conversations" },
        (payload) => {
          const row = (payload.new ?? payload.old) as {
            id?: string;
            status?: string;
            i_am_requester?: boolean;
          } | null;
          if (!row?.id || row.i_am_requester) return;
          const becamePending =
            payload.eventType === "INSERT"
              ? row.status === "pending"
              : (payload.old as { status?: string } | undefined)?.status !== "pending" &&
                row.status === "pending";
          if (!becamePending) return;
          const partner = dmsRef.current.get(row.id) || tRef.current("privateChat");
          notify({
            kind: "dm-request",
            title: partner,
            body: tRef.current("notifNewDmRequest"),
            link: { type: "dm", conversationId: row.id },
          });
          listDmConversations().then(rememberDms).catch(() => {});
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user.id]);

  // Keep DM name cache fresh
  useEffect(() => {
    const timer = window.setInterval(() => {
      listDmConversations().then(rememberDms).catch(() => {});
    }, 60000);
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
