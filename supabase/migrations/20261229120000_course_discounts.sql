-- ============================================================
-- Course discounts & coupon codes
--
-- 1. courses gains optional discount fields:
--      discount_price   -> price shown to students while active
--      discount_label   -> optional offer title ("خصم المراجعة النهائية")
--      discount_ends_at -> offer expiry; after it the original
--                          price applies automatically
--
-- 2. discount_codes table for coupon codes (percent / fixed).
--    Admin-only writes via RLS; students never read the table
--    directly — validation goes through validate_discount_code().
--
-- 3. payment_requests gains discount_code, and the BEFORE INSERT
--    trigger now computes the amount server-side from the course's
--    effective price (discount_price while active) plus any valid
--    coupon. The client-supplied amount is never trusted.
-- ============================================================

-- ---------- 1. courses columns ----------
ALTER TABLE public.courses
    ADD COLUMN IF NOT EXISTS discount_price NUMERIC,
    ADD COLUMN IF NOT EXISTS discount_label TEXT,
    ADD COLUMN IF NOT EXISTS discount_ends_at TIMESTAMPTZ;

-- A discount only counts while discount_price is set, lower than the
-- original price, and not expired.
CREATE OR REPLACE FUNCTION public.course_discount_is_active(
    p_price NUMERIC,
    p_discount_price NUMERIC,
    p_discount_ends_at TIMESTAMPTZ
)
RETURNS BOOLEAN
LANGUAGE sql
IMMUTABLE
AS $$
    SELECT p_discount_price IS NOT NULL
       AND p_discount_price < COALESCE(p_price, 0)
       AND (p_discount_ends_at IS NULL OR p_discount_ends_at > now());
$$;

