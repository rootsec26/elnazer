import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAuth } from "../contexts/AuthContext";
import { useLanguage } from "../contexts/LanguageContext";
import { toast } from "react-hot-toast";
import {
  BookOpen,
  Download,
  Loader2,
  Search,
  Store,
  X,
} from "lucide-react";
import { BookRequestModal } from "../components/book-store/BookRequestModal";
import {
  BOOK_STORE_FILES_BUCKET,
  canPurchaseBook,
  canReserveBook,
  formatBookPrice,
  type BookStoreItem,
  type BookStoreRequest,
  type BookStoreRequestType,
} from "../lib/bookStore";

interface OwnerProfile {
  id: string;
  display_name?: string | null;
  username?: string | null;
  avatar_url?: string | null;
}

export default function BookStorePage() {
  const { user, adminRole } = useAuth();
  const { language } = useLanguage();
  const navigate = useNavigate();
  const ar = language === "ar";

  const [books, setBooks] = useState<BookStoreItem[]>([]);
  const [owners, setOwners] = useState<Record<string, OwnerProfile>>({});
  const [requests, setRequests] = useState<BookStoreRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedBook, setSelectedBook] = useState<BookStoreItem | null>(null);
  const [requestBook, setRequestBook] = useState<BookStoreItem | null>(null);
  const [requestType, setRequestType] = useState<BookStoreRequestType | undefined>(undefined);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("book_store_items")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (error) throw error;

      const items = (data || []) as BookStoreItem[];
      setBooks(items);

      const ownerIds = [...new Set(items.map((b) => b.owner_id).filter(Boolean))];
      if (ownerIds.length > 0) {
        const { data: profiles } = await supabase
          .from("public_profiles_safe")
          .select("id, display_name, username, avatar_url")
          .in("id", ownerIds);
        setOwners(Object.fromEntries((profiles || []).map((p: any) => [p.id, p as OwnerProfile])));
      } else {
        setOwners({});
      }
    } catch (err) {
      console.error("Error fetching book store:", err);
      toast.error(ar ? "مش قادرين نحمّل المتجر دلوقتي." : "Could not load the book store.");
      setBooks([]);
    } finally {
      setLoading(false);
    }
  }, [ar]);

  const fetchMyRequests = useCallback(async () => {
    if (!user?.id) {
      setRequests([]);
      return;
    }
    try {
      const { data, error } = await supabase
        .from("book_store_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(300);
      if (error) throw error;
      setRequests((data || []) as BookStoreRequest[]);
    } catch (err) {
      console.error("Error fetching book requests:", err);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchBooks();
    fetchMyRequests();
  }, [fetchBooks, fetchMyRequests]);

  const latestRequestByBook = useMemo(() => {
    const map = new Map<string, Partial<Record<BookStoreRequestType, BookStoreRequest>>>();
    for (const req of requests) {
      const current = map.get(req.book_id) || {};
      if (!current[req.request_type]) current[req.request_type] = req;
      map.set(req.book_id, current);
    }
    return map;
  }, [requests]);

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter((book) =>
      book.title.toLowerCase().includes(q) ||
      book.description?.toLowerCase().includes(q) ||
      owners[book.owner_id]?.display_name?.toLowerCase().includes(q) ||
      owners[book.owner_id]?.username?.toLowerCase().includes(q)
    );
  }, [books, search, owners]);

  const ownerName = (book: BookStoreItem) => {
    const owner = owners[book.owner_id];
    return owner?.display_name || owner?.username || (ar ? "المتجر" : "Store");
  };

  const modeLabel = (mode: BookStoreItem["fulfillment_mode"]) => {
    if (mode === "both") return ar ? "حجز أو شراء" : "Reserve or buy";
    if (mode === "reserve") return ar ? "حجز" : "Reservation";
    return ar ? "شراء" : "Purchase";
  };

  const requestBadge = (book: BookStoreItem) => {
    const reqs = latestRequestByBook.get(book.id);
    const purchase = reqs?.purchase;
    const reserve = reqs?.reserve;
    const active = [purchase, reserve].find((r) => r && ["pending", "approved"].includes(r.status));
    if (!active) return null;
    const labels: Record<string, string> = {
      pending: ar ? "قيد المراجعة" : "Under review",
      approved: active.request_type === "purchase" ? (ar ? "تم الشراء" : "Purchased") : (ar ? "محجوز" : "Reserved"),
    };
    return (
      <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full ${
        active.status === "approved"
          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300"
          : "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
      }`}>
        {labels[active.status] || active.status}
      </span>
    );
  };

  const downloadBook = async (book: BookStoreItem) => {
    if (!book.file_path) {
      toast.error(ar ? "ملف الكتاب مش مرفوع لسه." : "Book file is not available yet.");
      return;
    }
    setDownloadingId(book.id);
    try {
      const { data, error } = await supabase.storage
        .from(BOOK_STORE_FILES_BUCKET)
        .createSignedUrl(book.file_path, 3600);
      if (error || !data?.signedUrl) throw error || new Error("No signed URL");
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } catch (err) {
      console.error("Book download failed:", err);
      toast.error(ar ? "مش قادرين نجهز تحميل الكتاب." : "Could not prepare the book download.");
    } finally {
      setDownloadingId(null);
    }
  };

  const openRequest = (book: BookStoreItem, type?: BookStoreRequestType) => {
    if (!user) {
      navigate("/login");
      return;
    }
    setRequestType(type);
    setSelectedBook(book);
    setRequestBook(book);
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-amber-500" />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 space-y-8">
      <div className="rounded-3xl border border-amber-200/70 dark:border-amber-500/30 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-amber-500/10 dark:via-[#131c2e] dark:to-orange-500/10 p-6 md:p-8 flex flex-col md:flex-row md:items-center gap-5">
        <div className="w-14 h-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-lg shrink-0">
          <Store className="w-7 h-7" />
        </div>
        <div className="flex-1">
          <h1 className="text-3xl font-black text-slate-900 dark:text-slate-100">{ar ? "متجر الكتب" : "Book Store"}</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">
            {ar ? "احجز كتابك أو اشتريه واطلبه بنفس طريقة الدفع بالكاش." : "Reserve or buy books using the same cash transfer proof flow."}
          </p>
        </div>
        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={ar ? "دوّر على كتاب أو مدرس..." : "Search books or teacher..."}
            className="w-full pr-10 pl-4 py-3 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.04] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-amber-500/30"
          />
        </div>
      </div>

      {filteredBooks.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-white/10 bg-white dark:bg-white/[0.03] p-12 text-center">
          <BookOpen className="w-14 h-14 text-slate-300 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-slate-700 dark:text-slate-200">{ar ? "لا توجد كتب متاحة" : "No books available"}</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-2">{ar ? "جرب تاني بعد شوية." : "Check back later."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {filteredBooks.map((book) => {
            const purchaseReq = latestRequestByBook.get(book.id)?.purchase;
            const canDownload = purchaseReq?.status === "approved" && book.file_path;
            return (
              <div key={book.id} className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/[0.03] overflow-hidden shadow-sm hover:shadow-xl transition group">
                <button onClick={() => setSelectedBook(book)} className="block w-full text-start">
                  <div className="h-52 bg-slate-100 dark:bg-white/[0.05] overflow-hidden">
                    {book.cover_image_url ? (
                      <img src={book.cover_image_url} alt={book.title} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-300">
                        <BookOpen className="w-14 h-14" />
                      </div>
                    )}
                  </div>
                  <div className="p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-extrabold text-slate-900 dark:text-slate-100 line-clamp-2">{book.title}</h3>
                      <span className="shrink-0 text-xs font-bold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30">
                        {modeLabel(book.fulfillment_mode)}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 min-h-[40px]">{book.description || (ar ? "بدون وصف" : "No description")}</p>
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>{ownerName(book)}</span>
                      <span className="font-bold text-amber-600 dark:text-amber-300">{formatBookPrice(book.price, ar)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      {requestBadge(book)}
                      <div className="flex-1" />
                      {canDownload && (
                        <button
                          onClick={(e) => { e.stopPropagation(); downloadBook(book); }}
                          disabled={downloadingId === book.id}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50"
                        >
                          {downloadingId === book.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                          {ar ? "تحميل" : "Download"}
                        </button>
                      )}
                    </div>
                  </div>
                </button>
                <div className="px-5 pb-5 flex gap-2">
                  {canReserveBook(book) && (
                    <button
                      onClick={() => openRequest(book, "reserve")}
                      className="flex-1 py-2.5 rounded-xl text-sm font-bold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-amber-400 hover:text-amber-700 dark:hover:text-amber-300 transition"
                    >
                      {ar ? "حجز" : "Reserve"}
                    </button>
                  )}
                  {canPurchaseBook(book) && (
                    <button
                      onClick={() => openRequest(book, "purchase")}
                      className="flex-1 py-2.5 rounded-xl text-sm font-bold bg-amber-500 hover:bg-amber-600 text-white transition"
                    >
                      {ar ? "شراء" : "Buy"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedBook && !requestBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4" onClick={() => setSelectedBook(null)}>
          <div className="bg-white dark:bg-[#131c2e] rounded-3xl border border-slate-200 dark:border-white/10 max-w-3xl w-full max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="relative">
              {selectedBook.cover_image_url ? (
                <img src={selectedBook.cover_image_url} alt={selectedBook.title} className="w-full h-72 object-cover" />
              ) : (
                <div className="w-full h-72 bg-slate-100 dark:bg-white/[0.05] flex items-center justify-center text-slate-300">
                  <BookOpen className="w-20 h-20" />
                </div>
              )}
              <button onClick={() => setSelectedBook(null)} className="absolute top-4 end-4 p-2 bg-white/90 dark:bg-black/50 rounded-xl text-slate-600 dark:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <h2 className="text-2xl font-black text-slate-900 dark:text-slate-100">{selectedBook.title}</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">{ownerName(selectedBook)} • {formatBookPrice(selectedBook.price, ar)}</p>
              </div>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{selectedBook.description || (ar ? "لا يوجد وصف." : "No description.")}</p>
              <div className="flex flex-wrap gap-2 text-xs font-bold">
                <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">{modeLabel(selectedBook.fulfillment_mode)}</span>
                {!selectedBook.is_unlimited && selectedBook.stock_quantity > 0 && (
                  <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300">{ar ? `الكمية: ${selectedBook.stock_quantity}` : `Stock: ${selectedBook.stock_quantity}`}</span>
                )}
              </div>
              <div className="flex gap-3">
                {canReserveBook(selectedBook) && (
                  <button onClick={() => openRequest(selectedBook, "reserve")} className="flex-1 py-3 rounded-2xl font-bold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-amber-400 transition">
                    {ar ? "حجز الكتاب" : "Reserve book"}
                  </button>
                )}
                {canPurchaseBook(selectedBook) && (
                  <button onClick={() => openRequest(selectedBook, "purchase")} className="flex-1 py-3 rounded-2xl font-bold bg-amber-500 hover:bg-amber-600 text-white transition">
                    {ar ? "شراء الكتاب" : "Buy book"}
                  </button>
                )}
                {latestRequestByBook.get(selectedBook.id)?.purchase?.status === "approved" && selectedBook.file_path && (
                  <button onClick={() => downloadBook(selectedBook)} disabled={downloadingId === selectedBook.id} className="flex-1 py-3 rounded-2xl font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-50 flex items-center justify-center gap-2">
                    {downloadingId === selectedBook.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    {ar ? "تحميل الكتاب" : "Download book"}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {requestBook && (
        <BookRequestModal
          key={requestBook.id}
          book={requestBook}
          user={user}
          language={language}
          initialType={requestType}
          onClose={() => { setRequestBook(null); setSelectedBook(null); setRequestType(undefined); }}
          onSubmitted={fetchMyRequests}
          onDownload={() => downloadBook(requestBook)}
        />
      )}

      {adminRole && (
        <button onClick={() => navigate("/admin?tab=book_store")} className="fixed bottom-24 end-4 z-30 px-4 py-3 rounded-2xl bg-slate-900 text-white text-sm font-bold shadow-xl">
          {ar ? "إدارة المتجر" : "Manage store"}
        </button>
      )}
    </div>
  );
}
