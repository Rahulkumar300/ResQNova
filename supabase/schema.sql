-- ResQNova 2.0 – PostgreSQL / Supabase Database Schema
-- 17 Core Tables with Primary Keys, Foreign Keys, Indexes, Constraints, Timestamps, and RLS

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. user_roles
CREATE TABLE IF NOT EXISTS public.user_roles (
  role_key TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  description TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. users
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_uid UUID UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT NOT NULL,
  password_hash TEXT,
  role TEXT NOT NULL REFERENCES public.user_roles(role_key) DEFAULT 'citizen',
  location TEXT NOT NULL,
  organization TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. incidents
CREATE TABLE IF NOT EXISTS public.incidents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Flood', 'Fire', 'Road Blockage', 'Building Damage', 'Medical Emergency',
    'Missing Persons', 'Water Shortage', 'Food Shortage', 'Shelter Problem', 'Other'
  )),
  severity TEXT NOT NULL CHECK (severity IN ('Low', 'Moderate', 'High', 'Critical')) DEFAULT 'Moderate',
  description TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  location_name TEXT NOT NULL,
  reporter_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  reporter_name TEXT NOT NULL,
  reporter_role TEXT NOT NULL,
  source_type TEXT NOT NULL CHECK (source_type IN (
    'citizen', 'rescue_team', 'authorized_officer', 'verified_organization'
  )) DEFAULT 'citizen',
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_road_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. emergency_requests (SOS)
CREATE TABLE IF NOT EXISTS public.emergency_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sos_code TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  emergency_type TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  location_name TEXT NOT NULL,
  people_count INTEGER NOT NULL CHECK (people_count > 0) DEFAULT 1,
  description TEXT NOT NULL,
  contact_number TEXT NOT NULL,
  image_url TEXT,
  status TEXT NOT NULL CHECK (status IN (
    'Submitted', 'Received', 'Under Review', 'Assigned', 'In Progress', 'Resolved'
  )) DEFAULT 'Submitted',
  assigned_team_id UUID,
  responder_notes TEXT,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. incident_evidence
CREATE TABLE IF NOT EXISTS public.incident_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL CHECK (file_type IN ('image', 'video', 'document')),
  file_name TEXT NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  uploaded_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. verification_records
CREATE TABLE IF NOT EXISTS public.verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  incident_id UUID UNIQUE NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN (
    'Unverified', 'Under Review', 'Evidence Available', 'Verified',
    'Conflicting Reports', 'Rejected', 'Outdated'
  )) DEFAULT 'Unverified',
  confidence_score INTEGER NOT NULL CHECK (confidence_score BETWEEN 0 AND 100) DEFAULT 0,
  freshness_score INTEGER NOT NULL CHECK (freshness_score BETWEEN 0 AND 100) DEFAULT 100,
  evidence_score INTEGER NOT NULL CHECK (evidence_score BETWEEN 0 AND 100) DEFAULT 0,
  source_type TEXT NOT NULL DEFAULT 'citizen',
  factors_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_assessment TEXT NOT NULL DEFAULT '',
  ai_risk_level TEXT NOT NULL CHECK (ai_risk_level IN ('Low', 'Moderate', 'High', 'Critical')) DEFAULT 'Moderate',
  ai_model_used TEXT NOT NULL DEFAULT 'gemini-3.7-flash',
  officer_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  officer_name TEXT,
  officer_remarks TEXT,
  verified_at TIMESTAMPTZ,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. verification_history
CREATE TABLE IF NOT EXISTS public.verification_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  verification_id UUID NOT NULL REFERENCES public.verification_records(id) ON DELETE CASCADE,
  incident_id UUID NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  action_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  action_by_name TEXT NOT NULL,
  action_by_role TEXT NOT NULL,
  remarks TEXT NOT NULL DEFAULT '',
  is_ai_action BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. shelters
