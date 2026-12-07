import { Router } from "express";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "node:path";
import { z } from "zod";
import { db, getSetting, setSetting, logActivity, createNotification } from "../db.ts";
import { requireAuth, requireRoles, authenticateOptional, signToken } from "../middleware/auth.ts";
import {
  evaluateGroundReality,
  refreshFreshnessAcrossRecords,
  applyHumanVerificationAction,
} from "../services/verificationEngine.ts";
import {
  generateIncidentAIAssessment,
  generateSituationIntelligence,
} from "../services/geminiService.ts";
import type {
  Incident,
  Shelter,
  Hospital,
  ResourceItem,
  UserRole,
  VerificationStatus,
} from "../../shared/types.ts";

export const router = Router();

// SSE clients for real-time updates
const sseClients = new Set<{ id: string; res: import("express").Response }>();

export function broadcastRealtimeEvent(event: string, payload: unknown) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

const storage = multer.diskStorage({
  destination: path.resolve(process.cwd(), "server", "uploads"),
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, "");
    cb(null, `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "video/mp4",
      "video/webm",
      "application/pdf",
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Unsupported file type. Allowed: JPEG, PNG, WEBP, MP4, WEBM, PDF."));
    }
  },
});

function mapIncidentRows(): Incident[] {
  const rows = db
    .prepare("SELECT * FROM incidents ORDER BY reported_at DESC")
    .all() as Array<Record<string, unknown>>;

  const verifications = db
    .prepare("SELECT * FROM verification_records WHERE is_latest = 1")
    .all() as Array<Record<string, unknown>>;
  const verMap = new Map<string, Record<string, unknown>>();
  for (const v of verifications) {
    verMap.set(String(v.incident_id), v);
  }

  const evidenceRows = db
    .prepare("SELECT * FROM incident_evidence ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;
  const evMap = new Map<string, Array<Record<string, unknown>>>();
  for (const e of evidenceRows) {
    const k = String(e.incident_id);
    if (!evMap.has(k)) evMap.set(k, []);
    evMap.get(k)!.push(e);
  }

  return rows.map((r) => {
    const v = verMap.get(String(r.id));
    const evList = evMap.get(String(r.id)) ?? [];
    return {
      id: String(r.id),
      incident_code: String(r.incident_code),
      title: String(r.title),
      category: r.category as Incident["category"],
      severity: r.severity as Incident["severity"],
      description: String(r.description),
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      location_name: String(r.location_name),
      reporter_id: String(r.reporter_id || ""),
      reporter_name: String(r.reporter_name),
      reporter_role: r.reporter_role as UserRole,
      source_type: r.source_type as Incident["source_type"],
      reported_at: String(r.reported_at),
      is_road_blocked: Boolean(r.is_road_blocked),
      is_demo: Boolean(r.is_demo),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
      evidence: evList.map((e) => ({
        id: String(e.id),
        incident_id: String(e.incident_id),
        file_url: String(e.file_url),
        file_type: e.file_type as "image" | "video" | "document",
        file_name: String(e.file_name),
        metadata_json: String(e.metadata_json),
        uploaded_by: String(e.uploaded_by || ""),
        created_at: String(e.created_at),
      })),
      verification: v
        ? {
            id: String(v.id),
            incident_id: String(v.incident_id),
            status: v.status as VerificationStatus,
            confidence_score: Number(v.confidence_score),
            freshness_score: Number(v.freshness_score),
            evidence_score: Number(v.evidence_score),
            source_type: v.source_type as Incident["source_type"],
            factors: JSON.parse(String(v.factors_json || "{}")),
            ai_assessment: String(v.ai_assessment || ""),
            ai_risk_level: v.ai_risk_level as Incident["severity"],
            ai_model_used: String(v.ai_model_used || ""),
            ai_disclaimer:
              "AI assists verification only and never declares a report completely true.",
            officer_id: v.officer_id ? String(v.officer_id) : null,
            officer_name: v.officer_name ? String(v.officer_name) : null,
            officer_remarks: v.officer_remarks ? String(v.officer_remarks) : null,
            verified_at: v.verified_at ? String(v.verified_at) : null,
            is_demo: Boolean(v.is_demo),
            created_at: String(v.created_at),
            updated_at: String(v.updated_at),
          }
        : undefined,
    };
  });
}

function mapShelters(): Shelter[] {
  const rows = db
    .prepare("SELECT * FROM shelters ORDER BY name ASC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((s) => {
    const total = Number(s.total_capacity);
    const occ = Number(s.current_occupancy);
    return {
      id: String(s.id),
      name: String(s.name),
      address: String(s.address),
      latitude: Number(s.latitude),
      longitude: Number(s.longitude),
      total_capacity: total,
      current_occupancy: occ,
      available_capacity: Math.max(0, total - occ),
      status: s.status as Shelter["status"],
      food_available: Boolean(s.food_available),
      water_available: Boolean(s.water_available),
      electricity_available: Boolean(s.electricity_available),
      medical_facilities: Boolean(s.medical_facilities),
      washroom_facilities: Boolean(s.washroom_facilities),
      accessibility_support: Boolean(s.accessibility_support),
      manager_id: s.manager_id ? String(s.manager_id) : null,
      last_verified_at: String(s.last_verified_at),
      is_demo: Boolean(s.is_demo),
      created_at: String(s.created_at),
      updated_at: String(s.updated_at),
    };
  });
}

function mapHospitals(): Hospital[] {
  const rows = db
    .prepare("SELECT * FROM hospitals ORDER BY name ASC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((h) => ({
    id: String(h.id),
    name: String(h.name),
    location_name: String(h.location_name),
    address: String(h.address),
    latitude: Number(h.latitude),
    longitude: Number(h.longitude),
    contact_info: String(h.contact_info),
    emergency_dept_status: h.emergency_dept_status as Hospital["emergency_dept_status"],
    total_beds: Number(h.total_beds),
    available_beds: Number(h.available_beds),
    icu_beds_available: Number(h.icu_beds_available),
    medical_staff_available: Number(h.medical_staff_available),
    ambulances_available: Number(h.ambulances_available),
    medical_facilities: JSON.parse(String(h.medical_facilities || "[]")),
    admin_id: h.admin_id ? String(h.admin_id) : null,
    last_updated: String(h.last_updated),
    is_demo: Boolean(h.is_demo),
    created_at: String(h.created_at),
    updated_at: String(h.updated_at),
  }));
}

function mapResources(): ResourceItem[] {
  const rows = db
    .prepare("SELECT * FROM resources ORDER BY category ASC, name ASC")
    .all() as Array<Record<string, unknown>>;
  return rows.map((r) => ({
    id: String(r.id),
    name: String(r.name),
    category: r.category as ResourceItem["category"],
    unit: String(r.unit),
    available_quantity: Number(r.available_quantity),
    required_quantity: Number(r.required_quantity),
    low_stock_threshold: Number(r.low_stock_threshold),
    location_name: String(r.location_name),
    allocation_status: r.allocation_status as ResourceItem["allocation_status"],
    is_demo: Boolean(r.is_demo),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  }));
}

// Health & Config
router.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    platform: "ResQNova 2.0",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    supabaseConfigured: Boolean(
      process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim()
    ),
    freshnessThresholdHours: Number(getSetting("freshness_threshold_hours", "6")),
    timestamp: new Date().toISOString(),
  });
});

// SSE Realtime Stream
router.get("/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders();

  const client = { id: crypto.randomUUID(), res };
  sseClients.add(client);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(": ping\n\n");
    } catch {
      clearInterval(keepAlive);
    }
  }, 25000);

  req.on("close", () => {
    clearInterval(keepAlive);
    sseClients.delete(client);
  });
});

// ======================== AUTHENTICATION ========================

const registerSchema = z.object({
  full_name: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().min(6).max(30),
  password: z.string().min(6).max(128),
  role: z.enum([
    "citizen",
    "rescue_team",
    "hospital_admin",
    "shelter_manager",
    "government_authority",
    "super_admin",
  ]),
  location: z.string().min(2).max(200),
  organization: z.string().max(150).optional(),
});

router.post("/auth/register", (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration input." });
    return;
  }

  const data = parsed.data;
  const existing = db.prepare("SELECT id FROM users WHERE lower(email) = lower(?)").get(data.email);
  if (existing) {
    res.status(409).json({ error: "An account with this email already exists." });
    return;
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const hash = bcrypt.hashSync(data.password, 10);

  db.prepare(
    `INSERT INTO users (id, full_name, email, phone, password_hash, role, location, organization, is_active, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, ?, ?)`
  ).run(
    id,
    data.full_name,
    data.email.toLowerCase(),
    data.phone,
    hash,
    data.role,
    data.location,
    data.organization ?? null,
    now,
    now
  );

  logActivity({
    actorId: id,
    actorName: data.full_name,
    actorRole: data.role,
    action: "USER_REGISTERED",
    entityType: "user",
    entityId: id,
    details: `Registered new ${data.role} account (${data.email}).`,
  });

  const authUser = {
    id,
    email: data.email.toLowerCase(),
    full_name: data.full_name,
    role: data.role,
    location: data.location,
  };
  const token = signToken(authUser);

  res.status(201).json({
    token,
    user: {
      ...authUser,
      phone: data.phone,
      organization: data.organization ?? null,
      is_active: true,
      is_demo: false,
      created_at: now,
      updated_at: now,
    },
  });
});

router.post("/auth/login", (req, res) => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: "Email and password are required." });
    return;
  }

  const user = db
    .prepare("SELECT * FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as Record<string, unknown> | undefined;

  if (!user || !bcrypt.compareSync(password, String(user.password_hash))) {
    res.status(401).json({ error: "Invalid email or password." });
    return;
  }

  if (!user.is_active) {
    res.status(403).json({ error: "This account has been deactivated by an administrator." });
    return;
  }

  const authUser = {
    id: String(user.id),
    email: String(user.email),
    full_name: String(user.full_name),
    role: user.role as UserRole,
    location: String(user.location),
  };
  const token = signToken(authUser);

  res.json({
    token,
    user: {
      ...authUser,
      phone: String(user.phone),
      organization: user.organization ? String(user.organization) : null,
      is_active: Boolean(user.is_active),
      is_demo: Boolean(user.is_demo),
      created_at: String(user.created_at),
      updated_at: String(user.updated_at),
    },
  });
});

router.post("/auth/forgot-password", (req, res) => {
  const { email } = req.body as { email?: string };
  if (!email) {
    res.status(400).json({ error: "Email address is required." });
    return;
  }
  const user = db
    .prepare("SELECT id, email FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as { id: string; email: string } | undefined;

  const resetToken = crypto.randomUUID().slice(0, 8).toUpperCase();
  if (user) {
    const expires = new Date(Date.now() + 3600000).toISOString();
    db.prepare("UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?").run(
      resetToken,
      expires,
      user.id
    );
  }

  res.json({
    message:
      "If an account matches this email, a password reset code has been generated. (Demo environment returns code below since SMTP is not configured.)",
    demoResetToken: user ? resetToken : null,
  });
});

router.post("/auth/reset-password", (req, res) => {
  const { email, token, newPassword } = req.body as {
    email?: string;
    token?: string;
    newPassword?: string;
  };
  if (!email || !token || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: "Valid email, reset code, and password (6+ chars) are required." });
    return;
  }
  const user = db
    .prepare("SELECT id, reset_token, reset_token_expires FROM users WHERE lower(email) = lower(?)")
    .get(email.trim()) as
    | { id: string; reset_token: string | null; reset_token_expires: string | null }
    | undefined;

  if (
    !user ||
    !user.reset_token ||
    user.reset_token !== token.trim().toUpperCase() ||
    !user.reset_token_expires ||
    new Date(user.reset_token_expires).getTime() < Date.now()
  ) {
    res.status(400).json({ error: "Invalid or expired reset code." });
    return;
  }

  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare(
    "UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL, updated_at = ? WHERE id = ?"
  ).run(hash, new Date().toISOString(), user.id);

  res.json({ message: "Password updated successfully. You may now sign in." });
});

router.get("/auth/me", requireAuth, (req, res) => {
  const user = db
    .prepare("SELECT * FROM users WHERE id = ?")
    .get(req.user!.id) as Record<string, unknown> | undefined;
  if (!user) {
    res.status(404).json({ error: "User not found." });
    return;
  }
  res.json({
    id: String(user.id),
    full_name: String(user.full_name),
    email: String(user.email),
    phone: String(user.phone),
    role: user.role as UserRole,
    location: String(user.location),
    organization: user.organization ? String(user.organization) : null,
    is_active: Boolean(user.is_active),
    is_demo: Boolean(user.is_demo),
    created_at: String(user.created_at),
    updated_at: String(user.updated_at),
  });
});

router.patch("/auth/profile", requireAuth, (req, res) => {
  const { full_name, phone, location, organization } = req.body as Record<string, string>;
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE users SET
      full_name = COALESCE(?, full_name),
      phone = COALESCE(?, phone),
      location = COALESCE(?, location),
      organization = COALESCE(?, organization),
      updated_at = ?
     WHERE id = ?`
  ).run(full_name || null, phone || null, location || null, organization || null, now, req.user!.id);

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user!.id) as Record<
    string,
    unknown
  >;
  res.json({
    id: String(updated.id),
    full_name: String(updated.full_name),
    email: String(updated.email),
    phone: String(updated.phone),
    role: updated.role,
    location: String(updated.location),
    organization: updated.organization ? String(updated.organization) : null,
    is_active: Boolean(updated.is_active),
    is_demo: Boolean(updated.is_demo),
    created_at: String(updated.created_at),
    updated_at: String(updated.updated_at),
  });
});

