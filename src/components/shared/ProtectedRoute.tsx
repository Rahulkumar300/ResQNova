import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { ShieldOff } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, Button } from "@/components/ui/primitives";
import { ROLE_LABELS, type UserRole } from "../../../shared/types";
import { Link } from "react-router-dom";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: UserRole[];
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, allowedRoles }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#FF7A00] border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card>
          <CardContent className="p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#EF4444] dark:bg-red-950/60">
              <ShieldOff className="h-6 w-6" />
            </div>
            <h2 className="text-lg font-bold">Role Access Restricted</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your current role (<strong>{ROLE_LABELS[user.role]}</strong>) does not have permission
              to open this operations module. Required:{" "}
              {allowedRoles.map((r) => ROLE_LABELS[r]).join(", ")}.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link to="/citizen">
                <Button variant="outline" size="sm">
                  Go to Dashboard
                </Button>
              </Link>
              <Link to="/login">
                <Button variant="accent" size="sm">
                  Switch Demo Account
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};
