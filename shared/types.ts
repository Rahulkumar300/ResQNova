export type UserRole =
  | "citizen"
  | "rescue_team"
  | "hospital_admin"
  | "shelter_manager"
  | "government_authority"
  | "super_admin";

export const ROLE_LABELS: Record<UserRole, string> = {
  citizen: "Citizen",
  rescue_team: "Rescue Team",
  hospital_admin: "Hospital Administrator",
  shelter_manager: "Shelter Manager",
  government_authority: "Government Authority",
  super_admin: "Super Admin",
};

export type VerificationStatus =
  | "Unverified"
  | "Under Review"
  | "Evidence Available"
  | "Verified"
  | "Conflicting Reports"
  | "Rejected"
  | "Outdated";

export type IncidentCategory =
  | "Flood"
  | "Fire"
  | "Road Blockage"
  | "Building Damage"
  | "Medical Emergency"
  | "Missing Persons"
  | "Water Shortage"
  | "Food Shortage"
  | "Shelter Problem"
  | "Other";

export type SourceType =
  | "citizen"
  | "rescue_team"
  | "authorized_officer"
  | "verified_organization";

export type SosStatus =
  | "Submitted"
  | "Received"
  | "Under Review"
  | "Assigned"
  | "In Progress"
  | "Resolved";

export type ShelterStatus =
  | "Available"
  | "Limited Capacity"
  | "Full"
  | "Temporarily Closed"
  | "Unverified";

export type EmergencyDeptStatus =
  | "Operational"
  | "High Load"
  | "Critical Capacity"
  | "Diverting"
  | "Closed";

export type MissionStatus =
  | "Pending"
  | "Assigned"
  | "Accepted"
  | "In Progress"
  | "Completed"
  | "Cancelled";

export type RiskLevel = "Low" | "Moderate" | "High" | "Critical";

