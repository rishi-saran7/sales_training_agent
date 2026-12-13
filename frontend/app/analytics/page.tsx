"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "../../lib/supabaseClient";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type AnalyticsSummary = {
  totalSessions: number;
  avgOverallScore: number;
  avgObjectionHandling: number;
  avgCommunicationClarity: number;
  avgConfidence: number;
  bestScore: number;
  worstScore: number;
};

type AnalyticsTrendPoint = {
  created_at: string;
  overall_score: number | null;
};

type AnalyticsScenario = {
  scenario: string;
  avgOverallScore: number;
  count: number;
};

type ConversationMetrics = {
  avg_talk_ratio: number;
  avg_user_questions: number;
  avg_customer_questions: number;
  avg_filler_word_count: number;
  avg_filler_word_rate: number;
  avg_turn_length: number;
  avg_longest_monologue: number;
  avg_interruption_count: number;
  avg_engagement_score: number;
  avg_response_latency_ms: number | null;
  avg_words_per_minute: number;
  avg_rapport_phrases: number;
  objection_session_pct: number;
  pricing_session_pct: number;
  competitor_session_pct: number;
  closing_session_pct: number;
  customer_objection_pct: number;
  total_sessions: number;
};

type VoiceMetrics = {
  avg_speaking_rate_wpm: number;
  avg_silence_duration_ms: number;
  avg_pause_ms: number;
  avg_hesitation_count: number;
  avg_hesitation_rate: number;
  avg_stt_confidence: number | null;
  avg_confidence_score: number;
  avg_vocal_clarity_score: number;
  avg_energy_score: number;
  total_sessions: number;
};

type AnalyticsResponse = {
  summary: AnalyticsSummary;
  trend: AnalyticsTrendPoint[];
  byScenario: AnalyticsScenario[];
  conversationMetrics?: ConversationMetrics | null;
  voiceMetrics?: VoiceMetrics | null;
};

type TeamMember = {
  user_id: string;
  email: string;
  avgOverallScore: number;
  avgObjectionHandling: number;
  avgCommunicationClarity: number;
  avgConfidence: number;
  sessionCount: number;
};

type UnassignedUser = {
  user_id: string;
  email: string;
};

type CustomScenario = {
  id: string;
  title: string;
  persona_name: string | null;
  persona_age: string | null;
  persona_sex: string | null;
  persona_tone: string | null;
  persona_behaviour: string | null;
  persona_situation: string | null;
  persona_objections: string | null;
  persona_goal: string | null;
  polished_prompt: string | null;
  assigned_to: string | null;
  status: string;
  created_at: string;
};

type TraineeItem = {
  user_id: string;
  email: string;
};

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:3001";

