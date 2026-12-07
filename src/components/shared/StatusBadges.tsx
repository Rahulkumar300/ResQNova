import React from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  AlertTriangle,
  XCircle,
  FileCheck2,
  HelpCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/primitives";
import type { VerificationStatus, RiskLevel, SosStatus } from "../../../shared/types";

export const VerificationBadge: React.FC<{ status?: VerificationStatus }> = ({
  status = "Unverified",
}) => {
  switch (status) {
    case "Verified":
      return (
        <Badge tone="success">
          <ShieldCheck className="h-3 w-3" /> Verified
        </Badge>
      );
    case "Conflicting Reports":
      return (
        <Badge tone="danger">
          <AlertTriangle className="h-3 w-3" /> Conflicting Reports
        </Badge>
      );
    case "Outdated":
      return (
        <Badge tone="warning">
          <Clock className="h-3 w-3" /> Outdated
        </Badge>
      );
    case "Evidence Available":
      return (
        <Badge tone="info">
          <FileCheck2 className="h-3 w-3" /> Evidence Available
        </Badge>
      );
    case "Under Review":
      return (
        <Badge tone="accent">
          <ShieldAlert className="h-3 w-3" /> Under Review
        </Badge>
      );
    case "Rejected":
      return (
        <Badge tone="neutral">
          <XCircle className="h-3 w-3" /> Rejected
        </Badge>
      );
    default:
      return (
        <Badge tone="neutral">
          <HelpCircle className="h-3 w-3" /> Unverified
        </Badge>
      );
  }
};

export const RiskBadge: React.FC<{ level: RiskLevel }> = ({ level }) => {
  const tone =
    level === "Critical"
      ? "danger"
      : level === "High"
      ? "accent"
      : level === "Moderate"
      ? "warning"
      : "success";
  return <Badge tone={tone}>{level} Risk</Badge>;
};

export const SosStatusBadge: React.FC<{ status: SosStatus }> = ({ status }) => {
  const tone =
    status === "Resolved"
      ? "success"
      : status === "In Progress" || status === "Assigned"
      ? "info"
      : status === "Under Review"
      ? "accent"
      : "danger";
  return <Badge tone={tone}>{status}</Badge>;
};
