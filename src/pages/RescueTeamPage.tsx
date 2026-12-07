import React, { useEffect, useState } from "react";
import { Users, Plus, Send, CheckCircle2 } from "lucide-react";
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
  Select,
  Badge,
} from "@/components/ui/primitives";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/contexts/ToastContext";
import { apiFetch } from "@/lib/api";
import { formatRelativeTime } from "@/lib/utils";
import type { RescueTeam, RescueMission, MissionStatus, RiskLevel } from "../../shared/types";

const MISSION_STATUSES: MissionStatus[] = [
  "Pending",
  "Assigned",
  "Accepted",
  "In Progress",
  "Completed",
  "Cancelled",
];

export const RescueTeamPage: React.FC = () => {
  const { hasRole } = useAuth();
  const { toast } = useToast();
  const [teams, setTeams] = useState<RescueTeam[]>([]);
  const [missions, setMissions] = useState<RescueMission[]>([]);
  const [showTeamForm, setShowTeamForm] = useState(false);

  const [newTeam, setNewTeam] = useState({
    team_name: "",
    specialization: "",
    personnel_count: "12",
    available_personnel: "12",
    base_location: "",
    latitude: "19.06",
    longitude: "72.87",
    contact_info: "",
  });

  const [newMission, setNewMission] = useState({
    title: "",
    team_id: "",
    location_name: "",
    latitude: "19.06",
    longitude: "72.87",
    priority: "High" as RiskLevel,
    notes: "",
  });

  const canRegisterTeam = hasRole("rescue_team", "government_authority", "super_admin");
  const canAssignMission = hasRole("government_authority", "super_admin");
  const canUpdateMission = hasRole("rescue_team", "government_authority", "super_admin");

  const loadData = async () => {
    const [tRes, mRes] = await Promise.all([
      apiFetch<{ teams: RescueTeam[] }>("/api/rescue-teams"),
      apiFetch<{ missions: RescueMission[] }>("/api/missions"),
    ]);
    setTeams(tRes.teams);
    setMissions(mRes.missions);
    if (!newMission.team_id && tRes.teams[0]) {
      setNewMission((prev) => ({ ...prev, team_id: tRes.teams[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/rescue-teams", {
        method: "POST",
        body: JSON.stringify(newTeam),
      });
      toast({ type: "success", title: "Rescue Team Registered" });
      setShowTeamForm(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Registration Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const handleAssignMission = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/missions", {
        method: "POST",
        body: JSON.stringify(newMission),
      });
      toast({ type: "success", title: "Official Rescue Mission Assigned" });
      setNewMission({ ...newMission, title: "", location_name: "", notes: "" });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Assignment Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const updateMissionStatus = async (id: string, status: MissionStatus) => {
    try {
      await apiFetch(`/api/missions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      });
      toast({ type: "success", title: `Mission Status: ${status}` });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const updateTeamAvailability = async (id: string, availability: RescueTeam["availability"]) => {
    try {
      await apiFetch(`/api/rescue-teams/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ availability }),
      });
      toast({ type: "success", title: `Team Status: ${availability}` });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Update Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <Users className="h-6 w-6 text-[#FF7A00]" />
              Rescue Team & Mission Dispatch
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Unit readiness, personnel tracking, and authorized mission assignment lifecycle.
            </p>
          </div>
          {canRegisterTeam && (
            <Button variant="accent" size="sm" onClick={() => setShowTeamForm(!showTeamForm)}>
              <Plus className="h-4 w-4" /> Register Team
            </Button>
          )}
        </div>

        {showTeamForm && canRegisterTeam && (
          <Card>
            <CardHeader>
              <CardTitle>Register Rescue Unit</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreateTeam} className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  placeholder="Team Name"
                  value={newTeam.team_name}
                  onChange={(e) => setNewTeam({ ...newTeam, team_name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Specialization (e.g., Flood Rescue)"
                  value={newTeam.specialization}
                  onChange={(e) => setNewTeam({ ...newTeam, specialization: e.target.value })}
                />
                <Input
                  required
                  placeholder="Base Location"
                  value={newTeam.base_location}
                  onChange={(e) => setNewTeam({ ...newTeam, base_location: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Total Personnel"
                  value={newTeam.personnel_count}
                  onChange={(e) => setNewTeam({ ...newTeam, personnel_count: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Available Personnel"
                  value={newTeam.available_personnel}
                  onChange={(e) => setNewTeam({ ...newTeam, available_personnel: e.target.value })}
                />
                <Input
                  required
                  placeholder="Contact Info"
                  value={newTeam.contact_info}
                  onChange={(e) => setNewTeam({ ...newTeam, contact_info: e.target.value })}
                />
                <Button type="submit" variant="accent" className="sm:col-span-3">
                  Register Unit
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Rescue Teams Grid */}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((t) => (
            <Card key={t.id}>
              <CardContent className="p-5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-sm">{t.team_name}</h3>
                    <p className="text-xs text-slate-500">{t.specialization}</p>
                  </div>
                  <Badge
                    tone={
                      t.availability === "Available"
                        ? "success"
                        : t.availability === "Deployed"
                        ? "accent"
                        : "warning"
                    }
                  >
                    {t.availability}
                  </Badge>
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p>Base: {t.base_location}</p>
                  <p>
                    Personnel: <strong>{t.available_personnel}</strong> / {t.personnel_count}
                  </p>
                  <p>Contact: {t.contact_info}</p>
                </div>
                {canUpdateMission && (
                  <div className="pt-2">
                    <Select
                      className="h-8 text-xs"
                      value={t.availability}
                      onChange={(e) =>
                        updateTeamAvailability(t.id, e.target.value as RescueTeam["availability"])
                      }
                    >
                      <option value="Available">Available</option>
                      <option value="Deployed">Deployed</option>
                      <option value="Standby">Standby</option>
                      <option value="Offline">Offline</option>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Assign Official Mission (Admin / Gov Authority only) */}
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Assign Official Rescue Mission</CardTitle>
            </CardHeader>
            <CardContent>
              {canAssignMission ? (
                <form onSubmit={handleAssignMission} className="space-y-3">
                  <Input
                    required
                    placeholder="Mission Title"
                    value={newMission.title}
                    onChange={(e) => setNewMission({ ...newMission, title: e.target.value })}
                  />
                  <Select
                    required
                    value={newMission.team_id}
                    onChange={(e) => setNewMission({ ...newMission, team_id: e.target.value })}
                  >
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.team_name} ({t.availability})
                      </option>
                    ))}
                  </Select>
                  <Input
                    required
                    placeholder="Target Location"
                    value={newMission.location_name}
                    onChange={(e) =>
                      setNewMission({ ...newMission, location_name: e.target.value })
                    }
                  />
                  <Select
                    value={newMission.priority}
                    onChange={(e) =>
                      setNewMission({ ...newMission, priority: e.target.value as RiskLevel })
                    }
                  >
                    <option value="Low">Low Priority</option>
                    <option value="Moderate">Moderate Priority</option>
                    <option value="High">High Priority</option>
                    <option value="Critical">Critical Priority</option>
                  </Select>
                  <Input
                    placeholder="Operational notes / equipment instructions"
                    value={newMission.notes}
                    onChange={(e) => setNewMission({ ...newMission, notes: e.target.value })}
                  />
                  <Button type="submit" variant="accent" className="w-full">
                    <Send className="h-4 w-4" /> Dispatch Official Mission
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-slate-500">
                  Only authorized administrators (Government Authority or Super Admin) can assign
                  official rescue missions.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Mission List & History */}
          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Assigned Missions & History ({missions.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {missions.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-200 p-4 dark:border-slate-700"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-xs font-bold text-[#FF7A00]">
                        {m.mission_code}
                      </span>
                      <RiskBadge level={m.priority} />
                    </div>
                    <Badge tone={m.status === "Completed" ? "success" : "info"}>{m.status}</Badge>
                  </div>
                  <p className="mt-1 font-semibold text-sm">{m.title}</p>
                  <p className="text-xs text-slate-500">
                    Unit: {m.team_name} • {m.location_name} • {formatRelativeTime(m.updated_at)}
                  </p>
                  {m.notes && <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{m.notes}</p>}

                  {canUpdateMission && (
                    <div className="mt-3 flex items-center gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-400" />
                      <Select
                        className="h-8 w-44 text-xs"
                        value={m.status}
                        onChange={(e) =>
                          updateMissionStatus(m.id, e.target.value as MissionStatus)
                        }
                      >
                        {MISSION_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </Select>
                    </div>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};
