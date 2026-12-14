"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { AnalyticsDashboard, AnalyticsDashboardSkeleton } from "@/components/analytics/AnalyticsDashboard";
import { SessionHistory } from "@/components/analytics/SessionHistory";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { TableRowsSkeleton } from "@/components/feedback/Skeletons";
import { AppShell } from "@/components/layout/AppShell";
import { PageHeader } from "@/components/layout/PageHeader";
import { RouteGate } from "@/components/layout/RouteGate";
import type { GateSession } from "@/components/layout/RouteGate";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { skillBreakdown } from "@/lib/radar";
import type { SessionRow, TraineeAnalytics } from "@/lib/types";
import { authFetch, loadErrorMessage } from "@/lib/api";
import { scenarioDisplayText } from "@/lib/scenarioName";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

function TraineeAnalyticsContent({ session }: { session: GateSession }) {
  const params = useParams<{ userId: string }>();
  const traineeId = params?.userId || "";
  const { toast } = useToast();

  // The route gate only renders this for an authenticated trainer.
  const { authToken, authEmail, role, organizationName } = session;

  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [analytics, setAnalytics] = useState<TraineeAnalytics | null>(null);
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [sessionLoading, setSessionLoading] = useState<boolean>(true);
  const [sessionsError, setSessionsError] = useState<string>("");
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState<number>(0);

  useEffect(() => {
    if (!authToken || !traineeId || role !== "trainer") return;
    let active = true;

    async function loadAnalytics() {
      setLoading(true);
      setError("");
      try {
        const response = await authFetch(authToken, `/api/org/trainees/${traineeId}/analytics`);
        if (!response.ok) {
          throw new Error(`Analytics request failed (${response.status})`);
        }
        const payload = (await response.json()) as TraineeAnalytics;
        if (active) {
          setAnalytics(payload);
        }
      } catch (err) {
        console.error("Failed to load trainee analytics", err);
        if (active) setError(loadErrorMessage(err, "Failed to load trainee analytics"));
      } finally {
        if (active) setLoading(false);
      }
    }

    async function loadSessions() {
      setSessionLoading(true);
      setSessionsError("");
      try {
        const response = await authFetch(authToken, `/api/org/trainees/${traineeId}/sessions`);
        if (!response.ok) {
          throw new Error(`Sessions request failed (${response.status})`);
        }
        const payload = await response.json();
        if (active) {
          setSessions(Array.isArray(payload?.sessions) ? payload.sessions : []);
        }
      } catch (err) {
        console.error("Failed to load trainee sessions", err);
        if (active) {
          setSessions([]);
          setSessionsError(loadErrorMessage(err, "Failed to load session history"));
        }
      } finally {
        if (active) setSessionLoading(false);
      }
    }

    loadAnalytics();
    loadSessions();

    return () => {
      active = false;
    };
  }, [authToken, traineeId, role, reloadKey]);

  async function downloadSessionReport(sessionId: string) {
    if (!authToken) return;

    setDownloadingId(String(sessionId));
    try {
      const response = await authFetch(authToken, `/api/report/${sessionId}`);
      if (!response.ok) {
        throw new Error(`Report request failed (${response.status})`);
      }
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `session-report-${sessionId}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      toast({ variant: "success", title: "Report downloaded" });
    } catch (err) {
      console.error("Failed to download report", err);
      toast({ variant: "destructive", title: "Failed to download report", description: "Please try again." });
    } finally {
      setDownloadingId(null);
    }
  }

  const trendData = useMemo(() => {
    if (!analytics?.trend) return [];
    return analytics.trend
      .filter((point) => typeof point.overall_score === "number")
      .map((point) => ({
        date: new Date(point.created_at).toLocaleDateString(),
        overall_score: Number(point.overall_score),
      }));
  }, [analytics]);

  const scenarioData = useMemo(() => {
    if (!analytics?.byScenario) return [];
    return analytics.byScenario
      .filter((entry) => entry.avgOverallScore !== null && entry.avgOverallScore !== undefined)
      .map((entry) => ({
        scenario: scenarioDisplayText(entry.scenario), // no "custom:" prefix on the axis
        avgOverallScore: Number(Number(entry.avgOverallScore).toFixed(2)),
        count: entry.count,
      }));
  }, [analytics]);

  // The trainee payload carries the same summary fields, so the skill breakdown is available here too.
  const radarData = useMemo(() => {
    if (!analytics?.summary) return [];
    return skillBreakdown(analytics.summary);
  }, [analytics]);

  const summary = analytics?.summary;
  const hasData = summary && summary.totalSessions > 0;

  return (
    <AppShell role={role} email={authEmail} organizationName={organizationName} authToken={authToken}>
      <div className="mx-auto w-full max-w-[1200px] space-y-6 lg:space-y-8">
        <PageHeader
          eyebrow="Trainee detail"
          title={analytics?.traineeEmail || "Trainee"}
          actions={
            <Link href="/analytics" className={buttonVariants({ variant: "outline" })}>
              <ArrowLeft aria-hidden="true" /> Back to team
            </Link>
          }
        />

        {loading ? (
          <AnalyticsDashboardSkeleton />
        ) : error ? (
          <ErrorState
            title="Could not load trainee analytics"
            message={error}
            onRetry={() => setReloadKey((key) => key + 1)}
          />
        ) : !hasData || !summary ? (
          <EmptyState
            title="No completed sessions yet"
            description="This trainee hasn't finished a call yet."
          />
        ) : (
          <AnalyticsDashboard
            summary={summary}
            trendData={trendData}
            scenarioData={scenarioData}
            radarData={radarData}
            conversationMetrics={analytics?.conversationMetrics}
            voiceMetrics={analytics?.voiceMetrics}
            showSkillRadar
          />
        )}

        <section aria-labelledby="session-history-heading">
          <Card>
            <CardHeader>
              <CardTitle>
                <h2 id="session-history-heading">Session history</h2>
              </CardTitle>
              <CardDescription>Every completed call for this trainee.</CardDescription>
            </CardHeader>
            <CardContent>
              {sessionLoading ? (
                <div role="status" aria-label="Loading sessions">
                  <TableRowsSkeleton rows={4} columns={5} />
                </div>
              ) : sessionsError ? (
                <div
                  role="alert"
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-base text-danger-fg"
                >
                  <span>{sessionsError}</span>
                  <Button variant="outline" size="sm" onClick={() => setReloadKey((key) => key + 1)}>
                    <RefreshCw aria-hidden="true" /> Retry
                  </Button>
                </div>
              ) : sessions.length === 0 ? (
                <EmptyState title="No sessions found" description="Completed calls will be listed here." />
              ) : (
                <SessionHistory
                  sessions={sessions}
                  downloadingId={downloadingId}
                  onDownload={downloadSessionReport}
                />
              )}
            </CardContent>
          </Card>
        </section>
      </div>
    </AppShell>
  );
}

/** Trainer-only page: everyone else goes back to /analytics (the backend still answers 403 to non-trainers). */
export default function TraineeAnalyticsPage() {
  return (
    <RouteGate allow={["trainer"]} redirects={{ admin: "/analytics", trainee: "/analytics" }}>
      {(session) => <TraineeAnalyticsContent session={session} />}
    </RouteGate>
  );
}
