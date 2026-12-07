import React, { useEffect, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { BarChart3, Download, FileSpreadsheet } from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import type {
  Incident,
  Shelter,
  Hospital,
  EmergencyRequest,
  ResourceItem,
} from "../../shared/types";

type ReportTab =
  | "incident"
  | "response"
  | "shelter"
  | "hospital"
  | "verification"
  | "resource";

const REPORT_TABS: Array<{ key: ReportTab; title: string }> = [
  { key: "incident", title: "Disaster Incident Summary" },
  { key: "response", title: "Emergency Response Summary" },
  { key: "shelter", title: "Shelter Utilization Report" },
  { key: "hospital", title: "Hospital Availability Report" },
  { key: "verification", title: "Ground Verification Report" },
  { key: "resource", title: "Resource Distribution Report" },
];

export const AnalyticsReportsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<ReportTab>("incident");
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [sosList, setSosList] = useState<EmergencyRequest[]>([]);
  const [resources, setResources] = useState<ResourceItem[]>([]);

  useEffect(() => {
    Promise.all([
      apiFetch<{ incidents: Incident[] }>("/api/incidents"),
      apiFetch<{ shelters: Shelter[] }>("/api/shelters"),
      apiFetch<{ hospitals: Hospital[] }>("/api/hospitals"),
      apiFetch<{ requests: EmergencyRequest[] }>("/api/sos"),
      apiFetch<{ resources: ResourceItem[] }>("/api/resources"),
    ]).then(([i, s, h, sos, r]) => {
      setIncidents(i.incidents);
      setShelters(s.shelters);
      setHospitals(h.hospitals);
      setSosList(sos.requests);
      setResources(r.resources);
    });
  }, []);

  const getTableData = (): { title: string; headers: string[]; rows: string[][] } => {
    switch (activeTab) {
      case "incident":
        return {
          title: "Disaster Incident Summary",
          headers: ["Code", "Title", "Category", "Severity", "Location", "Verification"],
          rows: incidents.map((i) => [
            i.incident_code,
            i.title,
            i.category,
            i.severity,
            i.location_name,
            i.verification?.status || "Unverified",
          ]),
        };
      case "response":
        return {
          title: "Emergency Response Summary",
          headers: ["SOS Code", "Type", "Location", "People", "Status", "Assigned Team"],
          rows: sosList.map((s) => [
            s.sos_code,
            s.emergency_type,
            s.location_name,
            String(s.people_count),
            s.status,
            s.assigned_team_name || "Unassigned",
          ]),
        };
      case "shelter":
        return {
          title: "Shelter Utilization Report",
          headers: ["Shelter Name", "Total", "Occupied", "Available", "Status"],
          rows: shelters.map((s) => [
            s.name,
            String(s.total_capacity),
            String(s.current_occupancy),
            String(s.available_capacity),
            s.status,
          ]),
        };
      case "hospital":
        return {
          title: "Hospital Availability Report",
          headers: ["Hospital", "District", "ER Status", "Avail. Beds", "ICU Beds", "Ambulances"],
          rows: hospitals.map((h) => [
            h.name,
            h.location_name,
            h.emergency_dept_status,
            String(h.available_beds),
            String(h.icu_beds_available),
            String(h.ambulances_available),
          ]),
        };
      case "verification":
        return {
          title: "Ground Verification Report",
          headers: ["Code", "Source", "Confidence", "Freshness", "Evidence", "Status", "Officer"],
          rows: incidents.map((i) => [
            i.incident_code,
            i.source_type,
            `${i.verification?.confidence_score ?? 0}%`,
            `${i.verification?.freshness_score ?? 0}%`,
            `${i.verification?.evidence_score ?? 0}%`,
            i.verification?.status || "Unverified",
            i.verification?.officer_name || "Pending",
          ]),
        };
      case "resource":
        return {
          title: "Resource Distribution Report",
          headers: ["Resource", "Category", "Available", "Required", "Location", "Status"],
          rows: resources.map((r) => [
            r.name,
            r.category,
            `${r.available_quantity} ${r.unit}`,
            `${r.required_quantity} ${r.unit}`,
            r.location_name,
            r.allocation_status,
          ]),
        };
    }
  };

  const exportCsv = () => {
    const { title, headers, rows } = getTableData();
    const csvLines = [
      headers.join(","),
      ...rows.map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")),
    ];
    const blob = new Blob([csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `resqnova-${activeTab}-report.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = () => {
    const { title, headers, rows } = getTableData();
    const doc = new jsPDF({ orientation: "landscape" });
    doc.setFontSize(14);
    doc.text(`ResQNova 2.0 – ${title}`, 14, 16);
    doc.setFontSize(9);
    doc.text(
      `Generated: ${new Date().toLocaleString()} | Note: Includes [DEMO] labeled demonstration records.`,
      14,
      22
    );
    autoTable(doc, {
      head: [headers],
      body: rows,
      startY: 28,
      styles: { fontSize: 8 },
      headStyles: { fillColor: [11, 18, 32] },
    });
    doc.save(`resqnova-${activeTab}-report.pdf`);
  };

  const table = getTableData();
  const trendChart = [
    { label: "Verified", count: incidents.filter((i) => i.verification?.status === "Verified").length },
    { label: "Evidence Avail", count: incidents.filter((i) => i.verification?.status === "Evidence Available").length },
    { label: "Under Review", count: incidents.filter((i) => i.verification?.status === "Under Review").length },
    { label: "Conflicting", count: incidents.filter((i) => i.verification?.status === "Conflicting Reports").length },
    { label: "Outdated", count: incidents.filter((i) => i.verification?.status === "Outdated").length },
    { label: "Rejected", count: incidents.filter((i) => i.verification?.status === "Rejected").length },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="h-6 w-6 text-[#FF7A00]" />
              Reports & Analytical Exports
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Generate and export operational summaries in PDF and CSV formats.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <FileSpreadsheet className="h-4 w-4 text-[#22C55E]" /> Export CSV
            </Button>
            <Button variant="accent" size="sm" onClick={exportPdf}>
              <Download className="h-4 w-4" /> Export PDF
            </Button>
          </div>
        </div>

        {/* 6 Report Tabs */}
        <div className="flex flex-wrap gap-2">
          {REPORT_TABS.map((t) => (
            <Button
              key={t.key}
              size="sm"
              variant={activeTab === t.key ? "default" : "outline"}
              onClick={() => setActiveTab(t.key)}
            >
              {t.title}
            </Button>
          ))}
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Verification Pipeline Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trendChart}>
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#FF7A00" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{table.title}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                  {table.headers.map((h) => (
                    <th key={h} className="py-2.5 pr-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {table.rows.map((row, idx) => (
                  <tr key={idx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 pr-4 text-xs">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
};