CREATE TABLE IF NOT EXISTS public.shelters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  total_capacity INTEGER NOT NULL CHECK (total_capacity >= 0),
  current_occupancy INTEGER NOT NULL CHECK (current_occupancy >= 0),
  available_capacity INTEGER GENERATED ALWAYS AS (GREATEST(total_capacity - current_occupancy, 0)) STORED,
  status TEXT NOT NULL CHECK (status IN (
    'Available', 'Limited Capacity', 'Full', 'Temporarily Closed', 'Unverified'
  )) DEFAULT 'Available',
  food_available BOOLEAN NOT NULL DEFAULT TRUE,
  water_available BOOLEAN NOT NULL DEFAULT TRUE,
  electricity_available BOOLEAN NOT NULL DEFAULT TRUE,
  medical_facilities BOOLEAN NOT NULL DEFAULT FALSE,
  washroom_facilities BOOLEAN NOT NULL DEFAULT TRUE,
  accessibility_support BOOLEAN NOT NULL DEFAULT FALSE,
  manager_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  last_verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_occupancy_cap CHECK (current_occupancy <= total_capacity)
);

-- 9. shelter_updates
CREATE TABLE IF NOT EXISTS public.shelter_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shelter_id UUID NOT NULL REFERENCES public.shelters(id) ON DELETE CASCADE,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  previous_occupancy INTEGER NOT NULL,
  new_occupancy INTEGER NOT NULL,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. hospitals
CREATE TABLE IF NOT EXISTS public.hospitals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  location_name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  contact_info TEXT NOT NULL,
  emergency_dept_status TEXT NOT NULL CHECK (emergency_dept_status IN (
    'Operational', 'High Load', 'Critical Capacity', 'Diverting', 'Closed'
  )) DEFAULT 'Operational',
  total_beds INTEGER NOT NULL CHECK (total_beds >= 0),
  available_beds INTEGER NOT NULL CHECK (available_beds >= 0),
  icu_beds_available INTEGER NOT NULL CHECK (icu_beds_available >= 0) DEFAULT 0,
  medical_staff_available INTEGER NOT NULL CHECK (medical_staff_available >= 0) DEFAULT 0,
  ambulances_available INTEGER NOT NULL CHECK (ambulances_available >= 0) DEFAULT 0,
  medical_facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  admin_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  last_updated TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. hospital_updates
CREATE TABLE IF NOT EXISTS public.hospital_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hospital_id UUID NOT NULL REFERENCES public.hospitals(id) ON DELETE CASCADE,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  previous_beds INTEGER NOT NULL,
  new_beds INTEGER NOT NULL,
  previous_status TEXT NOT NULL,
  new_status TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. rescue_teams
CREATE TABLE IF NOT EXISTS public.rescue_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_name TEXT NOT NULL,
  specialization TEXT NOT NULL,
  availability TEXT NOT NULL CHECK (availability IN ('Available', 'Deployed', 'Standby', 'Offline')) DEFAULT 'Available',
  personnel_count INTEGER NOT NULL CHECK (personnel_count > 0),
  available_personnel INTEGER NOT NULL CHECK (available_personnel >= 0),
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  base_location TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  lead_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. rescue_missions
CREATE TABLE IF NOT EXISTS public.rescue_missions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mission_code TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  team_id UUID NOT NULL REFERENCES public.rescue_teams(id) ON DELETE CASCADE,
  incident_id UUID REFERENCES public.incidents(id) ON DELETE SET NULL,
  sos_id UUID REFERENCES public.emergency_requests(id) ON DELETE SET NULL,
  location_name TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('Low', 'Moderate', 'High', 'Critical')) DEFAULT 'High',
  status TEXT NOT NULL CHECK (status IN (
    'Pending', 'Assigned', 'Accepted', 'In Progress', 'Completed', 'Cancelled'
  )) DEFAULT 'Pending',
  assigned_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. resources
