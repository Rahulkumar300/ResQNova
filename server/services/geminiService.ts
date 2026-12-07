import { GoogleGenAI } from "@google/genai";
import type {
  AIIntelligenceAnalysis,
  Incident,
  RiskLevel,
  Shelter,
  Hospital,
  ResourceItem,
  VerificationFactorBreakdown,
} from "../../shared/types.ts";

const HUMAN_DECISION_DISCLAIMER =
  "AI Advisory Only: ResQNova AI assists human decision-makers by summarizing patterns, freshness, and conflicts. AI never declares a report completely true or makes life-critical dispatch decisions autonomously.";

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

export async function generateIncidentAIAssessment(params: {
  title: string;
  category: string;
  description: string;
  locationName: string;
  sourceType: string;
  factors: VerificationFactorBreakdown;
}): Promise<{ assessment: string; riskLevel: RiskLevel; modelUsed: string }> {
  const client = getGeminiClient();

  const fallbackRisk: RiskLevel =
    params.category === "Medical Emergency" ||
    params.category === "Fire" ||
    params.category === "Building Damage"
      ? "High"
      : params.factors.cross_report_comparison.conflict_detected
      ? "High"
      : "Moderate";

  const heuristicAssessment = buildHeuristicIncidentAssessment(params);

  if (!client) {
    return {
      assessment: heuristicAssessment,
      riskLevel: fallbackRisk,
      modelUsed: "Local Heuristic AI Engine (set GEMINI_API_KEY for live Gemini 3.7 Flash)",
    };
  }

  try {
    const prompt = `You are ResQNova 2.0 Ground Reality Verification Assistant.
Analyze this disaster incident report and return concise JSON with keys "risk_level" ("Low"|"Moderate"|"High"|"Critical") and "assessment" (2-4 sentences).
Rules:
- NEVER declare the report completely true or verified.
- Mention evidence completeness, freshness (${params.factors.timestamp_freshness.age_hours}h old vs ${params.factors.timestamp_freshness.freshness_threshold_hours}h threshold), and any nearby/conflicting reports.
- Explicitly note GPS coordinates are not proof of the event.

Report:
- Title: ${params.title}
- Category: ${params.category}
- Location: ${params.locationName}
- Source: ${params.sourceType}
- Description: ${params.description}
- Evidence count: ${params.factors.evidence_assessment.evidence_count}
- Nearby reports: ${params.factors.cross_report_comparison.nearby_report_count}
- Conflict detected: ${params.factors.cross_report_comparison.conflict_detected} (${params.factors.cross_report_comparison.conflict_reason ?? "none"})`;

    const response = await client.models.generateContent({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      },
    });

    const parsed = JSON.parse(response.text || "{}");
    const riskLevel: RiskLevel = ["Low", "Moderate", "High", "Critical"].includes(parsed.risk_level)
      ? parsed.risk_level
      : fallbackRisk;

    return {
      assessment: parsed.assessment || heuristicAssessment,
      riskLevel,
      modelUsed: "gemini-3.7-flash",
    };
  } catch (err) {
    console.warn("Gemini API call failed, falling back to local heuristic engine:", err);
    return {
      assessment: heuristicAssessment,
      riskLevel: fallbackRisk,
      modelUsed: "Local Heuristic AI Engine (Gemini fallback)",
    };
  }
}

function buildHeuristicIncidentAssessment(params: {
  title: string;
  category: string;
  description: string;
  locationName: string;
  sourceType: string;
  factors: VerificationFactorBreakdown;
}): string {
  const parts: string[] = [];
  parts.push(
    `Preliminary classification indicates a ${params.category} report near ${params.locationName} submitted via ${params.sourceType.replace(/_/g, " ")}.`
  );
  if (params.factors.cross_report_comparison.conflict_detected) {
    parts.push(
      `CONFLICT ALERT: ${params.factors.cross_report_comparison.conflict_reason} Human officer verification is required before operational action.`
    );
  } else if (params.factors.cross_report_comparison.nearby_report_count > 0) {
    parts.push(
      `${params.factors.cross_report_comparison.nearby_report_count} nearby report(s) exist within 5 km (${params.factors.cross_report_comparison.nearby_incident_ids.join(", ")}).`
    );
  } else {
    parts.push("No corroborating nearby reports found within 5 km yet.");
  }

  if (params.factors.timestamp_freshness.is_stale) {
    parts.push(
      `Freshness warning: report is ${params.factors.timestamp_freshness.age_hours}h old (exceeds ${params.factors.timestamp_freshness.freshness_threshold_hours}h threshold).`
    );
  }
  parts.push(
    `Evidence completeness: ${params.factors.evidence_assessment.completeness_score}/100. GPS coordinates alone do not confirm event occurrence; awaiting human verification.`
  );
  return parts.join(" ");
}

