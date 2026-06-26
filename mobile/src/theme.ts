// Hope's Musicbox (mobile) — Theme
// Mirrors the web app's purple-accent dark theme.

export const theme = {
  colors: {
    background: "#0d0b12",
    surface: "#17131f",
    surfaceAlt: "#1f1a2a",
    card: "#1c1726",
    primary: "#9d5ce6", // purple — matches web oklch(0.62 0.22 300)
    primaryMuted: "rgba(157, 92, 230, 0.18)",
    primaryFaint: "rgba(157, 92, 230, 0.08)",
    foreground: "#f5f3f8",
    muted: "#a89fb8",
    mutedFaint: "#6b6480",
    border: "rgba(255, 255, 255, 0.08)",
    borderStrong: "rgba(255, 255, 255, 0.14)",
    destructive: "#e5484d",
    white: "#ffffff",
    black: "#000000",
  },
  radii: {
    sm: 6,
    md: 10,
    lg: 14,
    xl: 20,
    pill: 999,
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
  },
  fontSizes: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 22,
    xxl: 28,
    title: 34,
  },
  fontWeights: {
    regular: "400" as const,
    medium: "500" as const,
    semibold: "600" as const,
    bold: "700" as const,
  },
};

export type Theme = typeof theme;
