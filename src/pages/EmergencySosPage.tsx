import React, { useEffect, useState } from "react";
import { AlertOctagon, Navigation, PhoneCall, Upload, ShieldAlert } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { SosStatusBadge } from "@/components/shared/StatusBadges";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import type { EmergencyRequest, RescueTeam, SosStatus } from "../../shared/types";

const SOS_STATUSES: SosStatus[] = [
  "Submitted",
  "Received",
  "Under Review",
  "Assigned",
  "In Progress",
  "Resolved",
];

export const EmergencySosPage: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { toast } = useToast();

  const [requests, setRequests] = useState<EmergencyRequest[]>([]);
  const [teams, setTeams] = useState<RescueTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    emergency_type: "Flood Trapped",
    location_name: "",
    latitude: "19.0672",
    longitude: "72.8781",
    people_count: "2",
    description: "",
    contact_number: user?.phone || "",
  });
  const [imageFile, setImageFile] = useState<File | null>(null);

  const canManageSos = hasRole("rescue_team", "government_authority", "super_admin", "hospital_admin");

  const loadData = async () => {
    try {
      const [sosRes, teamRes] = await Promise.all([
        apiFetch<{ requests: EmergencyRequest[] }>("/api/sos"),
        apiFetch<{ teams: RescueTeam[] }>("/api/rescue-teams"),
      ]);
      setRequests(sosRes.requests);
      setTeams(teamRes.teams);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const captureLocation = () => {
    if (!navigator.geolocation) {
      toast({ type: "error", title: "Geolocation unavailable", description: "Enter coordinates manually." });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
          location_name: prev.location_name || "Browser GPS Location Captured",
        }));
        toast({ type: "success", title: "GPS Location Captured" });
      },
      () => {
        toast({
          type: "error",
          title: "Location permission denied",
          description: "Please enter your location address manually.",
        });
      }
    );
  };

  const submitSos = async () => {
    if (!user) {
      toast({ type: "error", title: "Sign in required", description: "Please sign in to submit an SOS." });
      return;
    }
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append("image", imageFile);

      const res = await apiFetch<{ sos_code: string; disclaimer: string }>("/api/sos", {
        method: "POST",
        body: fd,
      });
      toast({
        type: "success",
        title: `SOS Logged: ${res.sos_code}`,
        description: res.disclaimer,
      });
      setForm((prev) => ({ ...prev, description: "" }));
      setImageFile(null);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "SOS Submission Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const updateSosStatus = async (
    id: string,
    status: SosStatus,
    assigned_team_id?: string
  ) => {
    try {
      await apiFetch(`/api/sos/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, assigned_team_id }),
      });
      toast({ type: "success", title: "SOS Status Updated" });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="rounded-xl border border-red-200 bg-red-50/80 p-4 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <div>
              <strong>Important Emergency Notice:</strong> Submitting an SOS logs your request in
              the ResQNova 2.0 responder dispatch queue. It does <strong>not</strong> automatically
              dial national emergency hotlines (112/911) unless an authorized telecom integration is
              connected. In immediate life-threatening danger, always contact local emergency services
              directly as well.
            </div>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* SOS Form */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-[#EF4444]">
                <AlertOctagon className="h-5 w-5" /> Submit Emergency SOS
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setConfirmOpen(true);
                }}
                className="space-y-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">Emergency Type</label>
                  <Select
                    value={form.emergency_type}
                    onChange={(e) => setForm({ ...form, emergency_type: e.target.value })}
                  >
                    <option>Flood Trapped</option>
                    <option>Medical Evacuation</option>
                    <option>Structural Collapse</option>
                    <option>Fire Rescue</option>
                    <option>Landslide / Stranded</option>
                    <option>Other Critical Emergency</option>
                  </Select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase">Current Location</label>
                    <button
                      type="button"
                      onClick={captureLocation}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#FF7A00] hover:underline"
                    >
                      <Navigation className="h-3 w-3" /> Use Browser GPS
                    </button>
                  </div>
                  <Input
                    required
                    placeholder="Street, landmark, floor..."
                    value={form.location_name}
                    onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                  />
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <Input
                      required
                      type="number"
                      step="any"
                      placeholder="Latitude"
                      value={form.latitude}
                      onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    />
                    <Input
                      required
                      type="number"
                      step="any"
                      placeholder="Longitude"
                      value={form.longitude}
                      onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase">
                      Number of People
                    </label>
                    <Input
                      required
                      type="number"
                      min={1}
                      value={form.people_count}
                      onChange={(e) => setForm({ ...form, people_count: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase">
                      Contact Number
                    </label>
                    <Input
                      required
                      placeholder="+91-..."
                      value={form.contact_number}
                      onChange={(e) => setForm({ ...form, contact_number: e.target.value })}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">
                    Emergency Description
                  </label>
                  <Textarea
                    required
                    placeholder="Describe immediate hazards, injuries, water level, or access barriers..."
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">
                    Optional Image Upload
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 p-3 text-xs text-slate-600 hover:border-[#FF7A00] dark:border-slate-700 dark:text-slate-300">
                    <Upload className="h-4 w-4 text-[#FF7A00]" />
                    <span>{imageFile ? imageFile.name : "Attach photo evidence (optional)"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <Button type="submit" variant="danger" className="w-full" disabled={submitting}>
                  <PhoneCall className="h-4 w-4" />
                  {submitting ? "Submitting SOS..." : "Submit Emergency SOS Request"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {/* SOS History & Responder Queue */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Emergency Request Queue & History ({requests.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {loading ? (
                <p className="text-sm text-slate-500">Loading emergency requests...</p>
              ) : requests.length === 0 ? (
                <p className="text-sm text-slate-500">No SOS requests logged yet.</p>
              ) : (
                requests.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-xs font-bold text-[#EF4444]">
                          {req.sos_code}
                        </span>
                        <span className="text-sm font-semibold">{req.emergency_type}</span>
                        {req.is_demo && <DemoBanner compact />}
                      </div>
                      <SosStatusBadge status={req.status} />
                    </div>
                    <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200">
                      {req.description}
                    </p>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                      <span>Location: {req.location_name}</span>
                      <span>People: {req.people_count}</span>
                      <span>Contact: {req.contact_number}</span>
                      <span>Logged: {formatDateTime(req.created_at)}</span>
                    </div>
                    {req.assigned_team_name && (
                      <p className="mt-1.5 text-xs font-medium text-sky-600 dark:text-sky-400">
                        Assigned Team: {req.assigned_team_name}
                      </p>
                    )}

                    {canManageSos && (
                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <Select
                          className="h-8 w-40 text-xs"
                          value={req.status}
                          onChange={(e) => updateSosStatus(req.id, e.target.value as SosStatus)}
                        >
                          {SOS_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </Select>
                        <Select
                          className="h-8 w-56 text-xs"
                          value={req.assigned_team_id || ""}
                          onChange={(e) =>
                            updateSosStatus(req.id, "Assigned", e.target.value || undefined)
                          }
                        >
                          <option value="">Assign Rescue Team...</option>
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.team_name}
                            </option>
                          ))}
                        </Select>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Confirm Emergency SOS Submission"
        description="This will log an active emergency request in the ResQNova 2.0 dispatch queue for authorized responders. Please ensure location and people count are accurate."
        confirmLabel="Submit SOS Now"
        variant="danger"
        onConfirm={submitSos}
      />
    </AppLayout>
  );
};
