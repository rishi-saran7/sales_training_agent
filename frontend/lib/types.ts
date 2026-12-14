// Shared types, copied verbatim from the page modules they were declared in.
// Nothing imports this file yet; pages keep their local declarations until migrated.

// ---- Home / call page (app/page.tsx) ----
export type ConnectionStatus = "connecting" | "connected" | "disconnected";

export type MicStatus = "idle" | "recording" | "error";

export type Speaker = "you" | "customer";
export type ChatMessage = { speaker: Speaker; text: string };

export type FeedbackPayload = {
  overall_score: number;
  strengths: string[];
  weaknesses: string[];
  objection_handling: number;
  communication_clarity: number;
  confidence: number;
  missed_opportunities: string[];
  actionable_suggestions: string[];
};

export type PastSession = {
  id: number | string;
  scenario: string;
  call_duration: number;
  overall_score: number | string | null;
  created_at: string;
};

export type SessionConversationMetrics = {
  talk_ratio: number;
  user_word_count: number;
  agent_word_count: number;
  user_turn_count: number;
  agent_turn_count: number;
  user_questions_asked: number;
  customer_questions_asked: number;
  filler_word_count: number;
  filler_word_rate: number;
  /** um/uh/er/ah/hmm part of `filler_word_count` (absent on sessions saved before this field existed). */
  hesitation_sound_count?: number | null;
  /** like / you know / I mean … part of `filler_word_count`. */
  discourse_filler_count?: number | null;
  avg_turn_length: number;
  longest_monologue: number;
  interruption_count: number;
  avg_response_latency_ms: number | null;
  user_words_per_minute: number;
  engagement_score: number;
  objection_detected: boolean;
  customer_raised_objection: boolean;
  pricing_discussed: boolean;
  customer_raised_pricing: boolean;
  competitor_mentioned: boolean;
  customer_mentioned_competitor: boolean;
  closing_attempted: boolean;
  rapport_building_phrases: number;
};

/** Anything that could not be measured is `null` (never 0): the UI shows "—". */
export type SessionAudioMetrics = {
  /** 2 for calls recorded after the word-timestamp fix (speaking time / pauses / rate measured from Deepgram words). */
  metrics_version?: number;
  /** Time spent actually talking (pauses excluded). */
  speaking_duration_ms: number | null;
  /** Total pause time inside the trainee's own turns (gaps >= 0.5 s between words). */
  silence_duration_ms: number | null;
  avg_pause_ms: number | null;
  pause_count?: number | null;
  longest_pause_ms?: number | null;
  /** Words per minute WHILE TALKING. (The conversation `user_words_per_minute` is per minute of the whole call.) */
  speaking_rate_wpm: number | null;
  pace_label: string | null;
  hesitation_count: number;
  hesitation_rate: number | null;
  avg_stt_confidence: number | null;
  avg_response_latency_ms: number | null;
  interruption_count: number;
  confidence_score: number;
  vocal_clarity_score: number;
  energy_score: number;
  segment_count: number;
};

export type CustomScenarioItem = {
  id: string;
  title: string;
  assigned_to: string | null;
  status: string;
  persona_situation: string | null;
};

export type StartRecordingOptions = {
  allowImmediateInterrupt?: boolean;
  reason?: "manual" | "auto";
};

// ---- Analytics (app/analytics/page.tsx, app/analytics/trainee/[userId]/page.tsx) ----
export type AnalyticsSummary = {
  totalSessions: number;
  /** Sessions that have an overall score (the basis of the averages). */
  scoredSessions?: number;
  /** Averages are `null` when no session has that score. */
  avgOverallScore: number | null;
  avgObjectionHandling: number | null;
  avgCommunicationClarity: number | null;
  avgConfidence: number | null;
  bestScore: number | null;
  worstScore: number | null;
};

export type AnalyticsTrendPoint = {
  created_at: string;
  overall_score: number | null;
};

export type AnalyticsScenario = {
  scenario: string;
  avgOverallScore: number | null;
  count: number;
};

