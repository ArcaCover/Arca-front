import {
  CLAIM_FILE_MAX_BYTES, CLAIM_FILE_TYPES,
  type ClaimClock, type ClaimDeadlineKind, type ClaimDecision, type ClaimNotice, type ClaimState, type DemandKind,
  type InsuredClaimEvent, type InsuredClaimLabel, type OpsClaimEventView, type OpsClaimQueue, type OpsRole, type RetroCheck,
} from "@arca/contracts";

// The words, dates and figures of insurance claims, for the firm's pages and ARCA's console. Each list is a Record over the contract's
// type, so a value added there fails the typecheck until it gets words here. What the firm calls a claim's state is not here: the API
// sends that name itself (`label`), and the firm never reads ARCA's.

/** Every date of a claim is told in New York time, the policy's (DN-15 §9). */
const ZONE = "America/New_York";
const DAY = { month: "short", day: "numeric", year: "numeric" } as const;

/** A calendar day of the contract (YYYY-MM-DD): "Jan 10, 2027". */
export const formatDay = (day: string) => new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", { ...DAY, timeZone: "UTC" });

/** The New York day of a moment: "Jan 10, 2027". */
export const formatMomentDay = (iso: string) => new Date(iso).toLocaleDateString("en-US", { ...DAY, timeZone: ZONE });

/** A moment, to the minute: "Jan 10, 2027, 3:04 PM ET". */
export const formatMoment = (iso: string) =>
  `${new Date(iso).toLocaleString("en-US", { ...DAY, hour: "numeric", minute: "2-digit", timeZone: ZONE })} ET`;

/** "$1,250" or "$1,250.50". */
export const formatCents = (cents: number) =>
  (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: cents % 100 ? 2 : 0 });

/** What somebody typed as an amount of dollars, in cents; null when it is not one. The cents are read, never rounded. */
export function parseDollars(text: string): number | null {
  const match = /^\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(text.trim());
  if (!match) return null;
  const cents = Number(match[1].replaceAll(",", "")) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(cents) ? cents : null;
}

/** An amount as the box that parseDollars reads would hold it. */
export const dollarsText = (cents: number | null) => (cents === null ? "" : (cents / 100).toFixed(cents % 100 ? 2 : 0));

export const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;

// ----------------------------------------------------------------------------------------------------------------------- files

/** The `accept` of a file box. Some systems know a .docx by its extension only. */
export const CLAIM_FILE_ACCEPT = [...Object.keys(CLAIM_FILE_TYPES), ".pdf", ".docx", ".jpg", ".jpeg", ".png"].join(",");
export const CLAIM_FILE_HINT = `PDF, DOCX, JPEG or PNG, up to ${CLAIM_FILE_MAX_BYTES / 1024 / 1024} MB each.`;

/** Why a file would be refused, told before it is sent. The API looks inside the file; this only spares the wait. */
export function claimFileProblem(file: { name: string; size: number }): string | null {
  if (!/\.(pdf|docx|jpe?g|png)$/i.test(file.name)) return `${file.name} is not a PDF, DOCX, JPEG or PNG file.`;
  if (file.size === 0) return `${file.name} is empty.`;
  if (file.size > CLAIM_FILE_MAX_BYTES) return `${file.name} is larger than ${CLAIM_FILE_MAX_BYTES / 1024 / 1024} MB.`;
  return null;
}

// ----------------------------------------------------------------------------------------------------------------------- words

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "gold";

export const CLAIM_LABEL_TONE: Record<InsuredClaimLabel, Tone> = {
  Draft: "neutral", "Under review": "info", "Action needed": "gold", "Covered — in progress": "success", "Not covered": "neutral",
  Resolved: "success", Closed: "neutral", Withdrawn: "neutral", Logged: "info",
};

export const DEMAND_LABEL: Record<DemandKind, string> = {
  demand_letter: "Demand letter", lawsuit: "Lawsuit", regulator_notice: "Regulator's notice", bar_complaint: "Bar complaint",
};

export const DEADLINE_LABEL: Record<ClaimDeadlineKind, string> = { court: "Court", regulator: "Regulator", other: "Other" };

