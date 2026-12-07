import { db, getSetting, logActivity, createNotification } from "../db.ts";
import type {
  SourceType,
  VerificationFactorBreakdown,
  VerificationStatus,
  RiskLevel,
} from "../../shared/types.ts";

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const SOURCE_SCORES: Record<SourceType, { score: number; label: string }> = {
  citizen: { score: 45, label: "Citizen eyewitness report — requires corroboration" },
  verified_organization: { score: 75, label: "Verified NGO / partner organization report" },
  rescue_team: { score: 85, label: "Field rescue unit direct telemetry" },
  authorized_officer: { score: 92, label: "Authorized government officer submission" },
};

interface IncidentRow {
  id: string;
  incident_code: string;
  title: string;
  category: string;
  severity: RiskLevel;
  description: string;
  latitude: number;
  longitude: number;
  location_name: string;
  source_type: SourceType;
  reported_at: string;
  is_road_blocked: number;
  updated_at: string;
}

interface EvidenceRow {
  id: string;
  file_type: string;
  metadata_json: string;
}

export function evaluateGroundReality(incidentId: string) {
  const incident = db
    .prepare("SELECT * FROM incidents WHERE id = ?")
    .get(incidentId) as IncidentRow | undefined;
  if (!incident) {
    throw new Error(`Incident ${incidentId} not found`);
  }

  const thresholdHours = Number(getSetting("freshness_threshold_hours", "6")) || 6;
  const evidenceRows = db
    .prepare("SELECT id, file_type, metadata_json FROM incident_evidence WHERE incident_id = ?")
    .all(incidentId) as unknown as EvidenceRow[];

  const allOtherIncidents = db
    .prepare("SELECT * FROM incidents WHERE id != ?")
    .all(incidentId) as unknown as IncidentRow[];

  // A. Source Information
  const sourceMeta = SOURCE_SCORES[incident.source_type] ?? SOURCE_SCORES.citizen;

  // B. Timestamp Analysis
  const referenceTime = new Date(incident.updated_at || incident.reported_at).getTime();
  const ageHours = Math.max(0, Number(((Date.now() - referenceTime) / 3600000).toFixed(1)));
  const isStale = ageHours > thresholdHours;
  const freshnessScore = Math.max(
    10,
    Math.min(100, Math.round(100 - (ageHours / Math.max(thresholdHours * 2, 1)) * 85))
  );

  // C. Location Assessment (GPS is NEVER proof of event)
  const hasCoordinates =
    Number.isFinite(incident.latitude) &&
    Number.isFinite(incident.longitude) &&
    incident.latitude !== 0 &&
    incident.longitude !== 0;

  let nearestSameCategoryKm: number | null = null;
  const nearbyIncidentIds: string[] = [];
  let duplicateSuspected = false;
  let conflictDetected = false;
  let conflictReason: string | null = null;
  let conditionShiftDetected = false;

  const descLower = incident.description.toLowerCase();
  const indicatesPassableOrClear =
    descLower.includes("passable") ||
    descLower.includes("cleared") ||
    descLower.includes("reopened") ||
    descLower.includes("receding") ||
    descLower.includes("contained");

  for (const other of allOtherIncidents) {
    const distKm = haversineKm(
      incident.latitude,
      incident.longitude,
      other.latitude,
      other.longitude
    );
    if (distKm <= 5) {
      nearbyIncidentIds.push(other.incident_code);
      if (other.category === incident.category) {
        if (nearestSameCategoryKm === null || distKm < nearestSameCategoryKm) {
          nearestSameCategoryKm = Number(distKm.toFixed(2));
        }
      }

      const timeDiffHours =
        Math.abs(
          new Date(incident.reported_at).getTime() - new Date(other.reported_at).getTime()
        ) / 3600000;

      // Duplicate detection: same category within 1.5 km and 3 hours
      if (other.category === incident.category && distKm <= 1.5 && timeDiffHours <= 3) {
        duplicateSuspected = true;
      }

      // Conflict detection: contradictory road blockage or passable vs blocked / contained vs escalating
      const otherDescLower = other.description.toLowerCase();
      const otherPassable =
        otherDescLower.includes("passable") ||
        otherDescLower.includes("cleared") ||
        otherDescLower.includes("reopened") ||
        otherDescLower.includes("contained");

      if (distKm <= 3.0) {
        if (
          (incident.is_road_blocked === 1 && other.is_road_blocked === 0 && other.category === "Road Blockage") ||
          (incident.is_road_blocked === 0 && other.is_road_blocked === 1 && incident.category === "Road Blockage") ||
          (indicatesPassableOrClear !== otherPassable &&
            (other.category === incident.category ||
              (other.category === "Flood" && incident.category === "Road Blockage")))
        ) {
          conflictDetected = true;
          conflictReason = `Contradictory ground condition reported vs ${other.incident_code} (${distKm.toFixed(1)} km away): "${other.title}".`;
        }

        if (timeDiffHours >= 2 && incident.severity !== other.severity && other.category === incident.category) {
          conditionShiftDetected = true;
        }
      }
    }
  }

  const locationScore = hasCoordinates
    ? conflictDetected
      ? 55
      : nearbyIncidentIds.length > 0
      ? 85
      : 70
    : 20;

  // D. Evidence Assessment
  const hasImage = evidenceRows.some((e) => e.file_type === "image");
  const hasVideo = evidenceRows.some((e) => e.file_type === "video");
  const hasMetadata = evidenceRows.some((e) => {
    try {
      const parsed = JSON.parse(e.metadata_json || "{}");
      return Object.keys(parsed).length > 0;
    } catch {
      return false;
    }
  });

  const evidenceScore = Math.min(
    100,
    evidenceRows.length * 25 + (hasImage ? 25 : 0) + (hasVideo ? 20 : 0) + (hasMetadata ? 20 : 0)
  );

  // Composite heuristic confidence (advisory only; AI never marks Verified)
  const crossReportBonus = duplicateSuspected ? 10 : nearbyIncidentIds.length > 0 ? 8 : 0;
  const conflictPenalty = conflictDetected ? 25 : 0;
  const confidenceScore = Math.max(
    5,
    Math.min(
      95,
      Math.round(
        sourceMeta.score * 0.32 +
          freshnessScore * 0.23 +
          locationScore * 0.15 +
          evidenceScore * 0.3 +
          crossReportBonus -
          conflictPenalty
      )
    )
  );

  const factors: VerificationFactorBreakdown = {
    source_reliability: {
      source_type: incident.source_type,
      score: sourceMeta.score,
      note: sourceMeta.label,
    },
    timestamp_freshness: {
      age_hours: ageHours,
      freshness_threshold_hours: thresholdHours,
      is_stale: isStale,
      score: freshnessScore,
      note: isStale
        ? `Report age (${ageHours}h) exceeds configured ${thresholdHours}h freshness threshold.`
        : `Within ${thresholdHours}h freshness window (${ageHours}h old).`,
    },
    location_assessment: {
      has_coordinates: hasCoordinates,
      proximity_km: nearestSameCategoryKm,
      consistency: conflictDetected
        ? "Inconsistent"
        : nearbyIncidentIds.length > 0
        ? "Consistent"
        : "Unconfirmed",
      gps_disclaimer:
        "GPS coordinates indicate submission location only and do NOT verify that the event occurred.",
      score: locationScore,
    },
    evidence_assessment: {
      evidence_count: evidenceRows.length,
      has_image: hasImage,
      has_video: hasVideo,
      has_metadata: hasMetadata,
      completeness_score: evidenceScore,
      note:
        evidenceRows.length === 0
          ? "No uploaded visual or documentary evidence attached."
          : `${evidenceRows.length} evidence item(s) attached${hasMetadata ? " with metadata" : ""}.`,
    },
    cross_report_comparison: {
      nearby_report_count: nearbyIncidentIds.length,
      nearby_incident_ids: nearbyIncidentIds,
      duplicate_suspected: duplicateSuspected,
      conflict_detected: conflictDetected,
      conflict_reason: conflictReason,
      condition_shift_detected: conditionShiftDetected,
    },
  };

  // Determine advisory automated status (NEVER auto-sets 'Verified')
  let suggestedStatus: VerificationStatus = "Unverified";
  if (conflictDetected) {
    suggestedStatus = "Conflicting Reports";
  } else if (isStale) {
    suggestedStatus = "Outdated";
  } else if (evidenceRows.length > 0) {
    suggestedStatus = "Evidence Available";
  }

  return {
    confidenceScore,
    freshnessScore,
    evidenceScore,
    factors,
    suggestedStatus,
    isStale,
    conflictDetected,
  };
}

