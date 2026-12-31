import {
  CLAIM_ERROR_CODES,
  PollResponse,
  ScanResponse,
  AssessmentView,
  AssessmentResult,
  StartedAssessmentResponse,
  IssuePolicyRequest,
  Policy,
  PolicyCheckoutResponse,
  type PollResponse as Poll,
  type ScanResponse as Scan,
  type AnswerValue,
  type AssessmentView as Assessment,
  type AssessmentResult as Result,
} from "@arca/contracts";

import { takeDebugScenarioHeaders } from "@/lib/debug/bridge";

// The browser talks to the API directly. There is no proxy on purpose: the scan rate limit
// counts real client IPs, and routing every visitor through one server would spend a single
// allowance on all of them. See the design note for the full reasoning.
// The isolated checkout requires an explicit origin in every environment. Never fall back
// to a live service when a local demo is misconfigured.

function baseUrl(): string {
  const url = process.env.NEXT_PUBLIC_API_URL;
  if (!url) {
    throw new ApiError(
      "misconfigured",
      "NEXT_PUBLIC_API_URL is not set. Copy .env.example to .env.local and point it at the API.",
    );
  }
  return url.replace(/\/+$/, "");
}

/** Everything the UI has to tell apart. `contract` means the API answered with a shape we
    do not recognise, which is a deployment mismatch rather than a user-facing failure. */
export type ApiErrorCode =
  | "scan_not_ready"
  | "assessment_exists"
  | "invalid_answer"
  | "not_visible"
  | "incomplete"
  | "already_completed"
  | "expired"
  | "planning_failed"
  | "not_ready"
  | "conflict"
  | "invalid_request"
  | "invalid_domain"
  | "personal_email_domain"
  | "report_unavailable"
  | "rate_limited"
  | "reassessment_locked"
  | "pre_checkout_required"
  | "policy_exists"
  | "unauthorized"
  | "payment_required"
  | "forbidden"
  | "not_found"
  | "gone"
  | "not_configured"
  | "auth_unavailable"
  | "unavailable"
  | "billing_unavailable"
  | "claim_no_policy"
  | "claim_changed"
  | "claim_move_refused"
  | "claim_incomplete"
  | "claim_file_too_large"
  | "claim_file_type"
  | "claim_file_limit"
  | "internal_error"
  | "network"
  | "contract"
  | "misconfigured";

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    /** Seconds, from the Retry-After header. Only set on `rate_limited`. */
    readonly retryAfter?: number,
    /** The date (YYYY-MM-DD, America/New_York) the domain can be scanned again. Only set on `reassessment_locked`, and only when the API sent a
        date that parses. */
    readonly availableFrom?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const ERROR_CODES = new Set<string>([
  "scan_not_ready",
  "assessment_exists",
  "invalid_answer",
  "not_visible",
  "incomplete",
  "already_completed",
  "expired",
  "planning_failed",
  "not_ready",
  "conflict",
  "invalid_request",
  "invalid_domain",
  "personal_email_domain",
  "report_unavailable",
  "rate_limited",
  // POST /scan on a domain still inside the wait after a declined assessment; the body carries `availableFrom`.
  "reassessment_locked",
  // POST /assessment/:id/policy before the scan belongs to an organization (account, firm, claim).
  "pre_checkout_required",
  // 409 from POST /assessment/:id/policy: the assessment already issued a policy, with another limit or plan.
  "policy_exists",
  "unauthorized",
  "payment_required",
  "forbidden",
  "not_found",
  "gone",
  "not_configured",
  // DN-13 §7.3: the back could not reach Supabase Auth; the same request can be repeated.
  "auth_unavailable",
  // 503 from the claims routes while the firm's policies cannot be read: the message asks to try again.
  "unavailable",
  "billing_unavailable",
  // The refusals of insurance claims (DN-15, contracts 0.8.0).
  ...CLAIM_ERROR_CODES,
  "internal_error",
]);

export async function apiFailure(response: Response): Promise<ApiError> {
  const retryAfter = Number(response.headers.get("Retry-After")) || undefined;
  const body: unknown = await response.json().catch(() => null);
  const payload = body as { error?: unknown; message?: unknown; availableFrom?: unknown } | null;
  const code =
    typeof payload?.error === "string" && ERROR_CODES.has(payload.error)
      ? (payload.error as ApiErrorCode)
      : "internal_error";
  const message =
    typeof payload?.message === "string"
      ? payload.message
      : "The scan service failed.";
  const availableFrom =
    code === "reassessment_locked" &&
    typeof payload?.availableFrom === "string" &&
    !Number.isNaN(Date.parse(payload.availableFrom))
      ? payload.availableFrom
      : undefined;
  return new ApiError(
    code,
    message,
    code === "rate_limited" ? retryAfter : undefined,
    availableFrom,
  );
}

