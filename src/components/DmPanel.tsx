import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  MessageCircle,
  Send,
  ShieldCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { supabase } from "../lib/supabase";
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
  verifyDmCode,
  type DmConversationDetail,
  type DmConversationSummary,
  type DmStatus,
} from "../lib/dmApi";

export interface DmPeer {
  userId: string;
  name: string;
  username?: string | null;
  avatarUrl?: string | null;
}

interface DmPanelProps {
  open: boolean;
  onClose: () => void;
  /** When set, the panel opens a "new private chat" flow targeting this member. */
  peer?: DmPeer | null;
}

function statusLabel(status: DmStatus, ar: boolean): string {
  switch (status) {
    case "pending":
      return ar ? "في انتظار الموافقة" : "Pending approval";
    case "approved_waiting_code":
      return ar ? "بانتظار الكود" : "Waiting for code";
    case "active":
      return ar ? "نشطة" : "Active";
    case "rejected":
      return ar ? "مرفوضة" : "Rejected";
    case "blocked":
      return ar ? "منتهية" : "Ended";
  }
}

function PartnerAvatar({ name, avatarUrl, size = "md" }: { name: string; avatarUrl?: string | null; size?: "md" | "lg" }) {
  const cls = size === "lg" ? "h-12 w-12 text-base" : "h-10 w-10 text-sm";
  return (
    <div className={`${cls} flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-sky-400 to-blue-600 font-black text-white`}>
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        (name || "?").slice(0, 1).toUpperCase()
      )}
    </div>
  );
}

