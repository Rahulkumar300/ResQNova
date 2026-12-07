import React from "react";
import { Info } from "lucide-react";

export const DemoBanner: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
        DEMO DATA
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
      <div className="flex items-center gap-2">
        <Info className="h-4 w-4 shrink-0 text-[#FF7A00]" />
        <span>
          <strong className="font-semibold">DEMO DATA ENVIRONMENT:</strong> Seeded incidents,
          shelters, hospitals, rescue teams, and verification records labeled{" "}
          <span className="font-mono-code font-semibold">[DEMO]</span> are simulated for
          demonstration only and do not represent live real-world emergencies.
        </span>
      </div>
    </div>
  );
};
