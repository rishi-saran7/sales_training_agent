import type { MutableRefObject } from "react";

export type RecordingHandles = {
  audioContext: AudioContext;
  mediaStream: MediaStream;
  sourceNode: MediaStreamAudioSourceNode;
  workletNode: AudioWorkletNode;
  silentGain: GainNode;
};

/**
 * Every ref the live call touches. They are all created once, by `useCallSession`, which runs inside the
 * page component — so the WebSocket / AudioContext / mic handles are owned by a component that never
 * unmounts while the call screen is open. Sub-hooks only receive them.
 */
export type CallRefs = {
  reconnectAttemptRef: MutableRefObject<number>;
  reconnectTimerRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  recordingRef: MutableRefObject<RecordingHandles | null>;
  socketRef: MutableRefObject<WebSocket | null>;
  audioContextRef: MutableRefObject<AudioContext | null>;
  audioQueueRef: MutableRefObject<AudioBuffer[]>;
  isPlayingRef: MutableRefObject<boolean>;
  /** Ref to currently playing source for barge-in stop. */
  currentSourceRef: MutableRefObject<AudioBufferSourceNode | null>;
  /** Ref mirror of agentSpeaking for use inside worklet callback. */
  agentSpeakingRef: MutableRefObject<boolean>;
  /** Ignore incoming agent audio after barge-in. */
  ignoreAgentAudioRef: MutableRefObject<boolean>;
  /** Prevent repeated interrupt spam per utterance. */
  bargeInCooldownRef: MutableRefObject<boolean>;
  /** Count consecutive frames over threshold. */
  bargeInHitCountRef: MutableRefObject<number>;
  /** Track if barge-in actually fired for this utterance. */
  bargeInTriggeredRef: MutableRefObject<boolean>;
  /** Timestamp after which barge-in is allowed for this utterance. */
  bargeInEnableAtRef: MutableRefObject<number>;
  autoDifficultyEnabledRef: MutableRefObject<boolean>;
  authTokenRef: MutableRefObject<string>;
};