export type ConversationMetrics = {
  avg_talk_ratio: number | null;
  avg_user_questions: number | null;
  avg_customer_questions: number | null;
  avg_filler_word_count: number | null;
  avg_filler_word_rate: number | null;
  avg_turn_length: number | null;
  avg_longest_monologue: number | null;
  avg_interruption_count: number | null;
  avg_engagement_score: number | null;
  avg_response_latency_ms: number | null;
  avg_words_per_minute: number | null;
  avg_rapport_phrases: number | null;
  objection_session_pct: number | null;
  pricing_session_pct: number | null;
  competitor_session_pct: number | null;
  closing_session_pct: number | null;
  customer_objection_pct: number | null;
  total_sessions: number;
  /** How many sessions each average is based on (sessions missing a field are excluded, not counted as 0). */
  session_counts?: Record<string, number>;
};

export type VoiceMetrics = {
  dominant_pace?: string | null;
  avg_speaking_rate_wpm: number | null;
  avg_silence_duration_ms: number | null;
  avg_pause_ms: number | null;
  avg_hesitation_count: number | null;
  avg_hesitation_rate: number | null;
  avg_stt_confidence: number | null;
  avg_confidence_score: number | null;
  avg_vocal_clarity_score: number | null;
  avg_energy_score: number | null;
  total_sessions: number;
  /** How many sessions each average is based on (sessions missing a field are excluded, not counted as 0). */
  session_counts?: Record<string, number>;
};

export type AnalyticsResponse = {
  summary: AnalyticsSummary;
  trend: AnalyticsTrendPoint[];
  byScenario: AnalyticsScenario[];
  conversationMetrics?: ConversationMetrics | null;
  voiceMetrics?: VoiceMetrics | null;
};

export type TraineeAnalytics = AnalyticsResponse & {
  traineeId: string;
  traineeEmail: string;
};

/** Shaped chart rows (what the analytics pages' useMemo blocks produce). */
export type TrendChartPoint = { date: string; overall_score: number };
export type ScenarioChartPoint = { scenario: string; avgOverallScore: number; count: number };

export type TeamMember = {
  user_id: string;
  email: string;
  /** `null` when the trainee has no scored session yet. */
  avgOverallScore: number | null;
  avgObjectionHandling: number | null;
  avgCommunicationClarity: number | null;
  avgConfidence: number | null;
  sessionCount: number;
};

export type UnassignedUser = {
  user_id: string;
  email: string;
};

export type CustomScenario = {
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

/** Scenario builder form. Key order is part of the `POST /api/scenarios/polish` body, keep it. */
export type ScenarioForm = {
  title: string;
  persona_name: string;
  persona_age: string;
  persona_sex: string;
  persona_tone: string;
  persona_behaviour: string;
  persona_situation: string;
  persona_objections: string;
  persona_goal: string;
  assigned_to: string;
};

export type TraineeItem = {
  user_id: string;
  email: string;
};

/** Trainee detail page session row (note: `id` is a string there). */
export type SessionRow = {
  id: string;
  scenario: string;
  call_duration: number;
  overall_score: number | string | null;
  created_at: string;
};

// ---- Admin (app/admin/page.tsx, app/admin/complaints/page.tsx) ----
export type TrainerRow = {
  user_id: string;
  email: string;
  organization_id: string;
  organization_name: string;
  role: string;
};

export type OrgRow = {
  id: string;
  name: string;
  created_at: string;
};

export type Complaint = {
  id: string;
  filed_by: string;
  filed_by_email: string;
  filed_by_role: string;
  against_user_id: string | null;
  against_user_email: string | null;
  organization_id: string | null;
  organizationName: string;
  subject: string;
  message: string;
  status: string;
  admin_response: string | null;
  created_at: string;
  updated_at: string;
};

export type OrgOption = {
  id: string;
  name: string;
};

export const STATUS_OPTIONS = ["open", "in_progress", "resolved", "closed"];

// ---- Messages (app/messages/page.tsx) ----
export type Contact = {
  user_id: string;
  email: string;
  role: string;
  organization_id: string;
  organizationName: string;
};

export type Conversation = {
  id: string;
  participant_1: string;
  participant_2: string;
  organization_id: string;
  otherUserId: string;
  otherEmail: string;
  myEmail: string;
  lastMessage: string | null;
  lastMessageAt: string;
  unreadCount: number;
  participant_1_email: string;
  participant_2_email: string;
};

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  read: boolean;
  created_at: string;
  sender_email?: string;
  sender_role?: string;
};
