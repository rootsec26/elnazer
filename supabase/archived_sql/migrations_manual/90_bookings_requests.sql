-- ============================================
-- BOOKINGS: teacher content booking requests
-- Public form (anonymous teachers) submits booking
-- requests for new subjects (Biology, Arabic, ...).
-- Admins review them from the dashboard "Booking Requests" tab.
-- ============================================

-- ============================================
-- 1. TABLE
-- ============================================
CREATE TABLE IF NOT EXISTS public.bookings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    subject TEXT NOT NULL,
    content_details TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'contacted', 'approved', 'rejected')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_status ON public.bookings(status);
CREATE INDEX IF NOT EXISTS idx_bookings_created_at ON public.bookings(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_subject ON public.bookings(subject);

-- ============================================
-- 2. RLS
-- ============================================
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Public form: anyone (anon or authenticated) can submit a booking,
-- always with status 'new'. No read access for the public.
DROP POLICY IF EXISTS "Anyone can create bookings" ON public.bookings;
CREATE POLICY "Anyone can create bookings" ON public.bookings
    FOR INSERT TO anon, authenticated
    WITH CHECK (status = 'new');

-- Only admins can view bookings
DROP POLICY IF EXISTS "Admins view bookings" ON public.bookings;
CREATE POLICY "Admins view bookings" ON public.bookings
    FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.admins a
            WHERE a.user_id = auth.uid()
            AND a.role IN ('super_admin', 'admin', 'doctor')
        )
    );

-- Only admins can update (status transitions)
DROP POLICY IF EXISTS "Admins update bookings" ON public.bookings;
CREATE POLICY "Admins update bookings" ON public.bookings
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

-- No DELETE policy: booking requests are never deleted (audit trail)
