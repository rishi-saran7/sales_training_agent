// Constants moved verbatim from app/page.tsx (Phase 5 Part A). Values are the wire/audio contract:
// do not change them without changing the backend and public/audio-worklet.js.

// Shared constant so the WebSocket client points at the backend dev server.
export const WS_URL = process.env.NEXT_PUBLIC_WS_URL || "ws://localhost:3001";
export const TARGET_SAMPLE_RATE = 16000;
export const CHUNK_DURATION_MS = 32; // 20–40 ms target; 32 ms is a balanced middle.

export const MAX_RECONNECT_ATTEMPTS = 8;
export const BASE_RECONNECT_DELAY_MS = 1000; // exponential back-off base

// TODO: Adaptive interruption thresholds — adjust BARGE_IN_ENERGY_THRESHOLD based on ambient noise levels.
export const BARGE_IN_ENERGY_THRESHOLD = 0.035; // RMS energy threshold to detect user speech during agent playback.
export const BARGE_IN_HITS_REQUIRED = 4; // Require consecutive frames over threshold to trigger barge-in.
export const BARGE_IN_GRACE_MS = 500; // Short grace window to avoid false triggers on agent start.

export const SCENARIOS = [
  {
    id: "price_sensitive_small_business",
    name: "Price-Sensitive Small Business",
    description: "Owner focused on cost, quick ROI, and limited budget.",
  },
  {
    id: "enterprise_procurement_officer",
    name: "Enterprise Procurement Officer",
    description: "Procurement lead focused on compliance and contracts.",
  },
  {
    id: "angry_existing_customer",
    name: "Angry Existing Customer",
    description: "Upset customer with a recent issue and low patience.",
  },
  {
    id: "cold_uninterested_prospect",
    name: "Cold Uninterested Prospect",
    description: "Busy prospect with low interest and short attention span.",
  },
];

/** Shown when the microphone cannot be used. Same wording the call screen has always used. */
export const MIC_DENIED_MESSAGE =
  "Microphone access failed. Please check your browser permissions and try again.";
/** Short instructions that accompany MIC_DENIED_MESSAGE. */
export const MIC_ALLOW_HINT =
  "How to allow: click the icon to the left of the web address → Site settings → Microphone → Allow, then press Start speaking again.";
