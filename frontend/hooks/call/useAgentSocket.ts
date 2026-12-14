"use client";

import { useEffect } from "react";
import type { Dispatch, MutableRefObject, SetStateAction } from "react";

import type {
  ChatMessage,
  ConnectionStatus,
  FeedbackPayload,
  SessionAudioMetrics,
  SessionConversationMetrics,
} from "@/lib/types";
import { MESSAGE_TYPES, safeParse } from "@/lib/wsMessages";
import type { AgentMessage } from "@/lib/wsMessages";

import {
  BARGE_IN_GRACE_MS,
  BASE_RECONNECT_DELAY_MS,
  MAX_RECONNECT_ATTEMPTS,
  WS_URL,
} from "./constants";
import type { CallRefs } from "./types";

/**
 * Outgoing helpers that only need the socket ref. Kept separate from `useAgentSocket` (and called before the
 * auth effects) so the effect order of the page is unchanged.
 */
export function useSocketSenders(socketRef: MutableRefObject<WebSocket | null>) {
  function sendAuthToken(token: string) {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: MESSAGE_TYPES.AUTH,
        token,
      })
    );
  }

  function sendDifficultyMode(enabled: boolean) {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
    socketRef.current.send(
      JSON.stringify({
        type: MESSAGE_TYPES.DIFFICULTY_MODE,
        enabled,
      })
    );
  }

  return { sendAuthToken, sendDifficultyMode };
}

export interface UseAgentSocketParams {
  refs: Pick<
    CallRefs,
    | "socketRef"
    | "reconnectAttemptRef"
    | "reconnectTimerRef"
    | "authTokenRef"
    | "autoDifficultyEnabledRef"
    | "agentSpeakingRef"
    | "ignoreAgentAudioRef"
    | "bargeInCooldownRef"
    | "bargeInHitCountRef"
    | "bargeInTriggeredRef"
    | "bargeInEnableAtRef"
    | "audioContextRef"
    | "audioQueueRef"
    | "isPlayingRef"
  >;
  coachHintsEnabledRef: MutableRefObject<boolean>;
  /** UI mirror of `reconnectAttemptRef` so the "Reload" button re-renders when the last attempt is reached. */
  setReconnectAttempts: Dispatch<SetStateAction<number>>;
  setStatus: Dispatch<SetStateAction<ConnectionStatus>>;
  setErrorBanner: Dispatch<SetStateAction<string>>;
  setSuccessBanner: Dispatch<SetStateAction<string>>;
  setDifficultyLevel: Dispatch<SetStateAction<string>>;
  setAutoDifficultyEnabled: Dispatch<SetStateAction<boolean>>;
  setLatency: Dispatch<SetStateAction<number | null>>;
  setAgentSpeaking: Dispatch<SetStateAction<boolean>>;
  setPartialTranscript: Dispatch<SetStateAction<string>>;
  setConversation: Dispatch<SetStateAction<ChatMessage[]>>;
  setFeedback: Dispatch<SetStateAction<FeedbackPayload | null>>;
  setCallMetrics: Dispatch<SetStateAction<{ duration: number; turns: number } | null>>;
  setSessionMetrics: Dispatch<SetStateAction<SessionConversationMetrics | null>>;
  setSessionAudioMetrics: Dispatch<SetStateAction<SessionAudioMetrics | null>>;
  setCallEnded: Dispatch<SetStateAction<boolean>>;
  setLatestSessionId: Dispatch<SetStateAction<string | number | null>>;
  ensurePlaybackContextReady: () => void;
  base64ToFloat32Array: (base64: string, sampleRate: number) => Float32Array;
  playAudioQueue: () => Promise<void>;
  stopAgentPlayback: () => void;
  showCoachHint: (text: string) => void;
  clearCoachHint: () => void;
  fetchLatestSessionId: () => Promise<void>;
  sendAuthToken: (token: string) => void;
  sendDifficultyMode: (enabled: boolean) => void;
  stopRecording: () => Promise<void>;
}

/**
 * WebSocket lifecycle: connect, exponential back-off reconnect (1 s · 2^n, capped at 30 s, 8 attempts), the
 * `onmessage` dispatcher and teardown. Moved verbatim from app/page.tsx.
 *
 * The effect has `[]` deps on purpose (one socket per mount) so, exactly as before, every callback it closes over
 * is the one from the first render. This hook must be called from the page component (via `useCallSession`),
 * never from a child that can unmount, or the call would drop.
 */