export default function AnalyticsPage() {
  const router = useRouter();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string>("");
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [authEmail, setAuthEmail] = useState<string>("");
  const [authToken, setAuthToken] = useState<string>("");
  const [role, setRole] = useState<string>("");
  const [organizationName, setOrganizationName] = useState<string>("");
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [unassignedUsers, setUnassignedUsers] = useState<UnassignedUser[]>([]);
  const [inviteEmail, setInviteEmail] = useState<string>("");
  const [inviteLoading, setInviteLoading] = useState<boolean>(false);
  const [teamLoading, setTeamLoading] = useState<boolean>(false);
  const [teamError, setTeamError] = useState<string>("");

  // Custom scenario builder state
  const [customScenarios, setCustomScenarios] = useState<CustomScenario[]>([]);
  const [scenariosLoading, setScenariosLoading] = useState<boolean>(false);
  const [scenarioModalOpen, setScenarioModalOpen] = useState<boolean>(false);
  const [editingScenario, setEditingScenario] = useState<CustomScenario | null>(null);
  const [scenarioForm, setScenarioForm] = useState({
    title: "", persona_name: "", persona_age: "", persona_sex: "",
    persona_tone: "", persona_behaviour: "", persona_situation: "",
    persona_objections: "", persona_goal: "", assigned_to: "" as string,
  });
  const [polishedPrompt, setPolishedPrompt] = useState<string>("");
  const [polishLoading, setPolishLoading] = useState<boolean>(false);
  const [polishError, setPolishError] = useState<string>("");
  const [saveScenarioLoading, setSaveScenarioLoading] = useState<boolean>(false);
  const [saveScenarioError, setSaveScenarioError] = useState<string>("");
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [traineeList, setTraineeList] = useState<TraineeItem[]>([]);

  // Complaint modal state (trainer can file complaints against trainees)
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [complaintSubject, setComplaintSubject] = useState("");
  const [complaintMessage, setComplaintMessage] = useState("");
  const [complaintAgainst, setComplaintAgainst] = useState("");
  const [complaintSending, setComplaintSending] = useState(false);
  const [complaintSuccess, setComplaintSuccess] = useState("");
  const [complaintError, setComplaintError] = useState("");

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(({ data: authData }) => {
      if (!active) return;
      const session = authData.session;
      if (!session) {
        setAuthLoading(false);
        router.push("/login");
        return;
      }
      setAuthEmail(session.user.email || "");
      setAuthToken(session.access_token);
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        setAuthToken("");
        setAuthLoading(false);
        router.push("/login");
        return;
      }
      setAuthEmail(session.user.email || "");
      setAuthToken(session.access_token);
      setAuthLoading(false);
    });

    async function fetchAnalytics() {
      if (!authToken) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError("");

      try {
        const orgInfo = await fetchOrgInfo(authToken);
        setRole(orgInfo.role || "");
        setOrganizationName(orgInfo.organizationName || "");
        if (orgInfo.role === "trainer") {
          await Promise.all([
            loadTeamData(authToken),
            loadCustomScenarios(authToken),
            loadTraineeList(authToken),
          ]);
          setLoading(false);
          return;
        }

        const response = await fetch(`${API_BASE}/api/analytics`, {
          headers: {
            Authorization: `Bearer ${authToken}`,
          },
        });
        if (!response.ok) {
          throw new Error(`Request failed with ${response.status}`);
        }
        const payload = (await response.json()) as AnalyticsResponse;
        if (active) {
          setData(payload);
        }
      } catch (err) {
        console.error("Failed to load analytics", err);
        if (active) {
          const isNetworkError = err instanceof TypeError && err.message.includes("fetch");
          setError(
            isNetworkError
              ? "Cannot reach the server. Please check that the backend is running and try again."
              : "Failed to load analytics"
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
      authListener?.subscription.unsubscribe();
    };
  }, [authToken, router]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push("/login");
  }

  async function downloadAnalyticsReport() {
    if (!authToken) {
      router.push("/login");
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/report/analytics`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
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
    } catch (err) {
      console.error("Failed to download analytics report", err);
      setError("Failed to download analytics report");
    }
  }

  async function fetchOrgInfo(token: string) {
    const response = await fetch(`${API_BASE}/api/org/me`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      throw new Error(`Org lookup failed with ${response.status}`);
    }
    return response.json() as Promise<{
      role: string | null;
      organizationId: string | null;
      organizationName: string | null;
    }>;
  }

  async function loadCustomScenarios(token: string) {
    setScenariosLoading(true);
    try {
      const res = await fetch(`${API_BASE}/api/scenarios`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Failed to load scenarios");
      const payload = await res.json();
      setCustomScenarios(Array.isArray(payload?.scenarios) ? payload.scenarios : []);
    } catch (err) {
      console.error("Failed to load scenarios", err);
    } finally {
      setScenariosLoading(false);
    }
  }

  async function loadTraineeList(token: string) {
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/trainee-list`, {
        headers: { Authorization: `Bearer ${token}` },
      });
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
        fetch(`${API_BASE}/api/org/team`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${API_BASE}/api/org/unassigned`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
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
      setTeamError("Failed to load team data");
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
      setInviteEmail("");
      await loadTeamData(authToken);
    } catch (err) {
      console.error("Failed to assign trainee", err);
      setTeamError("Failed to assign trainee");
    } finally {
      setInviteLoading(false);
    }
  }

  function openNewScenarioModal() {
    setEditingScenario(null);
    setScenarioForm({
      title: "", persona_name: "", persona_age: "", persona_sex: "",
      persona_tone: "", persona_behaviour: "", persona_situation: "",
      persona_objections: "", persona_goal: "", assigned_to: "",
    });
    setPolishedPrompt("");
    setPolishError("");
    setSaveScenarioError("");
    setScenarioModalOpen(true);
  }

  function openEditScenarioModal(scenario: CustomScenario) {
    setEditingScenario(scenario);
    setScenarioForm({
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
    });
    setPolishedPrompt(scenario.polished_prompt || "");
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
      closeScenarioModal();
      await loadCustomScenarios(authToken);
    } catch {
      setSaveScenarioError("Failed to save scenario. Please try again.");
    } finally {
      setSaveScenarioLoading(false);
    }
  }

  async function handleDeleteScenario(scenarioId: string) {
    try {
      const res = await fetch(`${API_BASE}/api/scenarios/${scenarioId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) throw new Error("Failed");
      setDeleteConfirmId(null);
      await loadCustomScenarios(authToken);
    } catch {
      console.error("Failed to delete scenario");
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
    return data.byScenario.map((entry) => ({
      scenario: entry.scenario,
      avgOverallScore: Number(entry.avgOverallScore.toFixed(2)),
      count: entry.count,
    }));
  }, [data]);

  const radarData = useMemo(() => {
    if (!data?.summary) return [];
    return [
      { skill: "Overall", score: Number(data.summary.avgOverallScore.toFixed(2)) },
      { skill: "Objection", score: Number(data.summary.avgObjectionHandling.toFixed(2)) },
      { skill: "Clarity", score: Number(data.summary.avgCommunicationClarity.toFixed(2)) },
      { skill: "Confidence", score: Number(data.summary.avgConfidence.toFixed(2)) },
    ];
  }, [data]);

  const teamChartData = useMemo(() => {
    return teamMembers.map((member) => ({
      name: member.email,
      avgOverallScore: Number(member.avgOverallScore.toFixed(2)),
    }));
  }, [teamMembers]);

  const leaderboard = useMemo(() => {
    return [...teamMembers].sort((a, b) => b.avgOverallScore - a.avgOverallScore);
  }, [teamMembers]);

  const summary = data?.summary;
  const hasData = summary && summary.totalSessions > 0;

  if (authLoading) {
    return (
      <main
        data-legacy
        style={{
          minHeight: "100vh",
          padding: "3rem 2rem",
          background: "linear-gradient(135deg, #0b1220, #12203a)",
          color: "#e2e8f0",
          fontFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
        }}
      >
        Loading...
      </main>
    );
  }

  return (
    <main
      data-legacy
      style={{
        minHeight: "100vh",
        padding: "3rem 2rem",
        background: "linear-gradient(135deg, #0b1220, #12203a)",
        color: "#e2e8f0",
        fontFamily: "'IBM Plex Sans', system-ui, -apple-system, sans-serif",
      }}
    >
      <div
        style={{
          maxWidth: "1200px",
          margin: "0 auto",
          display: "flex",
          flexDirection: "column",
          gap: "2rem",
        }}
      >
        <header style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <p style={{ margin: 0, textTransform: "uppercase", letterSpacing: "0.2em", fontSize: "0.75rem" }}>
            Performance Analytics
          </p>
          <h1 style={{ margin: 0, fontSize: "2.4rem", fontWeight: 700 }}>
            Trainee Performance Dashboard
          </h1>
          <p style={{ margin: 0, fontSize: "1rem", opacity: 0.8 }}>
            Track call quality and coaching outcomes over time.
          </p>
          <div style={{ marginTop: "0.5rem" }}>
            {role !== "trainer" && role !== "" && (
              <Link
                href="/"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  padding: "0.45rem 0.85rem",
                  borderRadius: "999px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "rgba(148, 163, 184, 0.15)",
                  color: "#e2e8f0",
                  textDecoration: "none",
                  fontSize: "0.85rem",
                  fontWeight: 600,
                }}
              >
                Back to Call
              </Link>
            )}
            <button
              onClick={handleLogout}
              style={{
                marginLeft: "0.75rem",
                padding: "0.45rem 0.85rem",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(239, 68, 68, 0.2)",
                color: "#e2e8f0",
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              Log Out
            </button>
            <button
              onClick={downloadAnalyticsReport}
              style={{
                marginLeft: "0.75rem",
                padding: "0.45rem 0.85rem",
                borderRadius: "999px",
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(14, 165, 233, 0.2)",
                color: "#e2e8f0",
                cursor: "pointer",
                fontSize: "0.85rem",
                fontWeight: 600,
              }}
            >
              Download Report
            </button>
            {authEmail && (
              <span style={{ marginLeft: "0.75rem", fontSize: "0.8rem", opacity: 0.75 }}>{authEmail}</span>
            )}
            {role === "trainer" && (
              <>
                <a
                  href="/messages"
                  style={{
                    marginLeft: "0.75rem",
                    padding: "0.45rem 0.85rem",
                    borderRadius: "999px",
                    border: "1px solid rgba(14,165,233,0.3)",
                    background: "rgba(14, 165, 233, 0.15)",
                    color: "#93c5fd",
                    textDecoration: "none",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                  }}
                >
                  Messages
                </a>
                <button
                  onClick={() => {
                    setShowComplaintModal(true);
                    setComplaintSubject("");
                    setComplaintMessage("");
                    setComplaintAgainst("");
                    setComplaintSuccess("");
                    setComplaintError("");
                  }}
                  style={{
                    marginLeft: "0.75rem",
                    padding: "0.45rem 0.85rem",
                    borderRadius: "999px",
                    border: "1px solid rgba(239,68,68,0.3)",
                    background: "rgba(239, 68, 68, 0.2)",
                    color: "#fca5a5",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                  }}
                >
                  Report Issue
                </button>
              </>
            )}
          </div>
        </header>

        {role === "trainer" && (
          <>
          <section
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.5rem",
              padding: "1.5rem",
              borderRadius: "18px",
              background: "rgba(15, 23, 42, 0.85)",
              border: "1px solid rgba(148, 163, 184, 0.15)",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.75 }}>Team Dashboard</p>
              <h2 style={{ margin: 0, fontSize: "1.5rem" }}>{organizationName || "Your Organization"}</h2>
              {/* TODO: Add enterprise billing indicators. */}
              {/* TODO: Add org-level reporting overview. */}
              {/* TODO: Add team performance export controls. */}
            </div>

            <div style={{ display: "grid", gap: "0.75rem" }}>
              <label style={{ fontSize: "0.85rem", opacity: 0.8 }}>Assign trainee (unassigned users)</label>
              <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                <select
                  value={inviteEmail}
                  onChange={(event) => setInviteEmail(event.target.value)}
                  style={{
                    minWidth: "240px",
                    padding: "0.5rem 0.75rem",
                    borderRadius: "10px",
                    border: "1px solid rgba(148, 163, 184, 0.3)",
                    background: "rgba(15, 23, 42, 0.6)",
                    color: "#e2e8f0",
                  }}
                >
                  <option value="">Select trainee</option>
                  {unassignedUsers.map((user) => (
                    <option key={user.user_id} value={user.email}>
                      {user.email}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleInvite}
                  disabled={!inviteEmail || inviteLoading}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "10px",
                    border: "1px solid rgba(255,255,255,0.2)",
                    background: inviteLoading ? "#475569" : "rgba(34, 197, 94, 0.2)",
                    color: "#e2e8f0",
                    cursor: inviteLoading ? "not-allowed" : "pointer",
                    fontWeight: 600,
                  }}
                >
                  {inviteLoading ? "Assigning..." : "Assign Trainee"}
                </button>
              </div>
            </div>

            {teamLoading && (
              <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)" }}>
                Loading team data...
              </div>
            )}

            {teamError && (
              <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(239, 68, 68, 0.15)" }}>
                {teamError}
              </div>
            )}

            {!teamLoading && teamMembers.length === 0 && (
              <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)" }}>
                No trainees assigned yet.
              </div>
            )}

            {!teamLoading && teamMembers.length > 0 && (
              <>
                <div style={{ width: "100%", height: "260px" }}>
                  <ResponsiveContainer>
                    <BarChart data={teamChartData} margin={{ top: 10, right: 20, left: 0, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" />
                      <XAxis dataKey="name" stroke="#94a3b8" tick={{ fontSize: 11 }} interval={0} />
                      <YAxis domain={[0, 10]} stroke="#94a3b8" tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                      <Bar dataKey="avgOverallScore" fill="#38bdf8" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <section style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1rem" }}>
                  <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)" }}>
                    <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Leaderboard</h3>
                    <ol style={{ margin: 0, paddingLeft: "1.25rem" }}>
                      {leaderboard.map((member) => (
                        <li key={member.user_id} style={{ marginBottom: "0.4rem" }}>
                          {member.email} — {member.avgOverallScore.toFixed(2)}
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)" }}>
                    <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>Trainee Summary</h3>
                    <div style={{ display: "grid", gap: "0.6rem" }}>
                      {teamMembers.map((member) => (
                        <div key={member.user_id} style={{ display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                          <strong>{member.email}</strong>
                          <span style={{ fontSize: "0.85rem", opacity: 0.75 }}>
                            Sessions: {member.sessionCount} · Overall {member.avgOverallScore.toFixed(2)} · Objection {member.avgObjectionHandling.toFixed(2)} · Clarity {member.avgCommunicationClarity.toFixed(2)} · Confidence {member.avgConfidence.toFixed(2)}
                          </span>
                          <Link
                            href={`/analytics/trainee/${member.user_id}`}
                            style={{
                              fontSize: "0.85rem",
                              color: "#7dd3fc",
                              textDecoration: "none",
                              fontWeight: 600,
                            }}
                          >
                            View detailed analytics
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </>
            )}
          </section>

          {/* Custom Scenarios */}
          <section
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "1.5rem",
              padding: "1.5rem",
              borderRadius: "18px",
              background: "rgba(15, 23, 42, 0.85)",
              border: "1px solid rgba(148, 163, 184, 0.15)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 style={{ margin: 0, fontSize: "1.5rem" }}>Custom Scenarios</h2>
              <button
                onClick={openNewScenarioModal}
                style={{
                  padding: "0.5rem 1.1rem",
                  borderRadius: "10px",
                  border: "none",
                  background: "rgba(34, 197, 94, 0.85)",
                  color: "white",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: "0.9rem",
                }}
              >
                ＋ New Scenario
              </button>
            </div>

            {scenariosLoading ? (
              <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)" }}>
                Loading scenarios...
              </div>
            ) : customScenarios.length === 0 ? (
              <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(15, 23, 42, 0.7)", opacity: 0.75 }}>
                No custom scenarios yet. Create one to get started.
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.9rem" }}>
                  <thead>
                    <tr>
                      {["Title", "Assigned To", "Status", "Actions"].map((h) => (
                        <th key={h} style={{ padding: "0.6rem 0.75rem", textAlign: "left", borderBottom: "1px solid rgba(148,163,184,0.2)", opacity: 0.7, fontWeight: 600, fontSize: "0.8rem", textTransform: "uppercase", letterSpacing: "0.05em" }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {customScenarios.map((scenario) => (
                      <tr key={scenario.id} style={{ borderBottom: "1px solid rgba(148,163,184,0.1)" }}>
                        <td style={{ padding: "0.6rem 0.75rem" }}>{scenario.title}</td>
                        <td style={{ padding: "0.6rem 0.75rem" }}>
                          {scenario.assigned_to
                            ? (traineeList.find((t) => t.user_id === scenario.assigned_to)?.email || scenario.assigned_to)
                            : "All Trainees"}
                        </td>
                        <td style={{ padding: "0.6rem 0.75rem" }}>
                          <span style={{ padding: "0.2rem 0.5rem", borderRadius: "999px", fontSize: "0.75rem", fontWeight: 600, background: scenario.status === "active" ? "rgba(34,197,94,0.2)" : "rgba(148,163,184,0.2)", color: scenario.status === "active" ? "#86efac" : "#94a3b8" }}>
                            {scenario.status}
                          </span>
                        </td>
                        <td style={{ padding: "0.6rem 0.75rem" }}>
                          {deleteConfirmId === scenario.id ? (
                            <span style={{ display: "inline-flex", gap: "0.5rem", alignItems: "center", fontSize: "0.85rem" }}>
                              Are you sure?
                              <button onClick={() => handleDeleteScenario(scenario.id)} style={{ padding: "0.25rem 0.6rem", borderRadius: "6px", border: "none", background: "#ef4444", color: "white", cursor: "pointer", fontWeight: 600, fontSize: "0.8rem" }}>Yes, Delete</button>
                              <button onClick={() => setDeleteConfirmId(null)} style={{ padding: "0.25rem 0.6rem", borderRadius: "6px", border: "1px solid rgba(255,255,255,0.2)", background: "transparent", color: "#e2e8f0", cursor: "pointer", fontSize: "0.8rem" }}>Cancel</button>
                            </span>
                          ) : (
                            <span style={{ display: "inline-flex", gap: "0.5rem" }}>
                              <button onClick={() => openEditScenarioModal(scenario)} style={{ padding: "0.25rem 0.6rem", borderRadius: "6px", border: "1px solid rgba(148,163,184,0.3)", background: "transparent", color: "#7dd3fc", cursor: "pointer", fontWeight: 600, fontSize: "0.8rem" }}>Edit</button>
                              <button onClick={() => setDeleteConfirmId(scenario.id)} style={{ padding: "0.25rem 0.6rem", borderRadius: "6px", border: "1px solid rgba(239,68,68,0.3)", background: "transparent", color: "#fca5a5", cursor: "pointer", fontWeight: 600, fontSize: "0.8rem" }}>Delete</button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          </>
        )}

        {role !== "trainer" && loading && (
          <div
            style={{
              padding: "1.5rem",
              borderRadius: "16px",
              background: "rgba(15, 23, 42, 0.7)",
              border: "1px solid rgba(148, 163, 184, 0.15)",
            }}
          >
            Loading analytics...
          </div>
        )}

        {role !== "trainer" && !loading && error && (
          <div
            style={{
              padding: "1.5rem",
              borderRadius: "16px",
              background: "rgba(239, 68, 68, 0.15)",
              border: "1px solid rgba(239, 68, 68, 0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "1rem",
            }}
          >
            <span>{error}</span>
            <button
              onClick={() => window.location.reload()}
              style={{
                padding: "6px 18px",
                borderRadius: "8px",
                border: "1px solid rgba(239, 68, 68, 0.5)",
                background: "rgba(239, 68, 68, 0.25)",
                color: "#fca5a5",
                cursor: "pointer",
                fontWeight: 600,
                fontSize: "0.85rem",
                whiteSpace: "nowrap",
              }}
            >
              Retry
            </button>
          </div>
        )}

        {role !== "trainer" && !loading && !error && !hasData && (
          <div
            style={{
              padding: "1.5rem",
              borderRadius: "16px",
              background: "rgba(15, 23, 42, 0.7)",
              border: "1px solid rgba(148, 163, 184, 0.15)",
            }}
          >
            No completed sessions yet. Finish a call to see analytics.
          </div>
        )}

        {role !== "trainer" && !loading && !error && hasData && summary && (
          <>
            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "1rem",
              }}
            >
              {[
                { label: "Total Calls", value: summary.totalSessions },
                { label: "Avg Overall Score", value: summary.avgOverallScore.toFixed(2) },
                { label: "Best Score", value: summary.bestScore.toFixed(2) },
                { label: "Worst Score", value: summary.worstScore.toFixed(2) },
              ].map((item) => (
                <div
                  key={item.label}
                  style={{
                    padding: "1.25rem",
                    borderRadius: "16px",
                    background: "rgba(15, 23, 42, 0.85)",
                    border: "1px solid rgba(148, 163, 184, 0.15)",
                  }}
                >
                  <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.7 }}>{item.label}</p>
                  <p style={{ margin: "0.5rem 0 0", fontSize: "1.8rem", fontWeight: 600 }}>{item.value}</p>
                </div>
              ))}
            </section>

            <section
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
                gap: "1.5rem",
              }}
            >
              <div
                style={{
                  padding: "1.5rem",
                  borderRadius: "18px",
                  background: "rgba(15, 23, 42, 0.85)",
                  border: "1px solid rgba(148, 163, 184, 0.15)",
                }}
              >
                <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Overall Score Trend</h2>
                <div style={{ width: "100%", height: "260px" }}>
                  <ResponsiveContainer>
                    <LineChart data={trendData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" />
                      <XAxis dataKey="date" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 10]} stroke="#94a3b8" tick={{ fontSize: 12 }} />
                      <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                      <Line type="monotone" dataKey="overall_score" stroke="#38bdf8" strokeWidth={3} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div
                style={{
                  padding: "1.5rem",
                  borderRadius: "18px",
                  background: "rgba(15, 23, 42, 0.85)",
                  border: "1px solid rgba(148, 163, 184, 0.15)",
                }}
              >
                <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Average Score by Scenario</h2>
                <div style={{ width: "100%", height: "260px" }}>
                  <ResponsiveContainer>
                    <BarChart data={scenarioData} layout="vertical" margin={{ left: 24 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" />
                      <XAxis type="number" domain={[0, 10]} stroke="#94a3b8" tick={{ fontSize: 12 }} />
                      <YAxis type="category" dataKey="scenario" stroke="#94a3b8" tick={{ fontSize: 12 }} width={140} />
                      <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                      <Bar dataKey="avgOverallScore" fill="#22d3ee" radius={[6, 6, 6, 6]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </section>

            <section
              style={{
                padding: "1.5rem",
                borderRadius: "18px",
                background: "rgba(15, 23, 42, 0.85)",
                border: "1px solid rgba(148, 163, 184, 0.15)",
              }}
            >
              <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Skill Breakdown</h2>
              <div style={{ width: "100%", height: "260px" }}>
                <ResponsiveContainer>
                  <RadarChart data={radarData} outerRadius={90}>
                    <PolarGrid stroke="#1f2a44" />
                    <PolarAngleAxis dataKey="skill" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                    <Radar dataKey="score" stroke="#38bdf8" fill="#38bdf8" fillOpacity={0.35} />
                    <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Conversation Intelligence Metrics */}
            {data?.conversationMetrics && (
              <>
                <section>
                  <h2 style={{ margin: "0 0 1rem", fontSize: "1.3rem", fontWeight: 700 }}>Conversation Intelligence</h2>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                      gap: "1rem",
                    }}
                  >
                    {[
                      { label: "Talk Ratio", value: `${(data.conversationMetrics.avg_talk_ratio * 100).toFixed(0)}%`, sub: "Trainee speaking share" },
                      { label: "Engagement", value: `${data.conversationMetrics.avg_engagement_score}/10`, sub: "Composite score" },
                      { label: "Questions Asked", value: `${data.conversationMetrics.avg_user_questions}`, sub: "Avg per session" },
                      { label: "Filler Rate", value: `${data.conversationMetrics.avg_filler_word_rate}%`, sub: "Of total words" },
                      { label: "Interruptions", value: `${data.conversationMetrics.avg_interruption_count}`, sub: "Avg per session" },
                      { label: "Avg Turn Length", value: `${data.conversationMetrics.avg_turn_length} words`, sub: "Per trainee turn" },
                      { label: "Speaking Pace", value: `${data.conversationMetrics.avg_words_per_minute} wpm`, sub: "Words per minute" },
                      { label: "Response Latency", value: data.conversationMetrics.avg_response_latency_ms != null ? `${(data.conversationMetrics.avg_response_latency_ms / 1000).toFixed(1)}s` : "N/A", sub: "Avg delay" },
                    ].map((item) => (
                      <div
                        key={item.label}
                        style={{
                          padding: "1.1rem",
                          borderRadius: "14px",
                          background: "rgba(15, 23, 42, 0.85)",
                          border: "1px solid rgba(148, 163, 184, 0.15)",
                        }}
                      >
                        <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6, textTransform: "uppercase", letterSpacing: "0.1em" }}>{item.label}</p>
                        <p style={{ margin: "0.4rem 0 0", fontSize: "1.5rem", fontWeight: 700 }}>{item.value}</p>
                        <p style={{ margin: "0.2rem 0 0", fontSize: "0.7rem", opacity: 0.5 }}>{item.sub}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section
                  style={{
                    padding: "1.5rem",
                    borderRadius: "18px",
                    background: "rgba(15, 23, 42, 0.85)",
                    border: "1px solid rgba(148, 163, 184, 0.15)",
                  }}
                >
                  <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Topic Detection (% of sessions)</h2>
                  <div style={{ width: "100%", height: "220px" }}>
                    <ResponsiveContainer>
                      <BarChart
                        data={[
                          { topic: "Objections", pct: data.conversationMetrics.customer_objection_pct },
                          { topic: "Pricing", pct: data.conversationMetrics.pricing_session_pct },
                          { topic: "Competitors", pct: data.conversationMetrics.competitor_session_pct },
                          { topic: "Closing", pct: data.conversationMetrics.closing_session_pct },
                        ]}
                        layout="vertical"
                        margin={{ left: 24 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#1f2a44" />
                        <XAxis type="number" domain={[0, 100]} stroke="#94a3b8" tick={{ fontSize: 12 }} unit="%" />
                        <YAxis type="category" dataKey="topic" stroke="#94a3b8" tick={{ fontSize: 12 }} width={100} />
                        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} formatter={(v: number) => `${v}%`} />
                        <Bar dataKey="pct" fill="#a78bfa" radius={[6, 6, 6, 6]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section
                  style={{
                    padding: "1.5rem",
                    borderRadius: "18px",
                    background: "rgba(15, 23, 42, 0.85)",
                    border: "1px solid rgba(148, 163, 184, 0.15)",
                  }}
                >
                  <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Conversation Quality Profile</h2>
                  <div style={{ width: "100%", height: "280px" }}>
                    <ResponsiveContainer>
                      <RadarChart
                        data={[
                          { metric: "Engagement", value: data.conversationMetrics.avg_engagement_score },
                          { metric: "Talk Balance", value: Math.min(10, (1 - Math.abs(data.conversationMetrics.avg_talk_ratio - 0.5) * 4) * 10) },
                          { metric: "Questions", value: Math.min(10, data.conversationMetrics.avg_user_questions * 2) },
                          { metric: "Rapport", value: Math.min(10, data.conversationMetrics.avg_rapport_phrases * 2) },
                          { metric: "Fluency", value: Math.max(0, 10 - data.conversationMetrics.avg_filler_word_rate) },
                        ]}
                        outerRadius={90}
                      >
                        <PolarGrid stroke="#1f2a44" />
                        <PolarAngleAxis dataKey="metric" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                        <Radar dataKey="value" stroke="#a78bfa" fill="#a78bfa" fillOpacity={0.3} />
                        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              </>
            )}

            {/* Voice Intelligence Metrics */}
            {data?.voiceMetrics && (
              <section>
                <h2 style={{ margin: "0 0 1rem", fontSize: "1.3rem", fontWeight: 700, color: "#22d3ee" }}>Voice Intelligence</h2>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                    gap: "1rem",
                    marginBottom: "1.5rem",
                  }}
                >
                  {[
                    { label: "Confidence", value: `${data.voiceMetrics.avg_confidence_score}/10`, sub: "Proxy from audio" },
                    { label: "Vocal Clarity", value: `${data.voiceMetrics.avg_vocal_clarity_score}/10`, sub: "Speech recognition quality" },
                    { label: "Energy", value: `${data.voiceMetrics.avg_energy_score}/10`, sub: "Speaking engagement" },
                    { label: "Speaking Rate", value: `${data.voiceMetrics.avg_speaking_rate_wpm} wpm`, sub: "Words per minute" },
                    { label: "Hesitations", value: `${data.voiceMetrics.avg_hesitation_count}`, sub: `${data.voiceMetrics.avg_hesitation_rate}% of words` },
                    { label: "Avg Pause", value: `${(data.voiceMetrics.avg_pause_ms / 1000).toFixed(1)}s`, sub: "Between segments" },
                    { label: "Silence", value: `${(data.voiceMetrics.avg_silence_duration_ms / 1000).toFixed(1)}s`, sub: "Total per session" },
                    ...(data.voiceMetrics.avg_stt_confidence != null ? [{ label: "STT Confidence", value: `${(data.voiceMetrics.avg_stt_confidence * 100).toFixed(0)}%`, sub: "Deepgram recognition" }] : []),
                  ].map((item) => (
                    <div
                      key={item.label}
                      style={{
                        padding: "1.1rem",
                        borderRadius: "14px",
                        background: "rgba(15, 23, 42, 0.85)",
                        border: "1px solid rgba(34, 211, 238, 0.2)",
                      }}
                    >
                      <p style={{ margin: 0, fontSize: "0.75rem", opacity: 0.6, textTransform: "uppercase", letterSpacing: "0.1em" }}>{item.label}</p>
                      <p style={{ margin: "0.4rem 0 0", fontSize: "1.5rem", fontWeight: 700, color: "#22d3ee" }}>{item.value}</p>
                      <p style={{ margin: "0.2rem 0 0", fontSize: "0.7rem", opacity: 0.5 }}>{item.sub}</p>
                    </div>
                  ))}
                </div>

                {/* Voice Quality Radar */}
                <div
                  style={{
                    padding: "1.5rem",
                    borderRadius: "18px",
                    background: "rgba(15, 23, 42, 0.85)",
                    border: "1px solid rgba(34, 211, 238, 0.15)",
                  }}
                >
                  <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>Voice Quality Profile</h2>
                  <div style={{ width: "100%", height: "280px" }}>
                    <ResponsiveContainer>
                      <RadarChart
                        data={[
                          { metric: "Confidence", value: data.voiceMetrics.avg_confidence_score },
                          { metric: "Clarity", value: data.voiceMetrics.avg_vocal_clarity_score },
                          { metric: "Energy", value: data.voiceMetrics.avg_energy_score },
                          { metric: "Fluency", value: Math.max(0, 10 - data.voiceMetrics.avg_hesitation_rate * 2) },
                          { metric: "Pacing", value: Math.min(10, data.voiceMetrics.avg_speaking_rate_wpm >= 120 && data.voiceMetrics.avg_speaking_rate_wpm <= 160 ? 10 : Math.max(0, 10 - Math.abs(data.voiceMetrics.avg_speaking_rate_wpm - 140) / 10)) },
                        ]}
                        outerRadius={90}
                      >
                        <PolarGrid stroke="#1f2a44" />
                        <PolarAngleAxis dataKey="metric" stroke="#94a3b8" tick={{ fontSize: 12 }} />
                        <Radar dataKey="value" stroke="#22d3ee" fill="#22d3ee" fillOpacity={0.3} />
                        <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1f2a44" }} />
                      </RadarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* Complaint Modal for Trainers */}
      {showComplaintModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
          }}
          onClick={() => setShowComplaintModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "90%",
              maxWidth: "500px",
              padding: "2rem",
              borderRadius: "18px",
              background: "#0f172a",
              border: "1px solid rgba(239,68,68,0.25)",
              display: "flex",
              flexDirection: "column",
              gap: "1rem",
            }}
          >
            <h2 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700, color: "#fca5a5" }}>Report Issue to Admin</h2>
            <p style={{ margin: 0, fontSize: "0.85rem", opacity: 0.65 }}>File a complaint about a trainee. This will be sent to the administrator.</p>
            {teamMembers.length > 0 && (
              <select
                value={complaintAgainst}
                onChange={(e) => setComplaintAgainst(e.target.value)}
                style={{
                  padding: "0.6rem 0.9rem",
                  borderRadius: "10px",
                  border: "1px solid rgba(148,163,184,0.2)",
                  background: "rgba(2,6,23,0.6)",
                  color: "#e2e8f0",
                  fontSize: "0.9rem",
                }}
              >
                <option value="">Select trainee (optional)</option>
                {teamMembers.map((m) => (
                  <option key={m.user_id} value={m.user_id}>{m.email}</option>
                ))}
              </select>
            )}
            <input
              type="text"
              value={complaintSubject}
              onChange={(e) => setComplaintSubject(e.target.value)}
              placeholder="Subject"
              style={{
                padding: "0.6rem 0.9rem",
                borderRadius: "10px",
                border: "1px solid rgba(148,163,184,0.2)",
                background: "rgba(2,6,23,0.6)",
                color: "#e2e8f0",
                fontSize: "0.9rem",
                outline: "none",
              }}
            />
            <textarea
              value={complaintMessage}
              onChange={(e) => setComplaintMessage(e.target.value)}
              placeholder="Describe the issue..."
              rows={4}
              style={{
                padding: "0.6rem 0.9rem",
                borderRadius: "10px",
                border: "1px solid rgba(148,163,184,0.2)",
                background: "rgba(2,6,23,0.6)",
                color: "#e2e8f0",
                fontSize: "0.9rem",
                resize: "vertical",
                outline: "none",
              }}
            />
            {complaintError && <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.85rem" }}>{complaintError}</p>}
            {complaintSuccess && <p style={{ margin: 0, color: "#86efac", fontSize: "0.85rem" }}>{complaintSuccess}</p>}
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
              <button
                onClick={() => setShowComplaintModal(false)}
                style={{
                  padding: "0.5rem 1rem",
                  borderRadius: "10px",
                  border: "1px solid rgba(255,255,255,0.2)",
                  background: "transparent",
                  color: "#e2e8f0",
                  cursor: "pointer",
                  fontWeight: 600,
                }}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!complaintSubject.trim() || !complaintMessage.trim()) {
                    setComplaintError("Subject and message are required.");
                    return;
                  }
                  setComplaintSending(true);
                  setComplaintError("");
                  try {
                    const body: Record<string, string> = {
                      subject: complaintSubject.trim(),
                      message: complaintMessage.trim(),
                    };
                    if (complaintAgainst) body.againstUserId = complaintAgainst;
                    const res = await fetch(`${API_BASE}/api/complaints`, {
                      method: "POST",
                      headers: {
                        Authorization: `Bearer ${authToken}`,
                        "Content-Type": "application/json",
                      },
                      body: JSON.stringify(body),
                    });
                    if (!res.ok) throw new Error("Failed");
                    setComplaintSuccess("Complaint submitted successfully!");
                    setComplaintSubject("");
                    setComplaintMessage("");
                    setComplaintAgainst("");
                    setTimeout(() => setShowComplaintModal(false), 1500);
                  } catch {
                    setComplaintError("Failed to submit complaint. Please try again.");
                  } finally {
                    setComplaintSending(false);
                  }
                }}
                disabled={complaintSending}
                style={{
                  padding: "0.5rem 1rem",
                  borderRadius: "10px",
                  border: "none",
                  background: complaintSending ? "#374151" : "#ef4444",
                  color: "white",
                  cursor: complaintSending ? "not-allowed" : "pointer",
                  fontWeight: 600,
                }}
              >
                {complaintSending ? "Sending..." : "Submit Complaint"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Scenario Builder Modal */}
      {scenarioModalOpen && (
        <div
          style={{ position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999 }}
          onClick={closeScenarioModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ width: "90%", maxWidth: "640px", maxHeight: "90vh", overflowY: "auto", padding: "2rem", borderRadius: "18px", background: "#0f172a", border: "1px solid rgba(148,163,184,0.2)", display: "flex", flexDirection: "column", gap: "1.25rem" }}
          >
            <h2 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 700 }}>
              {editingScenario ? "Edit Scenario" : "New Custom Scenario"}
            </h2>

            {/* Title */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Scenario Title *</label>
              <input
                type="text"
                value={scenarioForm.title}
                onChange={(e) => setScenarioForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Skeptical CFO evaluating SaaS cost"
                style={{ padding: "0.6rem 0.9rem", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.2)", background: "rgba(2,6,23,0.6)", color: "#e2e8f0", fontSize: "0.9rem", outline: "none" }}
              />
            </div>

            {/* Persona fields */}
            {([
              { key: "persona_name", label: "Persona Name", placeholder: "Give the customer a name (optional, e.g. Sarah)" },
              { key: "persona_age", label: "Age", placeholder: "Describe the age of the customer (e.g. 45-year-old mid-career professional)" },
              { key: "persona_sex", label: "Sex", placeholder: "Male / Female / Non-binary / Unspecified" },
              { key: "persona_tone", label: "Tone", placeholder: "Describe the tone (e.g. aggressive and impatient, friendly but skeptical)" },
              { key: "persona_behaviour", label: "Behaviour", placeholder: "How do they behave during the call? (e.g. interrupts often, asks many questions, is dismissive at first)" },
              { key: "persona_situation", label: "Situation / Scenario *", placeholder: "What is this customer's current situation or pain point? (e.g. Their current software contract is expiring and they are evaluating vendors)" },
              { key: "persona_objections", label: "Objections", placeholder: "What objections will they raise? (e.g. Price is too high, already happy with current vendor, needs board approval)" },
              { key: "persona_goal", label: "What makes them say yes", placeholder: "What would make this customer agree to move forward? (e.g. A free trial, ROI proof, a discount for annual commitment)" },
            ] as { key: keyof typeof scenarioForm; label: string; placeholder: string }[]).map(({ key, label, placeholder }) => (
              <div key={key} style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>{label}</label>
                <textarea
                  value={scenarioForm[key]}
                  onChange={(e) => setScenarioForm((prev) => ({ ...prev, [key]: e.target.value }))}
                  placeholder={placeholder}
                  rows={2}
                  style={{ padding: "0.6rem 0.9rem", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.2)", background: "rgba(2,6,23,0.6)", color: "#e2e8f0", fontSize: "0.85rem", resize: "vertical", outline: "none" }}
                />
              </div>
            ))}

            {/* Assign To */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
              <label style={{ fontSize: "0.85rem", fontWeight: 600 }}>Assign To</label>
              <select
                value={scenarioForm.assigned_to}
                onChange={(e) => setScenarioForm((prev) => ({ ...prev, assigned_to: e.target.value }))}
                style={{ padding: "0.6rem 0.9rem", borderRadius: "10px", border: "1px solid rgba(148,163,184,0.2)", background: "rgba(2,6,23,0.6)", color: "#e2e8f0", fontSize: "0.9rem" }}
              >
                <option value="">All Trainees in Organisation</option>
                {traineeList.map((t) => (
                  <option key={t.user_id} value={t.user_id}>{t.email}</option>
                ))}
              </select>
            </div>

            {/* Polish */}
            <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
              <button
                onClick={handlePolish}
                disabled={polishLoading}
                style={{ padding: "0.6rem 1.1rem", borderRadius: "10px", border: "none", background: polishLoading ? "#374151" : "rgba(139,92,246,0.85)", color: "white", cursor: polishLoading ? "not-allowed" : "pointer", fontWeight: 600, fontSize: "0.9rem", alignSelf: "flex-start" }}
              >
                {polishLoading ? "Polishing..." : "✨ Polish & Fix Grammar"}
              </button>
              {polishError && <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.85rem" }}>{polishError}</p>}
              {polishedPrompt && !polishError && (
                <div style={{ padding: "1rem", borderRadius: "12px", background: "rgba(34,197,94,0.08)", border: "1px solid rgba(34,197,94,0.25)" }}>
                  <p style={{ margin: "0 0 0.5rem", fontWeight: 700, fontSize: "0.85rem", color: "#86efac" }}>✨ Polished Scenario Preview</p>
                  <p style={{ margin: 0, fontSize: "0.85rem", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{polishedPrompt}</p>
                </div>
              )}
            </div>

            {saveScenarioError && <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.85rem" }}>{saveScenarioError}</p>}

            {/* Actions */}
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
              <button
                onClick={closeScenarioModal}
                style={{ padding: "0.5rem 1rem", borderRadius: "10px", border: "1px solid rgba(255,255,255,0.2)", background: "transparent", color: "#e2e8f0", cursor: "pointer", fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                onClick={handleSaveScenario}
                disabled={saveScenarioLoading}
                style={{ padding: "0.5rem 1rem", borderRadius: "10px", border: "none", background: saveScenarioLoading ? "#374151" : "rgba(34,197,94,0.85)", color: "white", cursor: saveScenarioLoading ? "not-allowed" : "pointer", fontWeight: 600 }}
              >
                {saveScenarioLoading ? "Saving..." : "Save Scenario"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