// ======================== INCIDENTS & VERIFICATION ========================

router.get("/incidents", (_req, res) => {
  res.json({ incidents: mapIncidentRows() });
});

router.get("/incidents/:id", (req, res) => {
  const all = mapIncidentRows();
  const incident = all.find((i) => i.id === String(req.params.id) || i.incident_code === String(req.params.id));
  if (!incident) {
    res.status(404).json({ error: "Incident report not found." });
    return;
  }

  const history = db
    .prepare("SELECT * FROM verification_history WHERE incident_id = ? ORDER BY created_at DESC")
    .all(incident.id) as Array<Record<string, unknown>>;

  const verificationRuns = db
    .prepare("SELECT * FROM verification_records WHERE incident_id = ? ORDER BY created_at DESC")
    .all(incident.id) as Array<Record<string, unknown>>;

  res.json({
    incident: {
      ...incident,
      history: history.map((h) => ({
        id: String(h.id),
        verification_id: String(h.verification_id),
        incident_id: String(h.incident_id),
        previous_status: h.previous_status as VerificationStatus,
        new_status: h.new_status as VerificationStatus,
        action_by: String(h.action_by || ""),
        action_by_name: String(h.action_by_name),
        action_by_role: String(h.action_by_role),
        remarks: String(h.remarks),
        is_ai_action: Boolean(h.is_ai_action),
        created_at: String(h.created_at),
      })),
    },
    verificationRunsCount: verificationRuns.length,
  });
});

