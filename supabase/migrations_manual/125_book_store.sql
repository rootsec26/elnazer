-- ============================================
-- BOOK STORE: owner-managed books with reserve/purchase flow
-- Students can reserve a book or buy it. Purchases reuse the same
-- Vodafone Cash proof pattern as course payments: screenshot upload,
-- admin review, then delivery/download from the private book bucket.
-- ============================================

-- ============================================
-- 1. TABLES
-- ============================================
CREATE TABLE IF NOT EXISTS public.book_store_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    cover_image_url TEXT,
    price NUMERIC NOT NULL DEFAULT 0 CHECK (price >= 0),
    fulfillment_mode TEXT NOT NULL DEFAULT 'both'
        CHECK (fulfillment_mode IN ('reserve', 'purchase', 'both')),
    stock_quantity INTEGER NOT NULL DEFAULT 1 CHECK (stock_quantity >= 0),
    is_unlimited BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    file_path TEXT,
    file_name TEXT,
    file_size BIGINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.book_store_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    book_id UUID NOT NULL REFERENCES public.book_store_items(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    request_type TEXT NOT NULL CHECK (request_type IN ('reserve', 'purchase')),
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    amount NUMERIC,
    proof_image_path TEXT,
    sender_phone TEXT,
    notes TEXT,
    admin_note TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_book_store_items_owner_id ON public.book_store_items(owner_id);
CREATE INDEX IF NOT EXISTS idx_book_store_items_active_created ON public.book_store_items(is_active, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_book_store_requests_book_id ON public.book_store_requests(book_id);
CREATE INDEX IF NOT EXISTS idx_book_store_requests_user_id ON public.book_store_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_book_store_requests_status ON public.book_store_requests(status);
CREATE INDEX IF NOT EXISTS idx_book_store_requests_created_at ON public.book_store_requests(created_at DESC);

-- One pending request per student per book per type.
CREATE UNIQUE INDEX IF NOT EXISTS book_store_requests_one_pending_per_type
    ON public.book_store_requests(book_id, user_id, request_type)
    WHERE status = 'pending';

-- A student may have only one approved reservation for the same book.
CREATE UNIQUE INDEX IF NOT EXISTS book_store_requests_one_approved_reservation
    ON public.book_store_requests(book_id, user_id)
    WHERE request_type = 'reserve' AND status = 'approved';

-- ============================================
-- 2. ROLE / OWNERSHIP HELPERS
-- ============================================
CREATE OR REPLACE FUNCTION public.book_store_role(p_user_id UUID DEFAULT auth.uid())
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT a.role
    FROM public.admins a
    WHERE a.user_id = p_user_id
      AND a.role IN ('super_admin', 'admin', 'doctor')
    ORDER BY CASE a.role
        WHEN 'super_admin' THEN 1
        WHEN 'admin' THEN 2
        WHEN 'doctor' THEN 3
    END
    LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_book_store_manager(p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT public.book_store_role(p_user_id) IS NOT NULL;
$$;

-- Doctors manage only their own store items. Platform admins may moderate all stores.
CREATE OR REPLACE FUNCTION public.can_manage_book_store_item(p_owner_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_role TEXT;
BEGIN
    v_role := public.book_store_role(p_user_id);
    IF v_role IS NULL THEN
        RETURN FALSE;
    END IF;
    IF v_role IN ('admin', 'super_admin') THEN
        RETURN TRUE;
    END IF;
    RETURN p_owner_id = p_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.can_review_book_store_request(p_request_id UUID, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_owner_id UUID;
BEGIN
    SELECT b.owner_id INTO v_owner_id
    FROM public.book_store_requests r
    JOIN public.book_store_items b ON b.id = r.book_id
    WHERE r.id = p_request_id;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    RETURN public.can_manage_book_store_item(v_owner_id, p_user_id);
END;
$$;

-- File access for the private book bucket. Approved buyers can read only the
-- current file attached to their approved purchase; owners/admins can read all.
CREATE OR REPLACE FUNCTION public.has_book_store_file_access(p_book_id TEXT, p_path TEXT, p_user_id UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_book_id UUID;
    v_owner_id UUID;
BEGIN
    IF p_user_id IS NULL OR p_book_id IS NULL OR p_path IS NULL THEN
        RETURN FALSE;
    END IF;

    BEGIN
        v_book_id := p_book_id::UUID;
    EXCEPTION WHEN OTHERS THEN
        RETURN FALSE;
    END;

    SELECT owner_id INTO v_owner_id
    FROM public.book_store_items
    WHERE id = v_book_id;

    IF NOT FOUND THEN
        RETURN FALSE;
    END IF;

    IF public.can_manage_book_store_item(v_owner_id, p_user_id) THEN
        RETURN TRUE;
    END IF;

    RETURN EXISTS (
        SELECT 1
        FROM public.book_store_requests r
        JOIN public.book_store_items b ON b.id = r.book_id
        WHERE r.book_id = v_book_id
          AND r.user_id = p_user_id
          AND r.request_type = 'purchase'
          AND r.status = 'approved'
          AND b.file_path = p_path
    );
END;
$$;

GRANT EXECUTE ON FUNCTION public.book_store_role(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_book_store_manager(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_manage_book_store_item(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.can_review_book_store_request(UUID, UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_book_store_file_access(TEXT, TEXT, UUID) TO authenticated, service_role;

-- ============================================
-- 3. ITEM TRIGGERS
-- ============================================
CREATE OR REPLACE FUNCTION public.book_store_items_before_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'INSERT' THEN
        NEW.owner_id := auth.uid();
        NEW.created_at := COALESCE(NEW.created_at, NOW());
    ELSE
        NEW.owner_id := OLD.owner_id;
        NEW.created_at := OLD.created_at;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS book_store_items_before_write_trigger ON public.book_store_items;
CREATE TRIGGER book_store_items_before_write_trigger
    BEFORE INSERT OR UPDATE ON public.book_store_items
    FOR EACH ROW
    EXECUTE FUNCTION public.book_store_items_before_write();

-- ============================================
-- 4. REQUEST TRIGGER
-- Server-authoritative amount/status/review fields and fulfillment checks.
-- ============================================
CREATE OR REPLACE FUNCTION public.book_store_requests_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_book RECORD;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'Authentication required';
    END IF;

    SELECT * INTO v_book
    FROM public.book_store_items
    WHERE id = NEW.book_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Book not found';
    END IF;

    IF NOT v_book.is_active THEN
        RAISE EXCEPTION 'This book is not available';
    END IF;

    IF v_book.owner_id = auth.uid() THEN
        RAISE EXCEPTION 'Store owners cannot request their own books';
    END IF;

    IF NEW.request_type = 'reserve' AND v_book.fulfillment_mode NOT IN ('reserve', 'both') THEN
        RAISE EXCEPTION 'This book is not available for reservation';
    END IF;

    IF NEW.request_type = 'purchase' AND v_book.fulfillment_mode NOT IN ('purchase', 'both') THEN
        RAISE EXCEPTION 'This book is not available for purchase';
    END IF;

    IF NEW.request_type = 'purchase' THEN
        IF NEW.proof_image_path IS NULL OR btrim(NEW.proof_image_path) = '' THEN
            RAISE EXCEPTION 'Transfer receipt image is required';
        END IF;
        IF NEW.proof_image_path NOT LIKE auth.uid()::TEXT || '/%' THEN
            RAISE EXCEPTION 'Invalid receipt path';
        END IF;
    ELSE
        NEW.proof_image_path := NULL;
    END IF;

    NEW.user_id := auth.uid();
    NEW.status := 'pending';
    NEW.amount := v_book.price;
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.delivered_at := NULL;
    NEW.admin_note := NULL;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS book_store_requests_before_insert_trigger ON public.book_store_requests;
CREATE TRIGGER book_store_requests_before_insert_trigger
    BEFORE INSERT ON public.book_store_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.book_store_requests_before_insert();

-- ============================================
-- 5. RLS: BOOK ITEMS
-- ============================================
ALTER TABLE public.book_store_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Book store items readable" ON public.book_store_items;
CREATE POLICY "Book store items readable" ON public.book_store_items
    FOR SELECT TO authenticated
    USING (is_active = TRUE OR public.can_manage_book_store_item(owner_id));

DROP POLICY IF EXISTS "Book store managers insert own items" ON public.book_store_items;
CREATE POLICY "Book store managers insert own items" ON public.book_store_items
    FOR INSERT TO authenticated
    WITH CHECK (public.is_book_store_manager() AND owner_id = auth.uid());

DROP POLICY IF EXISTS "Book store managers update items" ON public.book_store_items;
CREATE POLICY "Book store managers update items" ON public.book_store_items
    FOR UPDATE TO authenticated
    USING (public.can_manage_book_store_item(owner_id))
    WITH CHECK (public.can_manage_book_store_item(owner_id));

DROP POLICY IF EXISTS "Book store managers delete items" ON public.book_store_items;
CREATE POLICY "Book store managers delete items" ON public.book_store_items
    FOR DELETE TO authenticated
    USING (public.can_manage_book_store_item(owner_id));

-- ============================================
-- 6. RLS: REQUESTS
-- ============================================
ALTER TABLE public.book_store_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students view own book requests" ON public.book_store_requests;
CREATE POLICY "Students view own book requests" ON public.book_store_requests
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1
            FROM public.book_store_items b
            WHERE b.id = book_store_requests.book_id
              AND public.can_manage_book_store_item(b.owner_id)
        )
    );

DROP POLICY IF EXISTS "Students create own pending book requests" ON public.book_store_requests;
CREATE POLICY "Students create own pending book requests" ON public.book_store_requests
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- No direct UPDATE/DELETE policy: review/cancel happens through RPCs only.

REVOKE ALL ON public.book_store_items FROM anon;
REVOKE ALL ON public.book_store_requests FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.book_store_items TO authenticated;
GRANT SELECT, INSERT ON public.book_store_requests TO authenticated;

-- ============================================
-- 7. STORAGE: PRIVATE BOOK FILES + PAYMENT PROOFS
-- ============================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('book-store-files', 'book-store-files', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

-- Book file path format: {uploader_id}/{book_id}/{filename}
DROP POLICY IF EXISTS "Book store managers upload files" ON storage.objects;
CREATE POLICY "Book store managers upload files" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'book-store-files'
        AND public.is_book_store_manager()
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
        AND array_length(storage.foldername(name), 1) >= 2
    );

DROP POLICY IF EXISTS "Book store files readable by owner buyer or admin" ON storage.objects;
CREATE POLICY "Book store files readable by owner buyer or admin" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'book-store-files'
        AND public.has_book_store_file_access((storage.foldername(name))[2], name)
    );

DROP POLICY IF EXISTS "Book store managers delete files" ON storage.objects;
CREATE POLICY "Book store managers delete files" ON storage.objects
    FOR DELETE TO authenticated
    USING (
        bucket_id = 'book-store-files'
        AND EXISTS (
            SELECT 1
            FROM public.book_store_items b
            WHERE b.id::TEXT = (storage.foldername(name))[2]
              AND public.can_manage_book_store_item(b.owner_id)
        )
    );

-- Purchase screenshots use the same private proof bucket/pattern as courses.
DROP POLICY IF EXISTS "Students upload own payment proofs" ON storage.objects;
CREATE POLICY "Students upload own payment proofs" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'payment-proofs'
        AND (storage.foldername(name))[1] = auth.uid()::TEXT
    );

DROP POLICY IF EXISTS "Users read own payment proofs" ON storage.objects;
CREATE POLICY "Users read own payment proofs" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'payment-proofs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::TEXT
            OR public.is_book_store_manager()
        )
    );

-- ============================================
-- 8. RPC: REVIEW BOOK STORE REQUEST
-- ============================================
CREATE OR REPLACE FUNCTION public.review_book_store_request(
    p_request_id UUID,
    p_new_status TEXT,
    p_note TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_req RECORD;
    v_book RECORD;
    v_sold_count INTEGER;
    v_user_email TEXT;
    v_notif_title TEXT;
    v_notif_message TEXT;
BEGIN
    SELECT * INTO v_req
    FROM public.book_store_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'message', 'Request not found');
    END IF;

    IF NOT public.can_review_book_store_request(p_request_id) THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized');
    END IF;

    IF p_new_status NOT IN ('approved', 'rejected', 'cancelled') THEN
        RETURN json_build_object('success', false, 'message', 'Invalid status');
    END IF;

    IF NOT (
        (v_req.status = 'pending' AND p_new_status IN ('approved', 'rejected', 'cancelled'))
        OR (v_req.status = 'approved' AND p_new_status = 'cancelled')
    ) THEN
        RETURN json_build_object('success', false, 'message', 'Invalid status transition');
    END IF;

    SELECT * INTO v_book
    FROM public.book_store_items
    WHERE id = v_req.book_id;

    IF p_new_status = 'approved' AND v_req.request_type = 'purchase' THEN
        IF NOT v_book.is_unlimited THEN
            SELECT COUNT(*) INTO v_sold_count
            FROM public.book_store_requests
            WHERE book_id = v_req.book_id
              AND request_type = 'purchase'
              AND status = 'approved'
              AND id <> p_request_id;

            IF v_sold_count >= v_book.stock_quantity THEN
                RETURN json_build_object('success', false, 'message', 'No available stock for this book');
            END IF;
        END IF;
    END IF;

    UPDATE public.book_store_requests
    SET status = p_new_status,
        admin_note = p_note,
        reviewed_by = auth.uid(),
        reviewed_at = NOW(),
        delivered_at = CASE WHEN p_new_status = 'approved' THEN NULL ELSE delivered_at END
    WHERE id = p_request_id;

    BEGIN
        SELECT email INTO v_user_email FROM auth.users WHERE id = v_req.user_id;

        IF v_user_email IS NOT NULL THEN
            v_notif_title := CASE v_req.request_type
                WHEN 'reserve' THEN 'Book reservation update'
                ELSE 'Book purchase update'
            END;

            v_notif_message := CASE p_new_status
                WHEN 'approved' THEN
                    CASE v_req.request_type
                        WHEN 'reserve' THEN 'Your book reservation was approved.'
                        ELSE 'Your book purchase was approved.'
                    END
                WHEN 'rejected' THEN
                    CASE v_req.request_type
                        WHEN 'reserve' THEN 'Your book reservation was rejected.'
                        ELSE 'Your book purchase was rejected.'
                    END
                ELSE
                    CASE v_req.request_type
                        WHEN 'reserve' THEN 'Your book reservation was cancelled.'
                        ELSE 'Your book purchase was cancelled.'
                    END
            END || CASE WHEN p_note IS NOT NULL AND p_note <> '' THEN ' — ' || p_note ELSE '' END;

            INSERT INTO public.notifications (
                user_id, user_email, title, message, type, priority,
                action_url, action_type,
                related_content_type, related_content_id, related_content_title,
                sender_name, icon_type
            ) VALUES (
                v_req.user_id, v_user_email, v_notif_title, v_notif_message,
                'book_store', 'normal',
                '/book-store', 'navigate',
                'book_store_item', v_req.book_id::TEXT, v_book.title,
                'Book Store', 'book'
            );
        END IF;
    EXCEPTION WHEN OTHERS THEN
        NULL;
    END;

    RETURN json_build_object('success', true, 'status', p_new_status);
END;
$$;

GRANT EXECUTE ON FUNCTION public.review_book_store_request(UUID, TEXT, TEXT) TO authenticated;

-- ============================================
-- 9. RPC: STUDENT CANCEL + DELIVERY MARKER
-- ============================================
CREATE OR REPLACE FUNCTION public.cancel_book_store_request(p_request_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_req RECORD;
BEGIN
    SELECT * INTO v_req
    FROM public.book_store_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND OR v_req.user_id <> auth.uid() THEN
        RETURN json_build_object('success', false, 'message', 'Request not found');
    END IF;

    IF v_req.status <> 'pending' THEN
        RETURN json_build_object('success', false, 'message', 'Only pending requests can be cancelled');
    END IF;

    UPDATE public.book_store_requests
    SET status = 'cancelled',
        reviewed_at = NOW()
    WHERE id = p_request_id;

    RETURN json_build_object('success', true, 'status', 'cancelled');
END;
$$;

CREATE OR REPLACE FUNCTION public.mark_book_store_request_delivered(p_request_id UUID)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_req RECORD;
BEGIN
    SELECT * INTO v_req
    FROM public.book_store_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN json_build_object('success', false, 'message', 'Request not found');
    END IF;

    IF NOT public.can_review_book_store_request(p_request_id) THEN
        RETURN json_build_object('success', false, 'message', 'Unauthorized');
    END IF;

    IF v_req.status <> 'approved' THEN
        RETURN json_build_object('success', false, 'message', 'Only approved requests can be marked delivered');
    END IF;

    UPDATE public.book_store_requests
    SET delivered_at = COALESCE(delivered_at, NOW())
    WHERE id = p_request_id;

    RETURN json_build_object('success', true, 'delivered_at', NOW());
END;
$$;

GRANT EXECUTE ON FUNCTION public.cancel_book_store_request(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.mark_book_store_request_delivered(UUID) TO authenticated;
