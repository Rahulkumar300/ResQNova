import React, { useEffect, useState } from "react";
import { Hospital as HospitalIcon, Search, AlertTriangle, Ambulance, BedDouble, Plus } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Badge,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime, isStaleTimestamp } from "@/lib/utils";
import type { Hospital, EmergencyDeptStatus } from "../../shared/types";

export const HospitalManagementPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editing, setEditing] = useState<Hospital | null>(null);
  const [editForm, setEditForm] = useState({
    emergency_dept_status: "Operational" as EmergencyDeptStatus,
    available_beds: "0",
    icu_beds_available: "0",
    medical_staff_available: "0",
    ambulances_available: "0",
  });
  const [showCreate, setShowCreate] = useState(false);
  const [newHosp, setNewHosp] = useState({
    name: "",
    location_name: "",
    address: "",
    contact_info: "",
    latitude: "19.05",
    longitude: "72.86",
    total_beds: "150",
    available_beds: "45",
    icu_beds_available: "8",
    medical_staff_available: "40",
    ambulances_available: "5",
    emergency_dept_status: "Operational" as EmergencyDeptStatus,
  });

  const canManage = hasRole("hospital_admin", "government_authority", "super_admin");

  const loadHospitals = async () => {
    const res = await apiFetch<{ hospitals: Hospital[] }>("/api/hospitals");
    setHospitals(res.hospitals);
  };

  useEffect(() => {
    loadHospitals();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(`/api/hospitals/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          emergency_dept_status: editForm.emergency_dept_status,
          available_beds: Number(editForm.available_beds),
          icu_beds_available: Number(editForm.icu_beds_available),
          medical_staff_available: Number(editForm.medical_staff_available),
          ambulances_available: Number(editForm.ambulances_available),
        }),
      });
      toast({ type: "success", title: "Hospital Record Updated" });
      setEditing(null);
      await loadHospitals();
    } catch (err) {
      toast({
        type: "error",
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/hospitals", {
        method: "POST",
        body: JSON.stringify({
          ...newHosp,
          medical_facilities: ["Emergency Trauma", "Ambulance Dispatch"],
        }),
      });
      toast({ type: "success", title: "Hospital Added" });
      setShowCreate(false);
      await loadHospitals();
    } catch (err) {
      toast({
        type: "error",
        title: "Creation Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const filtered = hospitals.filter((h) => {
    const q = search.toLowerCase();
    const matchQ =
      !q || h.name.toLowerCase().includes(q) || h.location_name.toLowerCase().includes(q);
    const matchS = statusFilter === "ALL" || h.emergency_dept_status === statusFilter;
    return matchQ && matchS;
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <HospitalIcon className="h-6 w-6 text-[#FF7A00]" />
              Hospital & Trauma Capacity Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Live emergency department load, bed availability, ambulance readiness, and stale-update
              alerts.
            </p>
          </div>
          {canManage && (
            <Button variant="accent" size="sm" onClick={() => setShowCreate(!showCreate)}>
              <Plus className="h-4 w-4" /> Register Hospital
            </Button>
          )}
        </div>

        {showCreate && canManage && (
          <Card>
            <CardHeader>
              <CardTitle>Register Medical Facility</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  placeholder="Hospital Name"
                  value={newHosp.name}
                  onChange={(e) => setNewHosp({ ...newHosp, name: e.target.value })}
                />
                <Input
                  required
                  placeholder="District / Location"
                  value={newHosp.location_name}
                  onChange={(e) => setNewHosp({ ...newHosp, location_name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Address"
                  value={newHosp.address}
                  onChange={(e) => setNewHosp({ ...newHosp, address: e.target.value })}
                />
                <Input
                  required
                  placeholder="Emergency Phone"
                  value={newHosp.contact_info}
                  onChange={(e) => setNewHosp({ ...newHosp, contact_info: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Total Beds"
                  value={newHosp.total_beds}
                  onChange={(e) => setNewHosp({ ...newHosp, total_beds: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Available Beds"
                  value={newHosp.available_beds}
                  onChange={(e) => setNewHosp({ ...newHosp, available_beds: e.target.value })}
                />
                <Button type="submit" variant="accent" className="sm:col-span-3">
                  Save Hospital Record
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search hospitals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select
            className="w-48"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">All ER Statuses</option>
            <option value="Operational">Operational</option>
            <option value="High Load">High Load</option>
            <option value="Critical Capacity">Critical Capacity</option>
            <option value="Diverting">Diverting</option>
            <option value="Closed">Closed</option>
          </Select>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((h) => {
            const stale = isStaleTimestamp(h.last_updated, 6);
            return (
              <Card key={h.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base">{h.name}</h3>
                      <p className="text-xs text-slate-500">
                        {h.location_name} • {h.contact_info}
                      </p>
                    </div>
                    <Badge
                      tone={
                        h.emergency_dept_status === "Operational"
                          ? "success"
                          : h.emergency_dept_status === "High Load"
                          ? "warning"
                          : "danger"
                      }
                    >
                      {h.emergency_dept_status}
                    </Badge>
                  </div>

                  {stale && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#FF7A00]" />
                      Outdated Info Warning: Last updated {formatRelativeTime(h.last_updated)}.
                    </div>
                  )}

                  <div className="grid grid-cols-4 gap-2 rounded-lg bg-slate-50 p-3 text-center dark:bg-[#0B1220]">
                    <div>
                      <p className="text-[11px] text-slate-500">Beds Avail.</p>
                      <p className="font-display text-lg font-bold text-[#22C55E]">
                        {h.available_beds}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">ICU Avail.</p>
                      <p className="font-display text-lg font-bold">{h.icu_beds_available}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Staff</p>
                      <p className="font-display text-lg font-bold">{h.medical_staff_available}</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-500">Ambulances</p>
                      <p className="font-display text-lg font-bold text-[#FF7A00]">
                        {h.ambulances_available}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {h.medical_facilities.map((f) => (
                      <Badge key={f} tone="neutral">
                        {f}
                      </Badge>
                    ))}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <span className="inline-flex items-center gap-2 text-slate-500">
                      <BedDouble className="h-3.5 w-3.5" /> {h.total_beds} total beds
                      <Ambulance className="ml-2 h-3.5 w-3.5" /> Updated {formatRelativeTime(h.last_updated)}
                    </span>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(h);
                          setEditForm({
                            emergency_dept_status: h.emergency_dept_status,
                            available_beds: String(h.available_beds),
                            icu_beds_available: String(h.icu_beds_available),
                            medical_staff_available: String(h.medical_staff_available),
                            ambulances_available: String(h.ambulances_available),
                          });
                        }}
                      >
                        Update ER Status
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle>Update {editing.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSave} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase">ER Status</label>
                    <Select
                      value={editForm.emergency_dept_status}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          emergency_dept_status: e.target.value as EmergencyDeptStatus,
                        })
                      }
                    >
                      <option value="Operational">Operational</option>
                      <option value="High Load">High Load</option>
                      <option value="Critical Capacity">Critical Capacity</option>
                      <option value="Diverting">Diverting</option>
                      <option value="Closed">Closed</option>
                    </Select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase">
                        Available Beds
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={editing.total_beds}
                        value={editForm.available_beds}
                        onChange={(e) =>
                          setEditForm({ ...editForm, available_beds: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase">ICU Beds</label>
                      <Input
                        type="number"
                        min={0}
                        value={editForm.icu_beds_available}
                        onChange={(e) =>
                          setEditForm({ ...editForm, icu_beds_available: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase">
                        Staff On Duty
                      </label>
                      <Input
                        type="number"
                        min={0}
                        value={editForm.medical_staff_available}
                        onChange={(e) =>
                          setEditForm({ ...editForm, medical_staff_available: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-semibold uppercase">
                        Ambulances
                      </label>
                      <Input
                        type="number"
                        min={0}
                        value={editForm.ambulances_available}
                        onChange={(e) =>
                          setEditForm({ ...editForm, ambulances_available: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-2">
                    <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="accent">
                      Save Hospital Update
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
};