const createIncidentSchema = z.object({
  title: z.string().min(4).max(160),
  category: z.enum([
    "Flood",
    "Fire",
    "Road Blockage",
    "Building Damage",
    "Medical Emergency",
    "Missing Persons",
    "Water Shortage",
    "Food Shortage",
    "Shelter Problem",
    "Other",
  ]),
  severity: z.enum(["Low", "Moderate", "High", "Critical"]).default("Moderate"),
  description: z.string().min(10).max(2000),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  location_name: z.string().min(2).max(200),
  reported_at: z.string().optional(),
  is_road_blocked: z.union([z.boolean(), z.string()]).optional(),
});

router.post("/incidents", requireAuth, upload.array("evidence", 4), async (req, res) => {
  const parsed = createIncidentSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid incident payload." });
    return;
  }

  const data = parsed.data;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const count = (db.prepare("SELECT COUNT(*) as c FROM incidents").get() as { c: number }).c;
  const incidentCode = `INC-2026-${String(count + 1).padStart(3, "0")}`;

  const roleToSource: Record<UserRole, string> = {
    citizen: "citizen",
    rescue_team: "rescue_team",
    hospital_admin: "verified_organization",
    shelter_manager: "verified_organization",
    government_authority: "authorized_officer",
    super_admin: "authorized_officer",
  };
  const sourceType = roleToSource[req.user!.role] || "citizen";
  const isBlocked =
    data.is_road_blocked === true || data.is_road_blocked === "true" || data.category === "Road Blockage"
      ? 1
      : 0;

  db.prepare(
    `INSERT INTO incidents (id, incident_code, title, category, severity, description, latitude, longitude, location_name, reporter_id, reporter_name, reporter_role, source_type, reported_at, is_road_blocked, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    incidentCode,
    data.title,
    data.category,
    data.severity,
    data.description,
    data.latitude,
    data.longitude,
    data.location_name,
    req.user!.id,
    req.user!.full_name,
    req.user!.role,
    sourceType,
    data.reported_at || now,
    isBlocked,
    now,
    now
  );

  const files = (req.files as Express.Multer.File[]) || [];
  for (const file of files) {
    const fileType = file.mimetype.startsWith("video")
      ? "video"
      : file.mimetype === "application/pdf"
      ? "document"
      : "image";
    db.prepare(
      `INSERT INTO incident_evidence (id, incident_id, file_url, file_type, file_name, metadata_json, uploaded_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      id,
      `/uploads/${file.filename}`,
      fileType,
      file.originalname,
      JSON.stringify({
        sizeBytes: file.size,
        mimeType: file.mimetype,
        uploadedAt: now,
      }),
      req.user!.id,
      now,
      now
    );
  }

  // Evaluate with Ground Reality Verification Engine (NEVER auto-marks Verified)
  const evalResult = evaluateGroundReality(id);
  const aiResult = await generateIncidentAIAssessment({
    title: data.title,
    category: data.category,
    description: data.description,
    locationName: data.location_name,
    sourceType,
    factors: evalResult.factors,
  });

  const vrId = crypto.randomUUID();
  db.prepare(
    `INSERT INTO verification_records (id, incident_id, is_latest, status, confidence_score, freshness_score, evidence_score, source_type, factors_json, ai_assessment, ai_risk_level, ai_model_used, is_demo, created_at, updated_at)
     VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
  ).run(
    vrId,
    id,
    evalResult.suggestedStatus,
    evalResult.confidenceScore,
    evalResult.freshnessScore,
    evalResult.evidenceScore,
    sourceType,
    JSON.stringify(evalResult.factors),
    aiResult.assessment,
    aiResult.riskLevel,
    aiResult.modelUsed,
    now,
    now
  );

  db.prepare(
    `INSERT INTO verification_history (id, verification_id, incident_id, previous_status, new_status, action_by, action_by_name, action_by_role, remarks, is_ai_action, created_at)
     VALUES (?, ?, ?, 'Unverified', ?, NULL, 'Ground Reality Verification Engine', 'system', ?, 1, ?)`
  ).run(
    crypto.randomUUID(),
    vrId,
    id,
    evalResult.suggestedStatus,
    `Automated multi-factor evaluation completed (${evalResult.confidenceScore}/100 advisory score). Awaiting human officer authorization.`,
    now
  );

  logActivity({
    actorId: req.user!.id,
    actorName: req.user!.full_name,
    actorRole: req.user!.role,
    action: "INCIDENT_CREATED",
    entityType: "incident",
    entityId: id,
    details: `Submitted ${incidentCode}: ${data.title} (${data.category})`,
  });

  createNotification({
    targetRole: "government_authority",
    type: "incident_report",
    title: `New Incident Report: ${incidentCode}`,
    message: `${data.title} near ${data.location_name} [${evalResult.suggestedStatus}]`,
    link: `/verification/${id}`,
  });

  broadcastRealtimeEvent("incident_created", { id, incident_code: incidentCode });

  const fullIncident = mapIncidentRows().find((inc) => inc.id === id);
  res.status(201).json({ incident: fullIncident });
});

router.post("/incidents/:id/evidence", requireAuth, upload.array("evidence", 4), async (req, res) => {
  const incident = db.prepare("SELECT * FROM incidents WHERE id = ?").get(String(req.params.id)) as
    | Record<string, unknown>
    | undefined;
  if (!incident) {
    res.status(404).json({ error: "Incident not found." });
    return;
  }

  const files = (req.files as Express.Multer.File[]) || [];
  if (files.length === 0) {
    res.status(400).json({ error: "Please attach at least one image, video, or document." });
    return;
  }

  const now = new Date().toISOString();
  for (const file of files) {
    const fileType = file.mimetype.startsWith("video")
      ? "video"
      : file.mimetype === "application/pdf"
      ? "document"
      : "image";
    db.prepare(
      `INSERT INTO incident_evidence (id, incident_id, file_url, file_type, file_name, metadata_json, uploaded_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      String(req.params.id),
      `/uploads/${file.filename}`,
      fileType,
      file.originalname,
      JSON.stringify({ sizeBytes: file.size, mimeType: file.mimetype, uploadedAt: now }),
      req.user!.id,
      now,
      now
    );
  }

  db.prepare("UPDATE incidents SET updated_at = ? WHERE id = ?").run(now, String(req.params.id));

  const evalResult = evaluateGroundReality(String(req.params.id));
  const vr = db
    .prepare("SELECT id, status FROM verification_records WHERE incident_id = ? AND is_latest = 1")
    .get(String(req.params.id)) as { id: string; status: VerificationStatus } | undefined;

  if (vr) {
    const nextStatus =
      vr.status === "Unverified" || vr.status === "Outdated" || vr.status === "Under Review"
        ? "Evidence Available"
        : vr.status;
    db.prepare(
      `UPDATE verification_records
       SET status = ?, confidence_score = ?, freshness_score = ?, evidence_score = ?, factors_json = ?, updated_at = ?
       WHERE id = ?`
    ).run(
      nextStatus,
      evalResult.confidenceScore,
      evalResult.freshnessScore,
      evalResult.evidenceScore,
      JSON.stringify(evalResult.factors),
      now,
      vr.id
    );

    db.prepare(
      `INSERT INTO verification_history (id, verification_id, incident_id, previous_status, new_status, action_by, action_by_name, action_by_role, remarks, is_ai_action, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
    ).run(
      crypto.randomUUID(),
      vr.id,
      String(req.params.id),
      vr.status,
      nextStatus,
      req.user!.id,
      req.user!.full_name,
      req.user!.role,
      `Uploaded ${files.length} additional evidence file(s).`,
      now
    );
  }

  broadcastRealtimeEvent("verification_updated", { incidentId: String(req.params.id) });
  res.json({ message: "Evidence uploaded and Ground Reality score updated." });
});

const verifyActionSchema = z.object({
  status: z.enum([
    "Under Review",
    "Evidence Available",
    "Verified",
    "Conflicting Reports",
    "Rejected",
    "Outdated",
  ]),
  remarks: z.string().min(3).max(1000),
});

router.post(
  "/incidents/:id/verify",
  requireAuth,
  requireRoles("government_authority", "super_admin", "rescue_team"),
  (req, res) => {
    const parsed = verifyActionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Remarks are required." });
      return;
    }

    try {
      const result = applyHumanVerificationAction({
        incidentId: String(req.params.id),
        newStatus: parsed.data.status,
        officerId: req.user!.id,
        officerName: req.user!.full_name,
        officerRole: req.user!.role,
        remarks: parsed.data.remarks,
      });
      broadcastRealtimeEvent("verification_updated", { incidentId: String(req.params.id) });
      res.json(result);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : "Verification failed." });
    }
  }
);

router.post(
  "/verification/refresh-freshness",
  requireAuth,
  requireRoles("government_authority", "super_admin"),
  (req, res) => {
    const { thresholdHours } = req.body as { thresholdHours?: number };
    if (thresholdHours && Number(thresholdHours) >= 1 && Number(thresholdHours) <= 72) {
      setSetting("freshness_threshold_hours", String(Math.round(Number(thresholdHours))));
    }
    const result = refreshFreshnessAcrossRecords(req.user!.full_name, req.user!.role);
    broadcastRealtimeEvent("verification_updated", { refreshed: true });
    res.json(result);
  }
);

router.get("/verification/summary", (_req, res) => {
  const incidents = mapIncidentRows();
  const totalVerificationRecords = (
    db.prepare("SELECT COUNT(*) as c FROM verification_records").get() as { c: number }
  ).c;
  const counts = {
    totalReports: incidents.length,
    totalVerificationRecords,
    verified: incidents.filter((i) => i.verification?.status === "Verified").length,
    unverified: incidents.filter((i) => i.verification?.status === "Unverified").length,
    underReview: incidents.filter((i) => i.verification?.status === "Under Review").length,
    evidenceAvailable: incidents.filter((i) => i.verification?.status === "Evidence Available").length,
    conflicting: incidents.filter((i) => i.verification?.status === "Conflicting Reports").length,
    outdated: incidents.filter((i) => i.verification?.status === "Outdated").length,
    rejected: incidents.filter((i) => i.verification?.status === "Rejected").length,
    recentlyUpdated: incidents.filter(
      (i) => Date.now() - new Date(i.updated_at).getTime() <= 2 * 3600000
    ).length,
    freshnessThresholdHours: Number(getSetting("freshness_threshold_hours", "6")),
  };
  res.json(counts);
});

// ======================== EMERGENCY SOS ========================

router.get("/sos", authenticateOptional, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM emergency_requests ORDER BY created_at DESC")
    .all() as Array<Record<string, unknown>>;

  const privileged =
    req.user &&
    ["rescue_team", "government_authority", "super_admin", "hospital_admin"].includes(req.user.role);

  const items = rows.map((r) => {
    const isOwner = req.user && r.user_id === req.user.id;
    return {
      id: String(r.id),
      sos_code: String(r.sos_code),
      user_id: String(r.user_id || ""),
      user_name: privileged || isOwner ? String(r.user_name) : "Protected Citizen",
      emergency_type: String(r.emergency_type),
      latitude: Number(r.latitude),
      longitude: Number(r.longitude),
      location_name: String(r.location_name),
      people_count: Number(r.people_count),
      description: String(r.description),
      contact_number: privileged || isOwner ? String(r.contact_number) : "Protected (Responder Only)",
      image_url: r.image_url ? String(r.image_url) : null,
      status: r.status,
      assigned_team_id: r.assigned_team_id ? String(r.assigned_team_id) : null,
      assigned_team_name: r.assigned_team_name ? String(r.assigned_team_name) : null,
      responder_notes: r.responder_notes ? String(r.responder_notes) : null,
      is_demo: Boolean(r.is_demo),
      created_at: String(r.created_at),
      updated_at: String(r.updated_at),
    };
  });

  res.json({ requests: items });
});

const sosSchema = z.object({
  emergency_type: z.string().min(2).max(100),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  location_name: z.string().min(2).max(200),
  people_count: z.coerce.number().int().min(1).max(500),
  description: z.string().min(5).max(1500),
  contact_number: z.string().min(6).max(30),
});

router.post("/sos", requireAuth, upload.single("image"), (req, res) => {
  const parsed = sosSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid SOS input." });
    return;
  }

  const d = parsed.data;
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const count = (db.prepare("SELECT COUNT(*) as c FROM emergency_requests").get() as { c: number }).c;
  const sosCode = `SOS-2026-${101 + count}`;
  const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

  db.prepare(
    `INSERT INTO emergency_requests (id, sos_code, user_id, user_name, emergency_type, latitude, longitude, location_name, people_count, description, contact_number, image_url, status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Submitted', 0, ?, ?)`
  ).run(
    id,
    sosCode,
    req.user!.id,
    req.user!.full_name,
    d.emergency_type,
    d.latitude,
    d.longitude,
    d.location_name,
    d.people_count,
    d.description,
    d.contact_number,
    imageUrl,
    now,
    now
  );

  logActivity({
    actorId: req.user!.id,
    actorName: req.user!.full_name,
    actorRole: req.user!.role,
    action: "SOS_SUBMITTED",
    entityType: "emergency_request",
    entityId: id,
    details: `${sosCode}: ${d.emergency_type} (${d.people_count} people) at ${d.location_name}`,
  });

  createNotification({
    targetRole: "rescue_team",
    type: "emergency_sos",
    title: `URGENT SOS ${sosCode}: ${d.emergency_type}`,
    message: `${d.people_count} person(s) at ${d.location_name}. Logged inside ResQNova dispatch queue.`,
    link: "/sos",
  });

  createNotification({
    targetRole: "government_authority",
    type: "emergency_sos",
    title: `New SOS Request ${sosCode}`,
    message: `${d.emergency_type} at ${d.location_name} awaiting responder review.`,
    link: "/sos",
  });

  broadcastRealtimeEvent("sos_created", { id, sos_code: sosCode });
  res.status(201).json({
    id,
    sos_code: sosCode,
    status: "Submitted",
    disclaimer:
      "Request logged in ResQNova 2.0 dispatch queue for authorized responders. External 112/911 emergency dispatch is not automatically dialed unless an authorized telecom gateway is configured.",
  });
});

router.patch(
  "/sos/:id",
  requireAuth,
  requireRoles("rescue_team", "government_authority", "super_admin", "hospital_admin"),
  (req, res) => {
    const { status, assigned_team_id, responder_notes } = req.body as {
      status?: string;
      assigned_team_id?: string | null;
      responder_notes?: string;
    };

    const existing = db.prepare("SELECT * FROM emergency_requests WHERE id = ?").get(String(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: "SOS request not found." });
      return;
    }

    let teamName: string | null = existing.assigned_team_name
      ? String(existing.assigned_team_name)
      : null;
    if (assigned_team_id) {
      const team = db
        .prepare("SELECT team_name FROM rescue_teams WHERE id = ?")
        .get(assigned_team_id) as { team_name: string } | undefined;
      teamName = team ? team.team_name : null;
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE emergency_requests
       SET status = COALESCE(?, status),
           assigned_team_id = COALESCE(?, assigned_team_id),
           assigned_team_name = COALESCE(?, assigned_team_name),
           responder_notes = COALESCE(?, responder_notes),
           updated_at = ?
       WHERE id = ?`
    ).run(status || null, assigned_team_id || null, teamName, responder_notes || null, now, String(req.params.id));

    logActivity({
      actorId: req.user!.id,
      actorName: req.user!.full_name,
      actorRole: req.user!.role,
      action: "SOS_UPDATED",
      entityType: "emergency_request",
      entityId: String(req.params.id),
      details: `Updated ${existing.sos_code} status to ${status || existing.status}.`,
    });

    createNotification({
      userId: existing.user_id ? String(existing.user_id) : null,
      targetRole: "citizen",
      type: "emergency_sos",
      title: `SOS Update: ${existing.sos_code}`,
      message: `Your SOS status is now "${status || existing.status}"${teamName ? ` (Assigned: ${teamName})` : ""}.`,
      link: "/sos",
    });

    broadcastRealtimeEvent("sos_updated", { id: String(req.params.id) });
    res.json({ ok: true });
  }
);

// ======================== SHELTERS ========================

router.get("/shelters", (_req, res) => {
  res.json({ shelters: mapShelters() });
});

router.post(
  "/shelters",
  requireAuth,
  requireRoles("shelter_manager", "government_authority", "super_admin"),
  (req, res) => {
    const schema = z.object({
      name: z.string().min(3),
      address: z.string().min(3),
      latitude: z.coerce.number(),
      longitude: z.coerce.number(),
      total_capacity: z.coerce.number().int().min(1),
      current_occupancy: z.coerce.number().int().min(0),
      food_available: z.boolean().default(true),
      water_available: z.boolean().default(true),
      electricity_available: z.boolean().default(true),
      medical_facilities: z.boolean().default(false),
      washroom_facilities: z.boolean().default(true),
      accessibility_support: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid shelter data." });
      return;
    }
    const d = parsed.data;
    if (d.current_occupancy > d.total_capacity) {
      res.status(400).json({ error: "Current occupancy cannot exceed total capacity." });
      return;
    }

    const avail = d.total_capacity - d.current_occupancy;
    const autoStatus =
      avail === 0 ? "Full" : avail <= d.total_capacity * 0.2 ? "Limited Capacity" : "Available";
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO shelters (id, name, address, latitude, longitude, total_capacity, current_occupancy, status, food_available, water_available, electricity_available, medical_facilities, washroom_facilities, accessibility_support, manager_id, last_verified_at, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      d.name,
      d.address,
      d.latitude,
      d.longitude,
      d.total_capacity,
      d.current_occupancy,
      autoStatus,
      d.food_available ? 1 : 0,
      d.water_available ? 1 : 0,
      d.electricity_available ? 1 : 0,
      d.medical_facilities ? 1 : 0,
      d.washroom_facilities ? 1 : 0,
      d.accessibility_support ? 1 : 0,
      req.user!.id,
      now,
      now,
      now
    );

    broadcastRealtimeEvent("shelter_updated", { id });
    res.status(201).json({ id, status: autoStatus });
  }
);

router.patch(
  "/shelters/:id",
  requireAuth,
  requireRoles("shelter_manager", "government_authority", "super_admin"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM shelters WHERE id = ?").get(String(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: "Shelter not found." });
      return;
    }

    const total = Number(req.body.total_capacity ?? existing.total_capacity);
    const occ = Number(req.body.current_occupancy ?? existing.current_occupancy);
    if (occ < 0 || total < 1 || occ > total) {
      res.status(400).json({ error: "Occupancy must be between 0 and total capacity." });
      return;
    }

    const avail = total - occ;
    let nextStatus = req.body.status as string | undefined;
    if (!nextStatus) {
      nextStatus = avail === 0 ? "Full" : avail <= total * 0.2 ? "Limited Capacity" : "Available";
    }

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE shelters SET
        total_capacity = ?,
        current_occupancy = ?,
        status = ?,
        food_available = COALESCE(?, food_available),
        water_available = COALESCE(?, water_available),
        electricity_available = COALESCE(?, electricity_available),
        medical_facilities = COALESCE(?, medical_facilities),
        washroom_facilities = COALESCE(?, washroom_facilities),
        accessibility_support = COALESCE(?, accessibility_support),
        last_verified_at = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      total,
      occ,
      nextStatus,
      req.body.food_available !== undefined ? (req.body.food_available ? 1 : 0) : null,
      req.body.water_available !== undefined ? (req.body.water_available ? 1 : 0) : null,
      req.body.electricity_available !== undefined ? (req.body.electricity_available ? 1 : 0) : null,
      req.body.medical_facilities !== undefined ? (req.body.medical_facilities ? 1 : 0) : null,
      req.body.washroom_facilities !== undefined ? (req.body.washroom_facilities ? 1 : 0) : null,
      req.body.accessibility_support !== undefined ? (req.body.accessibility_support ? 1 : 0) : null,
      now,
      now,
      String(req.params.id)
    );

    db.prepare(
      `INSERT INTO shelter_updates (id, shelter_id, updated_by, previous_occupancy, new_occupancy, previous_status, new_status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      String(req.params.id),
      req.user!.id,
      Number(existing.current_occupancy),
      occ,
      String(existing.status),
      nextStatus,
      String(req.body.notes || "Official occupancy & amenity verification update."),
      now
    );

    logActivity({
      actorId: req.user!.id,
      actorName: req.user!.full_name,
      actorRole: req.user!.role,
      action: "SHELTER_UPDATED",
      entityType: "shelter",
      entityId: String(req.params.id),
      details: `${existing.name}: occupancy ${occ}/${total}, status ${nextStatus}`,
    });

    createNotification({
      targetRole: "all",
      type: "shelter_capacity",
      title: `Shelter Update: ${existing.name}`,
      message: `Available capacity: ${avail} / ${total} (${nextStatus}).`,
      link: "/shelters",
    });

    broadcastRealtimeEvent("shelter_updated", { id: String(req.params.id) });
    res.json({ ok: true, available_capacity: avail, status: nextStatus });
  }
);

// ======================== HOSPITALS ========================

router.get("/hospitals", (_req, res) => {
  res.json({ hospitals: mapHospitals() });
});

router.post(
  "/hospitals",
  requireAuth,
  requireRoles("hospital_admin", "government_authority", "super_admin"),
  (req, res) => {
    const schema = z.object({
      name: z.string().min(3),
      location_name: z.string().min(2),
      address: z.string().min(3),
      latitude: z.coerce.number(),
      longitude: z.coerce.number(),
      contact_info: z.string().min(4),
      emergency_dept_status: z.enum(["Operational", "High Load", "Critical Capacity", "Diverting", "Closed"]),
      total_beds: z.coerce.number().int().min(1),
      available_beds: z.coerce.number().int().min(0),
      icu_beds_available: z.coerce.number().int().min(0).default(0),
      medical_staff_available: z.coerce.number().int().min(0).default(0),
      ambulances_available: z.coerce.number().int().min(0).default(0),
      medical_facilities: z.array(z.string()).default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid hospital data." });
      return;
    }
    const d = parsed.data;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO hospitals (id, name, location_name, address, latitude, longitude, contact_info, emergency_dept_status, total_beds, available_beds, icu_beds_available, medical_staff_available, ambulances_available, medical_facilities, admin_id, last_updated, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      d.name,
      d.location_name,
      d.address,
      d.latitude,
      d.longitude,
      d.contact_info,
      d.emergency_dept_status,
      d.total_beds,
      Math.min(d.available_beds, d.total_beds),
      d.icu_beds_available,
      d.medical_staff_available,
      d.ambulances_available,
      JSON.stringify(d.medical_facilities),
      req.user!.id,
      now,
      now,
      now
    );

    broadcastRealtimeEvent("hospital_updated", { id });
    res.status(201).json({ id });
  }
);

router.patch(
  "/hospitals/:id",
  requireAuth,
  requireRoles("hospital_admin", "government_authority", "super_admin"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM hospitals WHERE id = ?").get(String(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: "Hospital not found." });
      return;
    }

    const totalBeds = Number(req.body.total_beds ?? existing.total_beds);
    const availBeds = Number(req.body.available_beds ?? existing.available_beds);
    if (availBeds < 0 || availBeds > totalBeds) {
      res.status(400).json({ error: "Available beds must be between 0 and total beds." });
      return;
    }

    const now = new Date().toISOString();
    const nextStatus = String(req.body.emergency_dept_status ?? existing.emergency_dept_status);

    db.prepare(
      `UPDATE hospitals SET
        emergency_dept_status = ?,
        total_beds = ?,
        available_beds = ?,
        icu_beds_available = COALESCE(?, icu_beds_available),
        medical_staff_available = COALESCE(?, medical_staff_available),
        ambulances_available = COALESCE(?, ambulances_available),
        last_updated = ?,
        updated_at = ?
       WHERE id = ?`
    ).run(
      nextStatus,
      totalBeds,
      availBeds,
      req.body.icu_beds_available ?? null,
      req.body.medical_staff_available ?? null,
      req.body.ambulances_available ?? null,
      now,
      now,
      String(req.params.id)
    );

    db.prepare(
      `INSERT INTO hospital_updates (id, hospital_id, updated_by, previous_beds, new_beds, previous_status, new_status, notes, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      String(req.params.id),
      req.user!.id,
      Number(existing.available_beds),
      availBeds,
      String(existing.emergency_dept_status),
      nextStatus,
      String(req.body.notes || "Official hospital capacity update."),
      now
    );

    logActivity({
      actorId: req.user!.id,
      actorName: req.user!.full_name,
      actorRole: req.user!.role,
      action: "HOSPITAL_UPDATED",
      entityType: "hospital",
      entityId: String(req.params.id),
      details: `${existing.name}: ${availBeds} beds available (${nextStatus})`,
    });

    createNotification({
      targetRole: "all",
      type: "hospital_availability",
      title: `Hospital Update: ${existing.name}`,
      message: `ER Status: ${nextStatus} | Available Beds: ${availBeds}/${totalBeds}`,
      link: "/hospitals",
    });

    broadcastRealtimeEvent("hospital_updated", { id: String(req.params.id) });
    res.json({ ok: true });
  }
);

// ======================== RESCUE TEAMS & MISSIONS ========================

router.get("/rescue-teams", (_req, res) => {
  const teams = db.prepare("SELECT * FROM rescue_teams ORDER BY team_name ASC").all();
  res.json({
    teams: teams.map((t: Record<string, unknown>) => ({
      ...t,
      is_demo: Boolean(t.is_demo),
    })),
  });
});

router.post(
  "/rescue-teams",
  requireAuth,
  requireRoles("rescue_team", "government_authority", "super_admin"),
  (req, res) => {
    const schema = z.object({
      team_name: z.string().min(3),
      specialization: z.string().min(3),
      personnel_count: z.coerce.number().int().min(1),
      available_personnel: z.coerce.number().int().min(0),
      latitude: z.coerce.number(),
      longitude: z.coerce.number(),
      base_location: z.string().min(2),
      contact_info: z.string().min(4),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid team payload." });
      return;
    }
    const d = parsed.data;
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO rescue_teams (id, team_name, specialization, availability, personnel_count, available_personnel, latitude, longitude, base_location, contact_info, lead_user_id, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, 'Available', ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      d.team_name,
      d.specialization,
      d.personnel_count,
      Math.min(d.available_personnel, d.personnel_count),
      d.latitude,
      d.longitude,
      d.base_location,
      d.contact_info,
      req.user!.id,
      now,
      now
    );
    res.status(201).json({ id });
  }
);

router.patch(
  "/rescue-teams/:id",
  requireAuth,
  requireRoles("rescue_team", "government_authority", "super_admin"),
  (req, res) => {
    const { availability, available_personnel, base_location } = req.body as Record<string, unknown>;
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE rescue_teams SET
        availability = COALESCE(?, availability),
        available_personnel = COALESCE(?, available_personnel),
        base_location = COALESCE(?, base_location),
        updated_at = ?
       WHERE id = ?`
    ).run(
      availability ? String(availability) : null,
      available_personnel !== undefined ? Number(available_personnel) : null,
      base_location ? String(base_location) : null,
      now,
      String(req.params.id)
    );
    res.json({ ok: true });
  }
);

router.get("/missions", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT m.*, t.team_name FROM rescue_missions m
       LEFT JOIN rescue_teams t ON t.id = m.team_id
       ORDER BY m.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  res.json({
    missions: rows.map((m) => ({
      ...m,
      is_demo: Boolean(m.is_demo),
    })),
  });
});

