-- =====================================================================
-- SUPABASE POSTGRES SCHEMA & ROW LEVEL SECURITY (RLS) POLICIES
-- SurveyPulse Multi-Tenant Production Cloud Database
-- =====================================================================

-- Enable pgcrypto for UUID generation if not already enabled
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. USERS / PROFILES (from Supabase Auth)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 2. COMPANIES (Head Surveyor Companies)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    name TEXT NOT NULL,
    contact_person TEXT,
    mobile TEXT,
    whatsapp TEXT,
    email TEXT,
    office_location TEXT,
    payment_terms TEXT,
    default_charge NUMERIC DEFAULT 0 CHECK (default_charge >= 0),
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 3. CONSIGNMENTS (Survey Jobs)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.consignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    company_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    ref_id TEXT,
    received_date DATE DEFAULT CURRENT_DATE,
    product TEXT,
    location TEXT,
    state TEXT,
    insured_name TEXT,
    contact_person TEXT,
    contact_number TEXT,
    agreed_charge NUMERIC DEFAULT 0 CHECK (agreed_charge >= 0),
    additional_charges JSONB NOT NULL DEFAULT '[]'::jsonb,
    status TEXT NOT NULL DEFAULT 'New',
    remarks TEXT,
    custom TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 4. SURVEYORS (Field Surveyors Directory)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.surveyors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    name TEXT NOT NULL,
    mobile TEXT,
    whatsapp TEXT,
    city TEXT,
    state TEXT,
    address TEXT,
    bank_details TEXT,
    upi_id TEXT,
    per_visit_charge NUMERIC DEFAULT 0 CHECK (per_visit_charge >= 0),
    travel_charge NUMERIC DEFAULT 0 CHECK (travel_charge >= 0),
    experience TEXT,
    availability TEXT,
    notes TEXT,
    specialization TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 5. ASSIGNMENTS (Surveyor Job Assignments)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    consignment_id UUID NOT NULL REFERENCES public.consignments(id) ON DELETE CASCADE,
    surveyor_id UUID REFERENCES public.surveyors(id) ON DELETE SET NULL,
    ad_hoc_name TEXT,
    ad_hoc_mobile TEXT,
    status TEXT NOT NULL DEFAULT 'Assigned',
    payable NUMERIC DEFAULT 0 CHECK (payable >= 0),
    paid NUMERIC DEFAULT 0 CHECK (paid >= 0),
    advance NUMERIC DEFAULT 0 CHECK (advance >= 0),
    notes TEXT,
    last_payment_mode TEXT,
    last_payment_date DATE,
    last_txn_id TEXT,
    assigned_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 6. VISITS (Field Visits per Assignment)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    assignment_id UUID NOT NULL REFERENCES public.assignments(id) ON DELETE CASCADE,
    visit_date DATE DEFAULT CURRENT_DATE NOT NULL,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 7. PAYMENTS (Head Surveyor & Surveyor Payments)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    consignment_id UUID REFERENCES public.consignments(id) ON DELETE CASCADE,
    head_surveyor_id UUID REFERENCES public.companies(id) ON DELETE SET NULL,
    assignment_id UUID REFERENCES public.assignments(id) ON DELETE SET NULL,
    amount NUMERIC NOT NULL CHECK (amount > 0),
    date DATE DEFAULT CURRENT_DATE NOT NULL,
    mode TEXT DEFAULT 'UPI',
    txn_id TEXT,
    notes TEXT,
    status TEXT DEFAULT 'Completed',
    paid_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- 8. FEEDBACK (App Feedback & Suggestions)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
    assignment_id UUID REFERENCES public.assignments(id) ON DELETE SET NULL,
    type TEXT DEFAULT 'Suggestion',
    message TEXT NOT NULL,
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comments TEXT,
    created_at TIMESTAMPTZ DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ---------------------------------------------------------------------
-- AUTOMATIC PROFILE TRIGGER ON SIGNUP
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
    INSERT INTO public.profiles (id, name, email, role, created_at)
    VALUES (
        new.id,
        COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
        new.email,
        COALESCE(new.raw_user_meta_data->>'role', 'admin'),
        now()
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN new;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- =====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES — MULTI-TENANCY ISOLATION
-- =====================================================================

-- Enable RLS on all 8 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.surveyors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- 1. Profiles Policies
CREATE POLICY "Users can read own profile"
    ON public.profiles FOR SELECT
    TO authenticated
    USING (id = auth.uid());

CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    TO authenticated
    USING (id = auth.uid());

-- 2. Companies Policies
CREATE POLICY "Users can manage own companies"
    ON public.companies FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 3. Consignments Policies
CREATE POLICY "Users can manage own consignments"
    ON public.consignments FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 4. Surveyors Policies
CREATE POLICY "Users can manage own surveyors"
    ON public.surveyors FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 5. Assignments Policies
CREATE POLICY "Users can manage own assignments"
    ON public.assignments FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 6. Visits Policies
CREATE POLICY "Users can manage own visits"
    ON public.visits FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 7. Payments Policies
CREATE POLICY "Users can manage own payments"
    ON public.payments FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- 8. Feedback Policies
CREATE POLICY "Users can manage own feedback"
    ON public.feedback FOR ALL
    TO authenticated
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

-- ---------------------------------------------------------------------
-- INDEXES FOR PERFORMANCE
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_companies_owner ON public.companies(owner_id);
CREATE INDEX IF NOT EXISTS idx_consignments_owner ON public.consignments(owner_id);
CREATE INDEX IF NOT EXISTS idx_consignments_company ON public.consignments(company_id);
CREATE INDEX IF NOT EXISTS idx_surveyors_owner ON public.surveyors(owner_id);
CREATE INDEX IF NOT EXISTS idx_assignments_owner ON public.assignments(owner_id);
CREATE INDEX IF NOT EXISTS idx_assignments_consignment ON public.assignments(consignment_id);
CREATE INDEX IF NOT EXISTS idx_assignments_surveyor ON public.assignments(surveyor_id);
CREATE INDEX IF NOT EXISTS idx_visits_assignment ON public.visits(assignment_id);
CREATE INDEX IF NOT EXISTS idx_payments_consignment ON public.payments(consignment_id);
CREATE INDEX IF NOT EXISTS idx_feedback_owner ON public.feedback(owner_id);
