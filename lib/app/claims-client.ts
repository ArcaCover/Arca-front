import {
  ClaimDocumentLink, ClaimDocumentReceipt, ClaimNoticeList, ClaimSettings, InsuredClaimList, InsuredClaimView, OpsClaimCommandResponse,
  OpsClaimDetail, OpsClaimExposure, OpsClaimLog, OpsClaimPage, OpsHandlerList,
  type AnswerInfoRequest, type ClaimDocumentFields, type ConvertCircumstanceRequest, type FnolDraft, type OpsClaimCommand,
  type OpsClaimQueue, type ReadNoticesRequest,
} from "@arca/contracts";

import { ApiError } from "@/lib/api/client";

import { json, org, query, request, type Init } from "./client";

// One function per route of insurance claims (DN-15, contracts 0.8.0): the firm's under /orgs/:id/claims, ARCA's under /admin/claims and
// the person's notices. None may be called unless `/me` says `claimsEnabled`; ClaimsGate and the shell see to it. Every write carries the
// revision that was read, and one that is no longer the claim's answers `claim_changed`.

/** The shared client speaks of the scan service when a request never gets an answer of the API's own; here it is ARCA. */
function plain(cause: unknown): unknown {
  if (!(cause instanceof ApiError)) return cause;
  if (cause.code === "network") {
    return new ApiError("network", "We could not reach ARCA. Check your connection and try again.");
  }
  if (cause.code === "contract") return new ApiError("contract", "This page is out of date. Reload it and try again.");
  if (cause.code === "internal_error") return new ApiError("internal_error", "Something went wrong on our side. Please try again.");
  return cause;
}

async function ask<T>(schema: { parse: (value: unknown) => T }, path: string, init?: Init): Promise<T> {
  try {
    return await json(schema, path, init);
  } catch (cause) {
    throw plain(cause);
  }
}

async function send(path: string, init: Init): Promise<void> {
  try {
    await request(path, init);
  } catch (cause) {
    throw plain(cause);
  }
}

// Twenty megabytes on a slow line; the rest of the routes keep the client's fifteen seconds.
const UPLOAD_TIMEOUT_MS = 5 * 60_000;

function upload(path: string, file: File, fields: ClaimDocumentFields): Promise<ClaimDocumentReceipt> {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) form.set(name, value);
  form.set("file", file, file.name);
  return ask(ClaimDocumentReceipt, path, { method: "POST", form, timeoutMs: UPLOAD_TIMEOUT_MS });
}

// ------------------------------------------------------------------------------------------------------------------- the firm

const claims = (orgId: string) => `${org(orgId)}/claims`;
const claim = (orgId: string, claimId: string) => `${claims(orgId)}/${encodeURIComponent(claimId)}`;

export const listClaims = (orgId: string) => ask(InsuredClaimList, claims(orgId));

/** An empty draft, which only those who can open claims see. */
export const startClaim = (orgId: string) => ask(InsuredClaimView, claims(orgId), { method: "POST" });

export const getClaim = (orgId: string, claimId: string) => ask(InsuredClaimView, claim(orgId, claimId));

/** Replaces the draft's report whole. */
export const saveReport = (orgId: string, claimId: string, revision: number, report: FnolDraft) =>
  ask(InsuredClaimView, claim(orgId, claimId), { method: "PATCH", body: { revision, report } });

export const submitClaim = (orgId: string, claimId: string, revision: number) =>
  ask(InsuredClaimView, `${claim(orgId, claimId)}/submit`, { method: "POST", body: { revision } });

export const withdrawClaim = (orgId: string, claimId: string, revision: number) =>
  ask(InsuredClaimView, `${claim(orgId, claimId)}/withdraw`, { method: "POST", body: { revision } });

/** Takes a document of the demand, uploaded before. */
export const convertClaim = (orgId: string, claimId: string, change: ConvertCircumstanceRequest) =>
  ask(InsuredClaimView, `${claim(orgId, claimId)}/convert`, { method: "POST", body: change });

/** Every `document` item needs its file uploaded before. */
export const answerInfo = (orgId: string, claimId: string, answer: AnswerInfoRequest) =>
  ask(InsuredClaimView, `${claim(orgId, claimId)}/info`, { method: "POST", body: answer });

export const requestReview = (orgId: string, claimId: string, revision: number, reason: string) =>
  ask(InsuredClaimView, `${claim(orgId, claimId)}/review-request`, { method: "POST", body: { revision, reason } });

/** Moves no revision: the claim is read again to see the document in it. */
export const uploadClaimDocument = (orgId: string, claimId: string, file: File, fields: ClaimDocumentFields) =>
  upload(`${claim(orgId, claimId)}/documents`, file, fields);

/** Only while the claim is a draft. */
export const removeClaimDocument = (orgId: string, claimId: string, documentId: string) =>
  send(`${claim(orgId, claimId)}/documents/${encodeURIComponent(documentId)}`, { method: "DELETE" });

/** An address that works for minutes: asked for when somebody opens the document, never before, and each one is recorded. */
export const claimDocumentLink = (orgId: string, claimId: string, documentId: string) =>
  ask(ClaimDocumentLink, `${claim(orgId, claimId)}/documents/${encodeURIComponent(documentId)}/link`, { method: "POST" });

export const getClaimSettings = (orgId: string) => ask(ClaimSettings, `${org(orgId)}/claim-settings`);

export const saveClaimSettings = (orgId: string, settings: ClaimSettings) =>
  ask(ClaimSettings, `${org(orgId)}/claim-settings`, { method: "PATCH", body: settings });

// ----------------------------------------------------------------------------------------------------------------- the person

export const listNotices = () => ask(ClaimNoticeList, "/notifications");

export const readNotices = (which: ReadNoticesRequest) => send("/notifications/read", { method: "POST", body: which });

// ----------------------------------------------------------------------------------------------------------------------- ARCA

const opsClaim = (claimId: string) => `/admin/claims/${encodeURIComponent(claimId)}`;

export const listOpsClaims = (page: { queue?: OpsClaimQueue; before?: number; limit?: number } = {}) =>
  ask(OpsClaimPage, `/admin/claims${query(page)}`);

export const getClaimExposure = () => ask(OpsClaimExposure, "/admin/claims/exposure");

/** Who a lead can assign a claim to. */
export const listClaimHandlers = () => ask(OpsHandlerList, "/admin/claims/handlers");

export const getOpsClaim = (claimId: string) => ask(OpsClaimDetail, opsClaim(claimId));

export const getOpsClaimLog = (claimId: string) => ask(OpsClaimLog, `${opsClaim(claimId)}/log`);

/** `claim` is null once the person can no longer read the case: they assigned it to somebody else. */
export const commandClaim = (claimId: string, revision: number, command: OpsClaimCommand) =>
  ask(OpsClaimCommandResponse, `${opsClaim(claimId)}/commands`, { method: "POST", body: { revision, command } });

export const uploadOpsDocument = (claimId: string, file: File, fields: ClaimDocumentFields) =>
  upload(`${opsClaim(claimId)}/documents`, file, fields);

export const opsDocumentLink = (claimId: string, documentId: string) =>
  ask(ClaimDocumentLink, `${opsClaim(claimId)}/documents/${encodeURIComponent(documentId)}/link`, { method: "POST" });
