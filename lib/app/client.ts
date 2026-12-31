import {
  ActionItemView,
  ActionPlanResponse,
  ActivityPage,
  AdminAuditPage,
  AdminMetricsView,
  AdminOrgDetailView,
  AdminOrgView,
  AnalysisView,
  ClaimPrefill,
  ClaimResponse,
  DeletionRequestView,
  InvitationView,
  MeResponse,
  MemberView,
  OrgView,
  PlanView,
  PolicyView,
  UrlResponse,
  type CreateActionRequest,
  type InviteRequest,
  type SetRoleRequest,
  type UpdateActionRequest,
  type UpdatePlanRequest,
} from "@arca/contracts";

import { ApiError, apiFailure, apiParse, apiSend } from "@/lib/api/client";

import { EmbeddedCheckoutResponse, type OrgProfileInput } from "./checkout-contract";
import { EnrollResponse, type EnrollRequest } from "./enroll-contract";
import { currentAppSession } from "./session";

// One function per route of the private webapp's API (DN-10 section 4.7, DN-11 section 4.9). The back is the one that
// denies: a 402, 403, 410 or 429 reaches the page as an ApiError to react to, never something this client decides on its
// own. The mock-only seed of DN-11 is not here: its route is debug code, in lib/debug/mock-seed.ts.

/** `form` is a file upload: the browser writes its Content-Type, with the boundary. `timeoutMs` is for those, which can be slow. */
export type Init = { method?: string; body?: unknown; form?: FormData; timeoutMs?: number };

// `authenticated: false` is for the public routes only. Every other route needs the signed-in user, and without a session
// there is no point in asking. The session is read again before each call: with the real accounts the Supabase client may
// have refreshed the access token since the last one (DN-13 §4.3).
export async function request(path: string, { method, body, form, timeoutMs }: Init = {}, authenticated = true): Promise<Response> {
  const headers: Record<string, string> = {};
  if (authenticated) {
    const session = await currentAppSession();
    if (!session) throw new ApiError("unauthorized", "Sign in to continue.");
    headers.Authorization = `Bearer ${session.token}`;
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await apiSend(path, {
    method,
    headers,
    body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  }, timeoutMs);
  if (!response.ok) throw await apiFailure(response);
  return response;
}

// Every answer is parsed against the contract before a page sees it, as in lib/api/client.ts.
export async function json<T>(schema: { parse: (value: unknown) => T }, path: string, init?: Init, authenticated?: boolean): Promise<T> {
  const response = await request(path, init, authenticated);
  return apiParse(schema, await response.json().catch(() => null));
}

// The contract has a schema for each list but not for the pair the member screen needs.
const MembersResponse = {
  parse(value: unknown) {
    const { members, invitations } = (value ?? {}) as { members?: unknown; invitations?: unknown };
    return { members: MemberView.array().parse(members), invitations: InvitationView.array().parse(invitations) };
  },
};

export const org = (id: string) => `/orgs/${encodeURIComponent(id)}`;

// The query of a paged list, with only the values given.
export function query(values: Record<string, string | number | undefined>): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(values)) if (value !== undefined) params.set(name, String(value));
  const text = params.toString();
  return text ? `?${text}` : "";
}

/** Public: the plans are shown to a visitor who has not signed in yet. */
export const getPlans = () => json(PlanView.array(), "/plans", undefined, false);

// The front deploys before the back (CLAUDE.md §3): a back of 0.6 answers the claim without `prefill`, so it is optional here.
const ClaimAnswer = ClaimResponse.extend({ prefill: ClaimPrefill.optional() });
export type ClaimAnswer = { claimId: string; email: string; expiresAt: string; prefill?: ClaimPrefill };

/**
 * Public: the scan token in the body is what authorizes it, before the visitor has any account (DN-10 section 4.7). The answer
 * carries what the pre-checkout can fill in from the scan and the assessment (0.7.0).
 */
export const createClaim = (scanToken: string): Promise<ClaimAnswer> =>
  json(ClaimAnswer, "/claims", { method: "POST", body: { scanToken } }, false);

/**
 * Public: the claim ticket or the invitation token is what authorizes it (DN-13 §4.2). The back creates the Supabase user for
 * that email if there is none, and answers with the email either way; a ticket or an invitation that no longer works is a
 * single 410, whatever the reason.
 */
export const enroll = (request: EnrollRequest) =>
  json(EnrollResponse, "/auth/enroll", { method: "POST", body: request }, false);

export const getMe = () => json(MeResponse, "/me");

/**
 * Closes the signed-in person's account (DN-13 §4.8): 204, or 409 while they are the only owner of an organization. A 503
 * means the account is closed but its sign-in was not removed yet: the same call, with the same token, finishes it.
 */
export async function deleteAccount(): Promise<void> {
  await request("/me", { method: "DELETE" });
}

/** With the pre-checkout's firm profile (DN-13 §19), which the back keeps and makes the Stripe customer from. */
export const createOrg = (name: string, claimId: string, profile?: OrgProfileInput) =>
  json(OrgView, "/orgs", { method: "POST", body: profile ? { name, claimId, profile } : { name, claimId } });

export const getOrg = (id: string) => json(OrgView, org(id));

