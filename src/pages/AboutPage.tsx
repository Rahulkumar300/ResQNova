import React from "react";
import { Radio, ShieldCheck, BrainCircuit, Lock, Layers } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export const AboutPage: React.FC = () => {
  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <Card className="border-t-4 border-t-[#FF7A00]">
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0B1220] text-[#FF7A00]">
                <Radio className="h-6 w-6" />
              </div>
              <div>
                <h1 className="font-display text-2xl font-bold">ResQNova 2.0</h1>
                <p className="text-sm font-medium text-[#FF7A00]">
                  Verify Reality. Respond Intelligently. Save Lives.
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              ResQNova 2.0 is an AI-Powered Disaster Intelligence and Ground Reality Verification
              Platform engineered to solve one of the hardest failures during natural disasters:
              acting on unverified, duplicate, conflicting, or outdated information.
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
                Ground Reality Verification Engine
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                Every incident is continuously scored across Source Reliability, Timestamp
                Freshness, Location Consistency (with explicit GPS non-proof safeguards), Evidence
                Completeness, and 5 km Cross-Report Conflict/Duplicate Comparison.
              </p>
              <p>
                Automated checks never mark reports as Verified—final authorization always rests
                with human officers, preserving an immutable verification history.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BrainCircuit className="h-5 w-5 text-sky-500" />
                Responsible AI Integration
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-2">
              <p>
                Gemini API runs strictly on the Node.js/Express backend to classify hazards,
                summarize situations, highlight conflicts, and estimate resource demand without
                exposing API keys or making autonomous life-critical decisions.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-5 w-5 text-[#FF7A00]" />
                Role-Based Security & RLS
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Supports 6 distinct operational roles (Citizen, Rescue Team, Hospital Admin, Shelter
              Manager, Government Authority, Super Admin) enforced across UI routes, Express API
              middleware, and PostgreSQL Row Level Security policies.
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-5 w-5 text-[#FF7A00]" />
                Technology Stack
              </CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              React 18, TypeScript, Tailwind CSS, Shadcn/Radix UI, Leaflet.js + OpenStreetMap,
              Recharts, jsPDF, Express.js, Supabase/PostgreSQL (17-table schema), and Gemini API.
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};