CREATE TABLE IF NOT EXISTS public.resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Food', 'Drinking Water', 'Medicines', 'Blankets',
    'Rescue Equipment', 'Emergency Vehicles', 'Medical Supplies'
  )),
  unit TEXT NOT NULL,
  available_quantity INTEGER NOT NULL CHECK (available_quantity >= 0),
  required_quantity INTEGER NOT NULL CHECK (required_quantity >= 0),
  low_stock_threshold INTEGER NOT NULL CHECK (low_stock_threshold >= 0) DEFAULT 20,
  location_name TEXT NOT NULL,
  allocation_status TEXT NOT NULL CHECK (allocation_status IN (
    'Adequate', 'Low Stock', 'Critical Shortage', 'Dispatched'
  )) DEFAULT 'Adequate',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. resource_requests
CREATE TABLE IF NOT EXISTS public.resource_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_id UUID NOT NULL REFERENCES public.resources(id) ON DELETE CASCADE,
  requested_quantity INTEGER NOT NULL CHECK (requested_quantity > 0),
  destination TEXT NOT NULL,
  requested_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  requested_by_name TEXT NOT NULL,
  priority TEXT NOT NULL CHECK (priority IN ('Low', 'Moderate', 'High', 'Critical')) DEFAULT 'High',
  status TEXT NOT NULL CHECK (status IN ('Pending', 'Approved', 'Dispatched', 'Delivered', 'Rejected')) DEFAULT 'Pending',
  notes TEXT NOT NULL DEFAULT '',
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.users(id) ON DELETE CASCADE,
  target_role TEXT NOT NULL DEFAULT 'all',
  type TEXT NOT NULL CHECK (type IN (
    'emergency_sos', 'incident_report', 'verification_update',
    'shelter_capacity', 'hospital_availability', 'rescue_mission', 'resource_shortage'
  )),
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  link TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. activity_logs
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_incidents_category ON public.incidents(category);
CREATE INDEX IF NOT EXISTS idx_incidents_reported_at ON public.incidents(reported_at DESC);
CREATE INDEX IF NOT EXISTS idx_incidents_geo ON public.incidents(latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_verification_status ON public.verification_records(status);
CREATE INDEX IF NOT EXISTS idx_emergency_status ON public.emergency_requests(status);
CREATE INDEX IF NOT EXISTS idx_shelters_status ON public.shelters(status);
CREATE INDEX IF NOT EXISTS idx_hospitals_status ON public.hospitals(emergency_dept_status);
CREATE INDEX IF NOT EXISTS idx_missions_team ON public.rescue_missions(team_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_role ON public.notifications(target_role, is_read);
CREATE INDEX IF NOT EXISTS idx_activity_created ON public.activity_logs(created_at DESC);

-- Enable Row Level Security across all tables
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.emergency_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.incident_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shelter_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospitals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hospital_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rescue_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resource_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (Supabase Auth)
CREATE POLICY "Public read shelters" ON public.shelters FOR SELECT USING (TRUE);
CREATE POLICY "Public read hospitals" ON public.hospitals FOR SELECT USING (TRUE);
CREATE POLICY "Public read incidents" ON public.incidents FOR SELECT USING (TRUE);
CREATE POLICY "Public read verification" ON public.verification_records FOR SELECT USING (TRUE);

CREATE POLICY "Authenticated insert incidents" ON public.incidents
  FOR INSERT TO authenticated WITH CHECK (TRUE);

CREATE POLICY "Authorized officer verify incidents" ON public.verification_records
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_uid = auth.uid()
        AND u.role IN ('government_authority', 'super_admin', 'rescue_team')
    )
  );

CREATE POLICY "Shelter managers update shelters" ON public.shelters
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_uid = auth.uid()
        AND u.role IN ('shelter_manager', 'government_authority', 'super_admin')
    )
  );

CREATE POLICY "Hospital admins update hospitals" ON public.hospitals
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_uid = auth.uid()
        AND u.role IN ('hospital_admin', 'government_authority', 'super_admin')
    )
  );

CREATE POLICY "Users see own SOS or responders see all" ON public.emergency_requests
  FOR SELECT TO authenticated
  USING (
    user_id IN (SELECT id FROM public.users WHERE auth_uid = auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.auth_uid = auth.uid()
        AND u.role IN ('rescue_team', 'government_authority', 'super_admin', 'hospital_admin')
    )
  );
