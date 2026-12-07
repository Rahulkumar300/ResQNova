import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet.markercluster";
import { MapPin, Search, ShieldAlert, Layers } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type { Incident, Shelter, Hospital, RescueTeam, EmergencyRequest } from "../../shared/types";

type LayerToggle = {
  verified: boolean;
  unverified: boolean;
  conflicting: boolean;
  sos: boolean;
  shelters: boolean;
  hospitals: boolean;
  teams: boolean;
  roadBlocked: boolean;
};

function makePin(color: string, label: string) {
  return L.divIcon({
    className: "resqnova-pin",
    html: `<div style="background:${color};color:#fff;border:2px solid #fff;border-radius:9999px;width:28px;height:28px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
}

export const LiveDisasterMapPage: React.FC = () => {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const clusterGroupRef = useRef<L.MarkerClusterGroup | null>(null);

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [teams, setTeams] = useState<RescueTeam[]>([]);
  const [sosList, setSosList] = useState<EmergencyRequest[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [layers, setLayers] = useState<LayerToggle>({
    verified: true,
    unverified: true,
    conflicting: true,
    sos: true,
    shelters: true,
    hospitals: true,
    teams: true,
    roadBlocked: true,
  });

  useEffect(() => {
    Promise.all([
      apiFetch<{ incidents: Incident[] }>("/api/incidents"),
      apiFetch<{ shelters: Shelter[] }>("/api/shelters"),
      apiFetch<{ hospitals: Hospital[] }>("/api/hospitals"),
      apiFetch<{ teams: RescueTeam[] }>("/api/rescue-teams"),
      apiFetch<{ requests: EmergencyRequest[] }>("/api/sos"),
    ]).then(([i, s, h, t, sos]) => {
      setIncidents(i.incidents);
      setShelters(s.shelters);
      setHospitals(h.hospitals);
      setTeams(t.teams);
      setSosList(sos.requests);
    });
  }, []);

  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) return;
    const map = L.map(mapRef.current).setView([19.065, 72.87], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const cluster = L.markerClusterGroup();
    map.addLayer(cluster);

    leafletMapRef.current = map;
    clusterGroupRef.current = cluster;

    return () => {
      map.remove();
      leafletMapRef.current = null;
      clusterGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const cluster = clusterGroupRef.current;
    const map = leafletMapRef.current;
    if (!cluster || !map) return;

    cluster.clearLayers();
    const q = searchQuery.toLowerCase();

    // Incidents
    incidents.forEach((inc) => {
      if (categoryFilter !== "ALL" && inc.category !== categoryFilter) return;
      if (
        q &&
        !inc.location_name.toLowerCase().includes(q) &&
        !inc.title.toLowerCase().includes(q) &&
        !inc.incident_code.toLowerCase().includes(q)
      ) {
        return;
      }

      const status = inc.verification?.status || "Unverified";
      const isVerified = status === "Verified";
      const isConflict = status === "Conflicting Reports";

      if (inc.is_road_blocked && !layers.roadBlocked && !isVerified && !isConflict) return;
      if (isVerified && !layers.verified) return;
      if (isConflict && !layers.conflicting) return;
      if (!isVerified && !isConflict && !layers.unverified) return;

      const color = isVerified
        ? "#22C55E"
        : isConflict
        ? "#EF4444"
        : inc.is_road_blocked
        ? "#F59E0B"
        : "#64748B";
      const glyph = inc.is_road_blocked ? "RB" : isVerified ? "V" : isConflict ? "!" : "?";

      const marker = L.marker([inc.latitude, inc.longitude], { icon: makePin(color, glyph) });
      const warningHtml = !isVerified
        ? `<div style="margin-top:4px;padding:4px 6px;background:#FEF3C7;color:#92400E;border-radius:4px;font-size:11px;"><strong>Unconfirmed Report:</strong> Status is "${status}". Not verified as fact.</div>`
        : `<div style="margin-top:4px;padding:4px 6px;background:#DCFCE7;color:#166534;border-radius:4px;font-size:11px;"><strong>Verified Ground Reality</strong></div>`;

      marker.bindPopup(`
        <div style="min-width:220px;font-family:Inter,sans-serif;">
          <div style="font-size:11px;font-weight:700;color:#FF7A00;">${inc.incident_code} • ${inc.category}</div>
          <div style="font-size:13px;font-weight:700;margin-top:2px;">${inc.title}</div>
          <div style="font-size:12px;color:#475569;margin-top:4px;">${inc.location_name}</div>
          ${warningHtml}
          <div style="font-size:11px;color:#64748B;margin-top:6px;">Updated ${formatRelativeTime(inc.updated_at)}</div>
          <a href="/verification/${inc.id}" style="display:inline-block;margin-top:6px;font-size:11px;font-weight:600;color:#FF7A00;">Open Verification Detail →</a>
        </div>
      `);
      cluster.addLayer(marker);
    });

    // SOS
    if (layers.sos) {
      sosList.forEach((s) => {
        if (q && !s.location_name.toLowerCase().includes(q) && !s.sos_code.toLowerCase().includes(q)) return;
        const marker = L.marker([s.latitude, s.longitude], { icon: makePin("#EF4444", "SOS") });
        marker.bindPopup(`
          <div style="min-width:200px;">
            <div style="font-size:11px;font-weight:700;color:#EF4444;">${s.sos_code} • EMERGENCY SOS</div>
            <div style="font-size:13px;font-weight:700;">${s.emergency_type} (${s.people_count} people)</div>
            <div style="font-size:12px;margin-top:3px;">${s.location_name}</div>
            <div style="font-size:11px;margin-top:4px;">Status: <strong>${s.status}</strong> • ${formatRelativeTime(s.updated_at)}</div>
          </div>
        `);
        cluster.addLayer(marker);
      });
    }

    // Shelters
    if (layers.shelters) {
      shelters.forEach((s) => {
        if (q && !s.name.toLowerCase().includes(q) && !s.address.toLowerCase().includes(q)) return;
        const marker = L.marker([s.latitude, s.longitude], { icon: makePin("#0EA5E9", "SH") });
        marker.bindPopup(`
          <div style="min-width:210px;">
            <div style="font-size:11px;font-weight:700;color:#0EA5E9;">SHELTER • ${s.status}</div>
            <div style="font-size:13px;font-weight:700;">${s.name}</div>
            <div style="font-size:12px;margin-top:3px;">Available Capacity: <strong>${s.available_capacity}</strong> / ${s.total_capacity}</div>
            <div style="font-size:11px;color:#64748B;margin-top:4px;">Verified ${formatRelativeTime(s.last_verified_at)}</div>
          </div>
        `);
        cluster.addLayer(marker);
      });
    }

    // Hospitals
    if (layers.hospitals) {
      hospitals.forEach((h) => {
        if (q && !h.name.toLowerCase().includes(q) && !h.location_name.toLowerCase().includes(q)) return;
        const marker = L.marker([h.latitude, h.longitude], { icon: makePin("#14213D", "H+") });
        marker.bindPopup(`
          <div style="min-width:210px;">
            <div style="font-size:11px;font-weight:700;color:#14213D;">HOSPITAL • ${h.emergency_dept_status}</div>
            <div style="font-size:13px;font-weight:700;">${h.name}</div>
            <div style="font-size:12px;margin-top:3px;">Beds: <strong>${h.available_beds}</strong> avail | ICU: ${h.icu_beds_available} | Amb: ${h.ambulances_available}</div>
            <div style="font-size:11px;color:#64748B;margin-top:4px;">Updated ${formatRelativeTime(h.last_updated)}</div>
          </div>
        `);
        cluster.addLayer(marker);
      });
    }

    // Rescue Teams
    if (layers.teams) {
      teams.forEach((t) => {
        if (q && !t.team_name.toLowerCase().includes(q) && !t.base_location.toLowerCase().includes(q)) return;
        const marker = L.marker([t.latitude, t.longitude], { icon: makePin("#FF7A00", "RT") });
        marker.bindPopup(`
          <div style="min-width:200px;">
            <div style="font-size:11px;font-weight:700;color:#FF7A00;">RESCUE TEAM • ${t.availability}</div>
            <div style="font-size:13px;font-weight:700;">${t.team_name}</div>
            <div style="font-size:12px;margin-top:3px;">${t.specialization}</div>
            <div style="font-size:11px;color:#64748B;margin-top:4px;">Personnel: ${t.available_personnel}/${t.personnel_count}</div>
          </div>
        `);
        cluster.addLayer(marker);
      });
    }
  }, [incidents, shelters, hospitals, teams, sosList, layers, searchQuery, categoryFilter]);

  return (
    <AppLayout>
      <div className="space-y-4">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <MapPin className="h-6 w-6 text-[#FF7A00]" /> Live Disaster Intelligence Map
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              OpenStreetMap + Marker Clustering with verified vs unverified status distinction.
            </p>
          </div>
          <Badge tone="warning" className="gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5" />
            Unverified markers are never presented as confirmed facts
          </Badge>
        </div>

        {/* Filters & Layer Toggles */}
        <Card>
          <CardContent className="space-y-3 p-4">
            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Search location, road, shelter, hospital, or code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
              <Select
                className="w-48"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="ALL">All Incident Categories</option>
                {[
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
                ].map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                <Layers className="h-3.5 w-3.5" /> Map Layers:
              </span>
              {(
                [
                  ["verified", "Verified Reports", "#22C55E"],
                  ["unverified", "Unverified / Stale", "#64748B"],
                  ["conflicting", "Conflicting Reports", "#EF4444"],
                  ["sos", "Emergency SOS", "#EF4444"],
                  ["shelters", "Shelters", "#0EA5E9"],
                  ["hospitals", "Hospitals", "#14213D"],
                  ["teams", "Rescue Teams", "#FF7A00"],
                  ["roadBlocked", "Blocked Roads", "#F59E0B"],
                ] as Array<[keyof LayerToggle, string, string]>
              ).map(([key, label, dot]) => (
                <label key={key} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className="accent-[#FF7A00]"
                  />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: dot }} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Map Canvas + Legend */}
        <div className="grid gap-4 lg:grid-cols-12">
          <Card className="lg:col-span-9 overflow-hidden">
            <div ref={mapRef} className="h-[540px] w-full" />
          </Card>

          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle className="text-sm">Map Legend & Status Rules</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              {[
                { badge: "V", color: "#22C55E", name: "Verified Report", desc: "Confirmed by authorized officer" },
                { badge: "?", color: "#64748B", name: "Unverified / Stale", desc: "Pending evidence or outdated" },
                { badge: "!", color: "#EF4444", name: "Conflicting Reports", desc: "Contradictory ground updates" },
                { badge: "RB", color: "#F59E0B", name: "Blocked Road", desc: "Access corridor obstruction" },
                { badge: "SOS", color: "#EF4444", name: "Emergency SOS", desc: "Active distress request" },
                { badge: "SH", color: "#0EA5E9", name: "Relief Shelter", desc: "Dynamic occupancy & capacity" },
                { badge: "H+", color: "#14213D", name: "Hospital", desc: "ER status & available beds" },
                { badge: "RT", color: "#FF7A00", name: "Rescue Team", desc: "Field unit location & status" },
              ].map((item) => (
                <div key={item.name} className="flex items-center gap-2.5">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                    style={{ backgroundColor: item.color }}
                  >
                    {item.badge}
                  </span>
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-[11px] text-slate-500">{item.desc}</p>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};
