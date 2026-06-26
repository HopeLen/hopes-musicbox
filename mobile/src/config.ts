// Hope's Musicbox (mobile) — Runtime configuration.
//
// Set API_BASE_URL to where your Hope's Musicbox backend is reachable.
// For local dev with the Next.js app: use your machine's LAN IP (not localhost,
// since the emulator/device is a different host).
//
//   Example: API_BASE_URL = 'http://192.168.1.50:3000'
//
// For production: your Cloudflare Tunnel domain.
//
//   Example: API_BASE_URL = 'https://hopes-musicbox.mydomain.com'
//
// You can also wire this to Expo's app.config extra / .env if you prefer.

// Default: assumes Expo Web (same origin) or a locally-running backend.
// Replace with your real URL before building for a device.
export const API_BASE_URL =
  (process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined) ||
  "http://localhost:3000";