export async function generateSituationIntelligence(params: {
  incidents: Incident[];
  shelters: Shelter[];
  hospitals: Hospital[];
  resources: ResourceItem[];
  freshnessThresholdHours: number;
  focusArea?: string;
}): Promise<AIIntelligenceAnalysis> {
  const heuristic = buildHeuristicSituationIntelligence(params);
  const client = getGeminiClient();
  if (!client) {
    return heuristic;
  }

  try {
    const compactIncidents = params.incidents.slice(0, 20).map((inc) => ({
      code: inc.incident_code,
      title: inc.title,
      category: inc.category,
      severity: inc.severity,
      location: inc.location_name,
      status: inc.verification?.status ?? "Unverified",
      age_hours: inc.verification?.factors?.timestamp_freshness?.age_hours ?? 0,
      conflict: inc.verification?.factors?.cross_report_comparison?.conflict_detected ?? false,
      nearby: inc.verification?.factors?.cross_report_comparison?.nearby_incident_ids ?? [],
    }));

    const prompt = `You are ResQNova 2.0 AI Intelligence Center powered by Gemini.
Analyze these disaster reports and infrastructure metrics${params.focusArea ? ` focusing on "${params.focusArea}"` : ""}.
Return valid JSON matching:
{
  "summary": "2-4 sentence grounded situation summary mentioning verified vs unverified counts, conflicts, and stale updates",
  "risk_level": "Low" | "Moderate" | "High" | "Critical",
  "incident_classification": "concise breakdown of dominant hazard categories",
  "resource_demand_estimation": [{"resource": "...", "estimated_need": "...", "rationale": "..."}]
}
Rules:
- Never claim unverified reports are confirmed facts.
- Mention freshness threshold (${params.freshnessThresholdHours}h).

Incidents: ${JSON.stringify(compactIncidents)}
Shelters total: ${params.shelters.length}, available capacity: ${params.shelters.reduce((a, s) => a + s.available_capacity, 0)}
Hospitals total: ${params.hospitals.length}, available beds: ${params.hospitals.reduce((a, h) => a + h.available_beds, 0)}
Low/critical resources: ${params.resources.filter((r) => r.allocation_status !== "Adequate").map((r) => `${r.name} (${r.available_quantity}/${r.required_quantity})`).join(", ")}`;

    const response = await client.models.generateContent({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text || "{}");
    return {
      ...heuristic,
      summary: parsed.summary || heuristic.summary,
      risk_level: ["Low", "Moderate", "High", "Critical"].includes(parsed.risk_level)
        ? parsed.risk_level
        : heuristic.risk_level,
      incident_classification: parsed.incident_classification || heuristic.incident_classification,
      resource_demand_estimation:
        Array.isArray(parsed.resource_demand_estimation) && parsed.resource_demand_estimation.length > 0
          ? parsed.resource_demand_estimation
          : heuristic.resource_demand_estimation,
      model_used: "gemini-3.7-flash",
      generated_at: new Date().toISOString(),
    };
  } catch (err) {
    console.warn("Gemini intelligence synthesis failed, using heuristic fallback:", err);
    return heuristic;
  }
}

function buildHeuristicSituationIntelligence(params: {
  incidents: Incident[];
  shelters: Shelter[];
  hospitals: Hospital[];
  resources: ResourceItem[];
  freshnessThresholdHours: number;
  focusArea?: string;
}): AIIntelligenceAnalysis {
  const filtered = params.focusArea
    ? params.incidents.filter(
        (i) =>
          i.location_name.toLowerCase().includes(params.focusArea!.toLowerCase()) ||
          i.category.toLowerCase().includes(params.focusArea!.toLowerCase()) ||
          i.title.toLowerCase().includes(params.focusArea!.toLowerCase())
      )
    : params.incidents;

  const targetIncidents = filtered.length > 0 ? filtered : params.incidents;
  const verifiedCount = targetIncidents.filter((i) => i.verification?.status === "Verified").length;
  const pendingCount = targetIncidents.filter(
    (i) => i.verification?.status === "Unverified" || i.verification?.status === "Under Review" || i.verification?.status === "Evidence Available"
  ).length;
  const conflictIncidents = targetIncidents.filter(
    (i) => i.verification?.status === "Conflicting Reports" || i.verification?.factors?.cross_report_comparison?.conflict_detected
  );
  const outdatedIncidents = targetIncidents.filter(
    (i) =>
      i.verification?.status === "Outdated" ||
      (i.verification?.factors?.timestamp_freshness?.age_hours ?? 0) > params.freshnessThresholdHours
  );

  const categoryCounts: Record<string, number> = {};
  for (const inc of targetIncidents) {
    categoryCounts[inc.category] = (categoryCounts[inc.category] || 0) + 1;
  }
  const topCategories = Object.entries(categoryCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
    .map(([k, v]) => `${k} (${v})`)
    .join(", ");

  const criticalCount = targetIncidents.filter((i) => i.severity === "Critical").length;
  const riskLevel: RiskLevel =
    criticalCount >= 3 || conflictIncidents.length >= 2
      ? "Critical"
      : criticalCount >= 1 || pendingCount >= 3
      ? "High"
      : "Moderate";

  const duplicateClusters: AIIntelligenceAnalysis["duplicate_clusters"] = [];
  const seenCluster = new Set<string>();
  for (const inc of targetIncidents) {
    const nearby = inc.verification?.factors?.cross_report_comparison?.nearby_incident_ids ?? [];
    if (inc.verification?.factors?.cross_report_comparison?.duplicate_suspected && !seenCluster.has(inc.incident_code)) {
      const codes = [inc.incident_code, ...nearby].slice(0, 4);
      codes.forEach((c) => seenCluster.add(c));
      duplicateClusters.push({
        cluster_title: `${inc.category} cluster near ${inc.location_name}`,
        incident_codes: codes,
        reason: "Multiple reports of the same hazard category submitted within 1.5 km and 3 hours.",
      });
    }
  }

  const conflictingFindings = conflictIncidents.map((inc) => ({
    incident_codes: [
      inc.incident_code,
      ...(inc.verification?.factors?.cross_report_comparison?.nearby_incident_ids ?? []).slice(0, 2),
    ],
    conflict_summary:
      inc.verification?.factors?.cross_report_comparison?.conflict_reason ||
      `Conflicting ground observations detected around ${inc.location_name}.`,
    recommended_action: "Dispatch field verification officer or rescue scout before updating route status.",
  }));

  const freshnessAlerts = outdatedIncidents.slice(0, 6).map((inc) => ({
    incident_code: inc.incident_code,
    title: inc.title,
    age_hours: inc.verification?.factors?.timestamp_freshness?.age_hours ?? params.freshnessThresholdHours + 1,
    recommendation: `Exceeds ${params.freshnessThresholdHours}h threshold; request fresh ground confirmation.`,
  }));

  const lowResources = params.resources.filter(
    (r) => r.allocation_status === "Critical Shortage" || r.allocation_status === "Low Stock"
  );

  const resourceDemandEstimation = lowResources.slice(0, 5).map((r) => ({
    resource: r.name,
    estimated_need: `${Math.max(0, r.required_quantity - r.available_quantity)} ${r.unit}`,
    rationale: `Current stock (${r.available_quantity} ${r.unit}) is below required operational level (${r.required_quantity} ${r.unit}) at ${r.location_name}.`,
  }));

  if (resourceDemandEstimation.length === 0) {
    resourceDemandEstimation.push({
      resource: "Clean Drinking Water & Emergency Medical Kits",
      estimated_need: "500 units standby reserve",
      rationale: "Recommended buffer for active shelter occupancy and pending field verifications.",
    });
  }

  const areaLabel = params.focusArea ? `in "${params.focusArea}"` : "across the monitored operational zone";
  const summary = `Multiple reports indicate active hazards ${areaLabel}, led by ${topCategories || "mixed emergencies"}. ${verifiedCount} report(s) are human-verified while ${pendingCount} report(s) remain awaiting verification, ${conflictIncidents.length} show conflicting ground updates, and ${outdatedIncidents.length} exceed the configured ${params.freshnessThresholdHours}h freshness threshold.`;

  return {
    summary,
    risk_level: riskLevel,
    incident_classification: topCategories || "Mixed natural disaster incidents",
    duplicate_clusters: duplicateClusters,
    conflicting_findings: conflictingFindings,
    freshness_alerts: freshnessAlerts,
    resource_demand_estimation: resourceDemandEstimation,
    model_used: "Local Heuristic AI Engine (set GEMINI_API_KEY for live Gemini 3.7 Flash)",
    generated_at: new Date().toISOString(),
    human_decision_disclaimer: HUMAN_DECISION_DISCLAIMER,
  };
}
