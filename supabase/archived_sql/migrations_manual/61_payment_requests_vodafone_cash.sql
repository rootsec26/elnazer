-- ============================================
-- PAYMENT REQUESTS: Vodafone Cash proof flow
-- Replaces manual access-code distribution for paid courses.
-- Students upload a transfer screenshot; admins approve/reject/cancel.
-- Approval grants course access via the SAME enrollments mechanism
-- used by redeem_course_access_code (enrollments.status = 'active').
-- ============================================

-- ============================================
-- 1. TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.payment_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
    amount NUMERIC NOT NULL,
    proof_image_path TEXT NOT NULL,
    sender_phone TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
    admin_note TEXT,
    reviewed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- One pending request per student per course (DB-level enforcement)
CREATE UNIQUE INDEX IF NOT EXISTS payment_requests_one_pending_per_course
    ON public.payment_requests (user_id, course_id)
    WHERE status = 'pending';

CREATE INDEX IF NOT EXISTS idx_payment_requests_user_id ON public.payment_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_course_id ON public.payment_requests(course_id);
CREATE INDEX IF NOT EXISTS idx_payment_requests_status ON public.payment_requests(status);
CREATE INDEX IF NOT EXISTS idx_payment_requests_created_at ON public.payment_requests(created_at DESC);

-- ============================================
-- 2. RLS
-- ============================================
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;

-- Students can only see their own requests; admins see everything
DROP POLICY IF EXISTS "Students view own payment requests" ON public.payment_requests;
CREATE POLICY "Students view own payment requests" ON public.payment_requests
    FOR SELECT TO authenticated
    USING (
        user_id = auth.uid()
        OR EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
            AND a.role IN ('super_admin', 'admin', 'doctor')
        )
    );

-- Students can only insert their own rows, always as 'pending'
DROP POLICY IF EXISTS "Students create own pending payment requests" ON public.payment_requests;
CREATE POLICY "Students create own pending payment requests" ON public.payment_requests
    FOR INSERT TO authenticated
    WITH CHECK (user_id = auth.uid() AND status = 'pending');

-- Only admins can update (status transitions are enforced by the RPC,
-- but the policy allows direct admin updates as well)
DROP POLICY IF EXISTS "Admins update payment requests" ON public.payment_requests;
CREATE POLICY "Admins update payment requests" ON public.payment_requests
    FOR UPDATE TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
            AND a.role IN ('super_admin', 'admin', 'doctor')
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
            AND a.role IN ('super_admin', 'admin', 'doctor')
        )
    );

-- No DELETE policy: requests are never deleted (audit trail)

-- ============================================
-- 2b. BEFORE INSERT trigger: server-authoritative fields
-- The client must NOT be able to set amount/status/review fields.
-- amount is always copied from the course's current price;
-- status is forced to 'pending'; review fields are forced to NULL.
-- ============================================
CREATE OR REPLACE FUNCTION public.payment_requests_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    SELECT price INTO NEW.amount
    FROM public.courses
    WHERE id = NEW.course_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Course not found';
    END IF;

    NEW.status := 'pending';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.admin_note := NULL;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS payment_requests_before_insert_trigger ON public.payment_requests;
CREATE TRIGGER payment_requests_before_insert_trigger
    BEFORE INSERT ON public.payment_requests
    FOR EACH ROW
    EXECUTE FUNCTION public.payment_requests_before_insert();

-- ============================================
-- 3. STORAGE: private payment-proofs bucket
-- ============================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('payment-proofs', 'payment-proofs', false)
ON CONFLICT (id) DO NOTHING;

-- Students upload only into their own folder: {user_id}/{file}
DROP POLICY IF EXISTS "Students upload own payment proofs" ON storage.objects;
CREATE POLICY "Students upload own payment proofs" ON storage.objects
    FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id = 'payment-proofs'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Students read only their own folder; admins read everything.
-- Admin UI always uses createSignedUrl — never public URLs.
DROP POLICY IF EXISTS "Users read own payment proofs" ON storage.objects;
CREATE POLICY "Users read own payment proofs" ON storage.objects
    FOR SELECT TO authenticated
    USING (
        bucket_id = 'payment-proofs'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR EXISTS (
                SELECT 1 FROM public.admins a
                WHERE a.user_id = auth.uid()
                AND a.role IN ('super_admin', 'admin', 'doctor')
            )
        )
    );

