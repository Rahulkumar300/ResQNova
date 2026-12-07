import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Radio, KeyRound } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

export const ForgotPasswordPage: React.FC = () => {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [demoToken, setDemoToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoResetToken: string | null }>(
        "/api/auth/forgot-password",
        {
          method: "POST",
          body: JSON.stringify({ email }),
        }
      );
      setDemoToken(res.demoResetToken);
      toast({ type: "info", title: "Reset Request Processed", description: res.message });
    } catch (err) {
      toast({
        type: "error",
        title: "Error",
        description: err instanceof Error ? err.message : "Failed",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F4F6FA] px-4 dark:bg-[#0B1220]">
      <Link to="/" className="mb-6 flex items-center gap-2">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF7A00] text-[#0B1220]">
          <Radio className="h-5 w-5" />
        </div>
        <span className="font-display text-xl font-bold">ResQNova 2.0</span>
      </Link>
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>Forgot Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              type="email"
              required
              placeholder="Enter registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button type="submit" variant="accent" className="w-full" disabled={loading}>
              <KeyRound className="h-4 w-4" /> Generate Reset Code
            </Button>
          </form>
          {demoToken && (
            <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
              Demo Reset Code: <strong className="font-mono-code">{demoToken}</strong>. Proceed to{" "}
              <Link to="/reset-password" className="font-semibold underline">
                Reset Password
              </Link>
              .
            </div>
          )}
          <div className="mt-4 flex justify-between text-xs text-slate-500">
            <Link to="/login" className="hover:text-[#FF7A00]">
              Back to Sign In
            </Link>
            <Link to="/reset-password" className="hover:text-[#FF7A00]">
              Have a code? Reset Password
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
