import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { toast } from "react-hot-toast";
import { uploadToCloudinary } from "../lib/cloudinary";
import { ConfirmModal } from "./ui/ConfirmModal";
import {
  BookOpen,
  Package,
  Plus,
  Pencil,
  Trash2,
  Eye,
  CheckCircle,
  XCircle,
  Ban,
  Truck,
  Loader2,
  Upload,
  Image as ImageIcon,
  Search,
  X,
  ExternalLink,
  Inbox,
  FileText,
} from "lucide-react";
import {
  BOOK_FILE_ACCEPT,
  BOOK_FILE_MAX_BYTES,
  BOOK_PAYMENT_PROOFS_BUCKET,
  BOOK_STORE_FILES_BUCKET,
  formatBookPrice,
  sanitizeBookFileName,
  type BookStoreItem,
  type BookStoreRequest,
  type BookStoreRequestStatus,
  type BookFulfillmentMode,
} from "../lib/bookStore";

type TabKey = "books" | "requests";
type StatusFilter = BookStoreRequestStatus | "all";

interface BookRequestRow extends BookStoreRequest {
  book_title?: string;
  student_name?: string;
  student_email?: string;
  signed_url?: string | null;
}

interface BookFormState {
  id: string | null;
  title: string;
  description: string;
  price: string;
  fulfillment_mode: BookFulfillmentMode;
  stock_quantity: string;
  is_unlimited: boolean;
  is_active: boolean;
}

const EMPTY_FORM: BookFormState = {
  id: null,
  title: "",
  description: "",
  price: "0",
  fulfillment_mode: "both",
  stock_quantity: "1",
  is_unlimited: false,
  is_active: true,
};

const STATUS_FILTERS: { key: StatusFilter; ar: string; en: string }[] = [
  { key: "pending", ar: "قيد المراجعة", en: "Pending" },
  { key: "approved", ar: "مقبول", en: "Approved" },
  { key: "rejected", ar: "مرفوض", en: "Rejected" },
  { key: "cancelled", ar: "ملغي", en: "Cancelled" },
  { key: "all", ar: "الكل", en: "All" },
];

