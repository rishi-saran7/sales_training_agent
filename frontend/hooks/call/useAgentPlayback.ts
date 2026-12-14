"use client";

import type { Dispatch, SetStateAction } from "react";

import type { CallRefs } from "./types";

export interface UseAgentPlaybackParams {
  refs: Pick<
    CallRefs,
    | "audioContextRef"
    | "audioQueueRef"
    | "isPlayingRef"
    | "currentSourceRef"
    | "agentSpeakingRef"
    | "ignoreAgentAudioRef"
  >;
  setAgentSpeaking: Dispatch<SetStateAction<boolean>>;
  setAudioEnabled: Dispatch<SetStateAction<boolean>>;
}

/**
 * Agent audio playback: decode, queue, play, stop (barge-in) and the playback AudioContext.
 * Moved verbatim from app/page.tsx; the refs/state setters are owned by `useCallSession`.
 *
 * `enableAudio` creates/resumes the AudioContext and must only ever be reached from a click handler
 * (browser autoplay policy) — `useCallSession` keeps it in the `startRecording` / "Enable Audio" call chains.
 */
export function useAgentPlayback({ refs, setAgentSpeaking, setAudioEnabled }: UseAgentPlaybackParams) {
  const {
    audioContextRef,
    audioQueueRef,
    isPlayingRef,
    currentSourceRef,
    agentSpeakingRef,
    ignoreAgentAudioRef,
  } = refs;

  function isAgentAudioActive() {
    return agentSpeakingRef.current || isPlayingRef.current || audioQueueRef.current.length > 0;
  }

  // Helper to decode base64 audio to PCM16 samples.
  function base64ToFloat32Array(base64: string, sampleRate: number): Float32Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    // Convert PCM16 (int16) to Float32 for Web Audio API.
    // Ensure buffer is ArrayBuffer, not SharedArrayBuffer
    const arrayBuffer = bytes.buffer instanceof ArrayBuffer ? bytes.buffer : new ArrayBuffer(bytes.length);
    if (!(bytes.buffer instanceof ArrayBuffer)) {
      new Uint8Array(arrayBuffer).set(bytes);
    }
    const samples = new Int16Array(arrayBuffer);
    const floats = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      floats[i] = samples[i] / 32768.0;
    }
    return floats;
  }

  // Stop all agent audio playback immediately (barge-in).
  function stopAgentPlayback() {
    // Stop currently playing audio source.
    if (currentSourceRef.current) {
      try {
        currentSourceRef.current.onended = null; // Prevent resolve callback.
        currentSourceRef.current.stop();
      } catch (_) { /* already stopped */ }
      currentSourceRef.current = null;
    }
    // Clear queued buffers.
    audioQueueRef.current = [];
    isPlayingRef.current = false;
    setAgentSpeaking(false);
    agentSpeakingRef.current = false;
    ignoreAgentAudioRef.current = true;
    console.log("[barge-in] Agent audio playback stopped");
  }

  // Play audio chunks from queue sequentially.
  async function playAudioQueue() {
    if (isPlayingRef.current || audioQueueRef.current.length === 0) return;
    isPlayingRef.current = true;
    agentSpeakingRef.current = true;

    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }

    // Ensure audio context is running.
    if (audioContextRef.current.state === "suspended") {
      await audioContextRef.current.resume();
    }

    console.log(`[audio] Playing ${audioQueueRef.current.length} audio buffers`);

    while (audioQueueRef.current.length > 0) {
      const buffer = audioQueueRef.current.shift();
      if (!buffer) continue;

      console.log(`[audio] Playing buffer: ${buffer.duration.toFixed(2)}s, ${buffer.length} samples`);

      const source = audioContextRef.current.createBufferSource();
      source.buffer = buffer;
      source.connect(audioContextRef.current.destination);
      currentSourceRef.current = source; // Track for barge-in stop.
      source.start();

      // Wait for this chunk to finish before playing next.
      await new Promise<void>((resolve) => {
        source.onended = () => {
          console.log("[audio] Chunk finished");
          if (currentSourceRef.current === source) {
            currentSourceRef.current = null;
          }
          resolve();
        };
      });
    }

    console.log("[audio] All chunks played");
    isPlayingRef.current = false;
    setAgentSpeaking(false);
    agentSpeakingRef.current = false;
  }

  function ensurePlaybackContextReady() {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }
    if (audioContextRef.current.state === "suspended") {
      audioContextRef.current.resume().catch(() => {
        console.warn("[audio] Failed to resume playback context");
      });
    }
  }

  async function enableAudio() {
    if (!audioContextRef.current) {
      audioContextRef.current = new AudioContext();
    }
    if (audioContextRef.current.state === "suspended") {
      await audioContextRef.current.resume();
    }
    setAudioEnabled(true);
    console.log("[audio] Playback AudioContext enabled");
  }

  return {
    isAgentAudioActive,
    base64ToFloat32Array,
    stopAgentPlayback,
    playAudioQueue,
    ensurePlaybackContextReady,
    enableAudio,
  };
}
