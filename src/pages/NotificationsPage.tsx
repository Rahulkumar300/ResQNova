import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CheckCheck } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
import { Button, Card, CardContent, Badge } from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type { AppNotification } from "../../shared/types";

export const NotificationsPage: React.FC = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<AppNotification[]>([]);

  const load = async () => {
    const res = await apiFetch<{ notifications: AppNotification[] }>("/api/notifications");
    setItems(res.notifications);
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    if (!user) return;
    await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
    await load();
  };

  const markAllRead = async () => {
    if (!user) return;
    await apiFetch("/api/notifications/read-all", { method: "POST" });
    toast({ type: "success", title: "All notifications marked as read" });
    await load();
  };

  return (
    <AppLayout>
      <div className="mx-auto max-w-4xl space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <Bell className="h-6 w-6 text-[#FF7A00]" />
              Operational Notifications
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Real-time SOS alerts, verification changes, shelter updates, and shortage warnings.
            </p>
          </div>
          {user && (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
          )}
        </div>

        <div className="space-y-3">
          {items.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-sm text-slate-500">
                No notifications available.
              </CardContent>
            </Card>
          ) : (
            items.map((n) => (
              <Card
                key={n.id}
                className={n.is_read ? "opacity-75" : "border-l-4 border-l-[#FF7A00]"}
              >
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge tone={n.type === "emergency_sos" ? "danger" : "accent"}>
                        {n.type.replace(/_/g, " ")}
                      </Badge>
                      <span className="text-xs text-slate-400">
                        {formatRelativeTime(n.created_at)}
                      </span>
                    </div>
                    <p className="font-semibold text-sm">{n.title}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {n.link && (
                      <Link to={n.link}>
                        <Button size="sm" variant="outline">
                          Inspect
                        </Button>
                      </Link>
                    )}
                    {!n.is_read && user && (
                      <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>
                        Mark read
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppLayout>
  );
};
