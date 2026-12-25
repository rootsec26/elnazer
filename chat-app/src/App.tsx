import { useEffect, useState } from "react";
import { useChatAuth } from "./auth";
import { LangProvider } from "./lang";
import LoginScreen from "./screens/LoginScreen";
import ActivationScreen from "./screens/ActivationScreen";
import ChatsHome from "./screens/ChatsHome";
import GroupChat from "./screens/GroupChat";
import ForumChat from "./screens/ForumChat";
import DmChat, { type DmPeer } from "./screens/DmChat";
import IosInstallHint from "./components/IosInstallHint";
import NotificationCenter, { type ActiveChatRef } from "./notifications/NotificationCenter";
import { onChatOpenRequest, type ChatDeepLink } from "./notifications/deeplink";
import {
  fetchMyActivationStatus,
  getCommunityGroups,
  type CommunityGroupEntry,
  type MyActivationStatus,
} from "./shared";

export type ChatRoute =
  | { name: "home" }
  | { name: "group"; entry: CommunityGroupEntry }
  | { name: "dm"; conversationId: string | null; peer?: DmPeer | null };

function ActivationGate({ children }: { children: React.ReactNode }) {
  const { user } = useChatAuth();
  const [status, setStatus] = useState<MyActivationStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  const load = () => {
    setLoading(true);
    setFailed(false);
    fetchMyActivationStatus()
      .then(setStatus)
      .catch(() => setFailed(true))
      .finally(() => setLoading(false));
  };

  useEffect(load, [user?.id]);

  if (loading) {
    return (
      <div className="centered">
        <div className="spinner" />
      </div>
    );
  }
  if (failed) {
    return (
      <div className="centered">
        <p className="muted">Error</p>
        <button className="btn btn-primary btn-sm" onClick={load}>
          Retry
        </button>
      </div>
    );
  }
  // Same rule as the platform: admins always pass; pending/rejected/suspended
  // are blocked until verification completes on the main platform.
  const blocked =
    status &&
    !status.is_admin &&
    (status.account_status === "pending" ||
      status.account_status === "rejected" ||
      status.account_status === "suspended");
  if (blocked) return <ActivationScreen status={status!} />;
  return <>{children}</>;
}

function Shell() {
  const { user, loading } = useChatAuth();
  const [route, setRoute] = useState<ChatRoute>({ name: "home" });

  // Deep links from notifications (system notification click, SW message,
  // in-app fallback) — resolve slugs to full group entries, then navigate.
  useEffect(() => {
    if (!user) return;
    return onChatOpenRequest((link: ChatDeepLink) => {
      if (link.type === "home") {
        setRoute({ name: "home" });
        return;
      }
      if (link.type === "dm") {
        setRoute({ name: "dm", conversationId: link.conversationId, peer: null });
        return;
      }
      getCommunityGroups()
        .then((entries) => {
          const entry = entries.find((e) => e.group.slug === link.slug);
          setRoute(entry ? { name: "group", entry } : { name: "home" });
        })
        .catch(() => setRoute({ name: "home" }));
    });
  }, [user]);

  if (loading) {
    return (
      <div className="app-shell">
        <div className="centered">
          <div className="spinner" />
        </div>
      </div>
    );
  }
  if (!user) {
    return (
      <div className="app-shell">
        <LoginScreen />
      </div>
    );
  }

  const activeChat: ActiveChatRef | null =
    route.name === "group"
      ? { type: "group", id: route.entry.group.id }
      : route.name === "dm" && route.conversationId
        ? { type: "dm", id: route.conversationId }
        : null;

  return (
    <ActivationGate>
      <NotificationCenter user={user} activeChat={activeChat} />
      <div className="app-shell">
        {route.name === "home" && <ChatsHome user={user} onNavigate={setRoute} />}
        {route.name === "group" && route.entry.group.kind === "forum" && (
          <ForumChat entry={route.entry} user={user} onBack={() => setRoute({ name: "home" })} />
        )}
        {route.name === "group" && route.entry.group.kind !== "forum" && (
          <GroupChat entry={route.entry} user={user} onBack={() => setRoute({ name: "home" })} />
        )}
        {route.name === "dm" && (
          <DmChat
            user={user}
            conversationId={route.conversationId}
            peer={route.peer ?? null}
            onBack={() => setRoute({ name: "home" })}
          />
        )}
      </div>
    </ActivationGate>
  );
}

export default function App() {
  return (
    <LangProvider>
      <Shell />
      <IosInstallHint />
    </LangProvider>
  );
}