-- No UPDATE/DELETE policies for students on payment proofs.

-- ============================================
-- 4. RPC: review_payment_request
-- Admin-only. pending -> approved/rejected/cancelled,
-- approved -> cancelled (revokes access).
-- Approve + enrollment grant happen atomically in this function.
-- ============================================
CREATE OR REPLACE FUNCTION public.review_payment_request(
    p_request_id UUID,
    p_new_status TEXT,
    p_note TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_req RECORD;
    v_course_title TEXT;
    v_user_email TEXT;
    v_notif_title TEXT;
    v_notif_message TEXT;
BEGIN
    -- Only admins can review
    IF NOT EXISTS (
        SELECT 1 FROM public.admins
        WHERE user_id = auth.uid()
        AND role IN ('super_admin', 'admin', 'doctor')
    ) THEN
        RAISE EXCEPTION 'Unauthorized';
    END IF;

    IF p_new_status NOT IN ('approved', 'rejected', 'cancelled') THEN
        RAISE EXCEPTION 'Invalid status: %', p_new_status;
    END IF;

    SELECT * INTO v_req
    FROM public.payment_requests
    WHERE id = p_request_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Payment request not found';
    END IF;

    -- Allowed transitions only
    IF NOT (
        (v_req.status = 'pending' AND p_new_status IN ('approved', 'rejected', 'cancelled'))
        OR (v_req.status = 'approved' AND p_new_status = 'cancelled')
    ) THEN
        RAISE EXCEPTION 'Invalid status transition from % to %', v_req.status, p_new_status;
    END IF;

    UPDATE public.payment_requests
    SET status = p_new_status,
        admin_note = p_note,
        reviewed_by = auth.uid(),
        reviewed_at = NOW()
    WHERE id = p_request_id;

    -- Grant / revoke course access via the SAME enrollments mechanism
    -- used by redeem_course_access_code.
    IF p_new_status = 'approved' THEN
        INSERT INTO public.enrollments (student_id, course_id, status)
        VALUES (v_req.user_id, v_req.course_id, 'active')
        ON CONFLICT (student_id, course_id)
        DO UPDATE SET status = 'active', updated_at = NOW();
    ELSIF p_new_status = 'cancelled' AND v_req.status = 'approved' THEN
        UPDATE public.enrollments
        SET status = 'expired', updated_at = NOW()
        WHERE student_id = v_req.user_id
          AND course_id = v_req.course_id
          AND status = 'active';
    END IF;

    -- Notify the student (best-effort; never blocks the review)
    BEGIN
        SELECT title INTO v_course_title FROM public.courses WHERE id = v_req.course_id;
        SELECT email INTO v_user_email FROM auth.users WHERE id = v_req.user_id;

        IF v_user_email IS NOT NULL THEN
            v_notif_title := CASE p_new_status
                WHEN 'approved' THEN 'تمت الموافقة على طلب الدفع'
                WHEN 'rejected' THEN 'تم رفض طلب الدفع'
                ELSE 'تم إلغاء طلب الدفع'
            END;

            v_notif_message :=
                CASE p_new_status
                    WHEN 'approved' THEN 'تمت الموافقة على طلبك ويمكنك الآن الوصول إلى محتوى الكورس.'
                    WHEN 'rejected' THEN 'تم رفض طلب الدفع الخاص بك.'
                    ELSE 'تم إلغاء طلب الدفع الخاص بك.'
                END
                || CASE WHEN p_note IS NOT NULL AND p_note <> ''
                        THEN ' — ' || p_note ELSE '' END;

            INSERT INTO public.notifications (
                user_id, user_email, title, message, type, priority,
                action_url, action_type,
                related_content_type, related_content_id, related_content_title,
                sender_name, icon_type
            ) VALUES (
                v_req.user_id, v_user_email, v_notif_title, v_notif_message,
                'course_enrollment', 'normal',
                '/courses/' || v_req.course_id::text, 'navigate',
                'course', v_req.course_id::text, v_course_title,
                'Admin', 'course'
            );
        END IF;
    EXCEPTION WHEN OTHERS THEN
        NULL; -- Notification failure must not roll back the review
    END;

    RETURN json_build_object('success', true, 'status', p_new_status);
END;
$$;

GRANT EXECUTE ON FUNCTION public.review_payment_request(UUID, TEXT, TEXT) TO authenticated;