/** The firm's timeline. */
export const FIRM_EVENT_LABEL: Record<InsuredClaimEvent, string> = {
  reported: "You reported it", circumstance_logged: "Logged as a potential claim", converted: "Became an active claim",
  info_requested: "ARCA asked for information", info_provided: "You sent the information", decision: "ARCA made a decision",
  review_requested: "You asked for a review", withdrawn: "You withdrew it", reopened: "ARCA reopened it", resolved: "Resolved",
  closed: "Closed",
};

/** The decision, as the firm reads it. */
export const FIRM_DECISION_LABEL: Record<ClaimDecision, string> = {
  accepted: "Covered", partial: "Partially covered", denied: "Not covered",
};

export const OPS_ROLE_LABEL: Record<OpsRole, string> = {
  claims_handler: "Claims handler", claims_lead: "Claims lead", underwriter: "Underwriter",
};

/** ARCA's own names of the states, for the console only. */
export const CLAIM_STATE_LABEL: Record<ClaimState, string> = {
  draft: "Draft", submitted: "Submitted", acknowledged: "Acknowledged", circumstance_noted: "Circumstance noted", triage: "Triage",
  info_requested: "Information requested", coverage_review: "Coverage review", investigation: "Investigation",
  decision_pending: "Decision pending", accepted: "Accepted", partial: "Partially accepted", denied: "Denied",
  response_active: "Response active", settlement_agreed: "Settlement agreed", payment_pending: "Payment pending", resolved: "Resolved",
  closed: "Closed", reopened: "Reopened", withdrawn: "Withdrawn",
};

export const OPS_DECISION_LABEL: Record<ClaimDecision, string> = { accepted: "Accept", partial: "Accept in part", denied: "Deny" };

export const QUEUE_LABEL: Record<OpsClaimQueue, string> = {
  open: "Open", mine: "Mine", unassigned: "Unassigned", circumstances: "Circumstances", closed: "Closed",
};

export const CLOCK_LABEL: Record<ClaimClock, string> = {
  human_contact: "First contact", coverage_position: "Coverage position", insured_response: "Firm's answer",
  status_update: "Status update",
};

export const RETRO_LABEL: Record<RetroCheck, string> = {
  met: "Met", not_met: "Not met", no_retroactive_date: "No retroactive date on this policy",
};

export const OPS_EVENT_LABEL: Record<OpsClaimEventView["kind"], string> = {
  assigned: "Assigned", reserve_set: "Reserve set", note: "Note", communication: "Communication", policy_changed: "Policy corrected",
  category_confirmed: "Category confirmed", proposal_returned: "Proposal returned", demand_recorded: "Demand recorded",
  info_requested: "Information requested", info_provided: "Information received", info_closed: "Request closed",
  settlement_agreed: "Settlement agreed", payable_computed: "Payable computed", resolved: "Outcome recorded",
};

/** What each notice says. It never carries the claim's content: the case number is all that names it. */
export function noticeText(notice: ClaimNotice): string {
  const due = notice.dueDate && formatDay(notice.dueDate);
  switch (notice.kind) {
    case "claim_received": return "We received your report";
    case "circumstance_logged": return "We logged the circumstance you reported";
    case "info_requested": return due ? `We need information from you by ${due}` : "We need information from you";
    case "info_reminder": return due ? `Reminder: the information we asked for is due ${due}` : "Reminder: we are waiting for information";
    case "decision_available": return "There is a decision on your claim";
    case "claim_resolved": return "Your claim is resolved";
    case "claim_closed": return "Your claim is closed";
    case "claim_queued": return "A claim is waiting to be worked";
    case "info_provided": return "The firm sent the information";
    case "claim_on_hold": return "On hold: the firm has not answered";
    case "urgent_circumstance": return "A circumstance came with a court or regulator deadline";
    case "review_requested": return "The firm asked for a review of the denial";
    case "target_missed":
      return notice.clock ? `Target missed: ${CLOCK_LABEL[notice.clock].toLowerCase()}` : "A target was missed";
  }
}

/** Where a notice opens: the firm's page, or the console for one to ARCA. */
export const noticeHref = (notice: ClaimNotice) => `${notice.orgId ? "/app/claims" : "/app/admin/claims"}/${notice.claimId}`;

/** Tells a claim's page that somebody followed a notice about that same claim. A page that reads it again cancels the event. */
export const CLAIM_NOTICE_FOLLOWED = "arca:claim-notice-followed";
