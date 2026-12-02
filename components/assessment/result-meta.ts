// The small print at the foot of /assessment/results: when the assessment was completed.

/** The day in the visitor's own time zone: a firm in Florida that finishes in the evening must not read tomorrow's
    date. The result loads after the page mounts, so the server's zone never reaches this. */
export function completedOn(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