function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return "—";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function BookStoreTab() {
  const { user, adminRole } = useAuth();
  const { language } = useLanguage();
  const ar = language === "ar";

  const canManageAll = adminRole === "admin" || adminRole === "super_admin";
  const [subTab, setSubTab] = useState<TabKey>("books");
  const [items, setItems] = useState<BookStoreItem[]>([]);
  const [requests, setRequests] = useState<BookRequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("pending");

  // Book form modal
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<BookFormState>(EMPTY_FORM);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [bookFile, setBookFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const bookFileInputRef = useRef<HTMLInputElement>(null);

  // Delete confirm
  const [deletingItem, setDeletingItem] = useState<BookStoreItem | null>(null);
  const [, setDeleteBusy] = useState(false);

  // Request review
  const [selectedReq, setSelectedReq] = useState<BookRequestRow | null>(null);
  const [reqNote, setReqNote] = useState("");
  const [pendingAction, setPendingAction] = useState<"approved" | "rejected" | "cancelled" | "delivered" | null>(null);
  const [reviewBusy, setReviewBusy] = useState(false);

  const fetchItems = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("book_store_items")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      let rows = (data || []) as BookStoreItem[];
      if (!canManageAll && user?.id) {
        rows = rows.filter((b) => b.owner_id === user.id);
      }
      setItems(rows);
    } catch (err) {
      console.error("Error fetching book items:", err);
      toast.error(ar ? "فشل تحميل الكتب" : "Failed to load books");
    }
  }, [ar, canManageAll, user?.id]);

  const fetchRequests = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from("book_store_requests")
        .select("*, book_store_items(title, owner_id)")
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;

      const rows = (data || []) as any[];
      const userIds = [...new Set(rows.map((r) => r.user_id).filter(Boolean))];
      let profilesMap: Record<string, { full_name: string | null; email: string | null }> = {};
      if (userIds.length > 0) {
        const { data: profilesData } = await supabase
          .from("profiles")
          .select("id, full_name, email")
          .in("id", userIds);
        if (profilesData) {
          profilesMap = Object.fromEntries(profilesData.map((p: any) => [p.id, p]));
        }
      }

      const withMeta = await Promise.all(
        rows.map(async (r) => {
          let signed_url: string | null = null;
          if (r.proof_image_path) {
            try {
              const { data: signed } = await supabase.storage
                .from(BOOK_PAYMENT_PROOFS_BUCKET)
                .createSignedUrl(r.proof_image_path, 3600);
              signed_url = signed?.signedUrl || null;
            } catch {
              signed_url = null;
            }
          }
          const profile = profilesMap[r.user_id];
          return {
            ...r,
            book_title: r.book_store_items?.title || "—",
            student_name: profile?.full_name || profile?.email || "Student",
            student_email: profile?.email || "",
            signed_url,
          } as BookRequestRow;
        })
      );

      setRequests(withMeta);
    } catch (err) {
      console.error("Error fetching book requests:", err);
      toast.error(ar ? "فشل تحميل الطلبات" : "Failed to load requests");
    }
  }, [ar]);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchItems(), fetchRequests()]).finally(() => setLoading(false));
  }, [fetchItems, fetchRequests]);

  // ---------- Book form ----------

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setCoverFile(null);
    setCoverPreview(null);
    setBookFile(null);
    setFormOpen(true);
  };

  const openEdit = (item: BookStoreItem) => {
    setForm({
      id: item.id,
      title: item.title,
      description: item.description || "",
      price: String(item.price ?? 0),
      fulfillment_mode: item.fulfillment_mode,
      stock_quantity: String(item.stock_quantity ?? 1),
      is_unlimited: item.is_unlimited,
      is_active: item.is_active,
    });
    setCoverFile(null);
    setCoverPreview(item.cover_image_url || null);
    setBookFile(null);
    setFormOpen(true);
  };

  const handleCoverChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(f.type)) {
      toast.error(ar ? "صيغة الغلاف غير مدعومة" : "Unsupported cover image type");
      return;
    }
    setCoverFile(f);
    setCoverPreview((prev) => {
      if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
      return URL.createObjectURL(f);
    });
  };

  const handleBookFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > BOOK_FILE_MAX_BYTES) {
      toast.error(ar ? "حجم الملف أكبر من 50 ميجابايت" : "File is larger than 50MB");
      return;
    }
    setBookFile(f);
  };

  const uploadBookFile = async (bookId: string, file: File) => {
    if (!user?.id) throw new Error("Not authenticated");
    const safeName = sanitizeBookFileName(file.name);
    const path = `${user.id}/${bookId}/${Date.now()}-${safeName}`;
    const ext = safeName.split(".").pop()?.toLowerCase() || "";
    const contentType =
      ext === "pdf" ? "application/pdf"
      : ext === "epub" ? "application/epub+zip"
      : ext === "zip" ? "application/zip"
      : ext === "doc" ? "application/msword"
      : ext === "docx" ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : ext === "ppt" ? "application/vnd.ms-powerpoint"
      : ext === "pptx" ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      : "application/octet-stream";
    const { error } = await supabase.storage
      .from(BOOK_STORE_FILES_BUCKET)
      .upload(path, file, { contentType, upsert: false });
    if (error) throw error;
    return { path, name: file.name, size: file.size };
  };

  const handleSave = async () => {
    if (!user?.id) {
      toast.error(ar ? "يجب تسجيل الدخول" : "You must be logged in");
      return;
    }
    if (!form.title.trim()) {
      toast.error(ar ? "عنوان الكتاب مطلوب" : "Book title is required");
      return;
    }
    const price = parseFloat(form.price);
    if (Number.isNaN(price) || price < 0) {
      toast.error(ar ? "سعر غير صالح" : "Invalid price");
      return;
    }
    const stock = parseInt(form.stock_quantity, 10);
    if (!form.is_unlimited && (Number.isNaN(stock) || stock < 0)) {
      toast.error(ar ? "الكمية غير صالحة" : "Invalid stock quantity");
      return;
    }

    setSaving(true);
    try {
      // 1) Cover image → Cloudinary (public URL)
      let coverUrl: string | null = form.id
        ? items.find((b) => b.id === form.id)?.cover_image_url || null
        : null;
      if (coverFile) {
        const result = await uploadToCloudinary(coverFile, {
          folder: "book-store-covers",
          resourceType: "image",
        });
        coverUrl = result.url;
      }

      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        price,
        fulfillment_mode: form.fulfillment_mode,
        stock_quantity: form.is_unlimited ? 0 : (Number.isNaN(stock) ? 0 : stock),
        is_unlimited: form.is_unlimited,
        is_active: form.is_active,
        cover_image_url: coverUrl,
      };

      let bookId = form.id;
      if (bookId) {
        const { error } = await supabase
          .from("book_store_items")
          .update(payload)
          .eq("id", bookId);
        if (error) throw error;
      } else {
        const { data, error } = await supabase
          .from("book_store_items")
          .insert(payload)
          .select("id")
          .single();
        if (error) throw error;
        bookId = data.id;
      }

      // 2) Book file → private storage bucket
      if (bookFile && bookId) {
        const uploaded = await uploadBookFile(bookId, bookFile);
        const { error } = await supabase
          .from("book_store_items")
          .update({
            file_path: uploaded.path,
            file_name: uploaded.name,
            file_size: uploaded.size,
          })
          .eq("id", bookId);
        if (error) throw error;
      }

      toast.success(ar ? "تم حفظ الكتاب" : "Book saved");
      setFormOpen(false);
      fetchItems();
      fetchRequests();
    } catch (err: any) {
      console.error("Error saving book:", err);
      toast.error(err?.message || (ar ? "فشل حفظ الكتاب" : "Failed to save book"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingItem) return;
    setDeleteBusy(true);
    try {
      // Remove stored file first (best effort), then the row (cascades requests)
      if (deletingItem.file_path) {
        await supabase.storage.from(BOOK_STORE_FILES_BUCKET).remove([deletingItem.file_path]);
      }
      const { error } = await supabase
        .from("book_store_items")
        .delete()
        .eq("id", deletingItem.id);
      if (error) throw error;
      toast.success(ar ? "تم حذف الكتاب" : "Book deleted");
      setDeletingItem(null);
      fetchItems();
      fetchRequests();
    } catch (err) {
      console.error("Error deleting book:", err);
      toast.error(ar ? "فشل حذف الكتاب" : "Failed to delete book");
    } finally {
      setDeleteBusy(false);
    }
  };

  // ---------- Request review ----------

  const openReview = (req: BookRequestRow) => {
    setSelectedReq(req);
    setReqNote(req.admin_note || "");
    setPendingAction(null);
  };

  const handleReview = async () => {
    if (!selectedReq || !pendingAction || reviewBusy) return;
    if (pendingAction === "rejected" && !reqNote.trim()) {
      toast.error(ar ? "يرجى كتابة سبب الرفض" : "Please enter a rejection reason");
      return;
    }
    setReviewBusy(true);
    try {
      const rpcName = pendingAction === "delivered"
        ? "mark_book_store_request_delivered"
        : "review_book_store_request";
      const args = pendingAction === "delivered"
        ? { p_request_id: selectedReq.id }
        : {
            p_request_id: selectedReq.id,
            p_new_status: pendingAction,
            p_note: reqNote.trim() || null,
          };
      const { data, error } = await supabase.rpc(rpcName, args);
      if (error) throw error;
      if (data && data.success === false) throw new Error(data.message || "Action failed");

      toast.success(
        pendingAction === "approved"
          ? ar ? "تمت الموافقة على الطلب" : "Request approved"
          : pendingAction === "rejected"
          ? ar ? "تم رفض الطلب" : "Request rejected"
          : pendingAction === "delivered"
          ? ar ? "تم تسجيل الطلب كمُسلَّم" : "Request marked as delivered"
          : ar ? "تم إلغاء الموافقة على الطلب" : "Approval revoked"
      );
      setSelectedReq(null);
      setPendingAction(null);
      setReqNote("");
      fetchRequests();
      fetchItems();
    } catch (err: any) {
      console.error("Error reviewing book request:", err);
      toast.error(err?.message || (ar ? "فشلت مراجعة الطلب" : "Failed to review request"));
    } finally {
      setReviewBusy(false);
    }
  };

  // ---------- Derived ----------

  const pendingCount = requests.filter((r) => r.status === "pending").length;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((b) => b.title.toLowerCase().includes(q) || b.description?.toLowerCase().includes(q));
  }, [items, search]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests.filter((r) => {
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      const matchesSearch =
        !q ||
        r.book_title?.toLowerCase().includes(q) ||
        r.student_name?.toLowerCase().includes(q) ||
        r.student_email?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [requests, search, statusFilter]);

  const statusBadge = (status: BookStoreRequestStatus) => {
    const map: Record<BookStoreRequestStatus, { ar: string; en: string; cls: string }> = {
      pending: { ar: "قيد المراجعة", en: "Pending", cls: "bg-amber-100 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/30" },
      approved: { ar: "مقبول", en: "Approved", cls: "bg-emerald-100 text-emerald-800 border-emerald-200" },
      rejected: { ar: "مرفوض", en: "Rejected", cls: "bg-red-100 text-red-800 border-red-200" },
      cancelled: { ar: "ملغي", en: "Cancelled", cls: "bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-400 border-slate-200 dark:border-white/10" },
    };
    const s = map[status];
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold border ${s.cls}`}>
        {ar ? s.ar : s.en}
      </span>
    );
  };

  const modeLabel = (mode: BookFulfillmentMode) => {
    if (mode === "both") return ar ? "حجز أو شراء" : "Reserve or buy";
    if (mode === "reserve") return ar ? "حجز" : "Reserve";
    return ar ? "شراء" : "Purchase";
  };

  if (loading) {
    return (
      <div className="py-12 text-center">
        <Loader2 className="w-10 h-10 text-amber-500 animate-spin mx-auto mb-4" />
        <p className="text-slate-500 dark:text-slate-400">{ar ? "جاري تحميل متجر الكتب..." : "Loading book store..."}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center">
          <BookOpen className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-slate-100 leading-tight">
            {ar ? "متجر الكتب" : "Book Store"}
          </h2>
          <p className="text-sm text-slate-400 dark:text-slate-500 mt-0.5">
            {ar ? "أضف كتبك وراجع طلبات الحجز والشراء" : "Add your books and review reservation/purchase requests"}
          </p>
        </div>
      </div>

      {/* Sub tabs */}
      <div className="flex gap-2">
        <button
          onClick={() => setSubTab("books")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition ${
            subTab === "books"
              ? "bg-amber-500 text-white"
              : "bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-300"
          }`}
        >
          <Package className="w-4 h-4 inline-block me-1.5 -mt-0.5" />
          {ar ? "كتبي" : "My Books"} ({items.length})
        </button>
        <button
          onClick={() => setSubTab("requests")}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition relative ${
            subTab === "requests"
              ? "bg-amber-500 text-white"
              : "bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-300"
          }`}
        >
          <Inbox className="w-4 h-4 inline-block me-1.5 -mt-0.5" />
          {ar ? "الطلبات" : "Requests"}
          {pendingCount > 0 && (
            <span className="ms-1.5 inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold">
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      {/* Search */}
      <div className="relative w-full md:w-96">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
        <input
          type="text"
          placeholder={subTab === "books"
            ? (ar ? "بحث في الكتب..." : "Search books...")
            : (ar ? "بحث بالكتاب أو الطالب..." : "Search by book or student...")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pr-10 pl-4 py-2 border border-slate-200 dark:border-white/10 rounded-lg bg-white dark:bg-[#0B1530] text-slate-700 dark:text-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition"
        />
      </div>

      {/* ===== BOOKS TAB ===== */}
      {subTab === "books" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600 transition shadow-md"
            >
              <Plus className="w-4 h-4" />
              {ar ? "إضافة كتاب" : "Add book"}
            </button>
          </div>

          {filteredItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.03] p-12 text-center">
              <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 dark:text-slate-400">
                {ar ? "لا توجد كتب بعد — أضف أول كتاب لبيعته أو حجزه." : "No books yet — add your first book to sell or reserve."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredItems.map((book) => (
                <div key={book.id} className={`rounded-2xl border bg-white dark:bg-[#0B1530] overflow-hidden ${book.is_active ? "border-slate-200 dark:border-white/10" : "border-slate-200 dark:border-white/10 opacity-60"}`}>
                  <div className="h-40 bg-slate-100 dark:bg-white/[0.05] overflow-hidden">
                    {book.cover_image_url ? (
                      <img src={book.cover_image_url} alt={book.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <BookOpen className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-bold text-slate-800 dark:text-slate-100 line-clamp-1">{book.title}</h3>
                      {!book.is_active && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 dark:bg-white/10 text-slate-500 dark:text-slate-400">{ar ? "مخفي" : "Hidden"}</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">{modeLabel(book.fulfillment_mode)}</span>
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">{formatBookPrice(book.price, ar)}</span>
                      {!book.is_unlimited && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">{ar ? `كمية: ${book.stock_quantity}` : `Stock: ${book.stock_quantity}`}</span>
                      )}
                      {book.file_name && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 inline-flex items-center gap-1">
                          <FileText className="w-3 h-3" /> {book.file_name}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button onClick={() => openEdit(book)} className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-300 transition">
                        <Pencil className="w-3.5 h-3.5" /> {ar ? "تعديل" : "Edit"}
                      </button>
                      <button onClick={() => setDeletingItem(book)} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/10 transition">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===== REQUESTS TAB ===== */}
      {subTab === "requests" && (
        <div className="space-y-4">
          <div className="flex gap-2 overflow-x-auto pb-1">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.key}
                onClick={() => setStatusFilter(f.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  statusFilter === f.key
                    ? "bg-amber-500 text-white"
                    : "bg-white dark:bg-[#0B1530] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-300"
                }`}
              >
                {ar ? f.ar : f.en}
                {f.key === "pending" && pendingCount > 0 && (
                  <span className="ms-1.5 inline-flex items-center justify-center min-w-[1.1rem] h-4 px-1 rounded-full bg-red-500 text-white text-[9px] font-bold">{pendingCount}</span>
                )}
              </button>
            ))}
          </div>

          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.03] p-12 text-center">
              <Inbox className="w-12 h-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 dark:text-slate-400">
                {ar ? "لا توجد طلبات مطابقة" : "No matching requests"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredRequests.map((req) => (
                <div key={req.id} className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0B1530] p-4">
                  <div className="flex flex-col md:flex-row items-center gap-4">
                    <button
                      onClick={() => openReview(req)}
                      className="shrink-0 w-16 h-16 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/[0.07] flex items-center justify-center hover:border-amber-400 transition-colors"
                    >
                      {req.signed_url ? (
                        <img src={req.signed_url} alt="Proof" className="w-full h-full object-cover" />
                      ) : (
                        <Eye className="w-5 h-5 text-slate-300" />
                      )}
                    </button>
                    <div className="flex-1 min-w-0 w-full">
                      <div className="flex justify-between items-start mb-1.5 gap-2">
                        <div className="min-w-0">
                          <h3 className="font-bold text-slate-800 dark:text-slate-100 truncate">{req.book_title}</h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{req.student_name} <span dir="ltr">({req.student_email})</span></p>
                        </div>
                        {statusBadge(req.status)}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className={`font-bold ${req.request_type === "purchase" ? "text-amber-700 dark:text-amber-200" : "text-sky-700 dark:text-sky-300"}`}>
                          {req.request_type === "purchase" ? (ar ? "شراء" : "Purchase") : (ar ? "حجز" : "Reservation")}
                        </span>
                        {req.amount != null && (
                          <>
                            <span>•</span>
                            <span>{formatBookPrice(req.amount, ar)}</span>
                          </>
                        )}
                        {req.sender_phone && (
                          <>
                            <span>•</span>
                            <span dir="ltr">{req.sender_phone}</span>
                          </>
                        )}
                        {req.delivered_at && (
                          <>
                            <span>•</span>
                            <span className="text-emerald-600 dark:text-emerald-300">{ar ? "تم التسليم" : "Delivered"}</span>
                          </>
                        )}
                        <span>•</span>
                        <span>{new Date(req.created_at).toLocaleDateString(ar ? "ar-EG" : "en-US")}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => openReview(req)}
                      className="px-4 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-amber-400 hover:text-amber-600 dark:hover:text-amber-300 transition"
                    >
                      {ar ? "مراجعة" : "Review"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===== BOOK FORM MODAL ===== */}
      {formOpen && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => setFormOpen(false)}>
          <div
            className="bg-white dark:bg-[#0B1530] rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                  {form.id ? (ar ? "تعديل كتاب" : "Edit book") : (ar ? "إضافة كتاب" : "Add book")}
                </h3>
                <button onClick={() => setFormOpen(false)} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Cover */}
              <div>
                <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                  <ImageIcon className="w-4 h-4 inline-block me-1 -mt-0.5" />
                  {ar ? "صورة الغلاف" : "Cover image"}
                </label>
                <input ref={coverInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={handleCoverChange} className="hidden" />
                {coverPreview ? (
                  <div className="relative w-full h-44 rounded-xl overflow-hidden border border-slate-200 dark:border-white/10">
                    <img src={coverPreview} alt="Cover" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => { setCoverFile(null); setCoverPreview(form.id ? items.find(b => b.id === form.id)?.cover_image_url || null : null); if (coverInputRef.current) coverInputRef.current.value = ""; }}
                      className="absolute top-2 end-2 p-1.5 bg-white/90 dark:bg-black/50 rounded-lg"
                    >
                      <X className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                ) : (
                  <button type="button" onClick={() => coverInputRef.current?.click()} className="w-full border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-amber-400 rounded-xl p-6 flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400 transition">
                    <Upload className="w-7 h-7" />
                    <span className="text-sm font-semibold">{ar ? "اضغط لاختيار صورة الغلاف" : "Choose cover image"}</span>
                  </button>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "عنوان الكتاب" : "Book title"} <span className="text-red-500">*</span>
                  </label>
                  <input
                    value={form.title}
                    onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "السعر (ج.م)" : "Price (EGP)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.price}
                    onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "طريقة التوفير" : "Fulfillment"}
                  </label>
                  <select
                    value={form.fulfillment_mode}
                    onChange={(e) => setForm((f) => ({ ...f, fulfillment_mode: e.target.value as BookFulfillmentMode }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30"
                  >
                    <option value="both">{ar ? "حجز أو شراء" : "Reserve or buy"}</option>
                    <option value="reserve">{ar ? "حجز فقط" : "Reserve only"}</option>
                    <option value="purchase">{ar ? "شراء فقط" : "Purchase only"}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "الكمية المتاحة" : "Stock quantity"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.stock_quantity}
                    disabled={form.is_unlimited}
                    onChange={(e) => setForm((f) => ({ ...f, stock_quantity: e.target.value }))}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 disabled:opacity-50"
                  />
                </div>
                <div className="flex items-end gap-4">
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_unlimited}
                      onChange={(e) => setForm((f) => ({ ...f, is_unlimited: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500/30"
                    />
                    {ar ? "كمية غير محدودة" : "Unlimited stock"}
                  </label>
                  <label className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.is_active}
                      onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
                      className="w-4 h-4 rounded border-slate-300 text-amber-500 focus:ring-amber-500/30"
                    />
                    {ar ? "ظاهر في المتجر" : "Visible in store"}
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    {ar ? "وصف الكتاب" : "Description"}
                  </label>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    rows={3}
                    maxLength={2000}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-white/15 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/30 resize-none"
                  />
                </div>

                {/* Book file */}
                <div className="sm:col-span-2">
                  <label className="block text-sm font-bold text-slate-700 dark:text-slate-300 mb-2">
                    <FileText className="w-4 h-4 inline-block me-1 -mt-0.5" />
                    {ar ? "ملف الكتاب (PDF / EPUB / DOC / ZIP — حتى 50MB)" : "Book file (PDF / EPUB / DOC / ZIP — up to 50MB)"}
                  </label>
                  {form.id && items.find((b) => b.id === form.id)?.file_name && !bookFile && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-300 mb-2">
                      {ar ? "الملف الحالي:" : "Current file:"} {items.find((b) => b.id === form.id)?.file_name}
                    </p>
                  )}
                  <input ref={bookFileInputRef} type="file" accept={BOOK_FILE_ACCEPT} onChange={handleBookFileChange} className="hidden" />
                  {bookFile ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] px-4 py-3">
                      <span className="text-sm text-slate-700 dark:text-slate-200 truncate flex items-center gap-2">
                        <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                        {bookFile.name} <span className="text-xs text-slate-400">({formatBytes(bookFile.size)})</span>
                      </span>
                      <button type="button" onClick={() => { setBookFile(null); if (bookFileInputRef.current) bookFileInputRef.current.value = ""; }} className="text-red-500 hover:text-red-600">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <button type="button" onClick={() => bookFileInputRef.current?.click()} className="w-full border-2 border-dashed border-slate-300 dark:border-white/15 hover:border-amber-400 rounded-xl p-5 flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400 transition">
                      <Upload className="w-6 h-6" />
                      <span className="text-sm font-semibold">{ar ? "اضغط لرفع ملف الكتاب" : "Click to upload book file"}</span>
                    </button>
                  )}
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    {ar ? "الملف بيتحفظ في مساحة خاصة ومش بيتاح غير للمشترين المقبولين." : "The file is stored privately and only available to approved buyers."}
                  </p>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleSave}
                  disabled={saving}
                  className="flex-1 py-3 rounded-xl font-extrabold text-white bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 transition disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {ar ? "حفظ" : "Save"}
                </button>
                <button
                  onClick={() => setFormOpen(false)}
                  className="px-6 py-3 rounded-xl font-bold border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/[0.05] transition"
                >
                  {ar ? "إلغاء" : "Cancel"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== REQUEST REVIEW MODAL ===== */}
      {selectedReq && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 z-50" onClick={() => { setSelectedReq(null); setPendingAction(null); setReqNote(""); }}>
          <div
            className="bg-white dark:bg-[#0B1530] rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 dark:border-white/10 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {ar ? "مراجعة طلب متجر الكتب" : "Review Book Store Request"}
                  </h3>
                  <p className="text-xs font-bold text-amber-600 dark:text-amber-300">{selectedReq.book_title}</p>
                </div>
                <button onClick={() => { setSelectedReq(null); setPendingAction(null); setReqNote(""); }} className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-white/[0.07]">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="h-px bg-slate-200 dark:bg-white/[0.10] mb-4" />

              {selectedReq.proof_image_path && (
                <div className="mb-4">
                  {selectedReq.signed_url ? (
                    <a href={selectedReq.signed_url} target="_blank" rel="noopener noreferrer">
                      <img src={selectedReq.signed_url} alt="Proof" className="w-full max-h-80 object-contain rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] cursor-zoom-in" />
                    </a>
                  ) : (
                    <div className="w-full h-40 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.04] flex items-center justify-center text-slate-400 text-sm">
                      {ar ? "تعذر تحميل الصورة" : "Could not load image"}
                    </div>
                  )}
                  {selectedReq.signed_url && (
                    <a href={selectedReq.signed_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-bold text-amber-600 dark:text-amber-300 hover:text-amber-700 mt-2">
                      <ExternalLink className="w-3.5 h-3.5" />
                      {ar ? "فتح الصورة في تبويب جديد" : "Open image in new tab"}
                    </a>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "الطالب" : "Student"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{selectedReq.student_name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400" dir="ltr">{selectedReq.student_email}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "النوع" : "Type"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">
                    {selectedReq.request_type === "purchase" ? (ar ? "شراء" : "Purchase") : (ar ? "حجز" : "Reservation")}
                  </p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "المبلغ" : "Amount"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{formatBookPrice(selectedReq.amount, ar)}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "رقم المرسل" : "Sender phone"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100" dir="ltr">{selectedReq.sender_phone || "—"}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "تاريخ الطلب" : "Submitted"}</p>
                  <p className="font-bold text-slate-800 dark:text-slate-100">{new Date(selectedReq.created_at).toLocaleString(ar ? "ar-EG" : "en-US")}</p>
                </div>
                <div className="bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                  <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "الحالة" : "Status"}</p>
                  <div>{statusBadge(selectedReq.status)}</div>
                </div>
                {selectedReq.notes && (
                  <div className="col-span-2 bg-slate-50 dark:bg-white/[0.04] rounded-xl p-3">
                    <p className="text-xs text-slate-400 dark:text-slate-500 mb-1">{ar ? "ملاحظات الطالب" : "Student notes"}</p>
                    <p className="text-sm text-slate-700 dark:text-slate-200">{selectedReq.notes}</p>
                  </div>
                )}
                {selectedReq.admin_note && (
                  <div className="col-span-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl p-3">
                    <p className="text-xs text-amber-600 dark:text-amber-300 mb-1">{ar ? "ملاحظة سابقة" : "Previous note"}</p>
                    <p className="text-sm text-amber-800 dark:text-amber-200">{selectedReq.admin_note}</p>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between gap-3 flex-wrap">
                {selectedReq.status === "pending" && (
                  <div className="flex gap-2 flex-wrap">
                    <button onClick={() => setPendingAction("approved")} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition">
                      <CheckCircle className="w-4 h-4" /> {ar ? "قبول" : "Approve"}
                    </button>
                    <button onClick={() => setPendingAction("rejected")} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-red-600 hover:bg-red-700 text-white transition">
                      <XCircle className="w-4 h-4" /> {ar ? "رفض" : "Reject"}
                    </button>
                    <button onClick={() => setPendingAction("cancelled")} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-slate-600 hover:bg-slate-700 text-white transition">
                      <Ban className="w-4 h-4" /> {ar ? "إلغاء" : "Cancel"}
                    </button>
                  </div>
                )}
                {selectedReq.status === "approved" && (
                  <div className="flex gap-2 flex-wrap">
                    {!selectedReq.delivered_at && (
                      <button onClick={() => { setReqNote(""); setPendingAction("delivered"); }} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-sky-600 hover:bg-sky-700 text-white transition">
                        <Truck className="w-4 h-4" /> {ar ? "تحديد كمُسلَّم" : "Mark delivered"}
                      </button>
                    )}
                    <button onClick={() => setPendingAction("cancelled")} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold bg-slate-600 hover:bg-slate-700 text-white transition">
                      <Ban className="w-4 h-4" /> {ar ? "إلغاء الموافقة" : "Revoke approval"}
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4">
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-400 mb-1.5">
                  {ar ? "ملاحظة / سبب الإجراء" : "Note / reason"}
                  {pendingAction === "rejected" && <span className="text-red-500"> *</span>}
                </label>
                <textarea
                  value={reqNote}
                  onChange={(e) => setReqNote(e.target.value)}
                  rows={2}
                  maxLength={1000}
                  placeholder={ar ? "اكتب ملاحظة للطالب..." : "Write a note for the student..."}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-white/15 rounded-xl text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/40 focus:border-amber-500 transition resize-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===== CONFIRM MODALS ===== */}
      <ConfirmModal
        isOpen={!!pendingAction && pendingAction !== "delivered"}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleReview}
        title={pendingAction === "approved"
          ? (ar ? "قبول طلب المتجر" : "Approve store request")
          : pendingAction === "rejected"
          ? (ar ? "رفض طلب المتجر" : "Reject store request")
          : (ar ? "إلغاء الموافقة" : "Revoke approval")}
        message={pendingAction === "approved"
          ? (ar
              ? `سيتم قبول طلب ${selectedReq?.student_name} — ${selectedReq?.request_type === "purchase" ? "هيقدر يحمل الكتاب بعد الموافقة." : "حجزه هيبقى مؤكد."}`
              : `${selectedReq?.student_name}'s request will be approved.`)
          : pendingAction === "rejected"
          ? (ar ? `سيتم رفض الطلب. ${reqNote.trim() ? `السبب: ${reqNote.trim()}` : ""}` : `The request will be rejected. ${reqNote.trim() ? `Reason: ${reqNote.trim()}` : ""}`)
          : (ar ? "سيتم إلغاء الموافقة على الطلب." : "The approval will be revoked.")}
        confirmLabel={pendingAction === "approved" ? (ar ? "قبول" : "Approve")
          : pendingAction === "rejected" ? (ar ? "رفض" : "Reject")
          : (ar ? "إلغاء" : "Revoke")}
        cancelLabel={ar ? "تراجع" : "Go back"}
        variant={pendingAction === "approved" ? "warning" : "danger"}
      />

      {/* Mark delivered confirm (uses same modal via pendingAction) */}
      <ConfirmModal
        isOpen={pendingAction === "delivered"}
        onCancel={() => setPendingAction(null)}
        onConfirm={handleReview}
        title={ar ? "تحديد كمُسلَّم" : "Mark as delivered"}
        message={ar
          ? `سيتم تسجيل طلب ${selectedReq?.student_name} كمسَلَّم.`
          : `${selectedReq?.student_name}'s request will be marked as delivered.`}
        confirmLabel={ar ? "تأكيد" : "Confirm"}
        cancelLabel={ar ? "تراجع" : "Go back"}
        variant="warning"
      />

      {/* Delete book confirm */}
      <ConfirmModal
        isOpen={!!deletingItem}
        onCancel={() => setDeletingItem(null)}
        onConfirm={handleDelete}
        title={ar ? "حذف الكتاب" : "Delete book"}
        message={ar
          ? `سيتم حذف "${deletingItem?.title}" نهائيًا مع ملفه وكل طلباته. ده مش بيتراجع عنه.`
          : `"${deletingItem?.title}" and its file and all requests will be permanently deleted.`}
        confirmLabel={ar ? "حذف" : "Delete"}
        cancelLabel={ar ? "تراجع" : "Go back"}
        variant="danger"
      />
    </div>
  );
}

export default BookStoreTab;