export function DmPanel({ open, onClose, peer }: DmPanelProps) {
  const { user } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const [conversations, setConversations] = useState<DmConversationSummary[] | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detail, setDetail] = useState<DmConversationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [listTab, setListTab] = useState<"chats" | "requests">("chats");
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [myCode, setMyCode] = useState<string | null>(null);
  const [codeSent, setCodeSent] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [peerFlow, setPeerFlow] = useState<"idle" | "confirm" | "sent">("idle");
  const [peerBusy, setPeerBusy] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<DmConversationDetail | null>(null);
  detailRef.current = detail;

  const refreshList = useCallback(async () => {
    try {
      const list = await listDmConversations();
      setConversations(list);
      return list;
    } catch {
      setConversations([]);
      return [];
    }
  }, []);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const d = await getDmMessages(id);
      setDetail(d);
      if (d.status === "active") {
        markDmRead(id).catch(() => {});
      }
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  }, []);

  // Initial load + reset when panel opens
  useEffect(() => {
    if (!open) return;
    setActiveId(null);
    setDetail(null);
    setErrorMsg(null);
    setInput("");
    setCodeInput("");
    setPeerFlow(peer ? "confirm" : "idle");
    setCodeSent(false);
    setListTab("chats");
    refreshList().then((list) => {
      // Land on the requests tab when someone is waiting for a response.
      if (list.some((c) => !c.i_am_requester && c.status === "pending")) {
        setListTab("requests");
      }
    });
    getMyDmCode().then(setMyCode).catch(() => setMyCode(null));
  }, [open, peer, refreshList]);

  // Poll-free realtime: conversation status changes + new messages.
  useEffect(() => {
    if (!open) return;
    const channel = supabase
      .channel(`dm-panel-${user?.id ?? "anon"}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "dm_conversations" },
        () => refreshList()
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "private_messages" },
        (payload) => {
          const msg = payload.new as { conversation_id?: string };
          if (activeId && msg.conversation_id === activeId) {
            loadDetail(activeId);
            refreshList();
          } else {
            refreshList();
          }
        }
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "private_messages" },
        (payload) => {
          const msg = payload.new as { conversation_id?: string };
          if (activeId && msg.conversation_id === activeId) loadDetail(activeId);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [open, activeId, user?.id, refreshList, loadDetail]);

  // Refresh the open conversation whenever the summary list reports a
  // status change (approval, verification, block).
  const activeSummary = useMemo(
    () => conversations?.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );
  useEffect(() => {
    if (!activeId || !activeSummary) return;
    const d = detailRef.current;
    if (d && d.status !== activeSummary.status) {
      loadDetail(activeId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSummary?.status]);

  // Auto-scroll on new messages
  const prevCount = useRef(0);
  useEffect(() => {
    const count = detail?.messages.length ?? 0;
    if (count !== prevCount.current) {
      prevCount.current = count;
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [detail?.messages.length]);

  const openConversation = useCallback(
    (id: string) => {
      setActiveId(id);
      setErrorMsg(null);
      setCodeInput("");
      setPeerFlow("idle");
      loadDetail(id);
    },
    [loadDetail]
  );

  const sendRequestToPeer = useCallback(async () => {
    if (!peer || peerBusy) return;
    setPeerBusy(true);
    setErrorMsg(null);
    try {
      const res = await requestDmChat(peer.userId);
      await refreshList();
      setPeerFlow("sent");
      openConversation(res.id);
    } catch (e) {
      const code = (e as { code?: string }).code;
      setErrorMsg(
        code === "not_in_same_group"
          ? ar ? "لا يمكن مراسلة هذا الطالب — لازم تكونوا في نفس الجروب" : "You can only message students in your community group"
          : ar ? "تعذر إرسال الطلب، حاول مرة أخرى" : "Could not send the request, try again"
      );
    } finally {
      setPeerBusy(false);
    }
  }, [peer, peerBusy, refreshList, openConversation, ar]);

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
      } catch {
        // ignore
      } finally {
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
    } catch {
      // ignore
    } finally {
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
      setErrorMsg(
        code === "invalid_code"
          ? ar ? "الكود غير صحيح، تأكد من الكود المرسل إليك" : "Incorrect code — check the code you were sent"
          : code === "too_many_attempts"
            ? ar ? "تم تجاوز عدد المحاولات المسموح بها" : "Too many attempts"
            : ar ? "حدث خطأ، حاول مرة أخرى" : "Something went wrong"
      );
    } finally {
      setVerifying(false);
    }
  }, [activeId, codeInput, verifying, loadDetail, refreshList, ar]);

  const handleBlock = useCallback(async () => {
    if (!activeId || !detail) return;
    if (!window.confirm(ar ? "إنهاء هذه المحادثة نهائياً؟" : "End this conversation permanently?")) return;
    setBusyId(activeId);
    try {
      await blockDmConversation(activeId);
      await loadDetail(activeId).catch(() => {});
      await refreshList();
    } catch {
      // ignore
    } finally {
      setBusyId(null);
    }
  }, [activeId, detail, loadDetail, refreshList, ar]);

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
      if (code === "not_active") {
        setErrorMsg(ar ? "المحادثة غير نشطة بعد" : "Conversation is not active yet");
        loadDetail(activeId);
      } else {
        setErrorMsg(ar ? "تعذر إرسال الرسالة" : "Could not send the message");
      }
    } finally {
      setSending(false);
    }
  }, [activeId, input, sending, loadDetail, refreshList, ar]);

  const copyMyCode = useCallback(async () => {
    if (!myCode) return;
    try {
      await navigator.clipboard.writeText(myCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  }, [myCode]);

  const incomingRequests = useMemo(
    () =>
      (conversations ?? []).filter(
        (c) => !c.i_am_requester && c.status === "pending"
      ),
    [conversations]
  );
  const outgoingPending = useMemo(
    () =>
      (conversations ?? []).filter(
        (c) => c.i_am_requester && (c.status === "pending" || c.status === "approved_waiting_code")
      ),
    [conversations]
  );
  const chatList = useMemo(
    () =>
      (conversations ?? []).filter(
        (c) =>
          c.status === "active" ||
          (c.i_am_requester && c.status === "approved_waiting_code") ||
          (!c.i_am_requester && c.status === "approved_waiting_code") ||
          c.status === "rejected" ||
          c.status === "blocked"
      ),
    [conversations]
  );

  if (!open) return null;

  const detailStatus: DmStatus | null = detail?.status ?? activeSummary?.status ?? null;
  const iAmRequester = detail?.i_am_requester ?? activeSummary?.i_am_requester ?? true;
  const partnerName =
    detail?.partner?.partner_name ?? activeSummary?.partner_name ?? peer?.name ?? "";
  const partnerUsername =
    detail?.partner?.partner_username ?? activeSummary?.partner_username ?? peer?.username ?? null;

  return (
    <div className="fixed inset-0 z-[70] flex items-stretch justify-end bg-slate-950/50 backdrop-blur-sm" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-md flex-col border-s border-sky-100 bg-white shadow-2xl dark:border-white/10 dark:bg-[#131c2e] sm:m-3 sm:rounded-[28px] sm:border"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="relative shrink-0 border-b border-slate-100 px-4 pb-3 pt-4 dark:border-white/10">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-sky-500/[0.07] to-transparent dark:from-sky-400/[0.08]" />
          <div className="relative flex items-center gap-3">
            {activeId ? (
              <button
                type="button"
                onClick={() => {
                  setActiveId(null);
                  setDetail(null);
                  setErrorMsg(null);
                }}
                className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
                aria-label={ar ? "رجوع" : "Back"}
              >
                <ArrowRight className={`h-5 w-5 ${language === "ar" ? "" : "-scale-x-100"}`} />
              </button>
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30">
                <MessageCircle className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="truncate text-base font-extrabold text-slate-900 dark:text-white">
                {activeId ? partnerName : ar ? "الرسائل الخاصة" : "Private Messages"}
              </h2>
              {activeId && partnerUsername && (
                <p className="truncate text-[11px] font-semibold text-sky-500" dir="ltr">
                  @{partnerUsername}
                </p>
              )}
              {!activeId && (
                <p className="text-[11px] font-semibold text-slate-400">
                  {ar ? "محادثات موثقة بالكود الخاص" : "Code-verified private chats"}
                </p>
              )}
            </div>
            {activeId && detailStatus && (
              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wide ${
                  detailStatus === "active"
                    ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-300"
                    : detailStatus === "pending" || detailStatus === "approved_waiting_code"
                      ? "bg-amber-500/15 text-amber-600 dark:text-amber-300"
                      : "bg-slate-500/15 text-slate-500 dark:text-slate-400"
                }`}
              >
                {statusLabel(detailStatus, ar)}
              </span>
            )}
            {activeId && detailStatus !== "blocked" && detailStatus !== "rejected" && (
              <button
                type="button"
                onClick={handleBlock}
                disabled={busyId === activeId}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-500/10 dark:hover:text-red-300"
                title={ar ? "إنهاء المحادثة" : "End chat"}
                aria-label={ar ? "إنهاء المحادثة" : "End chat"}
              >
                {busyId === activeId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Ban className="h-4 w-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/10 dark:hover:text-slate-200"
              aria-label={ar ? "إغلاق" : "Close"}
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex min-h-0 flex-1 flex-col">
          {activeId ? (
            /* ---------------- Conversation view ---------------- */
            detailLoading && !detail ? (
              <div className="flex flex-1 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-sky-400" />
              </div>
            ) : !detail ? (
              <div className="flex flex-1 items-center justify-center p-6 text-center text-sm font-semibold text-slate-400">
                {ar ? "تعذر تحميل المحادثة" : "Could not load the conversation"}
              </div>
            ) : (
              <>
                {/* Status / verification area */}
                {detailStatus === "pending" && (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/15">
                      <Clock className="h-8 w-8 text-amber-500" />
                    </div>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {iAmRequester
                        ? ar
                          ? `في انتظار موافقة ${partnerName}...`
                          : `Waiting for ${partnerName} to accept...`
                        : ar
                          ? `لديك طلب محادثة من ${partnerName}`
                          : `You have a chat request from ${partnerName}`}
                    </p>
                    {!iAmRequester && (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespond(activeId, true)}
                          disabled={busyId === activeId}
                          className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-60"
                        >
                          {busyId === activeId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                          {ar ? "موافقة" : "Accept"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespond(activeId, false)}
                          disabled={busyId === activeId}
                          className="rounded-2xl bg-slate-500/10 px-5 py-2.5 text-sm font-extrabold text-slate-500 transition hover:bg-slate-500/20 dark:text-slate-300"
                        >
                          {ar ? "رفض" : "Reject"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {detailStatus === "approved_waiting_code" && iAmRequester && (
                  <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-sky-500/15">
                      <KeyRound className="h-8 w-8 text-sky-500" />
                    </div>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {ar
                        ? `وافق ${partnerName} على الطلب. أدخل الكود الخاص به لبدء المحادثة`
                        : `${partnerName} accepted. Enter their private code to start chatting`}
                    </p>
                    <div className="flex w-full max-w-xs gap-2">
                      <input
                        value={codeInput}
                        onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === "Enter" && handleVerify()}
                        placeholder={ar ? "مثال: NZ-4829" : "e.g. NZ-4829"}
                        maxLength={12}
                        dir="ltr"
                        className="min-w-0 flex-1 rounded-2xl border border-sky-100 bg-white px-4 py-3 text-center font-mono text-lg font-black tracking-widest text-slate-800 outline-none transition focus:border-sky-300 focus:ring-2 focus:ring-sky-200/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:focus:border-sky-400/60"
                      />
                      <button
                        type="button"
                        onClick={handleVerify}
                        disabled={verifying || !codeInput.trim()}
                        className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 px-5 py-3 text-sm font-extrabold text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                        {ar ? "تحقق" : "Verify"}
                      </button>
                    </div>
                    {errorMsg && <p className="text-xs font-bold text-red-500">{errorMsg}</p>}
                    <p className="text-[11px] font-bold text-sky-500">
                      {ar
                        ? `كود ${partnerName} وصلك في الإشعارات — انسخه من هناك`
                        : `${partnerName}'s code was sent to your notifications — copy it from there`}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-400">
                      {ar ? "الكود الخاص بك (لمشاركته):" : "Your own code (to share):"}{" "}
                      <button type="button" onClick={copyMyCode} className="font-mono font-black text-sky-500 hover:underline" dir="ltr">
                        {myCode ?? "…"}
                      </button>
                    </p>
                  </div>
                )}

                {detailStatus === "approved_waiting_code" && !iAmRequester && (
                  <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/15">
                      <ShieldCheck className="h-8 w-8 text-emerald-500" />
                    </div>
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      {ar
                        ? `قبلت طلب ${partnerName}. شارك كودك الخاص معه ليفتح المحادثة`
                        : `You accepted ${partnerName}'s request. Share your private code with them to unlock the chat`}
                    </p>
                    <div className="w-full max-w-xs rounded-3xl border border-dashed border-sky-200 bg-sky-50/60 p-4 dark:border-sky-400/30 dark:bg-sky-500/[0.07]">
                      <p className="mb-1 text-[10px] font-black uppercase tracking-widest text-slate-400">
                        {ar ? "الكود الخاص بك" : "Your private code"}
                      </p>
                      <button
                        type="button"
                        onClick={copyMyCode}
                        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 font-mono text-xl font-black tracking-widest text-sky-600 shadow-sm transition hover:bg-sky-50 dark:bg-white/[0.06] dark:text-sky-300 dark:hover:bg-white/10"
                        dir="ltr"
                      >
                        {myCode ?? "…"}
                        {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                      </button>
                      <p className="mt-2 text-[10px] font-semibold text-slate-400">
                        {copied
                          ? ar ? "تم النسخ — أرسله للطالب" : "Copied — send it to the student"
                          : ar ? "اضغط للنسخ — أو ابعته بضغطة واحدة بالزرار تحت" : "Tap to copy — or send it with the button below"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleSendMyCode}
                      disabled={busyId === activeId || codeSent}
                      className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-500/30 transition hover:brightness-110 disabled:opacity-60"
                    >
                      {busyId === activeId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {codeSent
                        ? ar ? "تم إرسال الكود ✓" : "Code sent ✓"
                        : ar ? "إرسال الكود في إشعار للطالب" : "Send code via notification"}
                    </button>
                  </div>
                )}

                {(detailStatus === "rejected" || detailStatus === "blocked") && (
                  <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-slate-500/15">
                      <Ban className="h-8 w-8 text-slate-400" />
                    </div>
                    <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                      {detailStatus === "rejected"
                        ? ar ? "تم رفض طلب المحادثة" : "The chat request was rejected"
                        : ar ? "تم إنهاء هذه المحادثة" : "This conversation has ended"}
                    </p>
                  </div>
                )}

                {detailStatus === "active" && (
                  <>
                    {/* Messages */}
                    <div className="flex-1 space-y-2 overflow-y-auto px-3 py-4">
                      {detail.messages.length === 0 ? (
                        <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                          <MessageCircle className="h-10 w-10 text-sky-300 dark:text-sky-500/40" />
                          <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                            {ar ? "ابدأ المحادثة!" : "Say hello!"}
                          </p>
                        </div>
                      ) : (
                        detail.messages.map((m) => {
                          const isOwn = m.sender_id === user?.id;
                          return (
                            <div key={m.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                              <div
                                className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                                  isOwn
                                    ? "rounded-br-md bg-gradient-to-br from-sky-500 to-blue-600 text-white"
                                    : "rounded-bl-md border border-sky-100 bg-white/90 text-slate-800 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100"
                                }`}
                              >
                                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed" dir="auto">
                                  {m.content}
                                </p>
                                <div className={`mt-1 flex items-center gap-1 text-[10px] ${isOwn ? "text-white/80" : "text-slate-400"}`}>
                                  <span>{new Date(m.created_at).toLocaleTimeString(ar ? "ar-EG" : "en-US", { hour: "numeric", minute: "2-digit" })}</span>
                                  {isOwn && (m.is_read ? <CheckCheck className="h-3 w-3 text-sky-200" /> : <Check className="h-3 w-3" />)}
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                      <div ref={messagesEndRef} />
                    </div>

                    {/* Composer */}
                    <div className="shrink-0 border-t border-sky-100/80 bg-white/80 p-3 dark:border-white/10 dark:bg-[#131c2e]/80">
                      {errorMsg && (
                        <div className="mb-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300">
                          {errorMsg}
                        </div>
                      )}
                      <div className="flex items-end gap-2">
                        <textarea
                          value={input}
                          onChange={(e) => setInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              handleSend();
                            }
                          }}
                          maxLength={2000}
                          rows={1}
                          placeholder={ar ? "اكتب رسالتك..." : "Type a message..."}
                          className="max-h-28 min-h-[42px] flex-1 resize-none rounded-2xl border border-sky-100 bg-white/90 px-4 py-2.5 text-sm text-slate-800 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-sky-300 focus:ring-2 focus:ring-sky-200/60 dark:border-white/10 dark:bg-white/[0.06] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-sky-400/60 dark:focus:ring-sky-400/20"
                        />
                        <button
                          type="button"
                          onClick={handleSend}
                          disabled={!input.trim() || sending}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
                          aria-label={ar ? "إرسال" : "Send"}
                        >
                          {sending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send className={`h-5 w-5 ${language === "ar" ? "-scale-x-100" : ""}`} />}
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            )
          ) : peerFlow !== "idle" && peer ? (
            /* ---------------- New chat to peer ---------------- */
            <div className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
              <PartnerAvatar name={peer.name} avatarUrl={peer.avatarUrl} size="lg" />
              <div>
                <p className="text-base font-extrabold text-slate-900 dark:text-white">{peer.name}</p>
                {peer.username && (
                  <p className="text-xs font-semibold text-sky-500" dir="ltr">@{peer.username}</p>
                )}
              </div>
              {peerFlow === "confirm" ? (
                <>
                  <p className="max-w-xs text-sm font-semibold text-slate-500 dark:text-slate-400">
                    {ar
                      ? "المحادثة الخاصة بتحتاج موافقة الطالب + كود التحقق الخاص بيه. هتقدر تتكلموا بس بعد ما يوافق ويديك كوده."
                      : "Private chat requires the student's approval plus their secret code. You can only talk after they accept and share their code."}
                  </p>
                  {errorMsg && <p className="text-xs font-bold text-red-500">{errorMsg}</p>}
                  <button
                    type="button"
                    onClick={sendRequestToPeer}
                    disabled={peerBusy}
                    className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-blue-600 px-6 py-3 text-sm font-extrabold text-white shadow-lg shadow-sky-500/30 transition hover:brightness-110 disabled:opacity-60"
                  >
                    {peerBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                    {ar ? "طلب محادثة خاصة" : "Request Private Chat"}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15">
                    <Check className="h-7 w-7 text-emerald-500" />
                  </div>
                  <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                    {ar ? "تم إرسال الطلب — في انتظار موافقة الطالب" : "Request sent — waiting for the student to accept"}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setPeerFlow("idle");
                      refreshList();
                    }}
                    className="text-xs font-bold text-sky-500 hover:underline"
                  >
                    {ar ? "عرض المحادثات" : "View conversations"}
                  </button>
                </>
              )}
            </div>
          ) : (
            /* ---------------- Conversation list ---------------- */
            <div className="flex min-h-0 flex-1 flex-col">
              {/* Tabs */}
              <div className="flex shrink-0 gap-1 border-b border-slate-100 px-3 py-2 dark:border-white/10">
                {(
                  [
                    ["chats", ar ? "المحادثات" : "Chats", chatList.length],
                    ["requests", ar ? "الطلبات" : "Requests", incomingRequests.length + outgoingPending.length],
                  ] as const
                ).map(([key, label, count]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setListTab(key)}
                    className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
                      listTab === key
                        ? "bg-sky-500/10 text-sky-600 dark:text-sky-300"
                        : "text-slate-400 hover:bg-slate-50 dark:hover:bg-white/5"
                    }`}
                  >
                    {label}
                    {count > 0 && (
                      <span className="rounded-full bg-sky-500 px-1.5 py-px text-[9px] font-black text-white">{count}</span>
                    )}
                  </button>
                ))}
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto p-3">
                {conversations === null ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
                  </div>
                ) : listTab === "requests" ? (
                  incomingRequests.length === 0 && outgoingPending.length === 0 ? (
                    <EmptyState text={ar ? "مفيش طلبات محادثة" : "No chat requests"} />
                  ) : (
                    <div className="space-y-2">
                      {incomingRequests.map((c) => (
                        <div key={c.id} className="rounded-2xl border border-amber-200/70 bg-amber-50/50 p-3 dark:border-amber-400/20 dark:bg-amber-500/[0.06]">
                          <div className="flex items-center gap-3">
                            <PartnerAvatar name={c.partner_name} avatarUrl={c.partner_avatar_url} />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{c.partner_name}</p>
                              <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-300">
                                {ar ? "يريد محادثة خاصة معك" : "Wants a private chat"}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2.5 flex gap-2">
                            <button
                              type="button"
                              onClick={() => handleRespond(c.id, true)}
                              disabled={busyId === c.id}
                              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 px-3 py-2 text-xs font-extrabold text-white transition hover:brightness-110 disabled:opacity-60"
                            >
                              {busyId === c.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                              {ar ? "موافقة" : "Accept"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRespond(c.id, false)}
                              disabled={busyId === c.id}
                              className="flex-1 rounded-xl bg-slate-500/10 px-3 py-2 text-xs font-extrabold text-slate-500 transition hover:bg-slate-500/20 dark:text-slate-300"
                            >
                              {ar ? "رفض" : "Reject"}
                            </button>
                          </div>
                        </div>
                      ))}
                      {outgoingPending.map((c) => (
                        <div key={c.id} className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50/50 p-3 dark:border-sky-400/20 dark:bg-sky-500/[0.06]">
                          <PartnerAvatar name={c.partner_name} avatarUrl={c.partner_avatar_url} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{c.partner_name}</p>
                            <p className="text-[11px] font-semibold text-sky-600 dark:text-sky-300">
                              {c.status === "approved_waiting_code"
                                ? ar ? "وافق — أدخل الكود الخاص به" : "Accepted — enter their code"
                                : ar ? "في انتظار الموافقة..." : "Waiting for approval..."}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => openConversation(c.id)}
                            className="rounded-xl bg-sky-500/15 px-3 py-1.5 text-[11px] font-extrabold text-sky-600 transition hover:bg-sky-500/25 dark:text-sky-300"
                          >
                            {ar ? "فتح" : "Open"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )
                ) : chatList.length === 0 ? (
                  <EmptyState
                    text={ar ? "مفيش محادثات لسه — افتح قائمة الأعضاء واطلب محادثة خاصة" : "No chats yet — open the members list and request a private chat"}
                  />
                ) : (
                  <div className="space-y-1.5">
                    {chatList.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => openConversation(c.id)}
                        className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-start transition hover:bg-sky-50/70 dark:hover:bg-white/5"
                      >
                        <div className="relative shrink-0">
                          <PartnerAvatar name={c.partner_name} avatarUrl={c.partner_avatar_url} />
                          {c.unread_count > 0 && (
                            <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-black text-white">
                              {c.unread_count > 9 ? "9+" : c.unread_count}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-bold text-slate-800 dark:text-slate-100">{c.partner_name}</p>
                            {c.status !== "active" && (
                              <span className="shrink-0 rounded-full bg-slate-500/10 px-2 py-0.5 text-[9px] font-black text-slate-400">
                                {statusLabel(c.status, ar)}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-[11px] font-semibold text-slate-400">
                            {c.last_message
                              ? `${c.last_message_from_me ? (ar ? "أنت: " : "You: ") : ""}${c.last_message}`
                              : ar ? "لسه مفيش رسايل" : "No messages yet"}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Privacy hint */}
              <div className="flex shrink-0 items-center gap-2 border-t border-slate-100 px-4 py-2.5 dark:border-white/10">
                <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <p className="text-[10px] font-semibold text-slate-400">
                  {ar
                    ? "كل محادثة بتتفعل بكودك الخاص — كودك متاح في ملفك الشخصي"
                    : "Every chat is unlocked with your secret code — find it in your profile"}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-12 text-center">
      <Users className="h-9 w-9 text-slate-300 dark:text-slate-600" />
      <p className="text-sm font-semibold text-slate-400">{text}</p>
    </div>
  );
}
