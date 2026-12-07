import React, { useEffect, useState } from "react";
import {
  Building2,
  Utensils,
  Droplets,
  Zap,
  Stethoscope,
  Bath,
  Accessibility,
  Search,
  Plus,
  CheckCircle2,
} from "lucide-react";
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
import type { Shelter, ShelterStatus } from "../../shared/types";

export const ShelterManagementPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [editing, setEditing] = useState<Shelter | null>(null);
  const [editOcc, setEditOcc] = useState("0");
  const [editStatus, setEditStatus] = useState<ShelterStatus>("Available");
  const [showCreate, setShowCreate] = useState(false);

  const [newShelter, setNewShelter] = useState({
    name: "",
    address: "",
    latitude: "19.07",
    longitude: "72.88",
    total_capacity: "200",
    current_occupancy: "0",
    food_available: true,
    water_available: true,
    electricity_available: true,
    medical_facilities: false,
    washroom_facilities: true,
    accessibility_support: true,
  });

  const canManage = hasRole("shelter_manager", "government_authority", "super_admin");

  const loadShelters = async () => {
    const res = await apiFetch<{ shelters: Shelter[] }>("/api/shelters");
    setShelters(res.shelters);
  };

  useEffect(() => {
    loadShelters();
  }, []);

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    try {
      await apiFetch(`/api/shelters/${editing.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          current_occupancy: Number(editOcc),
          status: editStatus,
        }),
      });
      toast({ type: "success", title: "Shelter Capacity Updated" });
      setEditing(null);
      await loadShelters();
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
      await apiFetch("/api/shelters", {
        method: "POST",
        body: JSON.stringify(newShelter),
      });
      toast({ type: "success", title: "New Shelter Registered" });
      setShowCreate(false);
      setNewShelter({ ...newShelter, name: "", address: "" });
      await loadShelters();
    } catch (err) {
      toast({
        type: "error",
        title: "Create Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const filtered = shelters.filter((s) => {
    const q = search.toLowerCase();
    const matchQ = !q || s.name.toLowerCase().includes(q) || s.address.toLowerCase().includes(q);
    const matchS = statusFilter === "ALL" || s.status === statusFilter;
    return matchQ && matchS;
  });

  const totalCap = shelters.reduce((a, s) => a + s.total_capacity, 0);
  const totalOcc = shelters.reduce((a, s) => a + s.current_occupancy, 0);
  const totalAvail = shelters.reduce((a, s) => a + s.available_capacity, 0);

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <Building2 className="h-6 w-6 text-[#FF7A00]" />
              Dynamic Shelter Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Real-time capacity calculations, essential amenities, and shelter manager verification.
            </p>
          </div>
          {canManage && (
            <Button variant="accent" size="sm" onClick={() => setShowCreate(!showCreate)}>
              <Plus className="h-4 w-4" /> Register Shelter
            </Button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Shelters</p>
              <p className="mt-1 font-display text-2xl font-bold">{shelters.length}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Capacity</p>
              <p className="mt-1 font-display text-2xl font-bold">{totalCap}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Current Occupancy</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#FF7A00]">{totalOcc}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Available Capacity</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#22C55E]">{totalAvail}</p>
            </CardContent>
          </Card>
        </div>

        {showCreate && canManage && (
          <Card>
            <CardHeader>
              <CardTitle>Register New Emergency Shelter</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  placeholder="Shelter Name"
                  value={newShelter.name}
                  onChange={(e) => setNewShelter({ ...newShelter, name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Address"
                  value={newShelter.address}
                  onChange={(e) => setNewShelter({ ...newShelter, address: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    required
                    type="number"
                    placeholder="Total Cap"
                    value={newShelter.total_capacity}
                    onChange={(e) => setNewShelter({ ...newShelter, total_capacity: e.target.value })}
                  />
                  <Input
                    required
                    type="number"
                    placeholder="Occupancy"
                    value={newShelter.current_occupancy}
                    onChange={(e) =>
                      setNewShelter({ ...newShelter, current_occupancy: e.target.value })
                    }
                  />
                </div>
                <Input
                  required
                  type="number"
                  step="any"
                  placeholder="Latitude"
                  value={newShelter.latitude}
                  onChange={(e) => setNewShelter({ ...newShelter, latitude: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  step="any"
                  placeholder="Longitude"
                  value={newShelter.longitude}
                  onChange={(e) => setNewShelter({ ...newShelter, longitude: e.target.value })}
                />
                <Button type="submit" variant="accent">
                  Save Shelter
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search shelters by name or address..."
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
            <option value="ALL">All Shelter Statuses</option>
            <option value="Available">Available</option>
            <option value="Limited Capacity">Limited Capacity</option>
            <option value="Full">Full</option>
            <option value="Temporarily Closed">Temporarily Closed</option>
            <option value="Unverified">Unverified</option>
          </Select>
        </div>

        {/* Shelters Grid */}
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((s) => {
            const pct = s.total_capacity > 0 ? Math.round((s.current_occupancy / s.total_capacity) * 100) : 0;
            const stale = isStaleTimestamp(s.last_verified_at, 6);
            return (
              <Card key={s.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold text-base">{s.name}</h3>
                      <p className="text-xs text-slate-500">{s.address}</p>
                    </div>
                    <Badge
                      tone={
                        s.status === "Available"
                          ? "success"
                          : s.status === "Limited Capacity"
                          ? "warning"
                          : s.status === "Full" || s.status === "Temporarily Closed"
                          ? "danger"
                          : "neutral"
                      }
                    >
                      {s.status}
                    </Badge>
                  </div>

                  {/* Dynamic Capacity Bar */}
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span>
                        Occupancy: <strong>{s.current_occupancy}</strong> / {s.total_capacity}
                      </span>
                      <span className="font-semibold text-[#22C55E]">
                        Available: {s.available_capacity}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full ${
                          pct >= 95 ? "bg-[#EF4444]" : pct >= 75 ? "bg-[#FF7A00]" : "bg-[#22C55E]"
                        }`}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>

                  {/* Amenities */}
                  <div className="flex flex-wrap gap-2 text-[11px]">
                    {[
                      { ok: s.food_available, label: "Food", icon: Utensils },
                      { ok: s.water_available, label: "Water", icon: Droplets },
                      { ok: s.electricity_available, label: "Power", icon: Zap },
                      { ok: s.medical_facilities, label: "Medical", icon: Stethoscope },
                      { ok: s.washroom_facilities, label: "Washroom", icon: Bath },
                      { ok: s.accessibility_support, label: "Accessible", icon: Accessibility },
                    ].map((am) => {
                      const Icon = am.icon;
                      return (
                        <span
                          key={am.label}
                          className={`inline-flex items-center gap-1 rounded px-2 py-0.5 border ${
                            am.ok
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "border-slate-200 bg-slate-50 text-slate-400 line-through dark:border-slate-700 dark:bg-slate-900"
                          }`}
                        >
                          <Icon className="h-3 w-3" /> {am.label}
                        </span>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                    <span className={stale ? "font-semibold text-amber-600" : "text-slate-500"}>
                      Last verified: {formatRelativeTime(s.last_verified_at)}
                      {stale && " (Stale Warning)"}
                    </span>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditing(s);
                          setEditOcc(String(s.current_occupancy));
                          setEditStatus(s.status);
                        }}
                      >
                        Update Occupancy
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Inline Edit Modal */}
        {editing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <Card className="w-full max-w-md">
              <CardHeader>
                <CardTitle>Update {editing.name}</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUpdate} className="space-y-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase">
                      Current Occupancy (Max {editing.total_capacity})
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={editing.total_capacity}
                      required
                      value={editOcc}
                      onChange={(e) => setEditOcc(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase">Status</label>
                    <Select
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value as ShelterStatus)}
                    >
                      <option value="Available">Available</option>
                      <option value="Limited Capacity">Limited Capacity</option>
                      <option value="Full">Full</option>
                      <option value="Temporarily Closed">Temporarily Closed</option>
                      <option value="Unverified">Unverified</option>
                    </Select>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                    <Button type="submit" variant="accent">
                      <CheckCircle2 className="h-4 w-4" /> Save Official Update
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
