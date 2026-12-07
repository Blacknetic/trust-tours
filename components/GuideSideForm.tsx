"use client";

import { useEffect, useRef, useState } from "react";
import { trackEvent } from "@/lib/gtag";
import { waSummary, WA_FALLBACK } from "@/lib/quote-message";
import type { GuideTopic } from "@/data/guides";

// Short request form beside every guide (sticky on desktop, after the article
// on phones, with a bar that jumps to it). Posts to the same /api/inquiry as
// the quote wizard, with the same honeypot + fill-time trap, and fires the same
// "inquiry_submit" event plus source "guide_side_form" so GA4 can tell them apart.

const TRIP_TYPE: Record<GuideTopic, string> = {
  Kilimanjaro: "kilimanjaro",
  Trekking: "kilimanjaro",
  Safari: "safari",
  Zanzibar: "zanzibar",
  "Culture & Adventure": "other",
  Planning: "other",
  "Health & Safety": "other",
};

const MONTHS = [
  "Not sure yet", "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const field = "w-full rounded-lg px-3 py-2.5 text-sm outline-none focus:ring-2";
const fieldStyle = { background: "white", border: "1px solid rgba(26,26,22,0.18)", color: "var(--ink)" } as const;

export default function GuideSideForm({ topic, guideTitle, slug }: { topic: GuideTopic; guideTitle: string; slug: string }) {
  const renderedAt = useRef(0);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [started, setStarted] = useState(false);

  useEffect(() => {
    renderedAt.current = Date.now();
  }, []);

  function onStart() {
    if (started) return;
    setStarted(true);
    trackEvent("guide_form_start", { guide: slug });
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const get = (k: string) => String(fd.get(k) ?? "").trim();
    const preferred = get("preferred") || "Email";
    const data: Record<string, string> = {
      name: get("name"),
      email: get("email"),
      phone: get("phone"),
      preferred,
      tripType: TRIP_TYPE[topic] ?? "other",
      travelMonth: get("travelMonth"),
      groupSize: get("groupSize"),
      source: "Guide page",
      message: [`From the guide: ${guideTitle}`, get("message")].filter(Boolean).join("\n\n"),
      website: get("website"),
      ts: String(renderedAt.current),
    };

    let waWindow: Window | null = null;
    if (preferred === "WhatsApp") {
      waWindow = window.open("about:blank", "_blank");
      if (waWindow) waWindow.document.write("Connecting you to WhatsApp…");
    }

    setStatus("sending");
    try {
      const res = await fetch("/api/inquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus("sent");
      trackEvent("inquiry_submit", {
        trip_type: data.tripType,
        preferred_contact: preferred,
        source: "guide_side_form",
        guide: slug,
      });
      if (preferred === "WhatsApp") {
        const [firstName, ...rest] = data.name.split(" ");
        const url = waSummary({ ...data, firstName, lastName: rest.join(" ") });
        if (waWindow) waWindow.location.href = url;
        else window.open(url, "_blank", "noopener,noreferrer");
      }
    } catch {
      setStatus("error");
      waWindow?.close();
    }
  }

  if (status === "sent") {
    return (
      <div className="rounded-2xl p-6 text-center" style={{ background: "var(--snow)", border: "1px solid rgba(26,26,22,0.08)" }}>
        <p className="text-xl font-extrabold mb-2" style={{ fontFamily: "var(--font-display)", color: "var(--forest)" }}>
          Asante! Your request is on its way.
        </p>
        <p className="text-sm" style={{ color: "var(--ink)" }}>
          Ombeni will reply with ideas and a price, usually within a day.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl p-5 md:p-6" style={{ background: "var(--snow)", border: "1px solid rgba(26,26,22,0.08)" }}>
      <p className="text-xs font-bold uppercase tracking-wider mb-1" style={{ color: "var(--gold)" }}>
        Free, no obligation
      </p>
      <p className="text-xl font-extrabold leading-tight mb-1" style={{ fontFamily: "var(--font-display)", color: "var(--ink)" }}>
        Ask Ombeni about your trip
      </p>
      <p className="text-sm mb-4" style={{ color: "var(--ink)" }}>
        Tell us your dates and group. You get a reply from our founder, usually within a day.
      </p>

      <form onSubmit={onSubmit} onFocus={onStart} className="space-y-3">
        <input name="name" required autoComplete="name" placeholder="Your name" aria-label="Your name" className={field} style={fieldStyle} />
        <input name="email" type="email" required autoComplete="email" placeholder="Email" aria-label="Email" className={field} style={fieldStyle} />
        <input name="phone" type="tel" required autoComplete="tel" placeholder="Phone or WhatsApp" aria-label="Phone or WhatsApp" className={field} style={fieldStyle} />
        <div className="grid grid-cols-2 gap-3">
          <select name="travelMonth" aria-label="Travel month" defaultValue="Not sure yet" className={field} style={fieldStyle}>
            {MONTHS.map((m) => <option key={m}>{m}</option>)}
          </select>
          <select name="groupSize" aria-label="Number of travellers" defaultValue="2" className={field} style={fieldStyle}>
            {["1", "2", "3", "4", "5-6", "7+"].map((n) => <option key={n} value={n}>{n} {n === "1" ? "traveller" : "travellers"}</option>)}
          </select>
        </div>
        <textarea name="message" rows={3} placeholder="Anything we should know? (optional)" aria-label="Message" className={field} style={fieldStyle} />
        <fieldset className="flex items-center gap-4 text-sm" style={{ color: "var(--ink)" }}>
          <legend className="sr-only">Reply by</legend>
          <span>Reply by</span>
          <label className="flex items-center gap-1.5"><input type="radio" name="preferred" value="Email" defaultChecked /> Email</label>
          <label className="flex items-center gap-1.5"><input type="radio" name="preferred" value="WhatsApp" /> WhatsApp</label>
        </fieldset>
        {/* Honeypot: hidden from people, filled by bots */}
        <div aria-hidden="true" className="absolute -left-[9999px] w-px h-px overflow-hidden">
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </div>
        <button
          type="submit"
          disabled={status === "sending"}
          className="w-full px-6 py-3 rounded-full text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-60"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          {status === "sending" ? "Sending…" : "Send my request →"}
        </button>
        {status === "error" && (
          <p className="text-sm" style={{ color: "var(--sunset)" }}>
            That did not go through. Please{" "}
            <a href={WA_FALLBACK} target="_blank" rel="noopener noreferrer" className="underline font-semibold">
              message us on WhatsApp
            </a>{" "}
            instead.
          </p>
        )}
      </form>
    </div>
  );
}

// Phone bar: the form sits after the article on small screens, so this keeps
// it one tap away while reading.
export function GuideFormBar() {
  return (
    <div
      className="fixed bottom-0 inset-x-0 z-30 lg:hidden px-4 pt-3"
      style={{
        background: "var(--paper)",
        borderTop: "1px solid rgba(26,26,22,0.1)",
        boxShadow: "0 -4px 24px rgba(0,0,0,0.08)",
        paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))",
      }}
    >
      <a
        href="#request"
        onClick={() => trackEvent("guide_form_bar_click")}
        className="block max-w-md mx-auto text-center px-6 py-3 rounded-full text-sm font-semibold"
        style={{ background: "var(--gold)", color: "var(--ink)" }}
      >
        Ask Ombeni about your trip →
      </a>
    </div>
  );
}
