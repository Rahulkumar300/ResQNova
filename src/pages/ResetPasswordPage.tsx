import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Radio, CheckCircle2 } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/contexts/ToastContext";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

export const ResetPasswordPage: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>("/api/auth/reset-password", {
        method: "POST",
        body: JSON.stringify({ email, token, newPassword }),
      });
      toast({ type: "success", title: "Password Reset", description: res.message });
      navigate("/login");
    } catch (err) {
      toast({
        type: "error",
        title: "Reset failed",
        description: err instanceof Error ? err.message : "Invalid code",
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
          <CardTitle>Reset Password</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              type="email"
              required
              placeholder="Registered email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Input
              required
              placeholder="Reset code (e.g., A1B2C3D4)"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
            <Input
              type="password"
              required
              minLength={6}
              placeholder="New password (6+ chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" variant="accent" className="w-full" disabled={loading}>
              <CheckCircle2 className="h-4 w-4" /> Update Password
            </Button>
          </form>
          <p className="mt-4 text-center text-xs text-slate-500">
            <Link to="/login" className="text-[#FF7A00] hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};