export function refreshFreshnessAcrossRecords(actorName = "Freshness Scheduler", actorRole = "system") {
  const thresholdHours = Number(getSetting("freshness_threshold_hours", "6")) || 6;
  const rows = db
    .prepare(
      `SELECT vr.id as verification_id, vr.incident_id, vr.status, i.updated_at, i.reported_at, i.incident_code
       FROM verification_records vr
       JOIN incidents i ON i.id = vr.incident_id
       WHERE vr.is_latest = 1 AND vr.status NOT IN ('Rejected', 'Outdated')`
    )
    .all() as unknown as Array<{
    verification_id: string;
    incident_id: string;
    status: VerificationStatus;
    updated_at: string;
    reported_at: string;
    incident_code: string;
  }>;

  const updatedIds: string[] = [];
  const now = new Date().toISOString();

  for (const row of rows) {
    const refTime = new Date(row.updated_at || row.reported_at).getTime();
    const ageHours = (Date.now() - refTime) / 3600000;
    if (ageHours > thresholdHours) {
      db.prepare("UPDATE verification_records SET status = 'Outdated', updated_at = ? WHERE id = ?").run(
        now,
        row.verification_id
      );
      db.prepare(
        `INSERT INTO verification_history (id, verification_id, incident_id, previous_status, new_status, action_by, action_by_name, action_by_role, remarks, is_ai_action, created_at)
         VALUES (?, ?, ?, ?, 'Outdated', NULL, ?, ?, ?, 1, ?)`
      ).run(
        crypto.randomUUID(),
        row.verification_id,
        row.incident_id,
        row.status,
        actorName,
        actorRole,
        `Automatically flagged as Outdated: latest report update is ${ageHours.toFixed(1)}h old (threshold: ${thresholdHours}h).`,
        now
      );
      updatedIds.push(row.incident_code);
    }
  }

  if (updatedIds.length > 0) {
    logActivity({
      actorName,
      actorRole,
      action: "AUTO_MARK_OUTDATED",
      entityType: "verification_records",
      details: `Flagged ${updatedIds.length} record(s) as Outdated: ${updatedIds.join(", ")}`,
    });
  }

  return { thresholdHours, flaggedCount: updatedIds.length, flaggedCodes: updatedIds };
}

