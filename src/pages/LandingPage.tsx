import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Radio,
  ShieldCheck,
  AlertOctagon,
  MapPin,
  BrainCircuit,
  Building2,
  Hospital,
  Users,
  CheckCircle2,
  Clock,
  GitCompare,
  FileSearch,
  Sun,
  Moon,
  ArrowRight,
  Layers,
  Database,
  Lock,
} from "lucide-react";
import { Button, Card, CardContent, Badge } from "@/components/ui/primitives";
import { useTheme } from "@/contexts/ThemeContext";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { apiFetch } from "@/lib/api";

interface OverviewStats {
  totalActiveIncidents: number;
  verifiedReports: number;
  conflictingReports: number;
  activeShelters: number;
  availableHospitalBeds: number;
  activeRescueTeams: number;
}

export const LandingPage: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [stats, setStats] = useState<OverviewStats>({
    totalActiveIncidents: 15,
    verifiedReports: 5,
    conflictingReports: 2,
    activeShelters: 9,
    availableHospitalBeds: 324,
    activeRescueTeams: 5,
  });

  useEffect(() => {
    apiFetch<{ stats: OverviewStats }>("/api/admin/overview")
      .then((res) => setStats(res.stats))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#0B1220] dark:bg-[#0B1220] dark:text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-[#0B1220]/95">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF7A00] text-[#0B1220]">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-lg font-bold tracking-tight">ResQNova 2.0</span>
              <span className="ml-2 hidden rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:bg-[#14213D] dark:text-slate-300 sm:inline">
                Disaster Intelligence
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex">
            <a href="#verification" className="hover:text-[#FF7A00]">
              Verification Engine
            </a>
            <a href="#workflow" className="hover:text-[#FF7A00]">
              Workflow
            </a>
            <a href="#stack" className="hover:text-[#FF7A00]">
              Architecture
            </a>
            <Link to="/map" className="hover:text-[#FF7A00]">
              Live Map
            </Link>
            <Link to="/about" className="hover:text-[#FF7A00]">
              About
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle theme"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link to="/login">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/citizen">
              <Button variant="accent" size="sm">
                Open Console
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="border-b border-slate-800 bg-[#0B1220] text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7 flex flex-col justify-center">
            <div className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-slate-700 bg-[#14213D] px-3 py-1 text-xs font-medium text-slate-200">
              <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
              Verify Reality. Respond Intelligently. Save Lives.
            </div>
            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">
              ResQNova 2.0
            </h1>
            <p className="mt-3 text-xl font-semibold text-[#FF7A00] sm:text-2xl">
              Turning Ground Reality into Intelligent Disaster Response.
            </p>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-300">
              An AI-powered disaster intelligence platform that connects citizens, emergency
              responders, shelters, hospitals, and authorities through verified real-time ground
              information.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/citizen">
                <Button variant="accent" size="lg">
                  Explore Platform <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/sos">
                <Button variant="danger" size="lg">
                  <AlertOctagon className="h-4 w-4" /> Report Emergency
                </Button>
              </Link>
              <Link to="/map">
                <Button
                  variant="outline"
                  size="lg"
                  className="border-slate-600 bg-[#14213D] text-white hover:bg-slate-800"
                >
                  <MapPin className="h-4 w-4 text-[#FF7A00]" /> View Live Map
                </Button>
              </Link>
            </div>
          </div>

          {/* Tactical Map-Based Command Visual */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-700/80 bg-[#14213D] p-5 shadow-2xl">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#FF7A00]" />
                  <span className="font-mono-code text-xs font-semibold uppercase tracking-wider text-slate-200">
                    Ground Reality Telemetry
                  </span>
                </div>
                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                  DEMO DATA
                </span>
              </div>

              {/* Stylized Vector Coordinate Grid Visual */}
              <div className="relative mt-4 h-52 overflow-hidden rounded-xl border border-slate-700 bg-[#0B1220] p-4">
                <svg className="absolute inset-0 h-full w-full opacity-20" xmlns="http://www.w3.org/2000/svg">
                  <defs>
                    <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
                      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#64748B" strokeWidth="0.7" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>

                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div className="flex items-center justify-between text-[11px] font-mono-code text-slate-400">
                    <span>SECTOR: COASTAL METRO GRID</span>
                    <span>THRESHOLD: 6H FRESHNESS</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-2.5">
                      <p className="text-[10px] uppercase text-emerald-300">Verified Event</p>
                      <p className="font-mono-code text-xs font-semibold text-white">
                        INC-2026-001 • Kurla
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-300">Officer + NDRF Confirmed</p>
                    </div>
                    <div className="rounded-lg border border-red-500/40 bg-red-950/40 p-2.5">
                      <p className="text-[10px] uppercase text-red-300">Conflict Flagged</p>
                      <p className="font-mono-code text-xs font-semibold text-white">
                        EEH Slip Road
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-300">Passable vs Blocked</p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between rounded-lg border border-slate-700 bg-[#14213D]/90 px-3 py-2 text-xs">
                    <span className="text-slate-300">AI Advisory Rule</span>
                    <span className="font-medium text-[#FF7A00]">Human Officer Required</span>
                  </div>
                </div>
              </div>

              {/* Animated Live Demo Statistics */}
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-lg border border-slate-700 bg-[#0B1220] p-2.5">
                  <p className="font-display text-xl font-bold text-white">
                    {stats.totalActiveIncidents}
                  </p>
                  <p className="text-[11px] text-slate-400">Active Reports</p>
                </div>
                <div className="rounded-lg border border-slate-700 bg-[#0B1220] p-2.5">
                  <p className="font-display text-xl font-bold text-[#22C55E]">
                    {stats.verifiedReports}
                  </p>
                  <p className="text-[11px] text-slate-400">Verified</p>
                </div>
                <div className="rounded-lg border border-slate-700 bg-[#0B1220] p-2.5">
                  <p className="font-display text-xl font-bold text-[#FF7A00]">
                    {stats.activeShelters}
                  </p>
                  <p className="text-[11px] text-slate-400">Open Shelters</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        <DemoBanner />
      </div>

      {/* Live Metrics Strip */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Sample Incidents", value: stats.totalActiveIncidents, color: "text-[#0B1220] dark:text-white" },
            { label: "Verified Reports", value: stats.verifiedReports, color: "text-[#22C55E]" },
            { label: "Conflicting Reports", value: stats.conflictingReports, color: "text-[#EF4444]" },
            { label: "Active Shelters", value: stats.activeShelters, color: "text-[#FF7A00]" },
            { label: "Hospital Beds Avail.", value: stats.availableHospitalBeds, color: "text-sky-600 dark:text-sky-400" },
            { label: "Rescue Teams", value: stats.activeRescueTeams, color: "text-[#0B1220] dark:text-white" },
          ].map((item) => (
            <Card key={item.label}>
              <CardContent className="p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {item.label}
                </p>
                <p className={`mt-1 font-display text-2xl font-bold ${item.color}`}>
                  {item.value}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Ground Reality Verification Explanation */}
      <section id="verification" className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Badge tone="accent">Core Innovation</Badge>
            <h2 className="mt-2 font-display text-3xl font-bold">
              Ground Reality Verification Engine
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-300">
              Traditional platforms display raw submissions as truth. ResQNova 2.0 evaluates six
              independent reliability dimensions and enforces human-in-the-loop officer authorization.
            </p>
          </div>
          <Link to="/verification">
            <Button variant="default" size="sm">
              Open Verification Dashboard <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Users,
              title: "A. Source Information",
              desc: "Distinguishes citizen eyewitnesses, verified NGOs, rescue teams, and authorized government officers with transparent source weighting.",
            },
            {
              icon: Clock,
              title: "B. Timestamp & Freshness",
              desc: "Tracks submission time, update age, and evidence recency against configurable thresholds to automatically flag outdated ground data.",
            },
            {
              icon: MapPin,
              title: "C. Location Assessment",
              desc: "Evaluates GPS coordinates and proximity consistency while strictly enforcing that GPS coordinates alone never prove an event.",
            },
            {
              icon: FileSearch,
              title: "D. Evidence Completeness",
              desc: "Audits uploaded photos, videos, documents, and metadata completeness before escalating reports to field decision-makers.",
            },
            {
              icon: GitCompare,
              title: "E. Cross-Report Comparison",
              desc: "Compares nearby incidents within a 5 km radius to detect duplicate clusters, contradictory route statuses, and shifting conditions.",
            },
            {
              icon: CheckCircle2,
              title: "F. Human Authorization",
              desc: "AI never marks a report as completely true. Authorized officers review AI advisories to Approve, Reject, Request Evidence, or Flag Conflicts.",
            },
          ].map((f) => {
            const Icon = f.icon;
            return (
              <Card key={f.title}>
                <CardContent className="p-5">
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#0B1220] text-[#FF7A00] dark:bg-[#0B1220]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-semibold text-base">{f.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    {f.desc}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Platform Modules & Emergency Workflow */}
      <section id="workflow" className="border-y border-slate-200 bg-white py-12 dark:border-slate-800 dark:bg-[#14213D]/40">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <h2 className="font-display text-3xl font-bold">End-to-End Emergency Response Workflow</h2>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Coordinated action across citizens, verification officers, hospitals, shelters, and rescue units.
          </p>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {[
              {
                step: "01",
                title: "SOS & Incident Intake",
                desc: "Citizens or responders submit GPS-tagged SOS alerts or evidence-backed disaster reports.",
                link: "/report-incident",
              },
              {
                step: "02",
                title: "Verification & AI Triage",
                desc: "Ground Reality Engine scores freshness, evidence, duplicates, and conflicts; Gemini AI summarizes risk.",
                link: "/verification",
              },
              {
                step: "03",
                title: "Resource & Shelter Sync",
                desc: "Dynamic shelter capacity, hospital ER beds, and critical supply shortages update in real time.",
                link: "/shelters",
              },
              {
                step: "04",
                title: "Authorized Dispatch",
                desc: "Government authorities assign rescue missions and track progress from Accepted to Completed.",
                link: "/rescue-teams",
              },
            ].map((w) => (
              <Link key={w.step} to={w.link} className="group">
                <Card className="h-full transition-colors group-hover:border-[#FF7A00]">
                  <CardContent className="p-5">
                    <span className="font-mono-code text-xs font-bold text-[#FF7A00]">
                      STEP {w.step}
                    </span>
                    <h3 className="mt-1.5 font-semibold">{w.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {w.desc}
                    </p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Key Modules Grid & Tech Stack */}
      <section id="stack" className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-bold">Integrated Operations Modules</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { icon: AlertOctagon, name: "Emergency SOS Queue", path: "/sos" },
                { icon: MapPin, name: "Live Leaflet Disaster Map", path: "/map" },
                { icon: Building2, name: "Dynamic Shelter Capacity", path: "/shelters" },
                { icon: Hospital, name: "Hospital ER & Bed Tracker", path: "/hospitals" },
                { icon: BrainCircuit, name: "Gemini AI Intelligence", path: "/ai-intelligence" },
                { icon: Users, name: "Rescue Team Dispatch", path: "/rescue-teams" },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <Link
                    key={m.name}
                    to={m.path}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-sm font-medium hover:border-[#FF7A00] dark:border-slate-800 dark:bg-[#14213D]"
                  >
                    <Icon className="h-4 w-4 text-[#FF7A00]" />
                    <span>{m.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          <div>
            <h2 className="font-display text-2xl font-bold">Enterprise Architecture Stack</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[
                { icon: Layers, title: "Frontend", detail: "React 18, TypeScript, Tailwind CSS, Shadcn UI, Recharts" },
                { icon: MapPin, title: "Geospatial", detail: "Leaflet.js, OpenStreetMap, Marker Clustering" },
                { icon: Database, title: "Backend & Data", detail: "Node.js, Express, PostgreSQL / Supabase + SQLite Demo" },
                { icon: BrainCircuit, title: "AI & Security", detail: "Server-side Gemini API, RBAC, Rate Limiting, RLS" },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <Card key={s.title}>
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <Icon className="h-4 w-4 text-[#FF7A00]" />
                        {s.title}
                      </div>
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{s.detail}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800 bg-[#0B1220] px-4 py-10 text-slate-300 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <div className="flex items-center gap-2">
              <Radio className="h-5 w-5 text-[#FF7A00]" />
              <span className="font-display text-base font-bold text-white">ResQNova 2.0</span>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              ResQNova 2.0 – AI-Powered Disaster Intelligence and Ground Reality Verification Platform.
            </p>
            <p className="mt-1 text-xs font-medium text-[#FF7A00]">
              Verify Reality. Respond Intelligently. Save Lives.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            <Link to="/about" className="hover:text-white">
              About Project
            </Link>
            <Link to="/login" className="hover:text-white">
              Role Login
            </Link>
            <Link to="/register" className="hover:text-white">
              Register
            </Link>
            <Link to="/analytics" className="hover:text-white">
              Analytics & Exports
            </Link>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <Lock className="h-3 w-3" /> RBAC & RLS Ready
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
