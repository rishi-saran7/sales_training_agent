"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, Loader2, Pencil, Plus, RefreshCw, Search, Trash2, X, Check } from "lucide-react";
import { PasswordInput } from "@/components/auth/PasswordInput";
import { StatusBadge } from "@/components/data/StatusBadge";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { CardSkeleton, TableRowsSkeleton } from "@/components/feedback/Skeletons";
import { AppShell } from "@/components/layout/AppShell";
import { RouteGate } from "@/components/layout/RouteGate";
import type { GateSession } from "@/components/layout/RouteGate";
import { PageHeader } from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import type { OrgRow, TrainerRow } from "@/lib/types";
import { cn } from "@/lib/utils";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

type TrainerEdits = Record<string, { email?: string; password?: string; orgId?: string }>;

type OrgEdits = Record<string, { name?: string }>;

/** What a handler did: `skipped` = its original guard returned early (nothing was sent). */
type Outcome = "ok" | "skipped" | "failed";

type ConfirmState =
  | { kind: "remove-trainer"; id: string; email: string }
  | { kind: "disable" | "enable"; id: string; email: string }
  | { kind: "delete-org"; id: string; name: string };

function AdminPageContent({ session }: { session: GateSession }) {
  const { toast } = useToast();
  // The route gate only renders this for an authenticated admin.
  const { authToken, authEmail, role, organizationName } = session;

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [trainers, setTrainers] = useState<TrainerRow[]>([]);
  const [orgs, setOrgs] = useState<OrgRow[]>([]);
  const [createEmail, setCreateEmail] = useState<string>("");
  const [createOrgName, setCreateOrgName] = useState<string>("");
  const [createOrgId, setCreateOrgId] = useState<string>("");
  const [createPassword, setCreatePassword] = useState<string>("");
  const [createOrgOnly, setCreateOrgOnly] = useState<string>("");
  const [trainerEdits, setTrainerEdits] = useState<TrainerEdits>({});
  const [orgEdits, setOrgEdits] = useState<OrgEdits>({});
  const [busy, setBusy] = useState<string>("");

  // UI-only state
  const [createOpen, setCreateOpen] = useState<boolean>(false);
  const [editFor, setEditFor] = useState<string | null>(null);
  const [moveFor, setMoveFor] = useState<string | null>(null);
  const [dialogHint, setDialogHint] = useState<string>("");
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [query, setQuery] = useState<string>("");
  // The API does not report whether an account is disabled; track what we have done this session.
  const [accountStatus, setAccountStatus] = useState<Record<string, "active" | "disabled">>({});
  const loadedOnce = useRef<boolean>(false);

  useEffect(() => {
    if (!authToken || role !== "admin") return;
    let active = true;

    async function boot() {
      // Keep the page content on token refreshes; only the first load shows the skeleton.
      if (!loadedOnce.current) setLoading(true);
      setError("");
      try {
        const [trainerRes, orgRes] = await Promise.all([
          fetch(`${API_BASE}/api/admin/trainers`, {
            headers: { Authorization: `Bearer ${authToken}` },
          }),
          fetch(`${API_BASE}/api/admin/orgs`, {
            headers: { Authorization: `Bearer ${authToken}` },
          }),
        ]);

        if (!trainerRes.ok || !orgRes.ok) {
          throw new Error("Failed to load admin data");
        }

        const trainerPayload = await trainerRes.json();
        const orgPayload = await orgRes.json();
        if (!active) return;
        setTrainers(Array.isArray(trainerPayload?.trainers) ? trainerPayload.trainers : []);
        setOrgs(Array.isArray(orgPayload?.organizations) ? orgPayload.organizations : []);
        loadedOnce.current = true;
      } catch (err) {
        console.error("Failed to load admin data", err);
        const isNetworkError = err instanceof TypeError && String(err.message).includes("fetch");
        if (active) setError(
          isNetworkError
            ? "Cannot reach the server. Please check that the backend is running and try again."
            : "Failed to load admin data"
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    boot();

    return () => {
      active = false;
    };
  }, [authToken, role]);

  function updateTrainerEdit(userId: string, key: "email" | "password" | "orgId", value: string) {
    setTrainerEdits((prev) => ({
      ...prev,
      [userId]: { ...prev[userId], [key]: value },
    }));
  }

  function updateOrgEdit(orgId: string, value: string) {
    setOrgEdits((prev) => ({
      ...prev,
      [orgId]: { ...prev[orgId], name: value },
    }));
  }

  function fail(title: string) {
    toast({ variant: "destructive", title, description: "Use Retry in the banner to reload the data." });
  }

  async function refresh() {
    if (!authToken) return;
    setBusy("refresh");
    setError("");
    try {
      const [trainerRes, orgRes] = await Promise.all([
        fetch(`${API_BASE}/api/admin/trainers`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
        fetch(`${API_BASE}/api/admin/orgs`, {
          headers: { Authorization: `Bearer ${authToken}` },
        }),
      ]);
      if (!trainerRes.ok || !orgRes.ok) {
        throw new Error("Failed to refresh");
      }
      const trainerPayload = await trainerRes.json();
      const orgPayload = await orgRes.json();
      setTrainers(Array.isArray(trainerPayload?.trainers) ? trainerPayload.trainers : []);
      setOrgs(Array.isArray(orgPayload?.organizations) ? orgPayload.organizations : []);
      loadedOnce.current = true;
    } catch (err) {
      console.error("Failed to refresh admin data", err);
      setError("Failed to refresh admin data");
    } finally {
      setBusy("");
    }
  }

  async function handleCreateTrainer(): Promise<Outcome> {
    if (!authToken || !createEmail) return "skipped";
    setBusy("create-trainer");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/trainers`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: createEmail,
          orgName: createOrgName,
          organizationId: createOrgId,
          password: createPassword,
        }),
      });
      if (!res.ok) {
        throw new Error(`Create trainer failed (${res.status})`);
      }
      toast({ variant: "success", title: "Trainer created", description: createEmail });
      setCreateEmail("");
      setCreateOrgName("");
      setCreateOrgId("");
      setCreatePassword("");
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to create trainer", err);
      setError("Failed to create trainer");
      fail("Failed to create trainer");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleUpdateUser(userId: string): Promise<Outcome> {
    if (!authToken) return "skipped";
    const edits = trainerEdits[userId] || {};
    if (!edits.email && !edits.password) return "skipped";

    setBusy(`update-user-${userId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: edits.email, password: edits.password }),
      });
      if (!res.ok) {
        throw new Error(`Update user failed (${res.status})`);
      }
      toast({ variant: "success", title: "Account updated" });
      setTrainerEdits((prev) => ({ ...prev, [userId]: { ...prev[userId], email: "", password: "" } }));
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to update user", err);
      setError("Failed to update user");
      fail("Failed to update user");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleMoveTrainer(userId: string): Promise<Outcome> {
    if (!authToken) return "skipped";
    const edits = trainerEdits[userId];
    if (!edits?.orgId) return "skipped";

    setBusy(`move-trainer-${userId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/trainers/${userId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ organizationId: edits.orgId }),
      });
      if (!res.ok) {
        throw new Error(`Move trainer failed (${res.status})`);
      }
      toast({ variant: "success", title: "Trainer moved" });
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to move trainer", err);
      setError("Failed to move trainer");
      fail("Failed to move trainer");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  // Confirmation now happens in <ConfirmDialog> (same wording as the old window.confirm).
  async function handleRemoveTrainer(userId: string): Promise<Outcome> {
    if (!authToken) return "skipped";

    setBusy(`remove-trainer-${userId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/trainers/${userId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        throw new Error(`Remove trainer failed (${res.status})`);
      }
      toast({ variant: "success", title: "Trainer role removed" });
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to remove trainer", err);
      setError("Failed to remove trainer");
      fail("Failed to remove trainer");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleDisableUser(userId: string, enable: boolean): Promise<Outcome> {
    if (!authToken) return "skipped";
    const action = enable ? "enable" : "disable";

    setBusy(`${action}-${userId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/users/${userId}/${action}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        throw new Error(`${action} failed (${res.status})`);
      }
      setAccountStatus((prev) => ({ ...prev, [userId]: enable ? "active" : "disabled" }));
      toast({ variant: "success", title: enable ? "Account enabled" : "Account disabled" });
      await refresh();
      return "ok";
    } catch (err) {
      console.error(`Failed to ${action} user`, err);
      setError(`Failed to ${action} user`);
      fail(`Failed to ${action} user`);
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleCreateOrg(): Promise<Outcome> {
    if (!authToken || !createOrgOnly) return "skipped";
    setBusy("create-org");
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/orgs`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: createOrgOnly }),
      });
      if (!res.ok) {
        throw new Error(`Create org failed (${res.status})`);
      }
      toast({ variant: "success", title: "Organization created", description: createOrgOnly });
      setCreateOrgOnly("");
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to create organization", err);
      setError("Failed to create organization");
      fail("Failed to create organization");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleRenameOrg(orgId: string): Promise<Outcome> {
    if (!authToken) return "skipped";
    const edits = orgEdits[orgId];
    if (!edits?.name) return "skipped";

    setBusy(`rename-org-${orgId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/orgs/${orgId}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: edits.name }),
      });
      if (!res.ok) {
        throw new Error(`Rename org failed (${res.status})`);
      }
      toast({ variant: "success", title: "Organization renamed" });
      setOrgEdits((prev) => {
        const next = { ...prev };
        delete next[orgId];
        return next;
      });
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to rename organization", err);
      setError("Failed to rename organization");
      fail("Failed to rename organization");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  async function handleDeleteOrg(orgId: string): Promise<Outcome> {
    if (!authToken) return "skipped";

    setBusy(`delete-org-${orgId}`);
    setError("");
    try {
      const res = await fetch(`${API_BASE}/api/admin/orgs/${orgId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        throw new Error(`Delete org failed (${res.status})`);
      }
      toast({ variant: "success", title: "Organization deleted" });
      await refresh();
      return "ok";
    } catch (err) {
      console.error("Failed to delete organization", err);
      setError("Failed to delete organization");
      fail("Failed to delete organization");
      return "failed";
    } finally {
      setBusy("");
    }
  }

  function renderTrainerActions(trainer: TrainerRow, align: "end" | "start") {
    const status = accountStatus[trainer.user_id];
    return (
            <div className={cn("flex flex-wrap gap-2", align === "end" && "justify-end")}>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDialogHint("");
                  setEditFor(trainer.user_id);
                }}
              >
                <Pencil aria-hidden="true" />
                Edit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setDialogHint("");
                  setMoveFor(trainer.user_id);
                }}
              >
                <Building2 aria-hidden="true" />
                Move org
              </Button>
              {status !== "disabled" ? (
                <Button
                  size="sm"
                  variant="danger-soft"
                  onClick={() =>
                    setConfirmState({ kind: "disable", id: trainer.user_id, email: trainer.email })
                  }
                  disabled={busy === `disable-${trainer.user_id}`}
                >
                  Disable
                </Button>
              ) : null}
              {status !== "active" ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    setConfirmState({ kind: "enable", id: trainer.user_id, email: trainer.email })
                  }
                  disabled={busy === `enable-${trainer.user_id}`}
                >
                  Enable
                </Button>
              ) : null}
              <Button
                size="sm"
                variant="danger-soft"
                onClick={() =>
                  setConfirmState({ kind: "remove-trainer", id: trainer.user_id, email: trainer.email })
                }
                disabled={busy === `remove-trainer-${trainer.user_id}`}
              >
                <Trash2 aria-hidden="true" />
                Remove trainer
              </Button>
            </div>
    );
  }

  function renderTrainerStatus(userId: string) {
    const status = accountStatus[userId];
    return (
      <>
        {status === "disabled" ? (
          <Badge variant="destructive">Disabled</Badge>
        ) : status === "active" ? (
          <StatusBadge status="active" />
        ) : (
          <Badge variant="secondary" title="The API does not report account status">
            Unknown
          </Badge>
        )}
      </>
    );
  }

  const sortedOrgs = useMemo(() => {
    return [...orgs].sort((a, b) => a.name.localeCompare(b.name));
  }, [orgs]);

  const filteredTrainers = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return trainers;
    return trainers.filter(
      (t) => t.email.toLowerCase().includes(q) || t.organization_name.toLowerCase().includes(q)
    );
  }, [trainers, query]);

  const editTrainer = trainers.find((t) => t.user_id === editFor) || null;
  const moveTrainer = trainers.find((t) => t.user_id === moveFor) || null;

  function confirmConfig(state: ConfirmState) {
    switch (state.kind) {
      case "remove-trainer":
        return {
          title: "Remove trainer role?",
          description: `The user account will remain active. (${state.email})`,
          confirmLabel: "Remove trainer",
          loadingKey: `remove-trainer-${state.id}`,
          run: () => handleRemoveTrainer(state.id),
        };
      case "delete-org":
        return {
          title: "Delete this organization and all memberships?",
          description: state.name,
          confirmLabel: "Delete organization",
          loadingKey: `delete-org-${state.id}`,
          run: () => handleDeleteOrg(state.id),
        };
      default:
        return {
          title: `Are you sure you want to ${state.kind} this account?`,
          description: state.email,
          confirmLabel: state.kind === "enable" ? "Enable" : "Disable",
          loadingKey: `${state.kind}-${state.id}`,
          run: () => handleDisableUser(state.id, state.kind === "enable"),
        };
    }
  }
  const confirmCfg = confirmState ? confirmConfig(confirmState) : null;

  return (
    <AppShell
      role={role}
      email={authEmail}
      organizationName={organizationName}
      authToken={authToken}
    >
      <div className="mx-auto w-full max-w-6xl space-y-5">
        <PageHeader
          eyebrow="Admin console"
          title="Trainers & organizations"
          description="Create trainers, manage organizations, and control account access."
          actions={
            <>
              <Button
                variant="outline"
                onClick={refresh}
                disabled={busy === "refresh"}
              >
                {busy === "refresh" ? (
                  <Loader2 className="animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw aria-hidden="true" />
                )}
                {busy === "refresh" ? "Refreshing..." : "Refresh"}
              </Button>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus aria-hidden="true" />
                Create trainer
              </Button>
            </>
          }
        />

        {error && loadedOnce.current ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-base text-danger-fg"
          >
            <span className="min-w-0 break-words">{error}</span>
            <Button variant="outline" size="sm" onClick={refresh} disabled={busy === "refresh"}>
              Retry
            </Button>
          </div>
        ) : null}

        {loading ? (
          <div role="status" aria-live="polite" className="space-y-5">
            <span className="sr-only">Loading admin console...</span>
            <CardSkeleton lines={4} />
            <CardSkeleton lines={3} />
          </div>
        ) : !loadedOnce.current && error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : (
          <>
            <Card>
              <CardHeader className="gap-3 space-y-0 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <CardTitle>Trainers</CardTitle>
                  <CardDescription>
                    Update trainer accounts, move them to another org, or disable access.
                  </CardDescription>
                </div>
                <div className="relative w-full sm:w-72">
                  <Label htmlFor="trainer-search" className="sr-only">
                    Search trainers
                  </Label>
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted"
                    aria-hidden="true"
                  />
                  <Input
                    id="trainer-search"
                    type="search"
                    placeholder="Search email or organization"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    className="pl-9"
                    autoComplete="off"
                  />
                </div>
              </CardHeader>
              <CardContent>
                {trainers.length === 0 ? (
                  <EmptyState
                    title="No trainers yet"
                    description="Create the first trainer account to get started."
                    action={
                      <Button onClick={() => setCreateOpen(true)}>
                        <Plus aria-hidden="true" />
                        Create trainer
                      </Button>
                    }
                  />
                ) : filteredTrainers.length === 0 ? (
                  <EmptyState title="No matching trainers" description="Try a different search." />
                ) : (
                  <>
                  <div className="hidden md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Email</TableHead>
                        <TableHead>Organization</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredTrainers.map((trainer) => {
                        return (
                          <TableRow key={trainer.user_id}>
                            <TableCell className="min-w-[200px] break-all font-medium text-foreground">
                              {trainer.email}
                            </TableCell>
                            <TableCell className="min-w-[140px] break-words text-text-secondary">
                              {trainer.organization_name}
                            </TableCell>
                            <TableCell>
                              {renderTrainerStatus(trainer.user_id)}
                            </TableCell>
                            <TableCell>
                              {renderTrainerActions(trainer, "end")}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                  </div>
                  <ul className="grid gap-3 md:hidden">
                    {filteredTrainers.map((trainer) => (
                      <li key={trainer.user_id} className="space-y-3 rounded-xl border border-border bg-surface-2 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="break-all text-lg font-medium text-foreground">{trainer.email}</p>
                            <p className="break-words text-base text-text-secondary">{trainer.organization_name}</p>
                          </div>
                          {renderTrainerStatus(trainer.user_id)}
                        </div>
                        {renderTrainerActions(trainer, "start")}
                      </li>
                    ))}
                  </ul>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Organizations</CardTitle>
                <CardDescription>Add or rename organizations, or remove them completely.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <form
                  className="flex flex-col gap-2 sm:flex-row sm:items-end"
                  onSubmit={(event) => {
                    event.preventDefault();
                    handleCreateOrg();
                  }}
                >
                  <div className="grid flex-1 gap-2">
                    <Label htmlFor="new-org-name">New organization name</Label>
                    <Input
                      id="new-org-name"
                      type="text"
                      value={createOrgOnly}
                      onChange={(event) => setCreateOrgOnly(event.target.value)}
                      autoComplete="off"
                    />
                  </div>
                  <Button
                    type="submit"
                    disabled={busy === "create-org" || !createOrgOnly}
                  >
                    {busy === "create-org" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Plus aria-hidden="true" />}
                    {busy === "create-org" ? "Creating..." : "Create organization"}
                  </Button>
                </form>

                {sortedOrgs.length === 0 ? (
                  <EmptyState title="No organizations yet" description="Create one above." />
                ) : (
                  <ul className="divide-y divide-border rounded-xl border border-border">
                    {sortedOrgs.map((org) => {
                      const editing = orgEdits[org.id] !== undefined;
                      return (
                        <li key={org.id} className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
                          <div className="min-w-0 flex-1">
                            {editing ? (
                              <>
                                <Label htmlFor={`rename-${org.id}`} className="sr-only">
                                  Rename {org.name}
                                </Label>
                                <Input
                                  id={`rename-${org.id}`}
                                  type="text"
                                  placeholder="Rename organization"
                                  value={orgEdits[org.id]?.name || ""}
                                  onChange={(event) => updateOrgEdit(org.id, event.target.value)}
                                  autoComplete="off"
                                />
                              </>
                            ) : (
                              <p className="break-words text-lg font-medium text-foreground md:text-base">{org.name}</p>
                            )}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {editing ? (
                              <>
                                <Button
                                  size="sm"
                                  onClick={() => handleRenameOrg(org.id)}
                                  disabled={busy === `rename-org-${org.id}` || !orgEdits[org.id]?.name}
                                >
                                  <Check aria-hidden="true" />
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    setOrgEdits((prev) => {
                                      const next = { ...prev };
                                      delete next[org.id];
                                      return next;
                                    })
                                  }
                                >
                                  <X aria-hidden="true" />
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => updateOrgEdit(org.id, org.name)}
                              >
                                <Pencil aria-hidden="true" />
                                Rename
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="danger-soft"
                              onClick={() => setConfirmState({ kind: "delete-org", id: org.id, name: org.name })}
                              disabled={busy === `delete-org-${org.id}`}
                            >
                              <Trash2 aria-hidden="true" />
                              Delete
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Create trainer */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={async (event) => {
              event.preventDefault();
              const outcome = await handleCreateTrainer();
              if (outcome === "ok") setCreateOpen(false);
            }}
          >
            <DialogHeader>
              <DialogTitle>Create trainer</DialogTitle>
              <DialogDescription>
                Invite a trainer account and automatically create an organization.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-2">
              <Label htmlFor="create-email">Email</Label>
              <Input
                id="create-email"
                type="email"
                placeholder="trainer@company.com"
                value={createEmail}
                onChange={(event) => setCreateEmail(event.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-password">Temporary password (optional)</Label>
              <PasswordInput
                id="create-password"
                value={createPassword}
                onChange={(event) => setCreatePassword(event.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-org">Organization</Label>
              <NativeSelect
                id="create-org"
                                value={createOrgId}
                onChange={(event) => setCreateOrgId(event.target.value)}
              >
                <option value="">Create new organization</option>
                {sortedOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="create-org-name">New organization name (optional)</Label>
              <Input
                id="create-org-name"
                type="text"
                placeholder="Organization name"
                value={createOrgName}
                onChange={(event) => setCreateOrgName(event.target.value)}
                autoComplete="off"
              />
            </div>
            <DialogFooter className="gap-2 sm:gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy === "create-trainer" || !createEmail}>
                {busy === "create-trainer" ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                {busy === "create-trainer" ? "Creating..." : "Create trainer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit account */}
      <Dialog open={editTrainer !== null} onOpenChange={(open) => !open && setEditFor(null)}>
        <DialogContent>
          {editTrainer ? (
            <form
              className="grid gap-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const outcome = await handleUpdateUser(editTrainer.user_id);
                if (outcome === "ok") setEditFor(null);
                else if (outcome === "skipped") setDialogHint("Enter a new email or a new password.");
              }}
            >
              <DialogHeader>
                <DialogTitle>Edit account</DialogTitle>
                <DialogDescription className="break-all">{editTrainer.email}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="edit-email">New email</Label>
                <Input
                  id="edit-email"
                  type="email"
                  placeholder="Update email"
                  value={trainerEdits[editTrainer.user_id]?.email || ""}
                  onChange={(event) => updateTrainerEdit(editTrainer.user_id, "email", event.target.value)}
                  autoComplete="off"
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="edit-password">Reset password</Label>
                <PasswordInput
                  id="edit-password"
                  placeholder="New password"
                  value={trainerEdits[editTrainer.user_id]?.password || ""}
                  onChange={(event) => updateTrainerEdit(editTrainer.user_id, "password", event.target.value)}
                  autoComplete="new-password"
                />
              </div>
              {dialogHint ? (
                <p role="alert" className="text-base text-warning-fg">
                  {dialogHint}
                </p>
              ) : null}
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setEditFor(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy === `update-user-${editTrainer.user_id}`}>
                  {busy === `update-user-${editTrainer.user_id}` ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : null}
                  Update account
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Move org */}
      <Dialog open={moveTrainer !== null} onOpenChange={(open) => !open && setMoveFor(null)}>
        <DialogContent>
          {moveTrainer ? (
            <form
              className="grid gap-4"
              onSubmit={async (event) => {
                event.preventDefault();
                const outcome = await handleMoveTrainer(moveTrainer.user_id);
                if (outcome === "ok") setMoveFor(null);
                else if (outcome === "skipped") setDialogHint("Choose an organization first.");
              }}
            >
              <DialogHeader>
                <DialogTitle>Move to another organization</DialogTitle>
                <DialogDescription className="break-all">{moveTrainer.email}</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                <Label htmlFor="move-org">Organization</Label>
                <NativeSelect
                  id="move-org"
                                    value={trainerEdits[moveTrainer.user_id]?.orgId || moveTrainer.organization_id}
                  onChange={(event) => updateTrainerEdit(moveTrainer.user_id, "orgId", event.target.value)}
                >
                  {sortedOrgs.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </NativeSelect>
              </div>
              {dialogHint ? (
                <p role="alert" className="text-base text-warning-fg">
                  {dialogHint}
                </p>
              ) : null}
              <DialogFooter className="gap-2 sm:gap-2">
                <Button variant="outline" onClick={() => setMoveFor(null)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={busy === `move-trainer-${moveTrainer.user_id}`}>
                  {busy === `move-trainer-${moveTrainer.user_id}` ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : null}
                  Move org
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      {confirmState && confirmCfg ? (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirmState(null);
          }}
          title={confirmCfg.title}
          description={confirmCfg.description}
          confirmLabel={confirmCfg.confirmLabel}
          tone="danger"
          loading={busy === confirmCfg.loadingKey}
          onConfirm={async () => {
            await confirmCfg.run();
          }}
        />
      ) : null}
    </AppShell>
  );
}

/** Admin only: everyone else is sent to /analytics (unchanged); no session goes to /login. */
export default function AdminPage() {
  return (
    <RouteGate allow={["admin"]} redirects={{ trainee: "/analytics", trainer: "/analytics" }}>
      {(session) => <AdminPageContent session={session} />}
    </RouteGate>
  );
}
