import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  AlertOctagon,
  FileWarning,
  MapPin,
  Building2,
  Hospital,
  Users,
  BrainCircuit,
  Package,
  LayoutDashboard,
  BarChart3,
  Bell,
  UserCircle,
  Info,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  Home,
  Radio,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, type UserRole } from "../../../shared/types";
import { Button } from "@/components/ui/primitives";

interface NavItem {
  to: string;
  label: string;
  icon: React.FC<{ className?: string }>;
  roles?: UserRole[];
  badge?: string;
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: "Citizen & Response",
    items: [
      { to: "/citizen", label: "Citizen Dashboard", icon: Home },
      { to: "/sos", label: "Emergency SOS", icon: AlertOctagon, badge: "SOS" },
      { to: "/report-incident", label: "Report Incident", icon: FileWarning },
      { to: "/map", label: "Live Disaster Map", icon: MapPin },
    ],
  },
  {
    title: "Ground Reality & AI",
    items: [
      { to: "/verification", label: "Ground Verification", icon: ShieldCheck },
      { to: "/ai-intelligence", label: "AI Intelligence Center", icon: BrainCircuit },
    ],
  },
  {
    title: "Relief Infrastructure",
    items: [
      { to: "/shelters", label: "Shelter Management", icon: Building2 },
      { to: "/hospitals", label: "Hospital Management", icon: Hospital },
      { to: "/rescue-teams", label: "Rescue Teams", icon: Users },
      { to: "/resources", label: "Resource Logistics", icon: Package },
    ],
  },
  {
    title: "Command & Governance",
    items: [
      {
        to: "/admin",
        label: "Admin Command",
        icon: LayoutDashboard,
        roles: ["government_authority", "super_admin"],
      },
      { to: "/analytics", label: "Reports & Analytics", icon: BarChart3 },
      { to: "/notifications", label: "Notifications", icon: Bell },
      { to: "/profile", label: "User Profile", icon: UserCircle },
      { to: "/about", label: "About ResQNova", icon: Info },
    ],
  },
];

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let active = true;
    const loadNotifs = async () => {
      try {
        const res = await apiFetch<{ notifications: Array<{ is_read: boolean }> }>(
          "/api/notifications"
        );
        if (active) {
          setUnreadCount(res.notifications.filter((n) => !n.is_read).length);
        }
      } catch {
        // ignore
      }
    };
    loadNotifs();
    const es = new EventSource("/api/stream");
    es.addEventListener("incident_created", loadNotifs);
    es.addEventListener("sos_created", loadNotifs);
    es.addEventListener("verification_updated", loadNotifs);
    return () => {
      active = false;
      es.close();
    };
  }, [user]);

  return (
    <div className="min-h-screen bg-[#F4F6FA] text-[#0B1220] dark:bg-[#0B1220] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-[#0B1220] text-slate-100 lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF7A00] text-[#0B1220]">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <span className="font-display text-base font-bold tracking-tight text-white">
                ResQNova 2.0
              </span>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Ground Reality OS
              </p>
            </div>
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) => !item.roles || (user && item.roles.includes(user.role))
            );
            if (visibleItems.length === 0) return null;
            return (
              <div key={group.title}>
                <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        className={({ isActive }) =>
                          cn(
                            "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                            isActive
                              ? "bg-[#14213D] text-white border-l-2 border-[#FF7A00]"
                              : "text-slate-300 hover:bg-[#14213D]/60 hover:text-white"
                          )
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          {item.label}
                        </span>
                        {item.badge === "SOS" && (
                          <span className="rounded bg-[#EF4444] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            SOS
                          </span>
                        )}
                        {item.to === "/notifications" && unreadCount > 0 && (
                          <span className="rounded-full bg-[#FF7A00] px-1.5 py-0.5 text-[10px] font-bold text-[#0B1220]">
                            {unreadCount}
                          </span>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-800 p-3">
          {user ? (
            <div className="rounded-lg bg-[#14213D] p-3">
              <p className="truncate text-xs font-semibold text-white">{user.full_name}</p>
              <p className="text-[11px] text-[#FF7A00]">{ROLE_LABELS[user.role]}</p>
              <div className="mt-2.5 flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 flex-1 border-slate-700 bg-transparent text-xs text-slate-200 hover:bg-slate-800"
                  onClick={() => {
                    logout();
                    navigate("/login");
                  }}
                >
                  <LogOut className="h-3.5 w-3.5" /> Logout
                </Button>
              </div>
            </div>
          ) : (
            <Link to="/login">
              <Button variant="accent" size="sm" className="w-full">
                Sign In / Demo Roles
              </Button>
            </Link>
          )}
        </div>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs dark:border-slate-800 dark:bg-[#0B1220]/95 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link to="/" className="flex items-center gap-2 lg:hidden">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#FF7A00] text-[#0B1220]">
                <Radio className="h-4 w-4" />
              </div>
              <span className="font-display text-sm font-bold">ResQNova 2.0</span>
            </Link>
            <div className="hidden items-center gap-2 text-xs text-slate-500 dark:text-slate-400 sm:flex">
              <span className="inline-block h-2 w-2 rounded-full bg-[#22C55E]" />
              <span>Ground Reality Engine Active</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link to="/sos">
              <Button variant="danger" size="sm" className="font-semibold">
                <AlertOctagon className="h-4 w-4" />
                <span className="hidden sm:inline">Emergency SOS</span>
                <span className="sm:hidden">SOS</span>
              </Button>
            </Link>
            <Link
              to="/notifications"
              className="relative rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#FF7A00] text-[10px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Toggle dark mode"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative flex w-72 max-w-[85vw] flex-col bg-[#0B1220] text-slate-100">
              <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
                <span className="font-display font-bold text-white">ResQNova 2.0</span>
                <button
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
                {NAV_GROUPS.map((group) => {
                  const visibleItems = group.items.filter(
                    (item) => !item.roles || (user && item.roles.includes(user.role))
                  );
                  if (visibleItems.length === 0) return null;
                  return (
                    <div key={group.title}>
                      <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        {group.title}
                      </p>
                      <div className="space-y-0.5">
                        {visibleItems.map((item) => {
                          const Icon = item.icon;
                          return (
                            <NavLink
                              key={item.to}
                              to={item.to}
                              onClick={() => setMobileMenuOpen(false)}
                              className={({ isActive }) =>
                                cn(
                                  "flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium",
                                  isActive
                                    ? "bg-[#14213D] text-white border-l-2 border-[#FF7A00]"
                                    : "text-slate-300 hover:bg-[#14213D]/60"
                                )
                              }
                            >
                              <Icon className="h-4 w-4" />
                              {item.label}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-slate-800 p-3">
                {user ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full border-slate-700 bg-transparent text-slate-200"
                    onClick={() => {
                      logout();
                      setMobileMenuOpen(false);
                      navigate("/login");
                    }}
                  >
                    <LogOut className="h-4 w-4" /> Logout ({ROLE_LABELS[user.role]})
                  </Button>
                ) : (
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)}>
                    <Button variant="accent" size="sm" className="w-full">
                      Sign In
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main View */}
        <main className="flex-1 p-4 pb-24 lg:p-6 lg:pb-8">{children}</main>

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-[#0B1220] dark:text-slate-400">
          ResQNova 2.0 – AI-Powered Disaster Intelligence and Ground Reality Verification Platform. |{" "}
          <span className="font-medium text-[#FF7A00]">
            Verify Reality. Respond Intelligently. Save Lives.
          </span>
        </footer>
      </div>

      {/* Mobile Bottom Quick Bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white py-2 dark:border-slate-800 dark:bg-[#0B1220] lg:hidden">
        <Link to="/citizen" className="flex flex-col items-center gap-0.5 text-[11px] text-slate-600 dark:text-slate-300">
          <Home className="h-4 w-4" /> Home
        </Link>
        <Link to="/map" className="flex flex-col items-center gap-0.5 text-[11px] text-slate-600 dark:text-slate-300">
          <MapPin className="h-4 w-4" /> Map
        </Link>
        <Link
          to="/sos"
          className="flex -mt-5 h-12 w-12 flex-col items-center justify-center rounded-full bg-[#EF4444] text-[10px] font-bold text-white shadow-lg"
        >
          <AlertOctagon className="h-5 w-5" />
        </Link>
        <Link to="/verification" className="flex flex-col items-center gap-0.5 text-[11px] text-slate-600 dark:text-slate-300">
          <ShieldCheck className="h-4 w-4" /> Verify
        </Link>
        <Link to="/shelters" className="flex flex-col items-center gap-0.5 text-[11px] text-slate-600 dark:text-slate-300">
          <Building2 className="h-4 w-4" /> Shelters
        </Link>
      </nav>
    </div>
  );
};
