import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  ShieldCheck,
  BrainCircuit,
  UserCheck,
  MapPin,
  Clock,
  Upload,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  FileSearch,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { VerificationBadge, RiskBadge } from "@/components/shared/StatusBadges";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Textarea,
  Badge,
  Skeleton,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import type { Incident, VerificationStatus } from "../../shared/types";

export const ReportDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user, hasRole } = useAuth();
  const { toast } = useToast();

  const [incident, setIncident] = useState<Incident | null>(null);
  const [runsCount, setRunsCount] = useState(1);
  const [loading, setLoading] = useState(true);
  const [remarks, setRemarks] = useState("");
  const [pendingAction, setPendingAction] = useState<VerificationStatus | null>(null);
  const [uploading, setUploading] = useState(false);

  const canVerify = hasRole("government_authority", "super_admin", "rescue_team");

  const loadIncident = async () => {
    if (!id) return;
    try {
      const res = await apiFetch<{ incident: Incident; verificationRunsCount: number }>(
        `/api/incidents/${id}`
      );
      setIncident(res.incident);
      setRunsCount(res.verificationRunsCount);
    } catch (err) {
      toast({
        type: "error",
        title: "Failed to load report",
        description: err instanceof Error ? err.message : "Not found",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncident();
  }, [id]);

  const executeOfficerAction = async () => {
    if (!incident || !pendingAction) return;
    const finalRemarks =
      remarks.trim() || `Officer marked report as ${pendingAction} after evidence & cross-report review.`;
    try {
      await apiFetch(`/api/incidents/${incident.id}/verify`, {
        method: "POST",
        body: JSON.stringify({ status: pendingAction, remarks: finalRemarks }),
      });
      toast({
        type: "success",
        title: `Status Updated to ${pendingAction}`,
        description: "Verification history audit entry preserved.",
      });
      setRemarks("");
      await loadIncident();
    } catch (err) {
      toast({
        type: "error",
        title: "Action Denied",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setPendingAction(null);
    }
  };

  const handleEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!incident || !e.target.files?.length) return;
    setUploading(true);
    try {
      const fd = new FormData();
      Array.from(e.target.files).forEach((f) => fd.append("evidence", f));
      await apiFetch(`/api/incidents/${incident.id}/evidence`, {
        method: "POST",
        body: fd,
      });
      toast({ type: "success", title: "Evidence attached & verification scores recalculated" });
      await loadIncident();
    } catch (err) {
      toast({
        type: "error",
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setUploading(false);
    }
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
        </div>
      </AppLayout>
    );
  }

  if (!incident) {
    return (
      <AppLayout>
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm">Incident report not found.</p>
            <Link to="/verification">
              <Button className="mt-4" size="sm">
                Back to Verification Dashboard
              </Button>
            </Link>
          </CardContent>
        </Card>
      </AppLayout>
    );
  }

  const vr = incident.verification;
  const f = vr?.factors;

  return (
    <AppLayout>
      <div className="space-y-6">
        {incident.is_demo && <DemoBanner />}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/verification"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#FF7A00] dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Verification Dashboard
          </Link>
          <div className="flex items-center gap-2">
            <span className="font-mono-code text-xs text-slate-500">
              Verification Passes: {runsCount}
            </span>
            <VerificationBadge status={vr?.status} />
            <RiskBadge level={incident.severity} />
          </div>
        </div>

        {/* Core Metadata Header */}
        <Card>
          <CardContent className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="font-mono-code text-xs font-bold text-[#FF7A00]">
                  {incident.incident_code} • {incident.category}
                </span>
                <h1 className="mt-1 font-display text-2xl font-bold">{incident.title}</h1>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-300">
                  {incident.description}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-700 dark:bg-[#0B1220]">
                <p className="text-[11px] uppercase text-slate-500">Advisory Ground Score</p>
                <p className="font-display text-3xl font-bold text-[#FF7A00]">
                  {vr?.confidence_score ?? 0}%
                </p>
                <p className="text-[10px] text-slate-500">Not auto-verified</p>
              </div>
            </div>

            <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-xs sm:grid-cols-2 lg:grid-cols-4 dark:border-slate-800">
              <div>
                <span className="text-slate-500">Report ID:</span>
                <p className="font-mono-code font-semibold">{incident.incident_code}</p>
              </div>
              <div>
                <span className="text-slate-500">Source:</span>
                <p className="font-semibold capitalize">
                  {incident.reporter_name} ({incident.source_type.replace(/_/g, " ")})
                </p>
              </div>
              <div>
                <span className="text-slate-500">Location (GPS ≠ Proof):</span>
                <p className="font-semibold">
                  {incident.location_name} ({incident.latitude.toFixed(4)},{" "}
                  {incident.longitude.toFixed(4)})
                </p>
              </div>
              <div>
                <span className="text-slate-500">Submission / Last Updated:</span>
                <p className="font-semibold">
                  {formatDateTime(incident.reported_at)} / {formatDateTime(incident.updated_at)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* AI Assessment vs Human Officer Verification (STRICTLY SEPARATED) */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-sky-200 dark:border-sky-900">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <BrainCircuit className="h-5 w-5 text-sky-500" />
                  AI Advisory Assessment
                </span>
                <Badge tone="info">{vr?.ai_risk_level ?? "Moderate"} AI Risk</Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="leading-relaxed text-slate-700 dark:text-slate-200">
                {vr?.ai_assessment || "No AI assessment recorded."}
              </p>
              <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
                <strong>AI Safeguard:</strong> {vr?.ai_disclaimer} Model:{" "}
                <span className="font-mono-code">{vr?.ai_model_used}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="border-emerald-200 dark:border-emerald-900">
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-base">
                <span className="flex items-center gap-2">
                  <UserCheck className="h-5 w-5 text-[#22C55E]" />
                  Human Officer Verification
                </span>
                <VerificationBadge status={vr?.status} />
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#0B1220]">
                <p>
                  <strong>Reviewing Officer:</strong>{" "}
                  {vr?.officer_name || "Awaiting Authorized Officer Review"}
                </p>
                <p className="mt-1">
                  <strong>Officer Remarks:</strong>{" "}
                  {vr?.officer_remarks || "No official officer remarks entered yet."}
                </p>
                {vr?.verified_at && (
                  <p className="mt-1">
                    <strong>Verified At:</strong> {formatDateTime(vr.verified_at)}
                  </p>
                )}
              </div>

              {canVerify ? (
                <div className="space-y-3 pt-1">
                  <Textarea
                    placeholder="Enter officer verification remarks, field scout confirmation, or evidence request details..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      size="sm"
                      variant="default"
                      className="bg-[#22C55E] text-white hover:bg-emerald-600"
                      onClick={() => setPendingAction("Verified")}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve (Verify)
                    </Button>
                    <Button
                      size="sm"
                      variant="accent"
                      onClick={() => setPendingAction("Under Review")}
                    >
                      <FileSearch className="h-3.5 w-3.5" /> Request Evidence
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      onClick={() => setPendingAction("Conflicting Reports")}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" /> Mark Conflicting
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPendingAction("Rejected")}
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Only authorized officers (Government Authority, Super Admin, or Rescue Lead) can
                  approve, reject, or flag verification status.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        {/* 5 Automated Verification Factor Breakdown */}
        {f && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[#FF7A00]" />
                Multi-Factor Ground Reality Evaluation
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  A. Source Reliability ({f.source_reliability.score}/100)
                </p>
                <p className="mt-1 text-sm">{f.source_reliability.note}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  B. Timestamp Freshness ({f.timestamp_freshness.score}/100)
                </p>
                <p className="mt-1 text-sm">{f.timestamp_freshness.note}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  C. Location Assessment ({f.location_assessment.consistency})
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {f.location_assessment.gps_disclaimer}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  D. Evidence Completeness ({f.evidence_assessment.completeness_score}/100)
                </p>
                <p className="mt-1 text-sm">{f.evidence_assessment.note}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3.5 md:col-span-2 dark:border-slate-700">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  E. Cross-Report Comparison (5 km radius)
                </p>
                <p className="mt-1 text-sm">
                  Nearby reports: <strong>{f.cross_report_comparison.nearby_report_count}</strong>{" "}
                  {f.cross_report_comparison.nearby_incident_ids.length > 0 &&
                    `(${f.cross_report_comparison.nearby_incident_ids.join(", ")})`}
                </p>
                {f.cross_report_comparison.conflict_detected && (
                  <p className="mt-1 text-xs font-semibold text-[#EF4444]">
                    Conflict: {f.cross_report_comparison.conflict_reason}
                  </p>
                )}
                {f.cross_report_comparison.duplicate_suspected && (
                  <p className="mt-1 text-xs text-amber-600">
                    Possible duplicate submission detected in proximity window.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Evidence Gallery & Verification History */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Uploaded Evidence ({incident.evidence?.length ?? 0})</CardTitle>
              {user && (
                <label className="cursor-pointer">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium hover:border-[#FF7A00] dark:border-slate-700">
                    <Upload className="h-3.5 w-3.5 text-[#FF7A00]" />
                    {uploading ? "Uploading..." : "Add Evidence"}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/mp4,video/webm,application/pdf"
                    className="hidden"
                    onChange={handleEvidenceUpload}
                  />
                </label>
              )}
            </CardHeader>
            <CardContent>
              {!incident.evidence || incident.evidence.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No visual or document evidence attached yet.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {incident.evidence.map((ev) => (
                    <div
                      key={ev.id}
                      className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700"
                    >
                      {ev.file_type === "image" ? (
                        <img
                          src={ev.file_url}
                          alt={ev.file_name}
                          className="h-36 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-slate-100 text-xs dark:bg-slate-800">
                          {ev.file_type.toUpperCase()}: {ev.file_name}
                        </div>
                      )}
                      <div className="p-2 text-[11px] text-slate-500">
                        <p className="truncate font-medium text-slate-700 dark:text-slate-200">
                          {ev.file_name}
                        </p>
                        <p className="truncate font-mono-code">{ev.metadata_json}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[#FF7A00]" />
                Immutable Verification History
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!incident.history || incident.history.length === 0 ? (
                <p className="text-sm text-slate-500">No verification transitions logged.</p>
              ) : (
                incident.history.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">
                        {h.previous_status} → {h.new_status}
                      </span>
                      <span className="text-slate-400">{formatDateTime(h.created_at)}</span>
                    </div>
                    <p className="mt-1 text-slate-600 dark:text-slate-300">{h.remarks}</p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      By: {h.action_by_name} ({h.action_by_role.replace(/_/g, " ")})
                    </p>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => !open && setPendingAction(null)}
        title={`Confirm Status Change: ${pendingAction}`}
        description={`You are updating ${incident.incident_code} to "${pendingAction}". This action is recorded permanently in the verification audit log.`}
        confirmLabel={`Set ${pendingAction}`}
        variant={pendingAction === "Rejected" || pendingAction === "Conflicting Reports" ? "danger" : "accent"}
        onConfirm={executeOfficerAction}
      />
    </AppLayout>
  );
};
