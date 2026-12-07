-- ResQNova 2.0 – Supabase PostgreSQL Reference Seed Data
-- Clearly labeled DEMO DATA for demonstration and evaluation.

INSERT INTO public.user_roles (role_key, display_name, description, permissions) VALUES
  ('citizen', 'Citizen', 'Report incidents, trigger SOS, view verified shelters & hospitals.', '["read_public","create_sos","create_incident"]'),
  ('rescue_team', 'Rescue Team', 'Respond to SOS, update rescue missions, submit field telemetry.', '["read_public","update_missions","update_sos","field_verification"]'),
  ('hospital_admin', 'Hospital Administrator', 'Manage hospital bed counts, ER status, ambulances, and medical updates.', '["read_public","manage_hospitals","request_resources"]'),
  ('shelter_manager', 'Shelter Manager', 'Manage shelter occupancy, amenities, and verification timestamps.', '["read_public","manage_shelters","request_resources"]'),
  ('government_authority', 'Government Authority', 'Verify ground reality reports, assign rescue missions, manage allocations.', '["read_public","verify_incidents","assign_missions","manage_resources","view_analytics"]'),
  ('super_admin', 'Super Admin', 'Full platform control including user roles, settings, and audit logs.', '["*"]')
ON CONFLICT (role_key) DO NOTHING;

-- Note: When running via Express + SQLite demo backend (npm run dev), all 15 incidents, 10 shelters,
-- 8 hospitals, 5 rescue teams, 20 verification records, and 15 resources are automatically seeded on startup.
