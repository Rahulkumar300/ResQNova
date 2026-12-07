import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ShieldCheck,
  RefreshCw,
  Search,
  AlertTriangle,
  Clock,
  FileWarning,
  ExternalLink,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { VerificationBadge, RiskBadge } from "@/components/shared/StatusBadges";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Skeleton,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type { Incident, VerificationStatus } from "../../shared/types";

interface VerificationSummary {
  totalReports: number;
  totalVerificationRecords: number;
  verified: number;
  unverified: number;
  underReview: number;
  evidenceAvailable: number;
  conflicting: number;
  outdated: number;
  rejected: number;
  recentlyUpdated: number;
  freshnessThresholdHours: number;
}

const ALL_STATUSES: VerificationStatus[] = [
  "Unverified",
  "Under Review",
  "Evidence Available",
  "Verified",
  "Conflicting Reports",
  "Rejected",
  "Outdated",
];

export const VerificationDashboardPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [summary, setSummary] = useState<VerificationSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [thresholdInput, setThresholdInput] = useState("6");
  const [refreshing, setRefreshing] = useState(false);

  const canRefresh = hasRole("government_authority", "super_admin");

  const loadData = async () => {
    try {
      const [incRes, sumRes] = await Promise.all([
        apiFetch<{ incidents: Incident[] }>("/api/incidents"),
        apiFetch<VerificationSummary>("/api/verification/summary"),
      ]);
      setIncidents(incRes.incidents);
      setSummary(sumRes);
      setThresholdInput(String(sumRes.freshnessThresholdHours));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const runFreshnessCheck = async () => {
    setRefreshing(true);
    try {
      const res = await apiFetch<{ thresholdHours: number; flaggedCount: number }>(
        "/api/verification/refresh-freshness",
        {
          method: "POST",
          body: JSON.stringify({ thresholdHours: Number(thresholdInput) || 6 }),
        }
      );
      toast({
        type: "info",
        title: "Freshness Audit Completed",
        description: `Threshold: ${res.thresholdHours}h. Newly flagged as Outdated: ${res.flaggedCount}.`,
      });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Freshness Audit Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    } finally {
      setRefreshing(false);
    }
  };

  const filtered = incidents.filter((inc) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      inc.title.toLowerCase().includes(q) ||
      inc.incident_code.toLowerCase().includes(q) ||
      inc.location_name.toLowerCase().includes(q);
    const matchesStatus =
      statusFilter === "ALL" || inc.verification?.status === statusFilter;
    const matchesCategory = categoryFilter === "ALL" || inc.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <ShieldCheck className="h-6 w-6 text-[#FF7A00]" />
              Ground Reality Verification Engine
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Continuous evaluation of source reliability, freshness, evidence, cross-report
              conflicts, and authorized officer verification.
            </p>
          </div>
          {canRefresh && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2 dark:border-slate-700 dark:bg-[#14213D]">
              <label className="text-xs font-medium text-slate-500">Freshness (hrs):</label>
              <Input
                type="number"
                min={1}
                max={72}
                value={thresholdInput}
                onChange={(e) => setThresholdInput(e.target.value)}
                className="h-8 w-16 text-xs"
              />
              <Button size="sm" variant="accent" onClick={runFreshnessCheck} disabled={refreshing}>
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
                Run Freshness Audit
              </Button>
            </div>
          )}
        </div>

        {/* Required 6 Dashboard Metrics */}
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Total Reports</p>
              <p className="mt-1 font-display text-2xl font-bold">{summary?.totalReports ?? 0}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Verified Reports</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#22C55E]">
                {summary?.verified ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Unverified Reports</p>
              <p className="mt-1 font-display text-2xl font-bold text-slate-600 dark:text-slate-300">
                {summary?.unverified ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Conflicting Reports</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#EF4444]">
                {summary?.conflicting ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Outdated Reports</p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-600">
                {summary?.outdated ?? 0}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-slate-500">Recently Updated (2h)</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#FF7A00]">
                {summary?.recentlyUpdated ?? 0}
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Rule Reminder Banner */}
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-[#14213D] dark:text-slate-300">
          <strong>Verification Safeguards:</strong> AI assessments are advisory only and never
          declare a report completely true. GPS coordinates do not prove event occurrence. All
          status transitions preserve an immutable verification history.
        </div>

        {/* Search & Filters */}
        <Card>
          <CardContent className="flex flex-wrap gap-3 p-4">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search by code, title, or location..."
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
              <option value="ALL">All Verification Statuses</option>
              {ALL_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
            <Select
              className="w-44"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="ALL">All Categories</option>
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
          </CardContent>
        </Card>

        {/* Reports Table */}
        <Card>
          <CardHeader>
            <CardTitle>Verification Queue ({filtered.length} incidents)</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                No incident reports match the active filter.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                      <th className="py-3 pr-4">Report</th>
                      <th className="py-3 pr-4">Source & Location</th>
                      <th className="py-3 pr-4">Scores (Conf / Fresh / Evid)</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Updated</th>
                      <th className="py-3 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filtered.map((inc) => {
                      const vr = inc.verification;
                      return (
                        <tr key={inc.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3.5 pr-4">
                            <div className="flex items-center gap-2">
                              <span className="font-mono-code text-xs font-bold text-[#FF7A00]">
                                {inc.incident_code}
                              </span>
                              <RiskBadge level={inc.severity} />
                              {vr?.factors?.cross_report_comparison?.conflict_detected && (
                                <span title="Cross-report conflict detected">
                                  <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 font-medium">{inc.title}</p>
                            <p className="text-xs text-slate-500">{inc.category}</p>
                          </td>
                          <td className="py-3.5 pr-4 text-xs">
                            <p className="font-medium capitalize">
                              {inc.source_type.replace(/_/g, " ")}
                            </p>
                            <p className="text-slate-500">{inc.location_name}</p>
                          </td>
                          <td className="py-3.5 pr-4 font-mono-code text-xs">
                            <div className="flex items-center gap-1.5">
                              <span>{vr?.confidence_score ?? 0}%</span>
                              <span className="text-slate-400">/</span>
                              <span>{vr?.freshness_score ?? 0}%</span>
                              <span className="text-slate-400">/</span>
                              <span>{vr?.evidence_score ?? 0}%</span>
                            </div>
                          </td>
                          <td className="py-3.5 pr-4">
                            <VerificationBadge status={vr?.status} />
                          </td>
                          <td className="py-3.5 pr-4 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatRelativeTime(inc.updated_at)}
                            </span>
                          </td>
                          <td className="py-3.5 text-right">
                            <Link to={`/verification/${inc.id}`}>
                              <Button size="sm" variant="outline">
                                Review <ExternalLink className="h-3 w-3" />
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};
