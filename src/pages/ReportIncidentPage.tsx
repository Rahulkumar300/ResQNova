import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileWarning, Navigation, Upload, CheckCircle2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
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
import type { IncidentCategory, RiskLevel } from "../../shared/types";

const CATEGORIES: IncidentCategory[] = [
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
];

export const ReportIncidentPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: "",
    category: "Flood" as IncidentCategory,
    severity: "High" as RiskLevel,
    location_name: "",
    latitude: "19.0665",
    longitude: "72.8790",
    reported_at: new Date().toISOString().slice(0, 16),
    description: "",
    is_road_blocked: false,
  });
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const captureGPS = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          latitude: pos.coords.latitude.toFixed(5),
          longitude: pos.coords.longitude.toFixed(5),
        }));
        toast({ type: "success", title: "GPS coordinates updated" });
      },
      () => toast({ type: "error", title: "Unable to access GPS" })
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append("title", form.title);
      fd.append("category", form.category);
      fd.append("severity", form.severity);
      fd.append("location_name", form.location_name);
      fd.append("latitude", form.latitude);
      fd.append("longitude", form.longitude);
      fd.append("reported_at", new Date(form.reported_at).toISOString());
      fd.append("description", form.description);
      fd.append("is_road_blocked", String(form.is_road_blocked));
      files.forEach((f) => fd.append("evidence", f));

      const res = await apiFetch<{ incident: { id: string; incident_code: string } }>(
        "/api/incidents",
        {
          method: "POST",
          body: fd,
        }
      );

      toast({
        type: "success",
        title: `Incident Submitted (${res.incident.incident_code})`,
        description: "Ground Reality Verification Engine has scored the report for officer review.",
      });
      navigate(`/verification/${res.incident.id}`);
    } catch (err) {
      toast({
        type: "error",
        title: "Submission Error",
        description: err instanceof Error ? err.message : "Failed to submit report",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold">Report Disaster Incident</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Submitted reports enter the Ground Reality Verification Engine with evidence, timestamp,
            and cross-report conflict analysis.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileWarning className="h-5 w-5 text-[#FF7A00]" />
              Incident Report Form
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase">Incident Title</label>
                <Input
                  required
                  minLength={4}
                  placeholder="e.g., Bridge approach submerged near Sector 4"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">
                    Disaster Category
                  </label>
                  <Select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as IncidentCategory })
                    }
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">
                    Reported Severity
                  </label>
                  <Select
                    value={form.severity}
                    onChange={(e) => setForm({ ...form, severity: e.target.value as RiskLevel })}
                  >
                    <option value="Low">Low</option>
                    <option value="Moderate">Moderate</option>
                    <option value="High">High</option>
                    <option value="Critical">Critical</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase">
                    Date & Time
                  </label>
                  <Input
                    type="datetime-local"
                    required
                    value={form.reported_at}
                    onChange={(e) => setForm({ ...form, reported_at: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase">GPS & Location Name</label>
                  <button
                    type="button"
                    onClick={captureGPS}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#FF7A00] hover:underline"
                  >
                    <Navigation className="h-3 w-3" /> Capture GPS
                  </button>
                </div>
                <Input
                  required
                  placeholder="Area, landmark, or road name"
                  value={form.location_name}
                  onChange={(e) => setForm({ ...form, location_name: e.target.value })}
                />
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <Input
                    required
                    type="number"
                    step="any"
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    placeholder="Latitude"
                  />
                  <Input
                    required
                    type="number"
                    step="any"
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    placeholder="Longitude"
                  />
                </div>
                <p className="mt-1 text-[11px] text-slate-500">
                  Note: GPS coordinates record submission location only and are not treated as proof
                  of the event.
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase">Description</label>
                <Textarea
                  required
                  minLength={10}
                  placeholder="Provide clear factual observations: depth, road passability, number affected, visible hazards..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.is_road_blocked}
                  onChange={(e) => setForm({ ...form, is_road_blocked: e.target.checked })}
                  className="h-4 w-4 rounded accent-[#FF7A00]"
                />
                Road / access corridor is currently blocked
              </label>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase">
                  Image / Video / Document Evidence (up to 4 files)
                </label>
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-slate-300 p-4 text-xs text-slate-600 hover:border-[#FF7A00] dark:border-slate-700 dark:text-slate-300">
                  <Upload className="h-4 w-4 text-[#FF7A00]" />
                  <span>
                    {files.length > 0
                      ? `${files.length} file(s) selected: ${files.map((f) => f.name).join(", ")}`
                      : "Click to upload photos, videos (MP4/WEBM), or PDF evidence"}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,video/mp4,video/webm,application/pdf"
                    className="hidden"
                    onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 4))}
                  />
                </label>
              </div>

              <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-[#0B1220] dark:text-slate-300">
                Submitting as: <strong>{user?.full_name}</strong> ({user?.role.replace(/_/g, " ")})
              </div>

              <Button type="submit" variant="accent" className="w-full" disabled={submitting}>
                <CheckCircle2 className="h-4 w-4" />
                {submitting ? "Evaluating & Submitting..." : "Submit Incident for Ground Verification"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};
