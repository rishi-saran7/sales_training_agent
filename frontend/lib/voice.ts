// Display-only mirror of backend/src/ttsClient.js `selectVoice(persona_sex, persona_age)`.
// The backend is the source of truth; keep the bands in sync with it.

export type VoiceChoice = {
  /** e.g. "Female · 31–50", or "Default voice" when sex is not male/female. */
  label: string;
  /** Deepgram voice name without the "aura-" prefix/"-en" suffix, e.g. "Asteria". */
  voice: string;
  isDefault: boolean;
};

const VOICES = {
  female: { young: "Stella", mid: "Asteria", senior: "Hera" },
  male: { young: "Orpheus", mid: "Orion", senior: "Zeus" },
} as const;

const BAND_LABEL = { young: "18–30", mid: "31–50", senior: "51+" } as const;

export function describeVoice(sex: string, ageText: string): VoiceChoice {
  const normalisedSex = typeof sex === "string" ? sex.toLowerCase().trim() : "";
  const ageMatch = typeof ageText === "string" ? ageText.match(/\d+/) : null;
  // Same fallback as the backend: no number in the age text means 35.
  const age = ageMatch ? parseInt(ageMatch[0], 10) : 35;

  if (normalisedSex === "female" || normalisedSex === "male") {
    const band = age <= 30 ? "young" : age <= 50 ? "mid" : "senior";
    return {
      label: `${normalisedSex === "female" ? "Female" : "Male"} · ${BAND_LABEL[band]}`,
      voice: VOICES[normalisedSex][band],
      isDefault: false,
    };
  }
  return { label: "Default voice", voice: "Asteria", isDefault: true };
}