router.post(
  "/missions",
  requireAuth,
  requireRoles("government_authority", "super_admin"),
  (req, res) => {
    const schema = z.object({
      title: z.string().min(4),
      team_id: z.string().min(2),
      incident_id: z.string().optional().nullable(),
      sos_id: z.string().optional().nullable(),
      location_name: z.string().min(2),
      latitude: z.coerce.number(),
      longitude: z.coerce.number(),
      priority: z.enum(["Low", "Moderate", "High", "Critical"]).default("High"),
      notes: z.string().default(""),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid mission input." });
      return;
    }

    const d = parsed.data;
    const id = crypto.randomUUID();
    const count = (db.prepare("SELECT COUNT(*) as c FROM rescue_missions").get() as { c: number }).c;
    const missionCode = `MSN-2026-${String(count + 1).padStart(2, "0")}`;
    const now = new Date().toISOString();

    db.prepare(
      `INSERT INTO rescue_missions (id, mission_code, title, team_id, incident_id, sos_id, location_name, latitude, longitude, priority, status, assigned_by, notes, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Assigned', ?, ?, 0, ?, ?)`
    ).run(
      id,
      missionCode,
      d.title,
      d.team_id,
      d.incident_id ?? null,
      d.sos_id ?? null,
      d.location_name,
      d.latitude,
      d.longitude,
      d.priority,
      req.user!.id,
      d.notes,
      now,
      now
    );

    db.prepare("UPDATE rescue_teams SET availability = 'Deployed', updated_at = ? WHERE id = ?").run(
      now,
      d.team_id
    );

    logActivity({
      actorId: req.user!.id,
      actorName: req.user!.full_name,
      actorRole: req.user!.role,
      action: "MISSION_ASSIGNED",
      entityType: "rescue_mission",
      entityId: id,
      details: `Assigned ${missionCode} (${d.title})`,
    });

    createNotification({
      targetRole: "rescue_team",
      type: "rescue_mission",
      title: `New Mission Assigned: ${missionCode}`,
      message: `${d.title} at ${d.location_name} [Priority: ${d.priority}]`,
      link: "/rescue-teams",
    });

    broadcastRealtimeEvent("mission_updated", { id });
    res.status(201).json({ id, mission_code: missionCode });
  }
);

router.patch(
  "/missions/:id",
  requireAuth,
  requireRoles("rescue_team", "government_authority", "super_admin"),
  (req, res) => {
    const { status, notes } = req.body as { status?: string; notes?: string };
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE rescue_missions SET
        status = COALESCE(?, status),
        notes = COALESCE(?, notes),
        updated_at = ?
       WHERE id = ?`
    ).run(status || null, notes || null, now, String(req.params.id));
    broadcastRealtimeEvent("mission_updated", { id: String(req.params.id) });
    res.json({ ok: true });
  }
);

// ======================== RESOURCES & REQUESTS ========================

router.get("/resources", (_req, res) => {
  res.json({ resources: mapResources() });
});

router.post(
  "/resources",
  requireAuth,
  requireRoles("government_authority", "super_admin", "shelter_manager", "hospital_admin"),
  (req, res) => {
    const schema = z.object({
      name: z.string().min(2),
      category: z.enum([
        "Food",
        "Drinking Water",
        "Medicines",
        "Blankets",
        "Rescue Equipment",
        "Emergency Vehicles",
        "Medical Supplies",
      ]),
      unit: z.string().min(1),
      available_quantity: z.coerce.number().int().min(0),
      required_quantity: z.coerce.number().int().min(0),
      low_stock_threshold: z.coerce.number().int().min(0).default(20),
      location_name: z.string().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid resource input." });
      return;
    }
    const d = parsed.data;
    const status =
      d.available_quantity <= d.low_stock_threshold * 0.5
        ? "Critical Shortage"
        : d.available_quantity <= d.low_stock_threshold
        ? "Low Stock"
        : "Adequate";

    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO resources (id, name, category, unit, available_quantity, required_quantity, low_stock_threshold, location_name, allocation_status, is_demo, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
    ).run(
      id,
      d.name,
      d.category,
      d.unit,
      d.available_quantity,
      d.required_quantity,
      d.low_stock_threshold,
      d.location_name,
      status,
      now,
      now
    );

    if (status !== "Adequate") {
      createNotification({
        targetRole: "government_authority",
        type: "resource_shortage",
        title: `${status}: ${d.name}`,
        message: `Available ${d.available_quantity} ${d.unit} at ${d.location_name}.`,
        link: "/resources",
      });
    }
    res.status(201).json({ id, allocation_status: status });
  }
);

router.patch(
  "/resources/:id",
  requireAuth,
  requireRoles("government_authority", "super_admin", "shelter_manager", "hospital_admin"),
  (req, res) => {
    const existing = db.prepare("SELECT * FROM resources WHERE id = ?").get(String(req.params.id)) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      res.status(404).json({ error: "Resource not found." });
      return;
    }

    const avail = Number(req.body.available_quantity ?? existing.available_quantity);
    const reqQty = Number(req.body.required_quantity ?? existing.required_quantity);
    const thresh = Number(existing.low_stock_threshold);
    const autoStatus =
      req.body.allocation_status ||
      (avail <= thresh * 0.5 ? "Critical Shortage" : avail <= thresh ? "Low Stock" : "Adequate");

    const now = new Date().toISOString();
    db.prepare(
      `UPDATE resources SET available_quantity = ?, required_quantity = ?, allocation_status = ?, updated_at = ? WHERE id = ?`
    ).run(avail, reqQty, autoStatus, now, String(req.params.id));

    res.json({ ok: true, allocation_status: autoStatus });
  }
);

router.get("/resource-requests", (_req, res) => {
  const rows = db
    .prepare(
      `SELECT rr.*, res.name as resource_name FROM resource_requests rr
       JOIN resources res ON res.id = rr.resource_id
       ORDER BY rr.created_at DESC`
    )
    .all() as Array<Record<string, unknown>>;
  res.json({
    requests: rows.map((r) => ({ ...r, is_demo: Boolean(r.is_demo) })),
  });
});

router.post("/resource-requests", requireAuth, (req, res) => {
  const schema = z.object({
    resource_id: z.string().min(2),
    requested_quantity: z.coerce.number().int().min(1),
    destination: z.string().min(2),
    priority: z.enum(["Low", "Moderate", "High", "Critical"]).default("High"),
    notes: z.string().default(""),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid request." });
    return;
  }
  const d = parsed.data;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO resource_requests (id, resource_id, requested_quantity, destination, requested_by, requested_by_name, priority, status, notes, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', ?, 0, ?, ?)`
  ).run(
    id,
    d.resource_id,
    d.requested_quantity,
    d.destination,
    req.user!.id,
    req.user!.full_name,
    d.priority,
    d.notes,
    now,
    now
  );
  res.status(201).json({ id });
});

