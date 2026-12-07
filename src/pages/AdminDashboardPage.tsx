import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  ShieldCheck,
  Activity,
  ArrowRight,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Select,
  Badge,
  Button,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import {
  ROLE_LABELS,
  type Incident,
  type Shelter,
  type ResourceItem,
  type UserProfile,
  type UserRole,
  type ActivityLog,
} from "../../shared/types";

const PIE_COLORS = ["#22C55E", "#FF7A00", "#EF4444", "#0EA5E9", "#F59E0B", "#64748B", "#8B5CF6"];

export const AdminDashboardPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();

  const [stats, setStats] = useState<Record<string, number>>({});
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  const isSuperAdmin = hasRole("super_admin");

  const loadAll = async () => {
    const [ov, inc, shl, res, usr, logRes] = await Promise.all([
      apiFetch<{ stats: Record<string, number> }>("/api/admin/overview"),
      apiFetch<{ incidents: Incident[] }>("/api/incidents"),
      apiFetch<{ shelters: Shelter[] }>("/api/shelters"),
      apiFetch<{ resources: ResourceItem[] }>("/api/resources"),
      apiFetch<{ users: UserProfile[] }>("/api/users").catch(() => ({ users: [] })),
      apiFetch<{ logs: ActivityLog[] }>("/api/activity-logs").catch(() => ({ logs: [] })),
    ]);
    setStats(ov.stats);
    setIncidents(inc.incidents);
    setShelters(shl.shelters);
    setResources(res.resources);
    setUsers(usr.users);
    setLogs(logRes.logs);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const updateRole = async (id: string, role: UserRole) => {
    try {
      await apiFetch(`/api/users/${id}/role`, {
        method: "PATCH",
        body: JSON.stringify({ role }),
      });
      toast({ type: "success", title: "User Role Updated" });
      await loadAll();
    } catch (err) {
      toast({
        type: "error",
        title: "Role Update Denied",
        description: err instanceof Error ? err.message : "Super Admin required",
      });
    }
  };

  // Chart Datasets
  const categoryData = Object.entries(
    incidents.reduce<Record<string, number>>((acc, i) => {
      acc[i.category] = (acc[i.category] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, count]) => ({ name, count }));

  const verificationData = Object.entries(
    incidents.reduce<Record<string, number>>((acc, i) => {
      const s = i.verification?.status || "Unverified";
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {})
  ).map(([name, value]) => ({ name, value }));

  const shelterData = shelters.slice(0, 6).map((s) => ({
    name: s.name.replace("[DEMO] ", "").slice(0, 14),
    Occupied: s.current_occupancy,
    Available: s.available_capacity,
  }));

  const resourceData = resources.slice(0, 6).map((r) => ({
    name: r.name.replace("[DEMO] ", "").slice(0, 14),
    Available: r.available_quantity,
    Required: r.required_quantity,
  }));

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <LayoutDashboard className="h-6 w-6 text-[#FF7A00]" />
              Centralized Emergency Command Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Unified disaster telemetry, verification status, capacity metrics, user roles, and
              audit trail.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/verification">
              <Button size="sm" variant="accent">
                <ShieldCheck className="h-4 w-4" /> Review Reports
              </Button>
            </Link>
            <Link to="/analytics">
              <Button size="sm" variant="outline">
                Export Reports <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </div>

        {/* 8 Required Admin Stats */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[
            { label: "Total Active Incidents", value: stats.totalActiveIncidents ?? 0 },
            { label: "Active Emergency Requests", value: stats.totalEmergencyRequests ?? 0 },
            { label: "Verified Reports", value: stats.verifiedReports ?? 0 },
            { label: "Unverified Reports", value: stats.unverifiedReports ?? 0 },
            { label: "Active Shelters", value: stats.activeShelters ?? 0 },
            { label: "Available Hospital Beds", value: stats.availableHospitalBeds ?? 0 },
            { label: "Active Rescue Teams", value: stats.activeRescueTeams ?? 0 },
            { label: "Pending Verification Requests", value: stats.pendingVerificationRequests ?? 0 },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">{stat.label}</p>
                <p className="mt-1 font-display text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Charts Grid */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Incidents by Category</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#FF7A00" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Verification Status Distribution</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={verificationData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ name, value }) => `${name}: ${value}`}
                  >
                    {verificationData.map((_entry, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Shelter Occupancy vs Available</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={shelterData}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="Occupied" stackId="a" fill="#14213D" />
                  <Bar dataKey="Available" stackId="a" fill="#22C55E" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resource Availability vs Required</CardTitle>
            </CardHeader>
            <CardContent className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={resourceData}>
                  <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="Available" fill="#0EA5E9" />
                  <Bar dataKey="Required" fill="#EF4444" />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </div>

        {/* User & Role Management */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-[#FF7A00]" />
              User & Role Governance ({users.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                  <th className="py-2.5 pr-4">User</th>
                  <th className="py-2.5 pr-4">Email</th>
                  <th className="py-2.5 pr-4">Location</th>
                  <th className="py-2.5 pr-4">Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 pr-4 font-medium">{u.full_name}</td>
                    <td className="py-2.5 pr-4 font-mono-code text-xs">{u.email}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{u.location}</td>
                    <td className="py-2.5 pr-4">
                      {isSuperAdmin ? (
                        <Select
                          className="h-8 w-48 text-xs"
                          value={u.role}
                          onChange={(e) => updateRole(u.id, e.target.value as UserRole)}
                        >
                          {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Badge tone="neutral">{ROLE_LABELS[u.role]}</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Activity Audit Logs */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-[#FF7A00]" />
              Platform Audit Trail
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {logs.slice(0, 12).map((l) => (
              <div
                key={l.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
              >
                <div>
                  <span className="font-mono-code font-semibold text-[#FF7A00]">{l.action}</span>{" "}
                  <span className="text-slate-600 dark:text-slate-300">— {l.details}</span>
                </div>
                <span className="text-slate-400">
                  {l.actor_name} • {formatDateTime(l.created_at)}
                </span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};