export interface UserProfile {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  role: UserRole;
  location: string;
  organization?: string | null;
  is_active: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface IncidentEvidence {
  id: string;
  incident_id: string;
  file_url: string;
  file_type: "image" | "video" | "document";
  file_name: string;
  metadata_json: string;
  uploaded_by: string;
  created_at: string;
}

export interface VerificationHistoryEntry {
  id: string;
  verification_id: string;
  incident_id: string;
  previous_status: VerificationStatus;
  new_status: VerificationStatus;
  action_by: string;
  action_by_name: string;
  action_by_role: string;
  remarks: string;
  is_ai_action: boolean;
  created_at: string;
}

export interface VerificationFactorBreakdown {
  source_reliability: {
    source_type: SourceType;
    score: number;
    note: string;
  };
  timestamp_freshness: {
    age_hours: number;
    freshness_threshold_hours: number;
    is_stale: boolean;
    score: number;
    note: string;
  };
  location_assessment: {
    has_coordinates: boolean;
    proximity_km: number | null;
    consistency: "Consistent" | "Unconfirmed" | "Inconsistent";
    gps_disclaimer: string;
    score: number;
  };
  evidence_assessment: {
    evidence_count: number;
    has_image: boolean;
    has_video: boolean;
    has_metadata: boolean;
    completeness_score: number;
    note: string;
  };
  cross_report_comparison: {
    nearby_report_count: number;
    nearby_incident_ids: string[];
    duplicate_suspected: boolean;
    conflict_detected: boolean;
    conflict_reason: string | null;
    condition_shift_detected: boolean;
  };
}

export interface VerificationRecord {
  id: string;
  incident_id: string;
  status: VerificationStatus;
  confidence_score: number;
  freshness_score: number;
  evidence_score: number;
  source_type: SourceType;
  factors: VerificationFactorBreakdown;
  ai_assessment: string;
  ai_risk_level: RiskLevel;
  ai_model_used: string;
  ai_disclaimer: string;
  officer_id?: string | null;
  officer_name?: string | null;
  officer_remarks?: string | null;
  verified_at?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Incident {
  id: string;
  incident_code: string;
  title: string;
  category: IncidentCategory;
  severity: RiskLevel;
  description: string;
  latitude: number;
  longitude: number;
  location_name: string;
  reporter_id: string;
  reporter_name: string;
  reporter_role: UserRole;
  source_type: SourceType;
  reported_at: string;
  is_road_blocked: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  verification?: VerificationRecord;
  evidence?: IncidentEvidence[];
  history?: VerificationHistoryEntry[];
}

export interface EmergencyRequest {
  id: string;
  sos_code: string;
  user_id: string;
  user_name: string;
  emergency_type: string;
  latitude: number;
  longitude: number;
  location_name: string;
  people_count: number;
  description: string;
  contact_number: string;
  image_url?: string | null;
  status: SosStatus;
  assigned_team_id?: string | null;
  assigned_team_name?: string | null;
  responder_notes?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Shelter {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  total_capacity: number;
  current_occupancy: number;
  available_capacity: number;
  status: ShelterStatus;
  food_available: boolean;
  water_available: boolean;
  electricity_available: boolean;
  medical_facilities: boolean;
  washroom_facilities: boolean;
  accessibility_support: boolean;
  manager_id?: string | null;
  last_verified_at: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Hospital {
  id: string;
  name: string;
  location_name: string;
  address: string;
  latitude: number;
  longitude: number;
  contact_info: string;
  emergency_dept_status: EmergencyDeptStatus;
  total_beds: number;
  available_beds: number;
  icu_beds_available: number;
  medical_staff_available: number;
  ambulances_available: number;
  medical_facilities: string[];
  admin_id?: string | null;
  last_updated: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RescueTeam {
  id: string;
  team_name: string;
  specialization: string;
  availability: "Available" | "Deployed" | "Standby" | "Offline";
  personnel_count: number;
  available_personnel: number;
  latitude: number;
  longitude: number;
  base_location: string;
  contact_info: string;
  lead_user_id?: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface RescueMission {
  id: string;
  mission_code: string;
  title: string;
  team_id: string;
  team_name?: string;
  incident_id?: string | null;
  sos_id?: string | null;
  location_name: string;
  latitude: number;
  longitude: number;
  priority: RiskLevel;
  status: MissionStatus;
  assigned_by: string;
  notes: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResourceItem {
  id: string;
  name: string;
  category:
    | "Food"
    | "Drinking Water"
    | "Medicines"
    | "Blankets"
    | "Rescue Equipment"
    | "Emergency Vehicles"
    | "Medical Supplies";
  unit: string;
  available_quantity: number;
  required_quantity: number;
  low_stock_threshold: number;
  location_name: string;
  allocation_status: "Adequate" | "Low Stock" | "Critical Shortage" | "Dispatched";
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface ResourceRequest {
  id: string;
  resource_id: string;
  resource_name: string;
  requested_quantity: number;
  destination: string;
  requested_by: string;
  requested_by_name: string;
  priority: RiskLevel;
  status: "Pending" | "Approved" | "Dispatched" | "Delivered" | "Rejected";
  notes: string;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export interface AppNotification {
  id: string;
  user_id?: string | null;
  target_role?: UserRole | "all";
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
  is_read: boolean;
  is_demo: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_id?: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details: string;
  created_at: string;
}

export interface AIIntelligenceAnalysis {
  summary: string;
  risk_level: RiskLevel;
  incident_classification: string;
  duplicate_clusters: Array<{
    cluster_title: string;
    incident_codes: string[];
    reason: string;
  }>;
  conflicting_findings: Array<{
    incident_codes: string[];
    conflict_summary: string;
    recommended_action: string;
  }>;
  freshness_alerts: Array<{
    incident_code: string;
    title: string;
    age_hours: number;
    recommendation: string;
  }>;
  resource_demand_estimation: Array<{
    resource: string;
    estimated_need: string;
    rationale: string;
  }>;
  model_used: string;
  generated_at: string;
  human_decision_disclaimer: string;
}
