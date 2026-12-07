import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), "server", "data");
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const uploadsDir = path.resolve(process.cwd(), "server", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const dbPath = path.join(dataDir, "resqnova.db");
export const db = new DatabaseSync(dbPath);

db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

export function initializeDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS system_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 1. user_roles
    CREATE TABLE IF NOT EXISTS user_roles (
      role_key TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      description TEXT NOT NULL,
      permissions TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 2. users
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL REFERENCES user_roles(role_key),
      location TEXT NOT NULL,
      organization TEXT,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_demo INTEGER NOT NULL DEFAULT 0,
      reset_token TEXT,
      reset_token_expires TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 3. incidents
    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      incident_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'Moderate',
      description TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      location_name TEXT NOT NULL,
      reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      reporter_name TEXT NOT NULL,
      reporter_role TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'citizen',
      reported_at TEXT NOT NULL,
      is_road_blocked INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 4. emergency_requests
    CREATE TABLE IF NOT EXISTS emergency_requests (
      id TEXT PRIMARY KEY,
      sos_code TEXT UNIQUE NOT NULL,
      user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      user_name TEXT NOT NULL,
      emergency_type TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      location_name TEXT NOT NULL,
      people_count INTEGER NOT NULL DEFAULT 1,
      description TEXT NOT NULL,
      contact_number TEXT NOT NULL,
      image_url TEXT,
      status TEXT NOT NULL DEFAULT 'Submitted',
      assigned_team_id TEXT,
      assigned_team_name TEXT,
      responder_notes TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 5. incident_evidence
    CREATE TABLE IF NOT EXISTS incident_evidence (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
      file_url TEXT NOT NULL,
      file_type TEXT NOT NULL,
      file_name TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      uploaded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 6. verification_records
    CREATE TABLE IF NOT EXISTS verification_records (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
      is_latest INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'Unverified',
      confidence_score INTEGER NOT NULL DEFAULT 0,
      freshness_score INTEGER NOT NULL DEFAULT 100,
      evidence_score INTEGER NOT NULL DEFAULT 0,
      source_type TEXT NOT NULL DEFAULT 'citizen',
      factors_json TEXT NOT NULL DEFAULT '{}',
      ai_assessment TEXT NOT NULL DEFAULT '',
      ai_risk_level TEXT NOT NULL DEFAULT 'Moderate',
      ai_model_used TEXT NOT NULL DEFAULT 'heuristic-local',
      officer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      officer_name TEXT,
      officer_remarks TEXT,
      verified_at TEXT,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 7. verification_history
    CREATE TABLE IF NOT EXISTS verification_history (
      id TEXT PRIMARY KEY,
      verification_id TEXT NOT NULL REFERENCES verification_records(id) ON DELETE CASCADE,
      incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
      previous_status TEXT NOT NULL,
      new_status TEXT NOT NULL,
      action_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      action_by_name TEXT NOT NULL,
      action_by_role TEXT NOT NULL,
      remarks TEXT NOT NULL DEFAULT '',
      is_ai_action INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 8. shelters
    CREATE TABLE IF NOT EXISTS shelters (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      total_capacity INTEGER NOT NULL,
      current_occupancy INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'Available',
      food_available INTEGER NOT NULL DEFAULT 1,
      water_available INTEGER NOT NULL DEFAULT 1,
      electricity_available INTEGER NOT NULL DEFAULT 1,
      medical_facilities INTEGER NOT NULL DEFAULT 0,
      washroom_facilities INTEGER NOT NULL DEFAULT 1,
      accessibility_support INTEGER NOT NULL DEFAULT 0,
      manager_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      last_verified_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 9. shelter_updates
    CREATE TABLE IF NOT EXISTS shelter_updates (
      id TEXT PRIMARY KEY,
      shelter_id TEXT NOT NULL REFERENCES shelters(id) ON DELETE CASCADE,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      previous_occupancy INTEGER NOT NULL,
      new_occupancy INTEGER NOT NULL,
      previous_status TEXT NOT NULL,
      new_status TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- 10. hospitals
    CREATE TABLE IF NOT EXISTS hospitals (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      location_name TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      contact_info TEXT NOT NULL,
      emergency_dept_status TEXT NOT NULL DEFAULT 'Operational',
      total_beds INTEGER NOT NULL,
      available_beds INTEGER NOT NULL,
      icu_beds_available INTEGER NOT NULL DEFAULT 0,
      medical_staff_available INTEGER NOT NULL DEFAULT 0,
      ambulances_available INTEGER NOT NULL DEFAULT 0,
      medical_facilities TEXT NOT NULL DEFAULT '[]',
      admin_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      last_updated TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 11. hospital_updates
    CREATE TABLE IF NOT EXISTS hospital_updates (
      id TEXT PRIMARY KEY,
      hospital_id TEXT NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      updated_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      previous_beds INTEGER NOT NULL,
      new_beds INTEGER NOT NULL,
      previous_status TEXT NOT NULL,
      new_status TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    -- 12. rescue_teams
    CREATE TABLE IF NOT EXISTS rescue_teams (
      id TEXT PRIMARY KEY,
      team_name TEXT NOT NULL,
      specialization TEXT NOT NULL,
      availability TEXT NOT NULL DEFAULT 'Available',
      personnel_count INTEGER NOT NULL,
      available_personnel INTEGER NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      base_location TEXT NOT NULL,
      contact_info TEXT NOT NULL,
      lead_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 13. rescue_missions
    CREATE TABLE IF NOT EXISTS rescue_missions (
      id TEXT PRIMARY KEY,
      mission_code TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      team_id TEXT NOT NULL REFERENCES rescue_teams(id) ON DELETE CASCADE,
      incident_id TEXT REFERENCES incidents(id) ON DELETE SET NULL,
      sos_id TEXT REFERENCES emergency_requests(id) ON DELETE SET NULL,
      location_name TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      priority TEXT NOT NULL DEFAULT 'High',
      status TEXT NOT NULL DEFAULT 'Pending',
      assigned_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      notes TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 14. resources
    CREATE TABLE IF NOT EXISTS resources (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL,
      available_quantity INTEGER NOT NULL,
      required_quantity INTEGER NOT NULL,
      low_stock_threshold INTEGER NOT NULL DEFAULT 20,
      location_name TEXT NOT NULL,
      allocation_status TEXT NOT NULL DEFAULT 'Adequate',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 15. resource_requests
    CREATE TABLE IF NOT EXISTS resource_requests (
      id TEXT PRIMARY KEY,
      resource_id TEXT NOT NULL REFERENCES resources(id) ON DELETE CASCADE,
      requested_quantity INTEGER NOT NULL,
      destination TEXT NOT NULL,
      requested_by TEXT REFERENCES users(id) ON DELETE SET NULL,
      requested_by_name TEXT NOT NULL,
      priority TEXT NOT NULL DEFAULT 'High',
      status TEXT NOT NULL DEFAULT 'Pending',
      notes TEXT NOT NULL DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    -- 16. notifications
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
      target_role TEXT NOT NULL DEFAULT 'all',
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    -- 17. activity_logs
    CREATE TABLE IF NOT EXISTS activity_logs (
      id TEXT PRIMARY KEY,
      actor_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_incidents_reported ON incidents(reported_at DESC);
    CREATE INDEX IF NOT EXISTS idx_verifications_latest ON verification_records(incident_id, is_latest);
    CREATE INDEX IF NOT EXISTS idx_notifications_created ON notifications(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_activity_created ON activity_logs(created_at DESC);
  `);
}

export function getSetting(key: string, fallback: string): string {
  const row = db
    .prepare("SELECT value FROM system_settings WHERE key = ?")
    .get(key) as { value: string } | undefined;
  return row ? row.value : fallback;
}

export function setSetting(key: string, value: string): void {
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  ).run(key, value, now);
}

export function logActivity(params: {
  actorId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details: string;
}) {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO activity_logs (id, actor_id, actor_name, actor_role, action, entity_type, entity_id, details, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.actorId ?? null,
    params.actorName,
    params.actorRole,
    params.action,
    params.entityType,
    params.entityId ?? null,
    params.details,
    new Date().toISOString()
  );
}

export function createNotification(params: {
  userId?: string | null;
  targetRole?: string;
  type:
    | "emergency_sos"
    | "incident_report"
    | "verification_update"
    | "shelter_capacity"
    | "hospital_availability"
    | "rescue_mission"
    | "resource_shortage";
  title: string;
  message: string;
  link?: string | null;
  isDemo?: boolean;
}) {
  const id = crypto.randomUUID();
  db.prepare(
    `INSERT INTO notifications (id, user_id, target_role, type, title, message, link, is_read, is_demo, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    params.userId ?? null,
    params.targetRole ?? "all",
    params.type,
    params.title,
    params.message,
    params.link ?? null,
    params.isDemo ? 1 : 0,
    new Date().toISOString()
  );
  return id;
}