router.patch(
  "/resource-requests/:id",
  requireAuth,
  requireRoles("government_authority", "super_admin"),
  (req, res) => {
    const { status } = req.body as { status: string };
    const now = new Date().toISOString();
    db.prepare("UPDATE resource_requests SET status = ?, updated_at = ? WHERE id = ?").run(
      status,
      now,
      String(req.params.id)
    );
    res.json({ ok: true });
  }
);

// ======================== AI INTELLIGENCE CENTER ========================

router.post("/ai/analyze", authenticateOptional, async (req, res) => {
  const { focusArea } = (req.body || {}) as { focusArea?: string };
  const threshold = Number(getSetting("freshness_threshold_hours", "6")) || 6;
  const analysis = await generateSituationIntelligence({
    incidents: mapIncidentRows(),
    shelters: mapShelters(),
    hospitals: mapHospitals(),
    resources: mapResources(),
    freshnessThresholdHours: threshold,
    focusArea,
  });
  res.json(analysis);
});

// ======================== NOTIFICATIONS, USERS & ADMIN ========================

router.get("/notifications", authenticateOptional, (req, res) => {
  const rows = db
    .prepare("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 60")
    .all() as Array<Record<string, unknown>>;
  const role = req.user?.role;
  const userId = req.user?.id;

  const filtered = rows.filter(
    (n) =>
      n.target_role === "all" ||
      (role && n.target_role === role) ||
      (userId && n.user_id === userId) ||
      role === "super_admin" ||
      role === "government_authority"
  );

  res.json({
    notifications: filtered.map((n) => ({
      ...n,
      is_read: Boolean(n.is_read),
      is_demo: Boolean(n.is_demo),
    })),
  });
});

