/* ── Feature Flags ───────────────────────────────────────────────────
   Reads VITE_ENABLE_* environment variables and exposes a single map
   of boolean toggles.  Each key controls whether the corresponding
   route/section is live.  When a flag is absent or set to anything
   other than the literal string "true", the section is treated as
   disabled and the Coming Soon page is shown instead.

   Usage:
     import { featureFlags } from "../lib/featureFlags";
     if (featureFlags.events) { … }

   Env vars (in .env or .env.example):
     VITE_ENABLE_EVENTS=true
     VITE_ENABLE_SCHEDULE=false
     …
   ──────────────────────────────────────────────────────────────────── */

const isEnabled = (key) =>
  import.meta.env[key]?.toString().trim().toLowerCase() === "true";

export const featureFlags = {
  events:            isEnabled("VITE_ENABLE_EVENTS"),
  schedule:          isEnabled("VITE_ENABLE_SCHEDULE"),
  sponsors:          isEnabled("VITE_ENABLE_SPONSORS"),
  merch:             isEnabled("VITE_ENABLE_MERCH"),
  accommodation:     isEnabled("VITE_ENABLE_ACCOMMODATION"),
  signup:            isEnabled("VITE_ENABLE_SIGNUP"),
  login:             isEnabled("VITE_ENABLE_LOGIN"),
  campusAmbassador:  isEnabled("VITE_ENABLE_CAMPUS_AMBASSADOR"),
  teams:             isEnabled("VITE_ENABLE_TEAMS"),
};
