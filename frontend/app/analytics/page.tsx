"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Download, Flag, Loader2, Plus, RefreshCw } from "lucide-react";
import { AnalyticsDashboard, AnalyticsDashboardSkeleton } from "@/components/analytics/AnalyticsDashboard";
import { ScenarioBuilderDialog } from "@/components/analytics/ScenarioBuilderDialog";
import { ScenariosTable } from "@/components/analytics/ScenariosTable";
import { TeamLeaderboard } from "@/components/analytics/TeamLeaderboard";
import { TeamBarChart } from "@/components/charts/TeamBarChart";
import { ComplaintDialog } from "@/components/complaints/ComplaintDialog";
import { StatCard } from "@/components/data/StatCard";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { CardSkeleton, StatSkeleton, TableRowsSkeleton } from "@/components/feedback/Skeletons";
import { AppShell } from "@/components/layout/AppShell";
import { RouteGate } from "@/components/layout/RouteGate";
import type { GateSession } from "@/components/layout/RouteGate";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useToast } from "@/hooks/use-toast";
import { skillBreakdown } from "@/lib/radar";
import type {
  AnalyticsResponse,
  CustomScenario,
  ScenarioForm,
  TeamMember,
  TraineeItem,
  UnassignedUser,
} from "@/lib/types";
import { authFetch, loadErrorMessage } from "@/lib/api";
import { scenarioDisplayText } from "@/lib/scenarioName";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

const EMPTY_SCENARIO_FORM: ScenarioForm = {
  title: "", persona_name: "", persona_age: "", persona_sex: "",
  persona_tone: "", persona_behaviour: "", persona_situation: "",
  persona_objections: "", persona_goal: "", assigned_to: "",
};

