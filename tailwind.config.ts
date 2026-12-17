import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#FFFFFF",
        mist: "#FBF7F3",
        ink: {
          900: "#17120F",
          800: "#241C17",
          700: "#3A2F28",
          600: "#4E4038",
          500: "#63534A",
          400: "#7A695D",
          300: "#A29386",
        },
        ember: {
          50: "#FFF7EF",
          100: "#FFEDDB",
          200: "#FFD9B4",
          300: "#FFBE80",
          400: "#FF9A46",
          500: "#F97316",
          600: "#E55D0A",
          700: "#BC4708",
        },
        line: "#EBE0D6",
        hair: "#F4ECE5",
      },
      fontSize: {
        // One scale for the whole product: 12, 13, 15, 20 and 44.
        xs: ["12px", { lineHeight: "16px" }],
        sm: ["13px", { lineHeight: "18px" }],
        base: ["15px", { lineHeight: "22px" }],
        xl: ["20px", { lineHeight: "26px" }],
        "4xl": ["44px", { lineHeight: "46px" }],
      },
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(26, 21, 18, 0.04), 0 8px 24px -12px rgba(26, 21, 18, 0.12)",
        lift: "0 2px 6px rgba(26, 21, 18, 0.06), 0 24px 48px -24px rgba(26, 21, 18, 0.28)",
        ring: "0 0 0 1px rgba(26, 21, 18, 0.06)",
      },
      keyframes: {
        drift: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1)" },
          "50%": { transform: "translate3d(3%, -4%, 0) scale(1.08)" },
        },
        driftSlow: {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale(1.05)" },
          "50%": { transform: "translate3d(-4%, 3%, 0) scale(1)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-160% 0" },
          "100%": { backgroundPosition: "260% 0" },
        },
      },
      animation: {
        drift: "drift 18s ease-in-out infinite",
        driftSlow: "driftSlow 24s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};

export default config;