router.patch("/notifications/:id/read", requireAuth, (req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1 WHERE id = ?").run(String(req.params.id));
  res.json({ ok: true });
});

router.post("/notifications/read-all", requireAuth, (_req, res) => {
  db.prepare("UPDATE notifications SET is_read = 1").run();
  res.json({ ok: true });
});

router.get("/admin/overview", (_req, res) => {
  const incidents = mapIncidentRows();
  const shelters = mapShelters();
  const hospitals = mapHospitals();
  const resources = mapResources();
  const sosCount = (
    db.prepare("SELECT COUNT(*) as c FROM emergency_requests WHERE status != 'Resolved'").get() as {
      c: number;
    }
  ).c;
  const activeTeams = (
    db.prepare("SELECT COUNT(*) as c FROM rescue_teams WHERE availability != 'Offline'").get() as {
      c: number;
    }
  ).c;

  res.json({
    stats: {
      totalActiveIncidents: incidents.length,
      totalEmergencyRequests: sosCount,
      verifiedReports: incidents.filter((i) => i.verification?.status === "Verified").length,
      unverifiedReports: incidents.filter(
        (i) => i.verification?.status === "Unverified" || i.verification?.status === "Evidence Available"
      ).length,
      conflictingReports: incidents.filter((i) => i.verification?.status === "Conflicting Reports")
        .length,
      outdatedReports: incidents.filter((i) => i.verification?.status === "Outdated").length,
      pendingVerificationRequests: incidents.filter((i) =>
        ["Unverified", "Under Review", "Evidence Available", "Conflicting Reports"].includes(
          i.verification?.status || ""
        )
      ).length,
      activeShelters: shelters.filter((s) => s.status !== "Temporarily Closed").length,
      totalShelterAvailableCapacity: shelters.reduce((acc, s) => acc + s.available_capacity, 0),
      availableHospitalBeds: hospitals.reduce((acc, h) => acc + h.available_beds, 0),
      activeRescueTeams: activeTeams,
      lowStockResources: resources.filter((r) => r.allocation_status !== "Adequate").length,
    },
  });
});

