-- 24_secret_tips_table.sql
-- Run this script in the Supabase SQL Editor

-- Create secret_tips table
CREATE TABLE IF NOT EXISTS public.secret_tips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tip_text TEXT NOT NULL,
    academic_year TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

-- Enable RLS
ALTER TABLE public.secret_tips ENABLE ROW LEVEL SECURITY;

-- Read policy for everyone
DROP POLICY IF EXISTS "Everyone can read secret_tips" ON public.secret_tips;
CREATE POLICY "Everyone can read secret_tips" 
ON public.secret_tips 
FOR SELECT 
USING (true);

-- Manage policy for admins
DROP POLICY IF EXISTS "Admins can manage secret_tips" ON public.secret_tips;
CREATE POLICY "Admins can manage secret_tips" 
ON public.secret_tips 
FOR ALL 
TO authenticated 
USING (
    EXISTS (SELECT 1 FROM public.admins WHERE user_id = auth.uid()) 
    OR 
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role IN ('admin', 'super_admin'))
);

-- Grant privileges
GRANT ALL ON public.secret_tips TO authenticated;
