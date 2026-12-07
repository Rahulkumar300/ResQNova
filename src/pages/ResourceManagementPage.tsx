import React, { useEffect, useState } from "react";
import { Package, Search, AlertTriangle, Plus, Send } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { DemoBanner } from "@/components/shared/DemoBanner";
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
import type { ResourceItem, ResourceRequest, RiskLevel } from "../../shared/types";

const RESOURCE_CATEGORIES = [
  "Food",
  "Drinking Water",
  "Medicines",
  "Blankets",
  "Rescue Equipment",
  "Emergency Vehicles",
  "Medical Supplies",
] as const;

export const ResourceManagementPage: React.FC = () => {
  const { user, hasRole } = useAuth();
  const { toast } = useToast();

  const [resources, setResources] = useState<ResourceItem[]>([]);
  const [requests, setRequests] = useState<ResourceRequest[]>([]);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("ALL");
  const [showAdd, setShowAdd] = useState(false);

  const [newRes, setNewRes] = useState({
    name: "",
    category: "Food" as ResourceItem["category"],
    unit: "packs",
    available_quantity: "100",
    required_quantity: "200",
    low_stock_threshold: "50",
    location_name: "",
  });

  const [reqForm, setReqForm] = useState({
    resource_id: "",
    requested_quantity: "50",
    destination: "",
    priority: "High" as RiskLevel,
    notes: "",
  });

  const canEditStock = hasRole(
    "government_authority",
    "super_admin",
    "shelter_manager",
    "hospital_admin"
  );
  const canApproveReq = hasRole("government_authority", "super_admin");

  const loadData = async () => {
    const [res1, res2] = await Promise.all([
      apiFetch<{ resources: ResourceItem[] }>("/api/resources"),
      apiFetch<{ requests: ResourceRequest[] }>("/api/resource-requests"),
    ]);
    setResources(res1.resources);
    setRequests(res2.requests);
    if (!reqForm.resource_id && res1.resources[0]) {
      setReqForm((prev) => ({ ...prev, resource_id: res1.resources[0].id }));
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddResource = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/resources", { method: "POST", body: JSON.stringify(newRes) });
      toast({ type: "success", title: "Resource Inventory Added" });
      setShowAdd(false);
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const handleAdjustQuantity = async (item: ResourceItem, delta: number) => {
    const nextQty = Math.max(0, item.available_quantity + delta);
    try {
      await apiFetch(`/api/resources/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ available_quantity: nextQty }),
      });
      toast({ type: "success", title: `${item.name} updated to ${nextQty} ${item.unit}` });
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Update Denied",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch("/api/resource-requests", {
        method: "POST",
        body: JSON.stringify(reqForm),
      });
      toast({ type: "success", title: "Resource Request Submitted" });
      setReqForm((prev) => ({ ...prev, destination: "", notes: "" }));
      await loadData();
    } catch (err) {
      toast({
        type: "error",
        title: "Request Failed",
        description: err instanceof Error ? err.message : "Error",
      });
    }
  };

  const updateRequestStatus = async (id: string, status: string) => {
    await apiFetch(`/api/resource-requests/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    toast({ type: "success", title: `Request marked ${status}` });
    await loadData();
  };

  const filtered = resources.filter((r) => {
    const q = search.toLowerCase();
    return (
      (!q || r.name.toLowerCase().includes(q) || r.location_name.toLowerCase().includes(q)) &&
      (catFilter === "ALL" || r.category === catFilter)
    );
  });

  const lowStockCount = resources.filter(
    (r) => r.allocation_status === "Low Stock" || r.allocation_status === "Critical Shortage"
  ).length;

  return (
    <AppLayout>
      <div className="space-y-6">
        <DemoBanner />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold flex items-center gap-2">
              <Package className="h-6 w-6 text-[#FF7A00]" />
              Smart Resource & Logistics Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Track relief stocks, low-stock alerts, allocation requests, and distribution history.
            </p>
          </div>
          {canEditStock && (
            <Button variant="accent" size="sm" onClick={() => setShowAdd(!showAdd)}>
              <Plus className="h-4 w-4" /> Add Resource Line
            </Button>
          )}
        </div>

        {lowStockCount > 0 && (
          <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>
              <strong>Low Stock Alert:</strong> {lowStockCount} essential supply item(s) are in Low
              Stock or Critical Shortage status and require immediate replenishment.
            </span>
          </div>
        )}

        {showAdd && canEditStock && (
          <Card>
            <CardHeader>
              <CardTitle>Add Relief Inventory Item</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddResource} className="grid gap-3 sm:grid-cols-3">
                <Input
                  required
                  placeholder="Resource Name"
                  value={newRes.name}
                  onChange={(e) => setNewRes({ ...newRes, name: e.target.value })}
                />
                <Select
                  value={newRes.category}
                  onChange={(e) =>
                    setNewRes({ ...newRes, category: e.target.value as ResourceItem["category"] })
                  }
                >
                  {RESOURCE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <Input
                  required
                  placeholder="Warehouse / Depot Location"
                  value={newRes.location_name}
                  onChange={(e) => setNewRes({ ...newRes, location_name: e.target.value })}
                />
                <Input
                  required
                  placeholder="Unit (packs, kits, liters)"
                  value={newRes.unit}
                  onChange={(e) => setNewRes({ ...newRes, unit: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Available Qty"
                  value={newRes.available_quantity}
                  onChange={(e) => setNewRes({ ...newRes, available_quantity: e.target.value })}
                />
                <Input
                  required
                  type="number"
                  placeholder="Required Qty"
                  value={newRes.required_quantity}
                  onChange={(e) => setNewRes({ ...newRes, required_quantity: e.target.value })}
                />
                <Button type="submit" variant="accent" className="sm:col-span-3">
                  Save Resource
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search inventory..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select className="w-52" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="ALL">All 7 Categories</option>
            {RESOURCE_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Resource Inventory ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-700">
                  <th className="py-2.5 pr-4">Item</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4">Available / Required</th>
                  <th className="py-2.5 pr-4">Location</th>
                  <th className="py-2.5 pr-4">Status</th>
                  {canEditStock && <th className="py-2.5 text-right">Adjust</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.map((r) => (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-medium">{r.name}</td>
                    <td className="py-3 pr-4 text-xs">{r.category}</td>
                    <td className="py-3 pr-4 font-mono-code text-xs">
                      <strong>{r.available_quantity}</strong> / {r.required_quantity} {r.unit}
                    </td>
                    <td className="py-3 pr-4 text-xs text-slate-500">{r.location_name}</td>
                    <td className="py-3 pr-4">
                      <Badge
                        tone={
                          r.allocation_status === "Adequate"
                            ? "success"
                            : r.allocation_status === "Low Stock"
                            ? "warning"
                            : r.allocation_status === "Dispatched"
                            ? "info"
                            : "danger"
                        }
                      >
                        {r.allocation_status}
                      </Badge>
                    </td>
                    {canEditStock && (
                      <td className="py-3 text-right space-x-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAdjustQuantity(r, -25)}
                        >
                          -25
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleAdjustQuantity(r, 50)}
                        >
                          +50
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Resource Requests & Distribution */}
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <CardHeader>
              <CardTitle>Request Supply Allocation</CardTitle>
            </CardHeader>
            <CardContent>
              {user ? (
                <form onSubmit={handleRequestSubmit} className="space-y-3">
                  <Select
                    value={reqForm.resource_id}
                    onChange={(e) => setReqForm({ ...reqForm, resource_id: e.target.value })}
                  >
                    {resources.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.available_quantity} {r.unit} avail)
                      </option>
                    ))}
                  </Select>
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      required
                      type="number"
                      min={1}
                      placeholder="Quantity"
                      value={reqForm.requested_quantity}
                      onChange={(e) =>
                        setReqForm({ ...reqForm, requested_quantity: e.target.value })
                      }
                    />
                    <Select
                      value={reqForm.priority}
                      onChange={(e) =>
                        setReqForm({ ...reqForm, priority: e.target.value as RiskLevel })
                      }
                    >
                      <option value="Moderate">Moderate</option>
                      <option value="High">High</option>
                      <option value="Critical">Critical</option>
                    </Select>
                  </div>
                  <Input
                    required
                    placeholder="Destination shelter / hospital / zone"
                    value={reqForm.destination}
                    onChange={(e) => setReqForm({ ...reqForm, destination: e.target.value })}
                  />
                  <Input
                    placeholder="Dispatch notes"
                    value={reqForm.notes}
                    onChange={(e) => setReqForm({ ...reqForm, notes: e.target.value })}
                  />
                  <Button type="submit" variant="accent" className="w-full">
                    <Send className="h-4 w-4" /> Submit Resource Request
                  </Button>
                </form>
              ) : (
                <p className="text-xs text-slate-500">Sign in to submit resource allocation requests.</p>
              )}
            </CardContent>
          </Card>

          <Card className="lg:col-span-7">
            <CardHeader>
              <CardTitle>Distribution & Request History ({requests.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-700"
                >
                  <div>
                    <p className="font-semibold text-sm">
                      {req.resource_name} — {req.requested_quantity} units
                    </p>
                    <p className="text-slate-500">
                      To: {req.destination} • By: {req.requested_by_name} •{" "}
                      {formatRelativeTime(req.created_at)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      tone={
                        req.status === "Delivered" || req.status === "Approved"
                          ? "success"
                          : req.status === "Rejected"
                          ? "danger"
                          : "accent"
                      }
                    >
                      {req.status}
                    </Badge>
                    {canApproveReq && (
                      <Select
                        className="h-8 w-32 text-xs"
                        value={req.status}
                        onChange={(e) => updateRequestStatus(req.id, e.target.value)}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Approved">Approved</option>
                        <option value="Dispatched">Dispatched</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Rejected">Rejected</option>
                      </Select>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </AppLayout>
  );
};
