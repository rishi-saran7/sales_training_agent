"use client";

import { useEffect, useRef } from "react";
import type { Dispatch, SetStateAction } from "react";

import type { CustomScenarioItem, MicStatus, StartRecordingOptions } from "@/lib/types";
import { MESSAGE_TYPES } from "@/lib/wsMessages";

import {
  BARGE_IN_ENERGY_THRESHOLD,
  BARGE_IN_HITS_REQUIRED,
  CHUNK_DURATION_MS,
  MIC_DENIED_MESSAGE,
  TARGET_SAMPLE_RATE,
} from "./constants";
import type { CallRefs } from "./types";
import { useMicPermission } from "./useMicPermission";

export interface UseMicCaptureParams {
  refs: Pick<
    CallRefs,
    | "recordingRef"
    | "socketRef"
    | "audioContextRef"
    | "bargeInCooldownRef"
    | "bargeInHitCountRef"
    | "bargeInTriggeredRef"
    | "bargeInEnableAtRef"
    | "authTokenRef"
  >;
  micStatus: MicStatus;
  agentSpeaking: boolean;
  scenarioLocked: boolean;
  selectedCustomScenario: CustomScenarioItem | null;
  activeStandardScenario: { id: string };
  setMicStatus: Dispatch<SetStateAction<MicStatus>>;
  setPartialTranscript: Dispatch<SetStateAction<string>>;
  setErrorBanner: Dispatch<SetStateAction<string>>;
  setScenarioLocked: Dispatch<SetStateAction<boolean>>;
  enableAudio: () => Promise<void>;
  stopAgentPlayback: () => void;
  isAgentAudioActive: () => boolean;
  sendAuthToken: (token: string) => void;
}

// Basic base64 helper for binary payloads over JSON WebSocket messages.
function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Microphone capture: getUserMedia + AudioWorklet wiring, PCM chunk streaming, and RMS barge-in detection
 * (threshold 0.035, 4 consecutive frames, 500 ms grace, per-utterance cooldown). Moved verbatim from app/page.tsx.
 *
 * `startRecording` must stay in the call chain of a click handler: `enableAudio()` (AudioContext) and
 * `getUserMedia` need the user gesture.
 */
