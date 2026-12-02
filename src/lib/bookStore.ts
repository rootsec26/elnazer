export type BookFulfillmentMode = "reserve" | "purchase" | "both";
export type BookStoreRequestType = "reserve" | "purchase";
export type BookStoreRequestStatus = "pending" | "approved" | "rejected" | "cancelled";

export interface BookStoreItem {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  cover_image_url: string | null;
  price: number;
  fulfillment_mode: BookFulfillmentMode;
  stock_quantity: number;
  is_unlimited: boolean;
  is_active: boolean;
  file_path: string | null;
  file_name: string | null;
  file_size: number | null;
  created_at: string;
  updated_at: string;
}

export interface BookStoreRequest {
  id: string;
  book_id: string;
  user_id: string;
  request_type: BookStoreRequestType;
  status: BookStoreRequestStatus;
  amount: number | null;
  proof_image_path: string | null;
  sender_phone: string | null;
  notes: string | null;
  admin_note: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  delivered_at: string | null;
  created_at: string;
}

export const BOOK_STORE_FILES_BUCKET = "book-store-files";
export const BOOK_PAYMENT_PROOFS_BUCKET = "payment-proofs";
export const VODAFONE_CASH_NUMBER = "+20 10 03157008";
export const VODAFONE_CASH_COPY = "01003157008";
export const BOOK_FILE_MAX_BYTES = 50 * 1024 * 1024;
export const BOOK_FILE_ACCEPT = ".pdf,.epub,.doc,.docx,.ppt,.pptx,.zip";

export function modeAllows(mode: BookFulfillmentMode, type: BookStoreRequestType) {
  return mode === "both" || mode === type;
}

export function canPurchaseBook(book: Pick<BookStoreItem, "fulfillment_mode" | "stock_quantity" | "is_unlimited">) {
  return modeAllows(book.fulfillment_mode, "purchase") && (book.is_unlimited || book.stock_quantity > 0);
}

export function canReserveBook(book: Pick<BookStoreItem, "fulfillment_mode">) {
  return modeAllows(book.fulfillment_mode, "reserve");
}

export function sanitizeBookFileName(name: string) {
  const clean = name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .replace(/_+/g, "_")
    .slice(0, 120);
  return clean || "book-file";
}

export function formatBookPrice(price: number | string | null | undefined, ar: boolean) {
  const value = Number(price) || 0;
  return `${value} ${ar ? "ج.م" : "EGP"}`;
}