export function useAgentSocket({
  refs,
  coachHintsEnabledRef,
  setReconnectAttempts,
  setStatus,
  setErrorBanner,
  setSuccessBanner,
  setDifficultyLevel,
  setAutoDifficultyEnabled,
  setLatency,
  setAgentSpeaking,
  setPartialTranscript,
  setConversation,
  setFeedback,
  setCallMetrics,
  setSessionMetrics,
  setSessionAudioMetrics,
  setCallEnded,
  setLatestSessionId,
  ensurePlaybackContextReady,
  base64ToFloat32Array,
  playAudioQueue,
  stopAgentPlayback,
  showCoachHint,
  clearCoachHint,
  fetchLatestSessionId,
  sendAuthToken,
  sendDifficultyMode,
  stopRecording,
}: UseAgentSocketParams) {
  const {
    socketRef,
    reconnectAttemptRef,
    reconnectTimerRef,
    authTokenRef,
    autoDifficultyEnabledRef,
    agentSpeakingRef,
    ignoreAgentAudioRef,
    bargeInCooldownRef,
    bargeInHitCountRef,
    bargeInTriggeredRef,
    bargeInEnableAtRef,
    audioContextRef,
    audioQueueRef,
    isPlayingRef,
  } = refs;

  useEffect(() => {
    let unmounted = false;

    function connectWebSocket() {
      if (unmounted) return;
      const socket = new WebSocket(WS_URL);
      socketRef.current = socket;
      setStatus("connecting");

      socket.onopen = () => {
        if (unmounted) { socket.close(); return; }
        setStatus("connected");
        setErrorBanner("");
        setSuccessBanner("Connected to server");
        setTimeout(() => setSuccessBanner(""), 2000);
        reconnectAttemptRef.current = 0;
        setReconnectAttempts(0);
        if (authTokenRef.current) {
          sendAuthToken(authTokenRef.current);
        }
        sendDifficultyMode(autoDifficultyEnabledRef.current);
      };

      socket.onclose = () => {
        if (unmounted) return;
        setStatus("disconnected");
        scheduleReconnect();
      };

      socket.onerror = () => {
        if (unmounted) return;
        setStatus("disconnected");
        // onclose will fire after onerror — reconnect scheduled there.
      };

      socket.onmessage = (event) => {
      const parsed: AgentMessage | null = safeParse(event.data);
      if (!parsed) {
        console.warn("Ignoring malformed message from agent");
        return;
      }

      switch (parsed.type) {
        case MESSAGE_TYPES.AGENT_CONNECTED: {
          console.log("Agent connected message received");
          break;
        }
        case MESSAGE_TYPES.DIFFICULTY_ASSIGNED: {
          if (typeof parsed.level === "string") {
            setDifficultyLevel(parsed.level);
          }
          if (typeof parsed.autoEnabled === "boolean") {
            setAutoDifficultyEnabled(parsed.autoEnabled);
          }
          break;
        }
        case MESSAGE_TYPES.PING: {
          // Respond immediately so the server can measure round-trip time.
          socket.send(
            JSON.stringify({
              type: MESSAGE_TYPES.PONG,
              timestamp: parsed.timestamp,
            })
          );
          if (typeof parsed.timestamp === "number") {
            setLatency(Date.now() - parsed.timestamp);
          }
          break;
        }
        case MESSAGE_TYPES.PONG: {
          // Optional: if the server ever echoes a pong, show latency.
          if (typeof parsed.timestamp === "number") {
            setLatency(Date.now() - parsed.timestamp);
          }
          break;
        }
        case MESSAGE_TYPES.USER_AUDIO_START: {
          // TODO: When mic capture is added, send start to server before streaming chunks.
          console.log("User audio start placeholder received");
          break;
        }
        case MESSAGE_TYPES.USER_AUDIO_CHUNK: {
          // TODO: Forward actual mic PCM chunks in later phase.
          console.log("User audio chunk placeholder received");
          break;
        }
        case MESSAGE_TYPES.USER_AUDIO_END: {
          // TODO: Signal end of user utterance once capture stops.
          console.log("User audio end placeholder received");
          break;
        }
        case MESSAGE_TYPES.AGENT_AUDIO_START: {
          setAgentSpeaking(true);
          agentSpeakingRef.current = true;
          ensurePlaybackContextReady();
          ignoreAgentAudioRef.current = false;
          bargeInCooldownRef.current = false;
          bargeInHitCountRef.current = 0;
          bargeInTriggeredRef.current = false;
          bargeInEnableAtRef.current = Date.now() + BARGE_IN_GRACE_MS;
          audioQueueRef.current = [];
          console.log("Agent audio start received");
          break;
        }
        case MESSAGE_TYPES.AGENT_AUDIO_CHUNK: {
          if (ignoreAgentAudioRef.current) {
            // Ignore any late-arriving chunks after barge-in.
            break;
          }
          if (typeof parsed.payload === "string" && typeof parsed.sampleRate === "number") {
            try {
              ensurePlaybackContextReady();
              console.log(`[audio] Received chunk: ${parsed.payload.length} chars, ${parsed.sampleRate}Hz`);
              const floats = base64ToFloat32Array(parsed.payload, parsed.sampleRate);
              console.log(`[audio] Decoded ${floats.length} samples`);
              if (!audioContextRef.current) {
                audioContextRef.current = new AudioContext();
              }
              const buffer = audioContextRef.current.createBuffer(1, floats.length, parsed.sampleRate);
              // Ensure floats uses ArrayBuffer, not SharedArrayBuffer 
              // ignore
              const floatsFixed = new Float32Array(floats.length);
              floatsFixed.set(floats);
              buffer.copyToChannel(floatsFixed, 0);
              audioQueueRef.current.push(buffer);
              console.log(`[audio] Buffer added to queue. Queue length: ${audioQueueRef.current.length}`);
              // Start playback if not already playing.
              if (!isPlayingRef.current) {
                playAudioQueue();
              }
            } catch (err) {
              console.error("Failed to decode agent audio chunk:", err);
            }
          }
          break;
        }
        case MESSAGE_TYPES.AGENT_AUDIO_END: {
          console.log("Agent audio end received");
          // Playback may still continue from buffered chunks; keep agentSpeakingRef true until queue drains.
          if (!isPlayingRef.current && audioQueueRef.current.length === 0) {
            setAgentSpeaking(false);
            agentSpeakingRef.current = false;
          }
          break;
        }
        case MESSAGE_TYPES.AGENT_INTERRUPT: {
          // Barge-in: backend confirmed interruption — stop all playback immediately.
          console.log("[barge-in] Agent interrupt received — stopping playback");
          bargeInTriggeredRef.current = true;
          stopAgentPlayback();
          break;
        }
        case MESSAGE_TYPES.STT_PARTIAL: {
          // Update live transcript as user speaks.
          if (typeof parsed.text === "string") {
            setPartialTranscript(parsed.text);
          }
          break;
        }
        case MESSAGE_TYPES.STT_FINAL: {
          // Finalize the user transcript.
          // Append to the existing "you" bubble if the user is still speaking
          // (i.e. the last message is already from "you"), so a single
          // continuous utterance doesn't split into many boxes.
          if (typeof parsed.text === "string") {
            const text = parsed.text;
            setPartialTranscript("");
            setConversation((prev) => {
              if (prev.length > 0 && prev[prev.length - 1].speaker === "you") {
                const updated = [...prev];
                updated[updated.length - 1] = {
                  ...updated[updated.length - 1],
                  text: `${updated[updated.length - 1].text} ${text}`,
                };
                return updated;
              }
              return [...prev, { speaker: "you", text }];
            });
            console.log("Final transcript:", text);
          }
          break;
        }
        case MESSAGE_TYPES.AGENT_TEXT: {
          if (typeof parsed.text === "string") {
            const text = parsed.text;
            setConversation((prev) => [...prev, { speaker: "customer", text }]);
          }
          break;
        }
        case MESSAGE_TYPES.COACH_HINT: {
          if (coachHintsEnabledRef.current && typeof parsed.text === "string") {
            showCoachHint(parsed.text);
          }
          break;
        }
        case MESSAGE_TYPES.CALL_FEEDBACK: {
          if (parsed.payload && typeof parsed.payload === "object") {
            setFeedback(parsed.payload as FeedbackPayload);
            setCallMetrics({
              duration: typeof parsed.callDurationMs === "number" ? parsed.callDurationMs : 0,
              turns: typeof parsed.turnCount === "number" ? parsed.turnCount : 0,
            });
            if (parsed.conversationMetrics && typeof parsed.conversationMetrics === "object") {
              setSessionMetrics(parsed.conversationMetrics as SessionConversationMetrics);
            }
            if (parsed.audioMetrics && typeof parsed.audioMetrics === "object") {
              setSessionAudioMetrics(parsed.audioMetrics as SessionAudioMetrics);
            }
            setCallEnded(true);
            clearCoachHint();
            setLatestSessionId(null);
            fetchLatestSessionId();
            console.log("Call feedback received", parsed.payload);
          }
          break;
        }
        default: {
          console.log("Message from agent:", event.data);
        }
      }
    };
    } // end connectWebSocket

    function scheduleReconnect() {
      if (unmounted) return;
      const attempt = reconnectAttemptRef.current;
      if (attempt >= MAX_RECONNECT_ATTEMPTS) {
        setErrorBanner("Connection lost. Please refresh the page.");
        return;
      }
      const delay = Math.min(BASE_RECONNECT_DELAY_MS * 2 ** attempt, 30000);
      reconnectAttemptRef.current = attempt + 1;
      setReconnectAttempts(attempt + 1);
      setErrorBanner(`Connection lost — reconnecting in ${Math.round(delay / 1000)}s (attempt ${attempt + 1}/${MAX_RECONNECT_ATTEMPTS})...`);
      reconnectTimerRef.current = setTimeout(() => {
        if (!unmounted) connectWebSocket();
      }, delay);
    }

    connectWebSocket();

    return () => {
      unmounted = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      // Ensure we stop any active recording when the component unmounts.
      stopRecording();
      // PHASE5-FIX-3: also close the playback AudioContext (it was leaked on unmount before). Same pattern as
      // PHASE5-FIX-1: the refs are stable, so reading them here is not a stale closure.
      const playbackContext = audioContextRef.current;
      if (playbackContext) {
        // A running `playAudioQueue` loop must end instead of touching the closed context: empty the queue it drains.
        audioQueueRef.current = [];
        audioContextRef.current = null;
        playbackContext.close().catch(() => {
          /* already closed */
        });
      }
      socketRef.current?.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
