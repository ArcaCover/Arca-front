"use client";

import { useState, type FormEvent } from "react";

import { ApiError } from "@/lib/api/client";
import { formatMoment } from "@/lib/app/claims";
import { advanceClaimsClock } from "@/lib/debug/mock-claims";

// Insurance claims run on deadlines of days (DN-15 §6): this moves the back's clock of them, so reminders, holds, missed targets and the
// automatic close can be seen now.

// What the contract takes at most: a leap year.
const MAX_HOURS = 24 * 366;

type Notice = { tone: "info" | "error"; text: string } | null;

function failure(cause: unknown): string {
  if (!(cause instanceof ApiError)) return "The request failed";
  return cause.code === "not_found" ? "This back has no claims clock" : cause.message;
}

export default function ClaimsControls() {
  const [hours, setHours] = useState("24");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  async function advance(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNotice(null);
    try {
      const now = await advanceClaimsClock(Number(hours));
      setNotice({ tone: "info", text: `The claims clock reads ${formatMoment(now)}. Reload the page to see what changed.` });
    } catch (cause) {
      setNotice({ tone: "error", text: failure(cause) });
    }
    setBusy(false);
  }

  return (
    <div className="mt-3 border-t border-bruma pt-3">
      <p className="font-semibold">Insurance claims</p>
      <form onSubmit={advance} className="mt-2 flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2">
          Hours
          <input
            type="number"
            required
            min={1}
            max={MAX_HOURS}
            step={1}
            value={hours}
            onChange={event => setHours(event.target.value)}
            className="w-20 rounded-xl border border-marino/45 px-2 py-1"
          />
        </label>
        <button type="submit" disabled={busy} className="rounded-full bg-marino px-3 py-1 font-semibold text-white disabled:opacity-50">
          Advance claims clock
        </button>
      </form>
      {notice && (
        <p role={notice.tone === "error" ? "alert" : "status"} className={notice.tone === "error" ? "mt-2 text-rojo" : "mt-2"}>
          {notice.text}
        </p>
      )}
    </div>
  );
}
