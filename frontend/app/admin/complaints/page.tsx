"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { ChevronDown, Loader2, MessageSquare, RefreshCw, Reply } from "lucide-react";
import { RoleBadge } from "@/components/data/RoleBadge";
import { StatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { CardSkeleton } from "@/components/feedback/Skeletons";
import { AppShell } from "@/components/layout/AppShell";
import { RouteGate } from "@/components/layout/RouteGate";
import type { GateSession } from "@/components/layout/RouteGate";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { formatDate, formatStatus } from "@/lib/format";
import { STATUS_OPTIONS } from "@/lib/types";
import type { Complaint, OrgOption } from "@/lib/types";
import { cn } from "@/lib/utils";
import { API_BASE, RATE_LIMIT_MESSAGE, authFetch } from "@/lib/api";


const STATUS_TONE: Record<string, string> = {
  open: "text-status-open-fg",
  in_progress: "text-status-progress-fg",
  resolved: "text-status-resolved-fg",
  closed: "text-status-closed-fg",
};

function AdminComplaintsContent({ session }: { session: GateSession }) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [orgs, setOrgs] = useState<OrgOption[]>([]);

  // Filters
  const [filterOrg, setFilterOrg] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Responding to a complaint
  const [respondingId, setRespondingId] = useState<string | null>(null);
  const [responseText, setResponseText] = useState("");
  const [responseStatus, setResponseStatus] = useState("");
  const [saving, setSaving] = useState(false);
  // Complaint id whose status is being changed from the menu.
  const [statusBusyId, setStatusBusyId] = useState<string | null>(null);

  // The route gate only renders this for an authenticated admin.
  const { authToken, authEmail, role, organizationName } = session;

  // Load orgs
  useEffect(() => {
    if (!authToken) return;
    async function loadOrgs() {
      try {
        const res = await authFetch(authToken, `/api/admin/orgs`);
        if (res.ok) {
          const data = await res.json();
          setOrgs(data.organizations || []);
        }
      } catch {
        // ignore
      }
    }
    loadOrgs();
  }, [authToken]);

  // Load complaints
  const loadComplaints = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError("");
    try {
      const params = new URLSearchParams();
      if (filterOrg) params.set("organization_id", filterOrg);
      if (filterStatus) params.set("status", filterStatus);

      const res = await authFetch(authToken, `/api/admin/complaints?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setComplaints(data.complaints || []);
        setHasLoaded(true);
      } else {
        setLoadError(res.status === 429 ? `${RATE_LIMIT_MESSAGE}.` : "Failed to load complaints.");
      }
    } catch {
      setLoadError("Cannot reach the server. Check that the backend is running and try again.");
    } finally {
      setLoading(false);
    }
  }, [authToken, filterOrg, filterStatus]);

  useEffect(() => {
    loadComplaints();
  }, [loadComplaints]);

  async function handleRespond(complaintId: string) {
    if (saving) return;
    setSaving(true);
    try {
      const body: Record<string, string> = {};
      if (responseStatus) body.status = responseStatus;
      if (responseText.trim()) body.admin_response = responseText.trim();

      const res = await fetch(`${API_BASE}/api/admin/complaints/${complaintId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setRespondingId(null);
        setResponseText("");
        setResponseStatus("");
        toast({ variant: "success", title: "Response saved" });
        loadComplaints();
      } else {
        toast({ variant: "destructive", title: "Could not save the response", description: "Please try again." });
      }
    } catch {
      toast({ variant: "destructive", title: "Could not save the response", description: "Please try again." });
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeStatus(complaintId: string, status: string) {
    if (statusBusyId) return;
    setStatusBusyId(complaintId);
    try {
      const res = await fetch(`${API_BASE}/api/admin/complaints/${complaintId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error(`Status change failed (${res.status})`);
      toast({ variant: "success", title: `Marked ${formatStatus(status).toLowerCase()}` });
      loadComplaints();
    } catch {
      toast({ variant: "destructive", title: "Could not change the status", description: "Please try again." });
    } finally {
      setStatusBusyId(null);
    }
  }

  // Group complaints by org
  const grouped = complaints.reduce((acc, c) => {
    const key = c.organizationName || "No Organization";
    if (!acc[key]) acc[key] = [];
    acc[key].push(c);
    return acc;
  }, {} as Record<string, Complaint[]>);

  const showSkeleton = loading && !hasLoaded;

  return (
    <AppShell role={role} email={authEmail} organizationName={organizationName} authToken={authToken}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <PageHeader
          eyebrow="Admin console"
          title="Complaints"
          description="Review issues filed by trainers and trainees, respond, and change their status."
        />

        {/* Filters */}
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="grid min-w-0 gap-2 sm:w-60">
              <Label htmlFor="filter-org">Organization</Label>
              <NativeSelect id="filter-org" value={filterOrg} onChange={(e) => setFilterOrg(e.target.value)}>
                <option value="">All organizations</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid min-w-0 gap-2 sm:w-52">
              <Label htmlFor="filter-status">Status</Label>
              <NativeSelect id="filter-status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {formatStatus(s)}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <Button variant="outline" onClick={loadComplaints} disabled={loading}>
              {loading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <RefreshCw aria-hidden="true" />}
              Refresh
            </Button>
          </div>
        </Card>

        {/* Summary cards: counts within the current filter; click to filter by status */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {STATUS_OPTIONS.map((s) => {
            const count = complaints.filter((c) => c.status === s).length;
            const selected = filterStatus === s;
            return (
              <button
                key={s}
                type="button"
                aria-pressed={selected}
                onClick={() => setFilterStatus(selected ? "" : s)}
                className={cn(
                  "flex min-h-11 flex-col gap-1 rounded-xl border bg-card p-4 text-left transition-colors hover:bg-surface-2",
                  selected ? "border-primary bg-nav-active" : "border-border"
                )}
              >
                <span className={cn("font-grotesk text-3xl font-bold leading-none tabular-nums", STATUS_TONE[s])}>
                  {count}
                </span>
                <span className="text-base font-medium text-foreground">{formatStatus(s)}</span>
                <span className="text-sm text-text-muted">in current filter</span>
              </button>
            );
          })}
        </div>

        {/* Complaints grouped by org */}
        <div aria-live="polite" aria-busy={loading} className="flex flex-col gap-5">
          {hasLoaded && loading ? (
            <p role="status" className="flex items-center gap-2 text-sm text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Updating…
            </p>
          ) : null}

          {showSkeleton ? (
            <div role="status" className="space-y-3">
              <span className="sr-only">Loading complaints...</span>
              <CardSkeleton lines={3} />
              <CardSkeleton lines={3} />
            </div>
          ) : loadError && !hasLoaded ? (
            <ErrorState message={loadError} onRetry={loadComplaints} />
          ) : (
            <>
              {loadError ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-base text-danger-fg"
                >
                  <span>{loadError}</span>
                  <Button variant="outline" size="sm" onClick={loadComplaints}>
                    Retry
                  </Button>
                </div>
              ) : null}
              {complaints.length === 0 ? (
                <EmptyState
                  title={filterOrg || filterStatus ? "No complaints match these filters" : "No complaints yet"}
                  description={
                    filterOrg || filterStatus
                      ? "Try a different organization or status."
                      : "Complaints filed by trainees and trainers will appear here."
                  }
                />
              ) : (
                Object.entries(grouped).map(([orgName, orgComplaints], groupIndex) => (
                  <section key={orgName} aria-labelledby={`org-group-${groupIndex}`} className="space-y-3">
                    <h2 id={`org-group-${groupIndex}`} className="font-grotesk text-lg font-semibold text-foreground">
                      {orgName} <span className="text-text-muted">({orgComplaints.length})</span>
                    </h2>
                    <div className="grid gap-3">
                      {orgComplaints.map((c) => (
                        <Card key={c.id} className="space-y-3 p-4 md:p-5">
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0 flex-1 space-y-1.5">
                              <h3 className="break-words text-lg font-semibold text-foreground">{c.subject}</h3>
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base text-text-secondary">
                                <span>Filed by</span>
                                <strong className="break-all font-semibold text-foreground">{c.filed_by_email}</strong>
                                <RoleBadge role={c.filed_by_role} />
                                {c.against_user_email ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span>Against</span>
                                    <strong className="break-all font-semibold text-foreground">
                                      {c.against_user_email}
                                    </strong>
                                  </>
                                ) : null}
                              </p>
                            </div>
                            <StatusBadge status={c.status} />
                          </div>

                          <p className="whitespace-pre-wrap break-words text-base text-foreground">{c.message}</p>

                          {c.admin_response ? (
                            <div className="rounded-xl border border-border bg-inset p-3">
                              <p className="text-sm font-semibold text-text-secondary">Admin response</p>
                              <p className="mt-1 whitespace-pre-wrap break-words text-base text-foreground">
                                {c.admin_response}
                              </p>
                            </div>
                          ) : null}

                          <div className="flex flex-wrap items-center gap-2">
                            <time dateTime={c.created_at} className="mr-auto text-sm text-text-muted">
                              {formatDate(c.created_at)}
                            </time>

                            {respondingId === c.id ? null : (
                              <>
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button size="sm" variant="outline" disabled={statusBusyId === c.id}>
                                      {statusBusyId === c.id ? (
                                        <Loader2 className="animate-spin" aria-hidden="true" />
                                      ) : null}
                                      Change status
                                      <ChevronDown aria-hidden="true" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuLabel>Mark as</DropdownMenuLabel>
                                    {STATUS_OPTIONS.filter((s) => s !== c.status).map((s) => (
                                      <DropdownMenuItem key={s} onSelect={() => handleChangeStatus(c.id, s)}>
                                        {formatStatus(s)}
                                      </DropdownMenuItem>
                                    ))}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={() => {
                                    setRespondingId(c.id);
                                    setResponseText(c.admin_response || "");
                                    setResponseStatus(c.status);
                                  }}
                                >
                                  <Reply aria-hidden="true" />
                                  Respond
                                </Button>
                                <Link href="/messages" className={buttonVariants({ size: "sm", variant: "ghost" })}>
                                  <MessageSquare aria-hidden="true" />
                                  Open messages
                                </Link>
                              </>
                            )}
                          </div>

                          {respondingId === c.id ? (
                            <form
                              className="grid gap-3 rounded-xl border border-border-strong bg-inset p-3"
                              onSubmit={(event) => {
                                event.preventDefault();
                                handleRespond(c.id);
                              }}
                            >
                              <div className="grid gap-2">
                                <Label htmlFor={`resp-status-${c.id}`}>Status</Label>
                                <NativeSelect
                                  id={`resp-status-${c.id}`}
                                  value={responseStatus}
                                  onChange={(e) => setResponseStatus(e.target.value)}
                                >
                                  <option value="">Keep current status</option>
                                  {STATUS_OPTIONS.map((s) => (
                                    <option key={s} value={s}>
                                      {formatStatus(s)}
                                    </option>
                                  ))}
                                </NativeSelect>
                              </div>
                              <div className="grid gap-2">
                                <Label htmlFor={`resp-text-${c.id}`}>Response</Label>
                                <Textarea
                                  id={`resp-text-${c.id}`}
                                  value={responseText}
                                  onChange={(e) => setResponseText(e.target.value)}
                                  placeholder="Write an admin response..."
                                  rows={3}
                                />
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <Button type="submit" size="sm" disabled={saving}>
                                  {saving ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                                  {saving ? "Saving..." : "Save"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setRespondingId(null);
                                    setResponseText("");
                                    setResponseStatus("");
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </form>
                          ) : null}
                        </Card>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </>
          )}
        </div>
      </div>
    </AppShell>
  );
}

/** Admin only (same redirects as before: no session -> /login, not admin -> their home). */
export default function AdminComplaintsPage() {
  return (
    <RouteGate allow={["admin"]} redirects={{ trainee: "/", trainer: "/analytics" }}>
      {(session) => <AdminComplaintsContent session={session} />}
    </RouteGate>
  );
}
