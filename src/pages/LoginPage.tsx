import React, { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Radio, Lock, Mail, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { ROLE_LABELS, type UserRole } from "../../shared/types";

const DEMO_ACCOUNTS: Array<{ email: string; role: UserRole; desc: string }> = [
  { email: "citizen@resqnova.demo", role: "citizen", desc: "SOS, Incident Report, Shelters" },
  { email: "rescue@resqnova.demo", role: "rescue_team", desc: "Missions & SOS Response" },
  { email: "hospital@resqnova.demo", role: "hospital_admin", desc: "ER Status & Bed Counts" },
  { email: "shelter@resqnova.demo", role: "shelter_manager", desc: "Shelter Capacity & Supplies" },
  { email: "authority@resqnova.demo", role: "government_authority", desc: "Verify Reports & Dispatch" },
  { email: "admin@resqnova.demo", role: "super_admin", desc: "Full Command & Users" },
];

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || "/citizen";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const user = await login(email, password);
      toast({
        type: "success",
        title: `Signed in as ${user.full_name}`,
        description: `Role: ${ROLE_LABELS[user.role]}`,
      });
      if (user.role === "government_authority" || user.role === "super_admin") {
        navigate(from === "/citizen" ? "/admin" : from);
      } else {
        navigate(from);
      }
    } catch (err) {
      toast({
        type: "error",
        title: "Sign in failed",
        description: err instanceof Error ? err.message : "Invalid credentials",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setPassword("ResQNova@2026");
    setSubmitting(true);
    try {
      const user = await login(demoEmail, "ResQNova@2026");
      toast({
        type: "success",
        title: "Demo Role Activated",
        description: `${user.full_name} (${ROLE_LABELS[user.role]})`,
      });
      if (user.role === "government_authority" || user.role === "super_admin") {
        navigate("/admin");
      } else if (user.role === "rescue_team") {
        navigate("/rescue-teams");
      } else if (user.role === "hospital_admin") {
        navigate("/hospitals");
      } else if (user.role === "shelter_manager") {
        navigate("/shelters");
      } else {
        navigate("/citizen");
      }
    } catch (err) {
      toast({
        type: "error",
        title: "Quick login failed",
        description: err instanceof Error ? err.message : "Unable to authenticate",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 py-10 dark:bg-[#0B1220]">
      <Link to="/" className="mb-6 flex items-center gap-2.5">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#FF7A00] text-[#0B1220]">
          <Radio className="h-5 w-5" />
        </div>
        <div>
          <span className="font-display text-xl font-bold">ResQNova 2.0</span>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Disaster Intelligence & Verification
          </p>
        </div>
      </Link>

      <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-xl">Sign In to ResQNova 2.0</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@organization.gov"
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
                    Password
                  </label>
                  <Link to="/forgot-password" className="text-xs font-medium text-[#FF7A00] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="pl-9"
                  />
                </div>
              </div>

              <Button type="submit" variant="accent" className="w-full" disabled={submitting}>
                {submitting ? "Authenticating..." : "Sign In"} <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500 dark:text-slate-400">
              Need a new account?{" "}
              <Link to="/register" className="font-semibold text-[#FF7A00] hover:underline">
                Register here
              </Link>
            </p>
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="text-base">Role-Based Access Demo Accounts</CardTitle>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any role below to test RBAC permissions (Demo password:{" "}
              <code className="font-mono-code">ResQNova@2026</code>)
            </p>
          </CardHeader>
          <CardContent className="grid gap-2.5 sm:grid-cols-2">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                disabled={submitting}
                onClick={() => quickLogin(acc.email)}
                className="flex flex-col items-start rounded-lg border border-slate-200 p-3 text-left transition-colors hover:border-[#FF7A00] hover:bg-orange-50/40 dark:border-slate-700 dark:hover:bg-[#0B1220] cursor-pointer"
              >
                <span className="text-xs font-bold text-[#0B1220] dark:text-white">
                  {ROLE_LABELS[acc.role]}
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  {acc.desc}
                </span>
                <span className="mt-1.5 font-mono-code text-[10px] text-[#FF7A00]">
                  {acc.email}
                </span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