router.get(
  "/users",
  requireAuth,
  requireRoles("super_admin", "government_authority"),
  (_req, res) => {
    const rows = db
      .prepare(
        "SELECT id, full_name, email, phone, role, location, organization, is_active, is_demo, created_at, updated_at FROM users ORDER BY created_at DESC"
      )
      .all() as Array<Record<string, unknown>>;
    res.json({
      users: rows.map((u) => ({
        ...u,
        is_active: Boolean(u.is_active),
        is_demo: Boolean(u.is_demo),
      })),
    });
  }
);

router.patch("/users/:id/role", requireAuth, requireRoles("super_admin"), (req, res) => {
  const { role, is_active } = req.body as { role?: UserRole; is_active?: boolean };
  const now = new Date().toISOString();
  db.prepare(
    `UPDATE users SET
      role = COALESCE(?, role),
      is_active = COALESCE(?, is_active),
      updated_at = ?
     WHERE id = ?`
  ).run(role ?? null, is_active !== undefined ? (is_active ? 1 : 0) : null, now, String(req.params.id));

  logActivity({
    actorId: req.user!.id,
    actorName: req.user!.full_name,
    actorRole: req.user!.role,
    action: "USER_ROLE_UPDATED",
    entityType: "user",
    entityId: String(req.params.id),
    details: `Updated user ${String(req.params.id)} (role=${role ?? "unchanged"}, active=${is_active ?? "unchanged"})`,
  });

  res.json({ ok: true });
});

router.get(
  "/activity-logs",
  requireAuth,
  requireRoles("government_authority", "super_admin"),
  (_req, res) => {
    const logs = db.prepare("SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT 100").all();
    res.json({ logs });
  }
);
