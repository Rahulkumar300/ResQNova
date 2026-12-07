import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertOctagon,
  FileWarning,
  Building2,
  Hospital,
  Bell,
  MapPin,
  ShieldCheck,
  Clock,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { VerificationBadge, SosStatusBadge } from "@/components/shared/StatusBadges";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Badge,
  Skeleton,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type {
  Incident,
  Shelter,
  Hospital as HospitalType,
  EmergencyRequest,
  AppNotification,
} from "../../shared/types";

export const CitizenDashboard: React.FC = () => {
  const { user } = useAuth();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [hospitals, setHospitals] = useState<HospitalType[]>([]);
  const [sosList, setSosList] = useState<EmergencyRequest[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [incRes, shlRes, hspRes, sosRes, ntfRes] = await Promise.all([
          apiFetch<{ incidents: Incident[] }>("/api/incidents"),
          apiFetch<{ shelters: Shelter[] }>("/api/shelters"),
          apiFetch<{ hospitals: HospitalType[] }>("/api/hospitals"),
          apiFetch<{ requests: EmergencyRequest[] }>("/api/sos"),
          apiFetch<{ notifications: AppNotification[] }>("/api/notifications"),
        ]);
        setIncidents(incRes.incidents);
        setShelters(shlRes.shelters);
        setHospitals(hspRes.hospitals);
        setSosList(sosRes.requests);
        setNotifications(ntfRes.notifications);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const verifiedAlerts = incidents.filter(
    (i) => i.verification?.status === "Verified" || i.severity === "Critical"
  );
  const myReports = user ? incidents.filter((i) => i.reporter_id === user.id) : [];

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        {/* Quick Actions Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold">
              {user ? `Welcome, ${user.full_name.split(" ")[0]}` : "Citizen Disaster Dashboard"}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Verified alerts, nearby shelters, hospital availability, and emergency actions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link to="/sos">
              <Button variant="danger" size="md">
                <AlertOctagon className="h-4 w-4" /> Trigger Emergency SOS
              </Button>
            </Link>
            <Link to="/report-incident">
              <Button variant="accent" size="md">
                <FileWarning className="h-4 w-4" /> Report Incident
              </Button>
            </Link>
            <Link to="/map">
              <Button variant="outline" size="md">
                <MapPin className="h-4 w-4" /> Live Map
              </Button>
            </Link>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Active Verified Alerts</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#EF4444]">
                {incidents.filter((i) => i.verification?.status === "Verified").length}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Available Shelter Beds</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#22C55E]">
                {shelters.reduce((a, s) => a + s.available_capacity, 0)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Available Hospital Beds</p>
              <p className="mt-1 font-display text-2xl font-bold text-sky-600 dark:text-sky-400">
                {hospitals.reduce((a, h) => a + h.available_beds, 0)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Unread Alerts</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#FF7A00]">
                {notifications.filter((n) => !n.is_read).length}
              </p>
            </CardContent>
          </Card>
        </div>

        {loading ? (
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Current Disaster Alerts */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-[#FF7A00]" />
                    Current Disaster Alerts
                  </CardTitle>
                </div>
                <Link to="/verification" className="text-xs font-medium text-[#FF7A00] hover:underline">
                  Verification Feed
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {verifiedAlerts.slice(0, 4).map((inc) => (
                  <Link
                    key={inc.id}
                    to={`/verification/${inc.id}`}
                    className="block rounded-lg border border-slate-200 p-3 hover:border-[#FF7A00] dark:border-slate-700"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-code text-xs font-semibold text-[#FF7A00]">
                        {inc.incident_code}
                      </span>
                      <VerificationBadge status={inc.verification?.status} />
                    </div>
                    <p className="mt-1 text-sm font-semibold">{inc.title}</p>
                    <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                      <span>{inc.location_name}</span>
                      <span>{formatRelativeTime(inc.reported_at)}</span>
                    </div>
                  </Link>
                ))}
              </CardContent>
            </Card>

            {/* Nearby Shelters */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-[#22C55E]" />
                  Nearby Emergency Shelters
                </CardTitle>
                <Link to="/shelters" className="text-xs font-medium text-[#FF7A00] hover:underline">
                  All {shelters.length} Shelters
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {shelters
                  .filter((s) => s.status === "Available" || s.status === "Limited Capacity")
                  .slice(0, 4)
                  .map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                    >
                      <div>
                        <p className="text-sm font-semibold">{s.name}</p>
                        <p className="text-xs text-slate-500">{s.address}</p>
                      </div>
                      <div className="text-right">
                        <Badge tone={s.status === "Available" ? "success" : "warning"}>
                          {s.available_capacity} beds open
                        </Badge>
                        <p className="mt-1 text-[11px] text-slate-400">
                          {s.current_occupancy}/{s.total_capacity} occupied
                        </p>
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>

            {/* Nearby Hospitals */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Hospital className="h-4 w-4 text-sky-500" />
                  Nearby Hospitals & ER Capacity
                </CardTitle>
                <Link to="/hospitals" className="text-xs font-medium text-[#FF7A00] hover:underline">
                  All {hospitals.length} Hospitals
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {hospitals.slice(0, 4).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-700"
                  >
                    <div>
                      <p className="text-sm font-semibold">{h.name}</p>
                      <p className="text-xs text-slate-500">
                        {h.location_name} • {h.contact_info}
                      </p>
                    </div>
                    <div className="text-right">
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
                      <p className="mt-1 text-[11px] text-slate-500">
                        {h.available_beds} beds • {h.ambulances_available} amb.
                      </p>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Personal Report History & Notifications */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#FF7A00]" />
                  Recent Community & Personal Reports
                </CardTitle>
                <Link to="/notifications" className="text-xs font-medium text-[#FF7A00] hover:underline">
                  Notifications ({notifications.length})
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {(myReports.length > 0 ? myReports : incidents.slice(0, 3)).slice(0, 3).map((rep) => (
                  <Link
                    key={rep.id}
                    to={`/verification/${rep.id}`}
                    className="flex items-center justify-between rounded-lg border border-slate-200 p-3 hover:border-[#FF7A00] dark:border-slate-700"
                  >
                    <div>
                      <p className="text-sm font-medium">{rep.title}</p>
                      <p className="text-xs text-slate-500">
                        {rep.category} • {formatRelativeTime(rep.reported_at)}
                      </p>
                    </div>
                    <VerificationBadge status={rep.verification?.status} />
                  </Link>
                ))}
                {sosList.slice(0, 2).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50/40 p-3 dark:border-red-900/50 dark:bg-red-950/20"
                  >
                    <div>
                      <p className="font-mono-code text-xs font-bold text-[#EF4444]">{s.sos_code}</p>
                      <p className="text-xs font-medium">{s.emergency_type}</p>
                    </div>
                    <SosStatusBadge status={s.status} />
                  </div>
                ))}
                <div className="pt-1">
                  <Link to="/notifications" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#FF7A00] dark:text-slate-300">
                    <Bell className="h-3.5 w-3.5" /> View all system notifications
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppLayout>
  );
};