/** Takes org.update and no payment, so a name can be fixed before the first one (DN-11 section 4.4). */
export const renameOrg = (id: string, name: string) => json(OrgView, org(id), { method: "PATCH", body: { name } });

export const listAnalyses = (orgId: string) => json(AnalysisView.array(), `${org(orgId)}/analyses`);

export const attachAnalysis = (orgId: string, claimId: string) =>
  json(AnalysisView, `${org(orgId)}/analyses`, { method: "POST", body: { claimId } });

/** Issued policies only, the most recent first. Takes org.read and no payment: an expired policy is still the firm's. */
export const listPolicies = (orgId: string) => json(PolicyView.array(), `${org(orgId)}/policies`);

export const listMembers = (orgId: string) => json(MembersResponse, `${org(orgId)}/members`);

export const invite = (orgId: string, email: string, role: InviteRequest["role"]) =>
  json(InvitationView, `${org(orgId)}/invitations`, { method: "POST", body: { email, role } });

export async function revokeInvitation(orgId: string, id: string): Promise<void> {
  await request(`${org(orgId)}/invitations/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export const setMemberRole = (orgId: string, userId: string, role: SetRoleRequest["role"]) =>
  json(MemberView, `${org(orgId)}/members/${encodeURIComponent(userId)}`, { method: "PATCH", body: { role } });

export async function removeMember(orgId: string, userId: string): Promise<void> {
  await request(`${org(orgId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
}

export const acceptInvitation = (token: string) =>
  json(OrgView, `/invitations/${encodeURIComponent(token)}/accept`, { method: "POST" });

export const checkout = (orgId: string, planCode: string) =>
  json(UrlResponse, `${org(orgId)}/billing/checkout`, { method: "POST", body: { planCode } });

/**
 * Checkout embedded in ARCA's page (DN-13 §19): the client secret Stripe.js mounts it with. The back keeps one open session per
 * organization, so asking again (a reload, the billing page) gets the same one while it is open.
 */
export const embeddedCheckout = (orgId: string, planCode: string) =>
  json(EmbeddedCheckoutResponse, `${org(orgId)}/billing/checkout`, { method: "POST", body: { planCode, uiMode: "embedded" } });

/** The return from Checkout (DN-13 §6.3): the back reads the session at Stripe and applies it before the webhook arrives. */
export const syncBilling = (orgId: string, sessionId: string) =>
  json(OrgView, `${org(orgId)}/billing/sync`, { method: "POST", body: { sessionId } });

export const portal = (orgId: string) => json(UrlResponse, `${org(orgId)}/billing/portal`, { method: "POST" });

export const requestDeletion = (orgId: string, reason: string) =>
  json(DeletionRequestView, `${org(orgId)}/deletion-request`, { method: "POST", body: { reason } });

// The action plan (DN-11 section 4.2). An action's key holds dots and colons, so it is encoded like any other path part.
const action = (orgId: string, key: string) => `${org(orgId)}/actions/${encodeURIComponent(key)}`;

export const getActionPlan = (orgId: string) => json(ActionPlanResponse, `${org(orgId)}/actions`);

/** Adds one of the organization's own actions (actions.assign). */
export const createAction = (orgId: string, item: CreateActionRequest) =>
  json(ActionItemView, `${org(orgId)}/actions`, { method: "POST", body: item });

/** A status alone takes actions.update; an assignee or a due date, even null to clear it, takes actions.assign. */
export const updateAction = (orgId: string, key: string, change: UpdateActionRequest) =>
  json(ActionItemView, action(orgId, key), { method: "PATCH", body: change });

/** Only the organization's own actions can be deleted; the back refuses an assessment's with a 400 (D13). */
export async function deleteAction(orgId: string, key: string): Promise<void> {
  await request(action(orgId, key), { method: "DELETE" });
}

/** Newest first. `before` is the `nextBefore` of the previous page (DN-11 section 4.3). Takes activity.read and no payment. */
export const listActivity = (orgId: string, page: { before?: number; limit?: number } = {}) =>
  json(ActivityPage, `${org(orgId)}/activity${query(page)}`);

export const adminListOrganizations = () => json(AdminOrgView.array(), "/admin/organizations");

export const adminGetOrganization = (id: string) =>
  json(AdminOrgDetailView, `/admin/organizations/${encodeURIComponent(id)}`);

/** ARCA's audit across organizations, newest first; `orgId` narrows it to one (DN-11 section 4.5). */
export const adminListAudit = (filter: { orgId?: string; before?: number; limit?: number } = {}) =>
  json(AdminAuditPage, `/admin/audit${query(filter)}`);

export const adminGetMetrics = () => json(AdminMetricsView, "/admin/metrics");

export const adminListDeletionRequests = () => json(DeletionRequestView.array(), "/admin/deletion-requests");

export const adminReviewDeletion = (id: string, decision: "approve" | "reject", note?: string) =>
  json(DeletionRequestView, `/admin/deletion-requests/${encodeURIComponent(id)}/${decision}`, {
    method: "POST",
    body: { note },
  });

export const adminListPlans = () => json(PlanView.array(), "/admin/plans");

export const adminUpdatePlan = (code: string, patch: UpdatePlanRequest) =>
  json(PlanView, `/admin/plans/${encodeURIComponent(code)}`, { method: "PUT", body: patch });