/** `timeoutMs` is for the rare route that is slow by design, such as the mock seed, which runs a whole scan. */
export async function apiSend(path: string, init: RequestInit, timeoutMs = 15000): Promise<Response> {
  try {
    // Pilot's API refuses every request without its access token (DN-14 §5 in Arca-back). The token rides in the bundle
    // of pilot.arcacover.com, which its password keeps private; no other deployment sets it.
    const pilotToken = process.env.NEXT_PUBLIC_PILOT_ACCESS_TOKEN;
    const headers = pilotToken ? { ...(init.headers as Record<string, string> | undefined), "X-Arca-Pilot-Token": pilotToken } : init.headers;
    return await fetch(`${baseUrl()}${path}`, {
      ...init,
      headers,
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (cause) {
    if (cause instanceof ApiError) throw cause;
    throw new ApiError(
      "network",
      "We could not reach the scan service. Check your connection and try again.",
    );
  }
}

/** Every response is parsed against the published contract before the UI sees it, so a
    deployment mismatch surfaces as a legible error instead of a render crash. */
export function apiParse<T>(schema: { parse: (value: unknown) => T }, body: unknown): T {
  try {
    return schema.parse(body);
  } catch {
    throw new ApiError(
      "contract",
      "The scan service answered in a shape this app does not understand.",
    );
  }
}

export async function startScan(input: {
  email: string;
  domain: string;
}): Promise<Scan> {
  const response = await apiSend("/scan", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...takeDebugScenarioHeaders() },
    body: JSON.stringify({ email: input.email, domain: input.domain }),
  });
  if (!response.ok) throw await apiFailure(response);
  return apiParse(ScanResponse, await response.json().catch(() => null));
}

export async function pollScan(
  scanId: string,
  sessionToken: string,
): Promise<Poll> {
  const response = await apiSend(`/scan/${encodeURIComponent(scanId)}`, {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  if (!response.ok) throw await apiFailure(response);
  return apiParse(PollResponse, await response.json().catch(() => null));
}

export type ReportFile = { blob: Blob; filename: string };

/** Both reports are rendered by the API from stored data and named by it, after the domain and
    the date. `fallback` only names the file when the API sent no filename. */
async function downloadPdf(
  path: string,
  sessionToken: string,
  fallback: string,
): Promise<ReportFile> {
  const response = await apiSend(path, {
    headers: { Authorization: `Bearer ${sessionToken}` },
  });
  if (!response.ok) throw await apiFailure(response);
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? fallback;
  return { blob: await response.blob(), filename };
}

/** The Quick Scan Report, from the stored Layer 1 result. */
export function downloadReport(
  scanId: string,
  sessionToken: string,
): Promise<ReportFile> {
  return downloadPdf(
    `/scan/${encodeURIComponent(scanId)}/report.pdf`,
    sessionToken,
    `arca-quick-scan-${scanId}.pdf`,
  );
}

/** The assessment report, from the stored Layer 2 record. It takes the scan's session token,
    like every other assessment route. */
export function downloadAssessmentReport(
  assessmentId: string,
  sessionToken: string,
): Promise<ReportFile> {
  return downloadPdf(
    `/assessment/${encodeURIComponent(assessmentId)}/report.pdf`,
    sessionToken,
    `arca-assessment-${assessmentId}.pdf`,
  );
}

/** The server owns the question list, branch rules, answer validation and scoring. */
export async function startAssessment(scanId: string, token: string) {
  const response = await apiSend(
    `/scan/${encodeURIComponent(scanId)}/assessment`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(
    StartedAssessmentResponse,
    await response.json().catch(() => null),
  );
}

export async function getAssessment(
  assessmentId: string,
  token: string,
): Promise<Assessment> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(AssessmentView, await response.json().catch(() => null));
}

export async function saveAnswer(
  assessmentId: string,
  questionId: string,
  answer: AnswerValue,
  token: string,
): Promise<Assessment> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}/answers/${encodeURIComponent(questionId)}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ answer }),
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(AssessmentView, await response.json().catch(() => null));
}

export async function completeAssessment(
  assessmentId: string,
  token: string,
): Promise<Result> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}/complete`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ attestation: true }),
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(AssessmentResult, await response.json().catch(() => null));
}

export async function getAssessmentResult(
  assessmentId: string,
  token: string,
): Promise<Result> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}/result`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(AssessmentResult, await response.json().catch(() => null));
}

/**
 * Opens the payment of a policy for the limit and the plan the firm chose (contracts 0.7.0). The back prices it from its own
 * config: the front sends only the choice. `checkoutUrl` is Stripe's page while the policy waits for its payment, and null once
 * it is issued.
 */
export async function startPolicyCheckout(
  assessmentId: string,
  request: IssuePolicyRequest,
  token: string,
): Promise<PolicyCheckoutResponse> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}/policy`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(IssuePolicyRequest.parse(request)),
    },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(PolicyCheckoutResponse, await response.json().catch(() => null));
}

/** The assessment's policy, as the back holds it: pending its payment, issued, or cancelled. */
export async function getPolicy(assessmentId: string, token: string): Promise<Policy> {
  const response = await apiSend(
    `/assessment/${encodeURIComponent(assessmentId)}/policy`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) throw await apiFailure(response);
  return apiParse(Policy, await response.json().catch(() => null));
}
