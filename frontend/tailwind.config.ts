import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

/**
 * Every colour resolves to a CSS variable declared in app/globals.css (single source of truth).
 * `token()` keeps Tailwind's opacity modifiers working (`bg-primary/90`) on plain-hex variables
 * by using color-mix, so no hex-alpha string concatenation is ever needed.
 */
type ColorFn = ({ opacityValue }: { opacityValue?: string }) => string;

// Tailwind accepts color functions at runtime, but its typings only model string values.
const token = (name: string): string => {
  const fn: ColorFn = ({ opacityValue }) => {
    if (opacityValue === undefined) return `var(--${name})`;
    const alpha = Number(opacityValue);
    // `bg-primary` passes "var(--tw-bg-opacity)" (NaN) → solid colour; `bg-primary/90` passes "0.9".
    if (Number.isNaN(alpha) || alpha >= 1) return `var(--${name})`;
    return `color-mix(in srgb, var(--${name}) ${alpha * 100}%, transparent)`;
  };
  return fn as unknown as string;
};

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    screens: {
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
      "2xl": "1536px",
      // Touch devices always get the 44px minimum target size.
      coarse: { raw: "(pointer: coarse)" },
    },
    // Type scale: 12 / 13 / 14 (body) / 16 / 22 / 28 (page H1) / 30 (KPI numbers).
    fontSize: {
      xs: ["12px", { lineHeight: "16px" }],
      sm: ["13px", { lineHeight: "18px" }],
      base: ["14px", { lineHeight: "20px" }],
      lg: ["16px", { lineHeight: "24px" }],
      xl: ["22px", { lineHeight: "28px" }],
      "2xl": ["28px", { lineHeight: "34px" }],
      "3xl": ["30px", { lineHeight: "36px" }],
    },
    // Radius: 8 inputs/small buttons · 10 buttons · 14 KPI cards · 16 section cards · 999 badges/toggles.
    borderRadius: {
      none: "0",
      sm: "6px",
      DEFAULT: "8px",
      md: "8px",
      lg: "10px",
      xl: "14px",
      "2xl": "16px",
      full: "9999px",
    },
    extend: {
      colors: {
        // ── Design-system tokens ──
        bg: token("bg"),
        sidebar: token("sidebar"),
        surface: token("surface"),
        "surface-2": token("surface-2"),
        inset: token("inset"),
        "border-strong": token("border-strong"),
        "nav-active": token("nav-active"),
        text: token("text"),
        "text-secondary": token("text-secondary"),
        "text-muted": token("text-muted"),
        "primary-fg": token("primary-fg"),
        "primary-soft": token("primary-soft"),
        success: { DEFAULT: token("success"), fg: token("success-fg"), soft: token("success-soft"), line: token("success-line") },
        warning: { DEFAULT: token("warning"), fg: token("warning-fg"), soft: token("warning-soft"), line: token("warning-line") },
        danger: { DEFAULT: token("danger"), fg: token("danger-fg"), soft: token("danger-soft"), line: token("danger-line") },
        customer: { DEFAULT: token("customer"), fg: token("customer-fg"), soft: token("customer-soft") },
        "you-bubble": token("you-bubble"),
        "customer-bubble": token("customer-bubble"),
        "neutral-soft": token("neutral-soft"),
        // Complaint status pairs (bg + fg as separate tokens).
        status: {
          "open-bg": token("status-open-bg"),
          "open-fg": token("status-open-fg"),
          "progress-bg": token("status-progress-bg"),
          "progress-fg": token("status-progress-fg"),
          "resolved-bg": token("status-resolved-bg"),
          "resolved-fg": token("status-resolved-fg"),
          "closed-bg": token("status-closed-bg"),
          "closed-fg": token("status-closed-fg"),
        },
        // ── shadcn/ui variable names, mapped to the tokens above in globals.css ──
        border: token("border"),
        input: token("input"),
        ring: token("ring"),
        background: token("background"),
        foreground: token("foreground"),
        primary: { DEFAULT: token("primary"), foreground: token("primary-foreground") },
        secondary: { DEFAULT: token("secondary"), foreground: token("secondary-foreground") },
        destructive: { DEFAULT: token("destructive"), foreground: token("destructive-foreground") },
        muted: { DEFAULT: token("muted"), foreground: token("muted-foreground") },
        accent: { DEFAULT: token("accent"), foreground: token("accent-foreground") },
        popover: { DEFAULT: token("popover"), foreground: token("popover-foreground") },
        card: { DEFAULT: token("card"), foreground: token("card-foreground") },
      },
      keyframes: {
        // Decorative "mic is live" equaliser bars (call dock).
        "mic-bar": {
          "0%, 100%": { transform: "scaleY(0.3)" },
          "50%": { transform: "scaleY(1)" },
        },
      },
      animation: {
        "mic-bar": "mic-bar 900ms ease-in-out infinite",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "-apple-system", "sans-serif"],
        grotesk: ["var(--font-grotesk)", "var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [animate],
};

export default config;