export function applyHumanVerificationAction(params: {
  incidentId: string;
  newStatus: VerificationStatus;
  officerId: string;
  officerName: string;
  officerRole: string;
  remarks: string;
}) {
  const allowedRoles = ["government_authority", "super_admin", "rescue_team"];
  if (!allowedRoles.includes(params.officerRole)) {
    throw new Error("Unauthorized: only authorized officers or field verification leads can modify verification status.");
  }

  const record = db
    .prepare("SELECT * FROM verification_records WHERE incident_id = ? AND is_latest = 1 ORDER BY created_at DESC LIMIT 1")
    .get(params.incidentId) as { id: string; status: VerificationStatus } | undefined;

  if (!record) {
    throw new Error("Verification record not found for incident");
  }

  const now = new Date().toISOString();
  const verifiedAt = params.newStatus === "Verified" ? now : null;

  db.prepare(
    `UPDATE verification_records
     SET status = ?, officer_id = ?, officer_name = ?, officer_remarks = ?, verified_at = COALESCE(?, verified_at), updated_at = ?
     WHERE id = ?`
  ).run(
    params.newStatus,
    params.officerId,
    params.officerName,
    params.remarks,
    verifiedAt,
    now,
    record.id
  );

  db.prepare(
    `INSERT INTO verification_history (id, verification_id, incident_id, previous_status, new_status, action_by, action_by_name, action_by_role, remarks, is_ai_action, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    crypto.randomUUID(),
    record.id,
    params.incidentId,
    record.status,
    params.newStatus,
    params.officerId,
    params.officerName,
    params.officerRole,
    params.remarks,
    now
  );

  const incident = db
    .prepare("SELECT incident_code, title, reporter_id FROM incidents WHERE id = ?")
    .get(params.incidentId) as { incident_code: string; title: string; reporter_id: string | null } | undefined;

  logActivity({
    actorId: params.officerId,
    actorName: params.officerName,
    actorRole: params.officerRole,
    action: `VERIFICATION_${params.newStatus.toUpperCase().replace(/\s+/g, "_")}`,
    entityType: "incident",
    entityId: params.incidentId,
    details: `${incident?.incident_code ?? params.incidentId}: ${record.status} -> ${params.newStatus}. Remarks: ${params.remarks}`,
  });

  createNotification({
    userId: incident?.reporter_id ?? null,
    targetRole: "all",
    type: "verification_update",
    title: `Verification Updated: ${incident?.incident_code ?? "Report"}`,
    message: `"${incident?.title ?? "Incident"}" status changed from ${record.status} to ${params.newStatus} by ${params.officerName}.`,
    link: `/verification/${params.incidentId}`,
  });

  return { previousStatus: record.status, newStatus: params.newStatus, updatedAt: now };
}
