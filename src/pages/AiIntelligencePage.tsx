import React, { useEffect, useState } from "react";
import {
  BrainCircuit,
  Sparkles,
  AlertTriangle,
  Clock,
  Layers,
  Package,
  ShieldAlert,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { RiskBadge } from "@/components/shared/StatusBadges";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Badge,
  Skeleton,
} from "@/components/ui/primitives";
import { apiFetch } from "@/lib/api";
import { formatDateTime } from "@/lib/utils";
import type { AIIntelligenceAnalysis } from "../../shared/types";

export const AiIntelligencePage: React.FC = () => {
  const [analysis, setAnalysis] = useState<AIIntelligenceAnalysis | null>(null);
  const [focusArea, setFocusArea] = useState("");
  const [loading, setLoading] = useState(true);

  const runAnalysis = async (area?: string) => {
    setLoading(true);
    try {
      const res = await apiFetch<AIIntelligenceAnalysis>("/api/ai/analyze", {
        method: "POST",
        body: JSON.stringify({ focusArea: area ?? focusArea }),
      });
      setAnalysis(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runAnalysis("");
  }, []);

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <BrainCircuit className="h-6 w-6 text-[#FF7A00]" />
              AI Intelligence Center
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Server-side Gemini API synthesis for incident classification, duplicates, conflicts,
              freshness alerts, and resource demand estimation.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              runAnalysis(focusArea);
            }}
            className="flex items-center gap-2"
          >
            <Input
              placeholder="Focus sector or hazard (e.g., Kurla, Flood)..."
              value={focusArea}
              onChange={(e) => setFocusArea(e.target.value)}
              className="w-64"
            />
            <Button type="submit" variant="accent" disabled={loading}>
              <Sparkles className="h-4 w-4" />
              {loading ? "Analyzing..." : "Run Intelligence"}
            </Button>
          </form>
        </div>

        {/* AI Safeguard Notice */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-4 text-xs text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-sky-600" />
            <span>
              <strong>Decision-Support Boundary:</strong>{" "}
              {analysis?.human_decision_disclaimer ||
                "AI assists decision-making and never independently declares reports true or makes life-critical dispatch decisions."}
            </span>
          </div>
        </div>

        {loading || !analysis ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48" />
            <Skeleton className="h-48" />
          </div>
        ) : (
          <div className="space-y-6">
            {/* Situation Summary */}
            <Card className="border-l-4 border-l-[#FF7A00]">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>AI Situation Summary</CardTitle>
                <div className="flex items-center gap-2">
                  <RiskBadge level={analysis.risk_level} />
                  <Badge tone="neutral">{analysis.model_used}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <p className="text-sm leading-relaxed">{analysis.summary}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800">
                  <span>
                    <strong>Classification Breakdown:</strong> {analysis.incident_classification}
                  </span>
                  <span>Generated: {formatDateTime(analysis.generated_at)}</span>
                </div>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              {/* Conflicting Report Identification */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <AlertTriangle className="h-4 w-4 text-[#EF4444]" />
                    Conflicting Report Identification ({analysis.conflicting_findings.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analysis.conflicting_findings.length === 0 ? (
                    <p className="text-sm text-slate-500">No active ground conflicts detected.</p>
                  ) : (
                    analysis.conflicting_findings.map((cf, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-red-200 bg-red-50/40 p-3 text-xs dark:border-red-900/50 dark:bg-red-950/20"
                      >
                        <p className="font-mono-code font-bold text-[#EF4444]">
                          {cf.incident_codes.join(" vs ")}
                        </p>
                        <p className="mt-1 text-slate-700 dark:text-slate-200">
                          {cf.conflict_summary}
                        </p>
                        <p className="mt-1 font-medium text-[#FF7A00]">
                          Recommended: {cf.recommended_action}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Duplicate Clusters */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Layers className="h-4 w-4 text-sky-500" />
                    Duplicate Report Detection ({analysis.duplicate_clusters.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analysis.duplicate_clusters.length === 0 ? (
                    <p className="text-sm text-slate-500">No duplicate clusters detected.</p>
                  ) : (
                    analysis.duplicate_clusters.map((dc, i) => (
                      <div
                        key={i}
                        className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700"
                      >
                        <p className="font-semibold">{dc.cluster_title}</p>
                        <p className="mt-1 font-mono-code text-[#FF7A00]">
                          Reports: {dc.incident_codes.join(", ")}
                        </p>
                        <p className="mt-1 text-slate-500">{dc.reason}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Information Freshness Analysis */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Clock className="h-4 w-4 text-amber-600" />
                    Information Freshness Alerts ({analysis.freshness_alerts.length})
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analysis.freshness_alerts.length === 0 ? (
                    <p className="text-sm text-slate-500">All reports within freshness threshold.</p>
                  ) : (
                    analysis.freshness_alerts.map((fa) => (
                      <div
                        key={fa.incident_code}
                        className="rounded-lg border border-amber-200 bg-amber-50/40 p-3 text-xs dark:border-amber-900/50 dark:bg-amber-950/20"
                      >
                        <div className="flex justify-between font-semibold">
                          <span className="font-mono-code text-amber-800 dark:text-amber-300">
                            {fa.incident_code}
                          </span>
                          <span>{fa.age_hours}h old</span>
                        </div>
                        <p className="mt-1 font-medium">{fa.title}</p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                          {fa.recommendation}
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              {/* Resource Demand Estimation */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Package className="h-4 w-4 text-[#22C55E]" />
                    Resource Demand Estimation
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {analysis.resource_demand_estimation.map((rd, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700"
                    >
                      <div className="flex justify-between">
                        <span className="font-semibold">{rd.resource}</span>
                        <Badge tone="accent">{rd.estimated_need}</Badge>
                      </div>
                      <p className="mt-1 text-slate-600 dark:text-slate-300">{rd.rationale}</p>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
};
