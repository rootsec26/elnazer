import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { User } from "@supabase/supabase-js";
import {
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  Send,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { useLang, type TFunc } from "../lang";
import {
  blockDmConversation,
  getDmMessages,
  getMyDmCode,
  listDmConversations,
  markDmRead,
  requestDmChat,
  respondDmRequest,
  sendDmMessage,
  sendMyDmCode,
  supabase,
  verifyDmCode,
  type DmConversationDetail,
  type DmConversationSummary,
  type DmStatus,
} from "../shared";
import { Avatar } from "./ChatsHome";

export interface DmPeer {
  userId: string;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
}

interface Props {
  user: User;
  conversationId: string | null;
  peer?: DmPeer | null;
  onBack: () => void;
}

function statusText(status: DmStatus, t: TFunc): string {
  switch (status) {
    case "pending": return t("statusPending");
    case "approved_waiting_code": return t("statusWaitingCode");
    case "active": return t("statusActive");
    case "rejected": return t("statusRejected");
    case "blocked": return t("statusBlocked");
  }
}

export default function DmChat({ user, conversationId: initialId, peer, onBack }: Props) {
  const { lang, t } = useLang();
  const ar = lang === "ar";

  const [activeId, setActiveId] = useState<string | null>(initialId);
  const [detail, setDetail] = useState<DmConversationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [conversations, setConversations] = useState<DmConversationSummary[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [myCode, setMyCode] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [peerFlow, setPeerFlow] = useState<"idle" | "confirm" | "sent">(peer && !initialId ? "confirm" : "idle");
  const [peerBusy, setPeerBusy] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<DmConversationDetail | null>(null);
  detailRef.current = detail;

  const refreshList = useCallback(async () => {
    try {
      const list = await listDmConversations();
      setConversations(list);
      return list;
    } catch {
      return [];
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const d = await getDmMessages(id);
      setDetail(d);
      if (d.status === "active") markDmRead(id).catch(() => {});
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Initial: if we have a peer but no conversation yet, confirm first.
  useEffect(() => {
    if (activeId) loadDetail(activeId);
    refreshList();
    getMyDmCode().then(setMyCode).catch(() => setMyCode(null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Realtime: conversation rows + messages
  useEffect(() => {
    const channel = supabase
      .channel(`dm-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "dm_conversations" }, () => {
        refreshList();
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "private_messages" }, (payload) => {
        const msg = payload.new as { conversation_id?: string };
        if (activeId && msg.conversation_id === activeId) {
          loadDetail(activeId);
          refreshList();
        } else {
          refreshList();
        }
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "private_messages" }, (payload) => {
        const msg = payload.new as { conversation_id?: string };
        if (activeId && msg.conversation_id === activeId) loadDetail(activeId);
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeId, user.id, refreshList, loadDetail]);

  const activeSummary = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );
  useEffect(() => {
    if (!activeId || !activeSummary) return;
    const d = detailRef.current;
    if (d && d.status !== activeSummary.status) loadDetail(activeId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSummary?.status]);

  // autoscroll
  const prevCount = useRef(0);
  useEffect(() => {
    const count = detail?.messages.length ?? 0;
    if (count !== prevCount.current) {
      prevCount.current = count;
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [detail?.messages.length]);

  const sendRequestToPeer = useCallback(async () => {
    if (!peer || peerBusy) return;
    setPeerBusy(true);
    setErrorMsg(null);
    try {
      const res = await requestDmChat(peer.userId);
      await refreshList();
      setPeerFlow("sent");
      setActiveId(res.id);
      loadDetail(res.id);
    } catch (e) {
      setErrorMsg((e as { code?: string }).code === "not_in_same_group" ? t("notInSameGroup") : t("requestFailed"));
    } finally {
      setPeerBusy(false);
    }
  }, [peer, peerBusy, refreshList, loadDetail, t]);

  const handleRespond = useCallback(
    async (id: string, accept: boolean) => {
      setBusyId(id);
      try {
        await respondDmRequest(id, accept);
        await refreshList();
        if (accept && activeId === id) {
          setCodeSent(false);
          loadDetail(id);
        }
      } catch { /* best-effort */ } finally {
        setBusyId(null);
      }
    },
    [activeId, loadDetail, refreshList]
  );

  const handleSendMyCode = useCallback(async () => {
    if (!activeId || !detail) return;
    setBusyId(activeId);
    try {
      await sendMyDmCode(activeId);
      setCodeSent(true);
    } catch { /* best-effort */ } finally {
      setBusyId(null);
    }
  }, [activeId, detail]);

  const handleVerify = useCallback(async () => {
    if (!activeId || !codeInput.trim() || verifying) return;
    setVerifying(true);
    setErrorMsg(null);
    try {
      await verifyDmCode(activeId, codeInput.trim());
      setCodeInput("");
      await loadDetail(activeId);
      await refreshList();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setErrorMsg(code === "invalid_code" ? t("incorrectCode") : code === "too_many_attempts" ? t("tooManyAttempts") : t("msgFailed"));
    } finally {
      setVerifying(false);
    }
  }, [activeId, codeInput, verifying, loadDetail, refreshList, t]);

  const handleBlock = useCallback(async () => {
    if (!activeId || !detail) return;
    if (!window.confirm(t("endChatConfirm"))) return;
    setBusyId(activeId);
    try {
      await blockDmConversation(activeId);
      await loadDetail(activeId).catch(() => {});
      await refreshList();
    } catch { /* best-effort */ } finally {
      setBusyId(null);
    }
  }, [activeId, detail, loadDetail, refreshList, t]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!activeId || !text || sending) return;
    setSending(true);
    try {
      await sendDmMessage(activeId, text);
      setInput("");
      await loadDetail(activeId);
      await refreshList();
    } catch (e) {
      const code = (e as { code?: string }).code;
      setErrorMsg(code === "not_active" ? t("inactiveYet") : t("msgFailed"));
      if (code === "not_active") loadDetail(activeId);
    } finally {
      setSending(false);
    }
  }, [activeId, input, sending, loadDetail, refreshList, t]);

  const copyMyCode = useCallback(async () => {
    if (!myCode) return;
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch { /* best-effort */ }
  }, [myCode]);

  const detailStatus: DmStatus | null = detail?.status ?? activeSummary?.status ?? null;
  const iAmRequester = detail?.i_am_requester ?? activeSummary?.i_am_requester ?? true;
  const partnerName =
    detail?.partner?.partner_name ?? activeSummary?.partner_name ?? peer?.name ?? "";
  const partnerUsername =
    detail?.partner?.partner_username ?? activeSummary?.partner_username ?? peer?.username ?? null;
  const partnerAvatar =
    detail?.partner?.partner_avatar_url ?? activeSummary?.partner_avatar_url ?? peer?.avatarUrl ?? null;

  /* ---------- new-chat confirm (no conversation yet) ---------- */
  if (!activeId) {
    return (
      <div className="screen">
        <div className="chat-header">
          <button className="icon-btn" onClick={onBack}><ArrowRight size={20} style={{ transform: "scaleX(-1)" }} /></button>
          <div className="titles">
            <div className="title">{t("newChatTitle")}</div>
          </div>
        </div>
        <div className="status-card">
          {peerFlow === "confirm" && peer ? (
            <>
              <Avatar name={peer.name} url={peer.avatarUrl} size={72} />
              <h3 style={{ margin: 0 }}>{peer.name}</h3>
              {peer.username && <div className="muted" dir="ltr">@{peer.username}</div>}
              <p className="muted" style={{ maxWidth: 300, lineHeight: 1.7, fontSize: 14 }}>
                {ar
                  ? "هيتم إرسال طلب محادثة — لازم الطرف الآخر يوافق، وبعدها يتبادلوا الكود الخاص عشان المحادثة تشتغل."
                  : "A chat request will be sent — the other person must accept, then you exchange private codes to activate the chat."}
              </p>
              {errorMsg && <p style={{ color: "var(--danger)", fontSize: 13 }}>{errorMsg}</p>}
              <button className="btn btn-primary" style={{ minWidth: 220 }} disabled={peerBusy} onClick={sendRequestToPeer}>
                {peerBusy ? <Loader2 size={17} className="spin" /> : <UserPlus size={17} />} {ar ? "إرسال الطلب" : "Send request"}
              </button>
              <button className="btn btn-ghost btn-sm" onClick={onBack}>{t("cancel")}</button>
            </>
          ) : peerFlow === "sent" ? (
            <>
              <div className="status-icon" style={{ background: "rgba(52,211,153,0.14)" }}>
                <Check size={34} color="var(--green)" />
              </div>
              <h3 style={{ margin: 0 }}>{t("requestSent")}</h3>
            </>
          ) : (
            <div className="spinner" />
          )}
        </div>
      </div>
    );
  }

  /* ---------- conversation ---------- */
  return (
    <div className="screen">
      <div className="chat-header">
        <button className="icon-btn" onClick={onBack}><ArrowRight size={20} style={{ transform: "scaleX(-1)" }} /></button>
        <Avatar name={partnerName} url={partnerAvatar} size={38} />
        <div className="titles">
          <div className="title">{partnerName || "…"}</div>
          <div className="subtitle">
            {partnerUsername ? `@${partnerUsername}` : ""}
            {detailStatus && detailStatus !== "active" ? ` · ${statusText(detailStatus, t)}` : ""}
          </div>
        </div>
        {detailStatus && detailStatus !== "blocked" && detailStatus !== "rejected" && (
          <button className="icon-btn" onClick={handleBlock} disabled={busyId === activeId} title={t("endChat")}>
            {busyId === activeId ? <Loader2 size={17} className="spin" /> : <Ban size={17} />}
          </button>
        )}
      </div>

      {detailLoading && !detail ? (
        <div className="centered"><div className="spinner" /></div>
      ) : !detail ? (
        <div className="empty-state">{t("loadFailed")}</div>
      ) : (
        <>
          {/* status / verification area */}
          {detailStatus === "pending" && (
            <div className="status-card">
              <div className="status-icon" style={{ background: "rgba(251,191,36,0.14)" }}>
                <Clock size={34} color="var(--amber)" />
              </div>
              <p style={{ fontWeight: 800 }}>
                {iAmRequester ? t("waitingForAccept") : `${partnerName} — ${t("yourTurnToAccept")}`}
              </p>
              {!iAmRequester && (
                <div style={{ display: "flex", gap: 10 }}>
                  <button className="btn btn-primary btn-sm" disabled={busyId === activeId} onClick={() => handleRespond(activeId, true)}>
                    <Check size={15} /> {t("accept")}
                  </button>
                  <button className="btn btn-ghost btn-sm" disabled={busyId === activeId} onClick={() => handleRespond(activeId, false)}>
                    {t("reject")}
                  </button>
                </div>
              )}
            </div>
          )}

          {detailStatus === "approved_waiting_code" && iAmRequester && (
            <div className="status-card">
              <div className="status-icon" style={{ background: "rgba(61,139,253,0.14)" }}>
                <KeyRound size={34} color="var(--accent)" />
              </div>
              <p style={{ fontWeight: 800 }}>{t("acceptedEnterCode")}</p>
              <div style={{ display: "flex", gap: 8, width: "100%", maxWidth: 340 }}>
                <input
                  className="search-box"
                  style={{ flex: 1, margin: 0 }}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                  onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                  placeholder={t("codePlaceholder")}
                  maxLength={12}
                  dir="ltr"
                />
                <button className="btn btn-primary btn-sm" disabled={verifying || !codeInput.trim()} onClick={handleVerify}>
                  {verifying ? <Loader2 size={15} className="spin" /> : <ShieldCheck size={15} />} {t("verify")}
                </button>
              </div>
              {errorMsg && <p style={{ color: "var(--danger)", fontSize: 13 }}>{errorMsg}</p>}
            </div>
          )}

          {detailStatus === "approved_waiting_code" && !iAmRequester && (
            <div className="status-card">
              <div className="status-icon" style={{ background: "rgba(61,139,253,0.14)" }}>
                <KeyRound size={34} color="var(--accent)" />
              </div>
              <p style={{ fontWeight: 800 }}>{t("waitingTheirCode")}</p>
              {myCode && (
                <>
                  <div className="code-box">
                    {myCode}
                    <button className="icon-btn" style={{ width: 30, height: 30 }} onClick={copyMyCode}>
                      {copied ? <Check size={15} color="var(--green)" /> : <Copy size={15} />}
                    </button>
                  </div>
                  <p className="muted" style={{ fontSize: 12 }}>{t("yourCode")} — {copied ? t("copied") : ""}</p>
                  <button className="btn btn-primary btn-sm" disabled={busyId === activeId || codeSent} onClick={handleSendMyCode}>
                    {codeSent ? <Check size={15} /> : <Send size={15} />} {t("sendMyCode")}
                  </button>
                </>
              )}
            </div>
          )}

          {(detailStatus === "rejected" || detailStatus === "blocked") && (
            <div className="status-card">
              <div className="status-icon" style={{ background: "rgba(148,163,184,0.12)" }}>
                <Lock size={34} color="var(--muted)" />
              </div>
              <p style={{ fontWeight: 800 }}>{detailStatus === "rejected" ? t("rejectedChat") : t("blockedChat")}</p>
            </div>
          )}

          {detailStatus === "active" && (
            <>
              <div className="msg-scroll">
                {detail.messages.length === 0 && <div className="empty-state">{t("noConversations")}</div>}
                {detail.messages.map((m, i) => {
                  const isOwn = m.sender_id === user.id;
                  const prev = detail.messages[i - 1];
                  const showTime = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString() || i === 0;
                  return (
                    <div key={m.id}>
                      {showTime && (
                        <div className="day-sep">
                          {new Date(m.created_at).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", { hour: "numeric", minute: "2-digit" })}
                        </div>
                      )}
                      <div className={`msg ${isOwn ? "own" : "other"}`}>
                        <div className="bubble-wrap">
                          <div className="bubble">{m.content}</div>
                          <div className="msg-meta">
                            <span>{formatDmTime(m.created_at, lang)}</span>
                            {isOwn && (m.is_read ? <CheckCheck size={13} style={{ color: "#7dd3fc" }} /> : <Check size={13} />)}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={endRef} />
              </div>
              {errorMsg && <div className="empty-state" style={{ color: "var(--danger)", padding: "4px 0", fontSize: 12 }}>{errorMsg}</div>}
              <div className="composer">
                <textarea
                  rows={1}
                  value={input}
                  placeholder={t("typeMessage")}
                  onChange={(e) => {
                    setInput(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = Math.min(e.target.scrollHeight, 120) + "px";
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  style={{ flex: 1, resize: "none", border: "1px solid var(--line)", background: "var(--panel)", borderRadius: 22, padding: "10px 14px", fontSize: 15, maxHeight: 120, outline: "none" }}
                />
                <button className="send-btn" onClick={handleSend} disabled={sending || !input.trim()}>
                  {sending ? <Loader2 size={18} className="spin" /> : <Send size={18} />}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

function formatDmTime(value: string, lang: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", { hour: "numeric", minute: "2-digit" });
}