-- Effective price a student must pay for a course right now
-- (course-level discount only; coupons are applied separately).
CREATE OR REPLACE FUNCTION public.course_effective_price(p_course_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_price NUMERIC;
    v_disc  NUMERIC;
    v_ends  TIMESTAMPTZ;
BEGIN
    SELECT price, discount_price, discount_ends_at
      INTO v_price, v_disc, v_ends
      FROM public.courses
     WHERE id = p_course_id;

    IF NOT FOUND THEN
        RETURN NULL;
    END IF;

    IF public.course_discount_is_active(v_price, v_disc, v_ends) THEN
        RETURN v_disc;
    END IF;
    RETURN COALESCE(v_price, 0);
END;
$$;

-- ---------- 2. discount_codes table ----------
CREATE TABLE IF NOT EXISTS public.discount_codes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    course_id UUID REFERENCES public.courses(id) ON DELETE CASCADE,
    discount_type TEXT NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
    discount_value NUMERIC NOT NULL CHECK (discount_value > 0),
    max_uses INTEGER CHECK (max_uses IS NULL OR max_uses > 0),
    used_count INTEGER NOT NULL DEFAULT 0,
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_discount_codes_course_id
    ON public.discount_codes(course_id);
CREATE INDEX IF NOT EXISTS idx_discount_codes_active
    ON public.discount_codes(is_active) WHERE is_active;

ALTER TABLE public.discount_codes ENABLE ROW LEVEL SECURITY;

-- Admin/master only: full management. Students have NO direct access —
-- they validate codes through the validate_discount_code RPC.
DROP POLICY IF EXISTS "Admins manage discount codes" ON public.discount_codes;
CREATE POLICY "Admins manage discount codes" ON public.discount_codes
    FOR ALL TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

REVOKE ALL ON public.discount_codes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.discount_codes TO authenticated;

-- ---------- 3. payment_requests: coupon column + server-side pricing ----------
ALTER TABLE public.payment_requests
    ADD COLUMN IF NOT EXISTS discount_code TEXT;

CREATE OR REPLACE FUNCTION public.payment_requests_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_price        NUMERIC;
    v_amount       NUMERIC;
    v_code         TEXT;
    v_dc           public.discount_codes%ROWTYPE;
    v_final        NUMERIC;
BEGIN
    v_price := public.course_effective_price(NEW.course_id);

    IF v_price IS NULL THEN
        RAISE EXCEPTION 'Course not found';
    END IF;

    NEW.amount := v_price;
    NEW.status := 'pending';
    NEW.reviewed_by := NULL;
    NEW.reviewed_at := NULL;
    NEW.admin_note := NULL;

    v_code := NULLIF(upper(btrim(COALESCE(NEW.discount_code, ''))), '');

    IF v_code IS NOT NULL THEN
        SELECT * INTO v_dc
          FROM public.discount_codes
         WHERE code = v_code
         FOR UPDATE;

        IF NOT FOUND OR NOT v_dc.is_active THEN
            RAISE EXCEPTION 'discount_code_invalid';
        END IF;
        IF v_dc.expires_at IS NOT NULL AND v_dc.expires_at <= now() THEN
            RAISE EXCEPTION 'discount_code_expired';
        END IF;
        IF v_dc.course_id IS NOT NULL AND v_dc.course_id <> NEW.course_id THEN
            RAISE EXCEPTION 'discount_code_wrong_course';
        END IF;
        IF v_dc.max_uses IS NOT NULL AND v_dc.used_count >= v_dc.max_uses THEN
            RAISE EXCEPTION 'discount_code_exhausted';
        END IF;

        IF v_dc.discount_type = 'percent' THEN
            v_final := round(v_price * (1 - LEAST(v_dc.discount_value, 100) / 100.0), 2);
        ELSE
            v_final := v_price - v_dc.discount_value;
        END IF;

        NEW.amount := GREATEST(COALESCE(v_final, 0), 0);
        NEW.discount_code := v_dc.code;
        UPDATE public.discount_codes
           SET used_count = used_count + 1
         WHERE id = v_dc.id;
    ELSE
        NEW.discount_code := NULL;
    END IF;

    RETURN NEW;
END;
$$;

-- ---------- 4. Student-facing coupon validation ----------
-- Returns {valid:true, code, discount_type, discount_value,
--          base_price, final_price} or {valid:false, reason}.
CREATE OR REPLACE FUNCTION public.validate_discount_code(
    p_code TEXT,
    p_course_id UUID
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
STABLE
SET search_path = pg_catalog, public
AS $$
DECLARE
    v_code  TEXT;
    v_dc    public.discount_codes%ROWTYPE;
    v_base  NUMERIC;
    v_final NUMERIC;
BEGIN
    IF auth.uid() IS NULL THEN
        RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '42501';
    END IF;

    v_code := NULLIF(upper(btrim(COALESCE(p_code, ''))), '');
    IF v_code IS NULL THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'empty');
    END IF;

    v_base := public.course_effective_price(p_course_id);
    IF v_base IS NULL THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'course_not_found');
    END IF;

    SELECT * INTO v_dc FROM public.discount_codes WHERE code = v_code;

    IF NOT FOUND OR NOT v_dc.is_active THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'invalid');
    END IF;
    IF v_dc.expires_at IS NOT NULL AND v_dc.expires_at <= now() THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'expired');
    END IF;
    IF v_dc.course_id IS NOT NULL AND v_dc.course_id <> p_course_id THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'wrong_course');
    END IF;
    IF v_dc.max_uses IS NOT NULL AND v_dc.used_count >= v_dc.max_uses THEN
        RETURN jsonb_build_object('valid', false, 'reason', 'exhausted');
    END IF;

    IF v_dc.discount_type = 'percent' THEN
        v_final := round(v_base * (1 - LEAST(v_dc.discount_value, 100) / 100.0), 2);
    ELSE
        v_final := v_base - v_dc.discount_value;
    END IF;

    RETURN jsonb_build_object(
        'valid', true,
        'code', v_dc.code,
        'discount_type', v_dc.discount_type,
        'discount_value', v_dc.discount_value,
        'base_price', v_base,
        'final_price', GREATEST(COALESCE(v_final, 0), 0)
    );
END;
$$;

-- ---------- grants ----------
REVOKE ALL ON FUNCTION public.course_discount_is_active(NUMERIC, NUMERIC, TIMESTAMPTZ) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.course_effective_price(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.validate_discount_code(TEXT, UUID) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.course_discount_is_active(NUMERIC, NUMERIC, TIMESTAMPTZ) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.course_effective_price(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.validate_discount_code(TEXT, UUID) TO authenticated;