export function useMicCapture({
  refs,
  micStatus,
  agentSpeaking,
  scenarioLocked,
  selectedCustomScenario,
  activeStandardScenario,
  setMicStatus,
  setPartialTranscript,
  setErrorBanner,
  setScenarioLocked,
  enableAudio,
  stopAgentPlayback,
  isAgentAudioActive,
  sendAuthToken,
}: UseMicCaptureParams) {
  const {
    recordingRef,
    socketRef,
    audioContextRef,
    bargeInCooldownRef,
    bargeInHitCountRef,
    bargeInTriggeredRef,
    bargeInEnableAtRef,
    authTokenRef,
  } = refs;

  // PHASE5-FIX-1 (stale closure): ref mirror of micStatus. The socket effect has `[]` deps, so its unmount cleanup
  // calls the first-render `stopRecording`, whose `micStatus` was frozen at "idle" — the guard below always returned
  // and the mic kept running after leaving the page. Reading the ref makes that cleanup really stop the tracks.
  const micStatusRef = useRef<MicStatus>(micStatus);
  useEffect(() => {
    micStatusRef.current = micStatus;
  }, [micStatus]);

  // Live microphone permission (Part D). A reading of "denied" is acted on at Start (below) and when the user flips
  // the setting while the page is open: block -> stop any recording and show the error; allow -> clear that error.
  const { permission, permissionRef, changedLive } = useMicPermission();
  useEffect(() => {
    if (!changedLive) return;
    if (permission === "denied") {
      if (micStatusRef.current === "recording") void stopRecording();
      setMicStatus("error");
      setErrorBanner(MIC_DENIED_MESSAGE);
    } else {
      setErrorBanner((current) => (current === MIC_DENIED_MESSAGE ? "" : current));
      setMicStatus((current) => (current === "error" ? "idle" : current));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [permission, changedLive]);

  async function startRecording(options: StartRecordingOptions = {}) {
    const { allowImmediateInterrupt = true } = options;
    if (micStatus === "recording") return;
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      setErrorBanner("Not connected to the server. Reconnecting...");
      return;
    }

    // Blocked in the browser: say so right away and do not even call getUserMedia. (Read from the live ref, not an
    // await, so the click's user gesture is still intact for the AudioContext below.)
    if (permissionRef.current === "denied") {
      setMicStatus("error");
      setErrorBanner(MIC_DENIED_MESSAGE);
      return;
    }

    // Never reuse a previous recording: release anything left over before asking for a fresh stream.
    if (recordingRef.current) {
      const stale = recordingRef.current;
      recordingRef.current = null;
      stale.mediaStream.getTracks().forEach((track) => track.stop());
      stale.audioContext.close().catch(() => {
        /* already closed */
      });
    }

    await enableAudio();

    if (!scenarioLocked) {
      if (!selectedCustomScenario) {
        socketRef.current.send(
          JSON.stringify({
            type: MESSAGE_TYPES.SCENARIO_SELECT,
            scenarioId: activeStandardScenario.id,
          })
        );
      }
      setScenarioLocked(true);
    }

    // Barge-in: if agent is speaking when user starts recording, interrupt immediately.
    if (allowImmediateInterrupt && agentSpeaking) {
      console.log("[barge-in] User started recording while agent speaking — interrupting");
      bargeInTriggeredRef.current = true;
      stopAgentPlayback();
      socketRef.current.send(
        JSON.stringify({ type: MESSAGE_TYPES.USER_INTERRUPT })
      );
    }

    // Resume audio context on user interaction to ensure browser allows playback.
    if (audioContextRef.current && audioContextRef.current.state === "suspended") {
      await audioContextRef.current.resume();
      console.log("[audio] AudioContext resumed");
    }

    // Declared outside the try so a failure half-way (e.g. the worklet cannot load) still releases the microphone.
    let mediaStream: MediaStream | null = null;
    let audioContext: AudioContext | null = null;
    try {
      // A fresh stream for every recording start.
      mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });

      // Use AudioWorklet for low-latency processing; it stays on the audio rendering thread.
      audioContext = new AudioContext();
      await audioContext.audioWorklet.addModule("/audio-worklet.js");

      const sourceNode = audioContext.createMediaStreamSource(mediaStream);
      const workletNode = new AudioWorkletNode(audioContext, "pcm-worklet", {
        processorOptions: {
          targetSampleRate: TARGET_SAMPLE_RATE,
          chunkDurationMs: CHUNK_DURATION_MS,
        },
      });

      // Keep the graph alive without playing audio back to the user.
      const silentGain = audioContext.createGain();
      silentGain.gain.value = 0;
      sourceNode.connect(workletNode).connect(silentGain).connect(audioContext.destination);

      workletNode.port.onmessage = (event) => {
        if (event.data?.type === "chunk" && event.data?.payload instanceof ArrayBuffer) {
          // Barge-in detection: compute RMS energy of audio chunk to detect user speech.
          // TODO: Partial sentence recovery — save interrupted agent text for context.
          if (
            isAgentAudioActive() &&
            !bargeInCooldownRef.current &&
            Date.now() >= bargeInEnableAtRef.current
          ) {
            const pcm16 = new Int16Array(event.data.payload);
            let sumSquares = 0;
            for (let i = 0; i < pcm16.length; i++) {
              const normalized = pcm16[i] / 32768.0;
              sumSquares += normalized * normalized;
            }
            const rms = Math.sqrt(sumSquares / pcm16.length);

            if (rms > BARGE_IN_ENERGY_THRESHOLD) {
              bargeInHitCountRef.current += 1;
              if (bargeInHitCountRef.current >= BARGE_IN_HITS_REQUIRED) {
                console.log(`[barge-in] Speech detected (RMS: ${rms.toFixed(4)}), interrupting agent`);
                bargeInTriggeredRef.current = true;
                stopAgentPlayback();
                socketRef.current?.send(
                  JSON.stringify({ type: MESSAGE_TYPES.USER_INTERRUPT })
                );
                bargeInCooldownRef.current = true;
              }
            } else {
              bargeInHitCountRef.current = 0;
            }
          }

          const base64Audio = bufferToBase64(event.data.payload);
          socketRef.current?.send(
            JSON.stringify({
              type: MESSAGE_TYPES.USER_AUDIO_CHUNK,
              payload: base64Audio,
              format: "pcm16",
              sampleRate: TARGET_SAMPLE_RATE,
            })
          );
        }
      };

      // Notify backend that a user utterance is beginning.
      if (authTokenRef.current) {
        sendAuthToken(authTokenRef.current);
      }
      socketRef.current.send(
        JSON.stringify(
          selectedCustomScenario
            ? {
                type: MESSAGE_TYPES.USER_AUDIO_START,
                format: "pcm16",
                sampleRate: TARGET_SAMPLE_RATE,
                scenario: "custom",
                customScenarioId: selectedCustomScenario.id,
              }
            : {
                type: MESSAGE_TYPES.USER_AUDIO_START,
                format: "pcm16",
                sampleRate: TARGET_SAMPLE_RATE,
              }
        )
      );

      recordingRef.current = { audioContext, mediaStream, sourceNode, workletNode, silentGain };
      setMicStatus("recording");
      setPartialTranscript(""); // Clear previous partial transcript when starting new recording.
    } catch (error) {
      console.error("Unable to start microphone capture", error);
      mediaStream?.getTracks().forEach((track) => track.stop());
      audioContext?.close().catch(() => {
        /* already closed */
      });
      setMicStatus("error");
      setErrorBanner(MIC_DENIED_MESSAGE);
    }
  }

  async function stopRecording() {
    if (micStatusRef.current !== "recording") return; // PHASE5-FIX-1 (was: micStatus !== "recording")

    const handles = recordingRef.current;
    if (handles) {
      // Flush any remaining buffered samples in the worklet.
      handles.workletNode.port.postMessage({ type: "flush" });

      handles.mediaStream.getTracks().forEach((track) => track.stop());
      handles.workletNode.disconnect();
      handles.sourceNode.disconnect();
      handles.silentGain.disconnect();
      await handles.audioContext.close();
      recordingRef.current = null;
    }

    socketRef.current?.send(
      JSON.stringify({
        type: MESSAGE_TYPES.USER_AUDIO_END,
        format: "pcm16",
        sampleRate: TARGET_SAMPLE_RATE,
      })
    );

    setPartialTranscript(""); // Clear partial transcript when stopping recording.
    setMicStatus("idle");
  }

  return { startRecording, stopRecording };
}