function AnalyticsContent({ session }: { session: GateSession }) {
  const { toast } = useToast();
  // The route gate only renders this for an authenticated trainee or trainer.
  const { authToken, authEmail, role, organizationName } = session;

  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [reloadKey, setReloadKey] = useState<number>(0);
  const loadedOnce = useRef(false);

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [unassignedUsers, setUnassignedUsers] = useState<UnassignedUser[]>([]);
  const [inviteEmail, setInviteEmail] = useState<string>("");
  const [inviteLoading, setInviteLoading] = useState<boolean>(false);
  const [teamLoading, setTeamLoading] = useState<boolean>(false);
  const [teamError, setTeamError] = useState<string>("");
  const [reportLoading, setReportLoading] = useState<boolean>(false);

  // Custom scenario builder state
  const [customScenarios, setCustomScenarios] = useState<CustomScenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState<boolean>(false);
  const [scenariosError, setScenariosError] = useState<string>("");
  const [scenarioModalOpen, setScenarioModalOpen] = useState<boolean>(false);
  const [editingScenario, setEditingScenario] = useState<CustomScenario | null>(null);
  const [scenarioForm, setScenarioForm] = useState<ScenarioForm>(EMPTY_SCENARIO_FORM);
  const [polishedPrompt, setPolishedPrompt] = useState<string>("");
  // UI only: the form as it was when the preview was generated (to flag an out-of-date preview).
  const [polishedSnapshot, setPolishedSnapshot] = useState<string>("");
  const [polishLoading, setPolishLoading] = useState<boolean>(false);
  const [polishError, setPolishError] = useState<string>("");
  const [saveScenarioLoading, setSaveScenarioLoading] = useState<boolean>(false);
  const [saveScenarioError, setSaveScenarioError] = useState<string>("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState<boolean>(false);
  const [traineeList, setTraineeList] = useState<TraineeItem[]>([]);

  // Complaint dialog (trainer can file complaints against trainees)
  const [showComplaintModal, setShowComplaintModal] = useState(false);

  useEffect(() => {
    if (!authToken) return;
    let active = true;

    async function fetchAnalytics() {
      setLoading(true);
      setError("");

      try {
        if (role === "trainer") {
          await Promise.all([
            loadTeamData(authToken),
            loadCustomScenarios(authToken),
            loadTraineeList(authToken),
          ]);
          loadedOnce.current = true;
          if (active) setLoading(false);
          return;
        }

        const response = await authFetch(authToken, `/api/analytics`);
        if (!response.ok) {
          throw new Error(`Request failed with ${response.status}`);
        }
        const payload = (await response.json()) as AnalyticsResponse;
        if (active) {
          setData(payload);
          loadedOnce.current = true;
        }
      } catch (err) {
        console.error("Failed to load analytics", err);
        if (active) {
          const isNetworkError = err instanceof TypeError && err.message.includes("fetch");
          setError(
            isNetworkError
              ? "Cannot reach the server. Please check that the backend is running and try again."
              : loadErrorMessage(err, "Failed to load analytics")
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    fetchAnalytics();

    return () => {
      active = false;
    };
    // loadTeamData / loadCustomScenarios / loadTraineeList only use the passed token and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authToken, role, reloadKey]);

  // The sidebar links to /analytics#scenarios, but the section only exists once the trainer data loaded.
  useEffect(() => {
    if (role !== "trainer" || loading) return;
    if (window.location.hash === "#scenarios") {
      document.getElementById("scenarios")?.scrollIntoView();
    }
  }, [role, loading]);

  function retry() {
    setError("");
    setReloadKey((key) => key + 1);
  }

  async function downloadAnalyticsReport() {
    if (!authToken) {
      return;
    }

    setReportLoading(true);
    try {
      const response = await authFetch(authToken, `/api/report/analytics`);
      if (!response.ok) {
        throw new Error(`Request failed with ${response.status}`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "performance-analytics-report.pdf";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      toast({ variant: "success", title: "Report downloaded" });
    } catch (err) {
      console.error("Failed to download analytics report", err);
      toast({ variant: "destructive", title: "Failed to download analytics report", description: "Please try again." });
    } finally {
      setReportLoading(false);
    }
  }

  async function loadCustomScenarios(token: string) {
    setScenariosLoading(true);
    setScenariosError("");
    try {
      const res = await authFetch(token, `/api/scenarios`);
      if (!res.ok) throw new Error("Failed to load scenarios");
      const payload = await res.json();
      setCustomScenarios(Array.isArray(payload?.scenarios) ? payload.scenarios : []);
    } catch (err) {
      console.error("Failed to load scenarios", err);
      setScenariosError(loadErrorMessage(err, "Failed to load scenarios"));
    } finally {
      setScenariosLoading(false);
    }
  }

  async function loadTraineeList(token: string) {
    try {
      const res = await authFetch(token, `/api/scenarios/trainee-list`);
      if (!res.ok) return;
      const payload = await res.json();
      setTraineeList(Array.isArray(payload?.trainees) ? payload.trainees : []);
    } catch (err) {
      console.error("Failed to load trainee list", err);
    }
  }

  async function loadTeamData(token: string) {
    setTeamLoading(true);
    setTeamError("");
    try {
      const [teamRes, unassignedRes] = await Promise.all([
        authFetch(token, `/api/org/team`),
        authFetch(token, `/api/org/unassigned`),
      ]);

      if (!teamRes.ok) {
        throw new Error(`Team request failed with ${teamRes.status}`);
      }
      if (!unassignedRes.ok) {
        throw new Error(`Unassigned request failed with ${unassignedRes.status}`);
      }

      const teamPayload = await teamRes.json();
      const unassignedPayload = await unassignedRes.json();
      setTeamMembers(Array.isArray(teamPayload?.members) ? teamPayload.members : []);
      setUnassignedUsers(Array.isArray(unassignedPayload?.users) ? unassignedPayload.users : []);
    } catch (err) {
      console.error("Failed to load team data", err);
      setTeamError(loadErrorMessage(err, "Failed to load team data"));
    } finally {
      setTeamLoading(false);
    }
  }

  async function handleInvite() {
    if (!authToken || !inviteEmail) return;
    setInviteLoading(true);
    setTeamError("");
    try {
      const response = await fetch(`${API_BASE}/api/org/assign`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${authToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: inviteEmail }),
      });
      if (!response.ok) {
        throw new Error(`Assign failed with ${response.status}`);
      }
      const assigned = inviteEmail;
      setInviteEmail("");
      await loadTeamData(authToken);
      toast({ variant: "success", title: "Trainee assigned", description: assigned });
    } catch (err) {
      console.error("Failed to assign trainee", err);
      setTeamError("Failed to assign trainee");
      toast({ variant: "destructive", title: "Failed to assign trainee", description: "Please try again." });
    } finally {
      setInviteLoading(false);
    }
  }

  function openNewScenarioModal() {
    setEditingScenario(null);
    setScenarioForm({ ...EMPTY_SCENARIO_FORM });
    setPolishedPrompt("");
    setPolishedSnapshot("");
    setPolishError("");
    setSaveScenarioError("");
    setScenarioModalOpen(true);
  }

  function openEditScenarioModal(scenario: CustomScenario) {
    const form: ScenarioForm = {
      title: scenario.title || "",
      persona_name: scenario.persona_name || "",
      persona_age: scenario.persona_age || "",
      persona_sex: scenario.persona_sex || "",
      persona_tone: scenario.persona_tone || "",
      persona_behaviour: scenario.persona_behaviour || "",
      persona_situation: scenario.persona_situation || "",
      persona_objections: scenario.persona_objections || "",
      persona_goal: scenario.persona_goal || "",
      assigned_to: scenario.assigned_to || "",
    };
    setEditingScenario(scenario);
    setScenarioForm(form);
    setPolishedPrompt(scenario.polished_prompt || "");
    setPolishedSnapshot(JSON.stringify(form));
    setPolishError("");
    setSaveScenarioError("");
    setScenarioModalOpen(true);
  }

  function closeScenarioModal() {
    setScenarioModalOpen(false);
    setEditingScenario(null);
  }

  async function handlePolish() {
    if (!scenarioForm.title || !scenarioForm.persona_situation) {
      setPolishError("Title and Situation are required before polishing.");
      return;
    }
    setPolishLoading(true);
    setPolishError("");
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/polish`, {
        method: "POST",
        headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(scenarioForm),
      });
      if (!res.ok) throw new Error("Failed");
      const payload = await res.json();
      setPolishedPrompt(payload.polished_prompt || "");
      setPolishedSnapshot(JSON.stringify(scenarioForm));
    } catch {
      setPolishError("Failed to polish scenario. Please try again.");
    } finally {
      setPolishLoading(false);
    }
  }

  async function handleSaveScenario() {
    if (!scenarioForm.title || !scenarioForm.persona_situation) {
      setSaveScenarioError("Title and Situation are required.");
      return;
    }
    if (!polishedPrompt) {
      setSaveScenarioError("Please click Polish & Fix Grammar before saving.");
      return;
    }
    setSaveScenarioLoading(true);
    setSaveScenarioError("");
    try {
      const body = { ...scenarioForm, assigned_to: scenarioForm.assigned_to || null, polished_prompt: polishedPrompt };
      const url = editingScenario
        ? `${API_BASE}/api/scenarios/${editingScenario.id}`
        : `${API_BASE}/api/scenarios`;
      const method = editingScenario ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error("Failed");
      const wasEditing = Boolean(editingScenario);
      closeScenarioModal();
      toast({ variant: "success", title: wasEditing ? "Scenario updated" : "Scenario created" });
      await loadCustomScenarios(authToken);
    } catch {
      setSaveScenarioError("Failed to save scenario. Please try again.");
    } finally {
      setSaveScenarioLoading(false);
    }
  }

  async function handleDeleteScenario(scenarioId: string) {
    setDeleteLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/${scenarioId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error("Failed");
      setDeleteConfirmId(null);
      toast({ variant: "success", title: "Scenario deleted" });
      await loadCustomScenarios(authToken);
    } catch (err) {
      console.error("Failed to delete scenario");
      toast({ variant: "destructive", title: "Failed to delete scenario", description: "Please try again." });
      // Keeps the confirm dialog open so the user can retry.
      throw err;
    } finally {
      setDeleteLoading(false);
    }
  }

  const trendData = useMemo(() => {
    if (!data?.trend) return [];
    return data.trend
      .filter((point) => typeof point.overall_score === "number")
      .map((point) => ({
        date: new Date(point.created_at).toLocaleDateString(),
        overall_score: Number(point.overall_score),
      }));
  }, [data]);

  const scenarioData = useMemo(() => {
    if (!data?.byScenario) return [];
    return data.byScenario
      .filter((entry) => entry.avgOverallScore !== null && entry.avgOverallScore !== undefined)
      .map((entry) => ({
        scenario: scenarioDisplayText(entry.scenario), // no "custom:" prefix on the axis
        avgOverallScore: Number(Number(entry.avgOverallScore).toFixed(2)),
        count: entry.count,
      }));
  }, [data]);

  const radarData = useMemo(() => {
    if (!data?.summary) return [];
    return skillBreakdown(data.summary);
  }, [data]);

  const leaderboard = useMemo(() => {
    // Trainees without a scored session go last.
    return [...teamMembers].sort((a, b) => (b.avgOverallScore ?? -1) - (a.avgOverallScore ?? -1));
  }, [teamMembers]);

  // KPI figures for the team dashboard, derived from the data already loaded (no extra requests).
  const teamKpis = useMemo(() => {
    const active = teamMembers.filter((member) => member.sessionCount > 0 && member.avgOverallScore !== null);
    return {
      trainees: teamMembers.length,
      sessions: teamMembers.reduce((total, member) => total + member.sessionCount, 0),
      average: active.length
        ? active.reduce((total, member) => total + (member.avgOverallScore ?? 0), 0) / active.length
        : null,
    };
  }, [teamMembers]);

  const complaintTrainees = useMemo<TraineeItem[]>(
    () => teamMembers.map((member) => ({ user_id: member.user_id, email: member.email })),
    [teamMembers]
  );

  const summary = data?.summary;
  const hasData = summary && summary.totalSessions > 0;
  const previewOutOfDate = polishedPrompt !== "" && JSON.stringify(scenarioForm) !== polishedSnapshot;
  const isTrainer = role === "trainer";
  const showSkeleton = loading && !loadedOnce.current;
  const deleteTarget = customScenarios.find((scenario) => scenario.id === deleteConfirmId);

  const reportButton = (
    <Button variant="outline" onClick={downloadAnalyticsReport} disabled={reportLoading}>
      {reportLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
      {reportLoading ? "Preparing..." : "Download report"}
    </Button>
  );

  return (
    <AppShell
      role={role}
      email={authEmail}
      organizationName={organizationName}
      authToken={authToken}
      trainees={isTrainer ? complaintTrainees : undefined}
    >
      <div className="mx-auto w-full max-w-[1200px] space-y-6 lg:space-y-8">
        {isTrainer ? (
          <PageHeader
            eyebrow={organizationName || "Your organization"}
            title="Team dashboard"
            description="Track your trainees' call quality and coaching outcomes."
            actions={
              <>
                <Button variant="danger-soft" onClick={() => setShowComplaintModal(true)}>
                  <Flag aria-hidden="true" /> Report issue
                </Button>
                {reportButton}
              </>
            }
          />
        ) : (
          <PageHeader
            eyebrow="Performance analytics"
            title="Trainee Performance Dashboard"
            description="Track call quality and coaching outcomes over time."
            actions={reportButton}
          />
        )}

        {showSkeleton ? (
          <AnalyticsDashboardSkeleton />
        ) : isTrainer ? (
          <>
            <section aria-label="Team key figures" className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
              {teamLoading && teamMembers.length === 0 ? (
                [0, 1, 2, 3].map((i) => <StatSkeleton key={i} />)
              ) : (
                <>
                  <StatCard label="Trainees" value={teamKpis.trainees} size="lg" />
                  <StatCard label="Sessions completed" value={teamKpis.sessions} size="lg" />
                  <StatCard
                    label="Team average"
                    value={teamKpis.average === null ? "—" : teamKpis.average.toFixed(1)}
                    suffix={teamKpis.average === null ? undefined : "/10"}
                    tone={
                      teamKpis.average === null
                        ? "default"
                        : teamKpis.average >= 7.5
                          ? "success"
                          : teamKpis.average >= 5
                            ? "warning"
                            : "danger"
                    }
                    size="lg"
                  />
                  <StatCard label="Custom scenarios" value={customScenarios.length} size="lg" />
                </>
              )}
            </section>

            {teamError ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-base text-danger-fg"
              >
                <span>{teamError}</span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => loadTeamData(authToken)}
                  disabled={teamLoading}
                >
                  <RefreshCw aria-hidden="true" /> Retry
                </Button>
              </div>
            ) : null}

            <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] lg:gap-6">
              {teamLoading && teamMembers.length === 0 ? (
                <CardSkeleton lines={6} />
              ) : (
                <TeamBarChart
                  members={leaderboard}
                  title="Average score by trainee"
                  description="Overall score, best first."
                  height="lg"
                />
              )}

              <Card className="self-start">
                <CardHeader>
                  <CardTitle>Add a trainee</CardTitle>
                  <CardDescription>
                    Assign a user who has signed up but isn&apos;t on a team yet.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="assign-trainee">Unassigned user</Label>
                    <NativeSelect
                      id="assign-trainee"
                      value={inviteEmail}
                      onChange={(event) => setInviteEmail(event.target.value)}
                    >
                      <option value="">Select trainee</option>
                      {unassignedUsers.map((user) => (
                        <option key={user.user_id} value={user.email}>
                          {user.email}
                        </option>
                      ))}
                    </NativeSelect>
                  </div>
                  {unassignedUsers.length === 0 && !teamLoading ? (
                    <p className="text-sm text-text-muted">No unassigned users right now.</p>
                  ) : null}
                  <Button
                    onClick={handleInvite}
                    disabled={!inviteEmail || inviteLoading}
                    className="w-full"
                  >
                    {inviteLoading ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
                    {inviteLoading ? "Assigning..." : "Assign trainee"}
                  </Button>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Leaderboard</CardTitle>
                <CardDescription>Trainees ranked by overall score.</CardDescription>
              </CardHeader>
              <CardContent>
                {teamLoading && teamMembers.length === 0 ? (
                  <div role="status" aria-label="Loading team data">
                    <TableRowsSkeleton rows={4} columns={6} />
                  </div>
                ) : teamMembers.length === 0 ? (
                  <EmptyState
                    title="No trainees assigned yet"
                    description="Assign a trainee above and their results will appear here."
                  />
                ) : (
                  <TeamLeaderboard members={leaderboard} />
                )}
              </CardContent>
            </Card>

            <section id="scenarios" aria-labelledby="scenarios-heading" className="scroll-mt-20 lg:scroll-mt-6">
              <Card>
                <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
                  <div className="min-w-0 space-y-1">
                    <CardTitle>
                      <h2 id="scenarios-heading">Custom scenarios</h2>
                    </CardTitle>
                    <CardDescription>
                      Practice customers you design for all trainees or one of them.
                    </CardDescription>
                  </div>
                  <Button onClick={openNewScenarioModal}>
                    <Plus aria-hidden="true" /> New scenario
                  </Button>
                </CardHeader>
                <CardContent>
                  {scenariosError ? (
                    <div
                      role="alert"
                      className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-base text-danger-fg"
                    >
                      <span>{scenariosError}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => loadCustomScenarios(authToken)}
                        disabled={scenariosLoading}
                      >
                        <RefreshCw aria-hidden="true" /> Retry
                      </Button>
                    </div>
                  ) : null}
                  {scenariosLoading && customScenarios.length === 0 ? (
                    <div role="status" aria-label="Loading scenarios">
                      <TableRowsSkeleton rows={3} columns={4} />
                    </div>
                  ) : customScenarios.length === 0 && !scenariosError ? (
                    <EmptyState
                      title="No custom scenarios yet"
                      description="Create one to get started."
                      action={
                        <Button onClick={openNewScenarioModal}>
                          <Plus aria-hidden="true" /> New scenario
                        </Button>
                      }
                    />
                  ) : (
                    <div aria-busy={scenariosLoading}>
                      <ScenariosTable
                        scenarios={customScenarios}
                        traineeList={traineeList}
                        onEdit={openEditScenarioModal}
                        onDelete={setDeleteConfirmId}
                      />
                    </div>
                  )}
                </CardContent>
              </Card>
            </section>
          </>
        ) : error ? (
          <ErrorState title="Could not load analytics" message={error} onRetry={retry} />
        ) : !hasData || !summary ? (
          <EmptyState
            title="No completed sessions yet"
            description="Finish a call to see your analytics."
            action={
              <Link href="/" className={buttonVariants()}>
                Go to Practice
              </Link>
            }
          />
        ) : (
          <AnalyticsDashboard
            summary={summary}
            trendData={trendData}
            scenarioData={scenarioData}
            radarData={radarData}
            conversationMetrics={data?.conversationMetrics}
            voiceMetrics={data?.voiceMetrics}
            showSkillRadar
          />
        )}
      </div>

      <ComplaintDialog
        open={showComplaintModal}
        onOpenChange={setShowComplaintModal}
        authToken={authToken}
        allowAgainstTrainee
        trainees={complaintTrainees}
      />

      <ScenarioBuilderDialog
        open={scenarioModalOpen}
        onOpenChange={(next) => {
          if (!next) closeScenarioModal();
        }}
        isEditing={editingScenario !== null}
        form={scenarioForm}
        onFieldChange={(key, value) => setScenarioForm((prev) => ({ ...prev, [key]: value }))}
        traineeList={traineeList}
        polishedPrompt={polishedPrompt}
        previewOutOfDate={previewOutOfDate}
        polishLoading={polishLoading}
        polishError={polishError}
        saveLoading={saveScenarioLoading}
        saveError={saveScenarioError}
        onPolish={handlePolish}
        onSave={handleSaveScenario}
      />

      <ConfirmDialog
        open={deleteConfirmId !== null}
        onOpenChange={(next) => {
          if (!next) setDeleteConfirmId(null);
        }}
        title="Delete this scenario?"
        description={
          deleteTarget
            ? `“${deleteTarget.title}” will be removed for all trainees. This cannot be undone.`
            : "This cannot be undone."
        }
        confirmLabel="Yes, delete"
        tone="danger"
        loading={deleteLoading}
        onConfirm={async () => {
          if (deleteConfirmId) await handleDeleteScenario(deleteConfirmId);
        }}
      />
    </AppShell>
  );
}

/** Trainee and trainer only; an admin is sent to their console. */
export default function AnalyticsPage() {
  return (
    <RouteGate allow={["trainee", "trainer"]} redirects={{ admin: "/admin" }}>
      {(session) => <AnalyticsContent session={session} />}
    </RouteGate>
  );
}
