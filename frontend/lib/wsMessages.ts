import type {
  FeedbackPayload,
  SessionAudioMetrics,
  SessionConversationMetrics,
} from "./types";

// Message types keep the browser <-> server contract explicit.
export const MESSAGE_TYPES = {
  AGENT_CONNECTED: "agent_connected",
  AUTH: "auth",
  DIFFICULTY_ASSIGNED: "difficulty.assigned",
  DIFFICULTY_MODE: "difficulty.mode",
  PING: "ping",
  PONG: "pong",
  SCENARIO_SELECT: "scenario.select",
  USER_AUDIO_START: "user.audio.start",
  USER_AUDIO_CHUNK: "user.audio.chunk",
  USER_AUDIO_END: "user.audio.end",
  USER_INTERRUPT: "user.interrupt",
  AGENT_AUDIO_START: "agent.audio.start",
  AGENT_AUDIO_CHUNK: "agent.audio.chunk",
  AGENT_AUDIO_END: "agent.audio.end",
  AGENT_INTERRUPT: "agent.interrupt",
  STT_PARTIAL: "stt.partial",
  STT_FINAL: "stt.final",
  AGENT_TEXT: "agent.text",
  COACH_HINT: "coach.hint",
  CALL_END: "call.end",
  CALL_RESET: "call.reset",
  CALL_FEEDBACK: "call.feedback",
} as const;

export type AgentMessage =
  | { type: typeof MESSAGE_TYPES.AGENT_CONNECTED; message: string }
  | { type: typeof MESSAGE_TYPES.DIFFICULTY_ASSIGNED; level?: string; averages?: Record<string, number | null>; autoEnabled?: boolean }
  | { type: typeof MESSAGE_TYPES.PING; timestamp: number }
  | { type: typeof MESSAGE_TYPES.PONG; timestamp?: number }
  | { type: typeof MESSAGE_TYPES.USER_AUDIO_START }
  | { type: typeof MESSAGE_TYPES.USER_AUDIO_CHUNK }
  | { type: typeof MESSAGE_TYPES.USER_AUDIO_END }
  | { type: typeof MESSAGE_TYPES.USER_INTERRUPT }
  | { type: typeof MESSAGE_TYPES.AGENT_AUDIO_START }
  | { type: typeof MESSAGE_TYPES.AGENT_AUDIO_CHUNK; payload: string; format: string; sampleRate: number }
  | { type: typeof MESSAGE_TYPES.AGENT_AUDIO_END }
  | { type: typeof MESSAGE_TYPES.AGENT_INTERRUPT }
  | { type: typeof MESSAGE_TYPES.STT_PARTIAL; text: string }
  | { type: typeof MESSAGE_TYPES.STT_FINAL; text: string }
  | { type: typeof MESSAGE_TYPES.AGENT_TEXT; text: string }
  | { type: typeof MESSAGE_TYPES.COACH_HINT; text: string }
  | { type: typeof MESSAGE_TYPES.CALL_FEEDBACK; payload: FeedbackPayload; conversationMetrics?: SessionConversationMetrics | null; audioMetrics?: SessionAudioMetrics | null; callDurationMs: number; turnCount: number }
  | { type: string; [key: string]: unknown };

export function safeParse(raw: string): AgentMessage | null {
  try {
    return JSON.parse(raw);
  } catch (error) {
    return null;
  }
}
