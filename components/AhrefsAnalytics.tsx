"use client";

import Script from "next/script";
import { useNotBot } from "@/lib/useNotBot";

// Ahrefs Web Analytics (added 4 Dec 2026). The data-key is the site's public
// tracking key, the same one that appears in the page source, not a secret.
const AHREFS_KEY = "qkbmMsh0xMChKjK5ghe+OA";

export default function AhrefsAnalytics() {
  // Same bot filter as GA4 and Clarity (see lib/useNotBot.ts).
  const allow = useNotBot();
  if (!allow) return null;
  return (
    <Script
      src="https://analytics.ahrefs.com/analytics.js"
      data-key={AHREFS_KEY}
      strategy="afterInteractive"
    />
  );
}
