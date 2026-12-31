"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { FileSearch } from "lucide-react";
import {
  INCIDENT_CATEGORIES, type AnswerInfoRequest, type ClaimDocumentFields, type ClaimDocumentView, type InsuredClaimView,
} from "@arca/contracts";

import { useApp } from "@/components/app/AppContext";
import { ClaimFileList, type FileRow } from "@/components/app/claims/ClaimFiles";
import { BackToClaims, ClaimPageSkeleton } from "@/components/app/claims/ClaimPageSkeleton";
import ConvertDialog from "@/components/app/claims/ConvertDialog";
import InfoAnswer, { type OpenRequest } from "@/components/app/claims/InfoAnswer";
import ReportForm, { type FullClaim } from "@/components/app/claims/ReportForm";
import ReviewDialog from "@/components/app/claims/ReviewDialog";
import WithdrawDialog from "@/components/app/claims/WithdrawDialog";
import { CLAIM_CHANGED, useFirmClaim } from "@/components/app/claims/useClaim";
import { Badge, Card, EmptyState, Field, LoadFailed, PageHeader, ReadOnlyNotice, buttonClass } from "@/components/app/ui";
import { ApiError } from "@/lib/api/client";
import {
  CLAIM_LABEL_TONE, DEADLINE_LABEL, DEMAND_LABEL, FIRM_DECISION_LABEL, FIRM_EVENT_LABEL, formatDay, formatMoment, formatMomentDay,
} from "@/lib/app/claims";
import {
  answerInfo, claimDocumentLink, convertClaim, requestReview, uploadClaimDocument, withdrawClaim,
} from "@/lib/app/claims-client";

type ContributorClaim = Extract<InsuredClaimView, { access: "contributor" }>;
type Step = "answer" | "convert" | "review" | "withdraw";

const DONE: Record<Step, string> = {
  answer: "ARCA has the information you sent.",
  convert: "ARCA has the demand and is handling this as an active claim.",
  review: "ARCA has your request for a review.",
  withdraw: "This claim is withdrawn.",
};

const TEXT = "whitespace-pre-line break-words";

/** One claim, for the firm. What it holds depends on the reader's role, and the API decides it: this only draws what came. */
export default function ClaimPage({ claimId }: { claimId: string }) {
  const { org, me } = useApp();
  const { claim, failure, busy, problem, outdated, reload, refresh, received, act } = useFirmClaim(claimId);
  // Where the last write or upload was asked for: its refusal is told there.
  const [step, setStep] = useState<Step | null>(null);
  const [opened, setOpened] = useState<Exclude<Step, "answer"> | null>(null);
  const [uploading, setUploading] = useState(false);
  const [moved, setMoved] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const doneLine = useRef<HTMLParagraphElement>(null);
  // Stable, or the dialog would take the focus back to its first control on every render.
  const close = useCallback(() => setOpened(null), []);

  // A write that went through usually takes its own button away, so the focus goes to the line that says so.
  useEffect(() => {
    if (done) doneLine.current?.focus();
  }, [done]);

  if (failure) {
    return (
      <>
        <BackToClaims />
        {failure.code === "not_found" ? (
          <EmptyState
            icon={FileSearch}
            title="We couldn't find this claim"
            description={
              me.organizations.length > 1
                ? "It may belong to another of your organizations. You can change the organization with the selector above."
                : "The link may be incomplete."
            }
            action={
              <Link href="/app/claims" className={buttonClass.secondary}>
                Back to claims
              </Link>
            }
          />
        ) : (
          <LoadFailed message={problem ?? failure.message} onRetry={() => void reload()} />
        )}
      </>
    );
  }
  if (!claim) return <ClaimPageSkeleton />;

  const doneNote = done && (
    <p ref={doneLine} role="status" tabIndex={-1} className="mb-6 rounded-2xl bg-bruma p-4 text-sm font-semibold outline-none">
      {done}
    </p>
  );

  const outdatedNote = outdated && <LoadFailed message={outdated} onRetry={() => void refresh()} className="mb-6" />;

  if (claim.access === "full" && claim.actions.includes("edit")) {
    return (
      <>
        <BackToClaims />
        {doneNote}
        {outdatedNote}
        {done && problem && <LoadFailed message={problem} onRetry={() => void reload()} className="mb-6" />}
        {/* Sent, and the claim could not be read again: the form of a report that is no longer a draft has nothing to do here. */}
        {!done && (
          <ReportForm
            draft={claim}
            onSubmitted={sent => {
              const number = sent.caseNumber ? ` Its number is ${sent.caseNumber}.` : "";
              void reload().then(() => setDone(`ARCA has your report.${number}`));
            }}
          />
        )}
      </>
    );
  }

  async function run(next: Step, write: (revision: number) => Promise<InsuredClaimView>): Promise<boolean> {
    setStep(next);
    setMoved(false);
    setDone(null);
    if (!(await act(next, write))) return false;
    setOpened(null);
    setDone(DONE[next]);
    return true;
  }

  async function upload(from: Step, file: File, fields: ClaimDocumentFields) {
    setStep(from);
    setMoved(false);
    setUploading(true);
    try {
      received(await uploadClaimDocument(org.id, claimId, file, fields), fields);
      await refresh();
    } catch (cause) {
      // The claim no longer takes this document, so what is on screen is old. The button that would say why may go with it.
      if (cause instanceof ApiError && cause.code === "claim_move_refused") {
        if (await reload()) setMoved(true);
      }
      throw cause;
    } finally {
      setUploading(false);
    }
  }

  const link = (documentId: string) => claimDocumentLink(org.id, claimId, documentId);
  const locked = busy !== null || uploading;
  const problemOf = (where: Step) => (step === where ? problem : null);
  // An answer tells its own, and so does an open dialog. Without a step it is a read that failed before this claim was on screen.
  const pageProblem = moved ? CLAIM_CHANGED : step && step !== "answer" && opened === null ? problem : null;
  const number = claim.caseNumber ?? "Report not sent";

  const header = (
    <>
      <BackToClaims />
      <PageHeader
        title={number}
        description={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge tone={CLAIM_LABEL_TONE[claim.label]}>{claim.label}</Badge>
            {claim.reportedAt ? `Reported ${formatMomentDay(claim.reportedAt)}` : `Started ${formatMomentDay(claim.createdAt)}`}
          </span>
        }
      />
      {doneNote}
      {outdatedNote}
      {pageProblem && (
        <p role="alert" className="mb-6 text-sm text-rojo">
          {pageProblem}
        </p>
      )}
    </>
  );

  if (claim.access === "status") {
    return (
      <>
        {header}
        <ReadOnlyNotice>Your role can see the status of a claim. Owners and admins can read its details.</ReadOnlyNotice>
      </>
    );
  }

  const request = claim.access === "full" ? fullRequest(claim) : memberRequest(claim);
  const information = (
    <>
      <InfoAnswer
        request={request}
        canAnswer={claim.actions.some(action => action === "answer_info")}
        link={claim.access === "full" ? link : undefined}
        sending={busy === "answer"}
        locked={locked}
        problem={problemOf("answer")}
        onUpload={(file, itemId) => upload("answer", file, { purpose: "info", itemId })}
        onSend={(requestId: string, answers: AnswerInfoRequest["answers"]) =>
          run("answer", revision => answerInfo(org.id, claimId, { revision, requestId, answers }))
        }
      />
      {!request && claim.caseNumber && (
        <p className="text-sm text-marino/70">ARCA isn&apos;t asking for information on this claim right now.</p>
      )}
    </>
  );

  if (claim.access === "contributor") {
    return (
      <>
        {header}
        <ReadOnlyNotice>
          Your role can send the information ARCA asks for. Owners and admins can read the rest of the claim.
        </ReadOnlyNotice>
        <div className="space-y-6">{information}</div>
      </>
    );
  }

  const can = (action: FullClaim["actions"][number]) => claim.actions.includes(action);
  const reviewUntil = claim.decisions.find(decision => decision.reviewUntil)?.reviewUntil ?? null;
  const past = claim.infoRequests.filter(item => item.status !== "open");

  return (
    <>
      {header}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          {information}
          {can("convert") && (
            <Card title="Has somebody made a demand?">
              <p className="text-sm">
                ARCA logged this as a potential claim, because nobody had made a demand yet. If you receive a demand letter, a
                lawsuit, a regulator&apos;s notice or a bar complaint about it, add it here.
              </p>
              <button type="button" disabled={locked} onClick={() => setOpened("convert")} className={`${buttonClass.primary} mt-4`}>
                Add the demand
              </button>
            </Card>
          )}
          {(claim.decisions.length > 0 || can("request_review")) && (
            <Card title={claim.decisions.length > 1 ? "Decisions" : "Decision"}>
              <ul className="space-y-6">
                {claim.decisions.map(decision => (
                  <li key={decision.decidedAt} className="text-sm">
                    <h3 className="font-semibold">{FIRM_DECISION_LABEL[decision.result]}</h3>
                    <p className="text-xs text-marino/65">{formatMomentDay(decision.decidedAt)}</p>
                    <p className={`mt-2 ${TEXT}`}>{decision.message}</p>
                  </li>
                ))}
              </ul>
              {can("request_review") && (
                <div className="mt-6 border-t border-marino/10 pt-4">
                  <p className="text-sm">
                    If you disagree, you can ask ARCA to review it once{reviewUntil && `, until ${formatDay(reviewUntil)}`}.
                  </p>
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => setOpened("review")}
                    className={`${buttonClass.secondary} mt-3`}
                  >
                    Ask for a review
                  </button>
                </div>
              )}
            </Card>
          )}
          <Card title="Documents">
            {claim.documents.length > 0 ? (
              <ClaimFileList files={claim.documents.map(fileRow)} link={link} label="Documents of the claim" />
            ) : (
              <p className="text-sm text-marino/70">This claim has no documents.</p>
            )}
          </Card>
          <ReportCard claim={claim} />
          {past.length > 0 && <PastRequests requests={past} />}
        </div>
        <div className="min-w-0 space-y-6">
          <Card title="Contact">
            <dl className="space-y-4">
              <Field label="Name">
                <Given>{claim.report.contact.name}</Given>
              </Field>
              <Field label="Email">
                <Given>{claim.report.contact.email}</Given>
              </Field>
              <Field label="Phone">
                <Given>{claim.report.contact.phone}</Given>
              </Field>
            </dl>
          </Card>
          <Card title="Timeline">
            {claim.timeline.length === 0 && <p className="text-sm text-marino/70">Nothing has happened yet.</p>}
            <ol className="space-y-3 text-sm">
              {claim.timeline.map((entry, index) => (
                <li key={index}>
                  <p className="font-semibold">{FIRM_EVENT_LABEL[entry.event]}</p>
                  <p className="text-xs text-marino/65">{formatMoment(entry.at)}</p>
                </li>
              ))}
            </ol>
          </Card>
          {can("withdraw") && (
            <button type="button" disabled={locked} onClick={() => setOpened("withdraw")} className={buttonClass.danger}>
              Withdraw the claim
            </button>
          )}
        </div>
      </div>
      {/* Always mounted: closing one keeps what was typed in it, and so does a claim that changed meanwhile. */}
      <ConvertDialog
        open={opened === "convert"}
        onClose={close}
        files={claim.documents.filter(document => document.purpose === "demand").map(fileRow)}
        link={link}
        deadlinesHeld={claim.report.deadlines.length}
        allowed={can("convert")}
        sending={busy === "convert"}
        locked={locked}
        problem={problemOf("convert")}
        onUpload={file => upload("convert", file, { purpose: "demand" })}
        onConvert={change => void run("convert", revision => convertClaim(org.id, claimId, { revision, ...change }))}
      />
      <ReviewDialog
        open={opened === "review"}
        onClose={close}
        until={reviewUntil}
        allowed={can("request_review")}
        sending={busy === "review"}
        locked={locked}
        problem={problemOf("review")}
        onAsk={reason => void run("review", revision => requestReview(org.id, claimId, revision, reason))}
      />
      <WithdrawDialog
        open={opened === "withdraw"}
        onClose={close}
        allowed={can("withdraw")}
        sending={busy === "withdraw"}
        locked={locked}
        problem={problemOf("withdraw")}
        onWithdraw={() => void run("withdraw", revision => withdrawClaim(org.id, claimId, revision))}
      />
    </>
  );
}

const fileRow = (document: ClaimDocumentView): FileRow => ({ ...document, by: document.uploadedBy });

function fullRequest(claim: FullClaim): OpenRequest | null {
  const open = claim.infoRequests.find(request => request.status === "open");
  if (!open) return null;
  const items = open.items.map(({ id, kind, prompt, documents }) => (
    { id, kind, prompt, hasDocument: documents.length > 0, files: documents.map(fileRow) }
  ));
  return { id: open.id, dueDate: open.dueDate, items };
}

function memberRequest({ infoRequest }: ContributorClaim): OpenRequest | null {
  if (!infoRequest) return null;
  return { ...infoRequest, items: infoRequest.items.map(({ ownDocuments, ...item }) => ({ ...item, files: ownDocuments })) };
}

/** A value of the report. One withdrawn before it was sent can have any of them blank. */
function Given({ children }: { children: ReactNode }) {
  return children ? <span className={TEXT}>{children}</span> : <span className="text-marino/65">Not given</span>;
}

function ReportCard({ claim }: { claim: FullClaim }) {
  const { report } = claim;
  const { demand } = report;
  return (
    <Card title="Your report">
      <dl className="grid gap-5 sm:grid-cols-2">
        <Field label="What happened">
          <Given>{report.incidentCategory && INCIDENT_CATEGORIES[report.incidentCategory].label}</Given>
        </Field>
        <Field label="When you knew">
          <Given>{report.awarenessDate && formatDay(report.awarenessDate)}</Given>
        </Field>
        <div className="sm:col-span-2">
          <Field label="Description">
            <Given>{report.shortDescription}</Given>
          </Field>
        </div>
        <Field label="Demand">
          <Given>
            {demand.exists === false
              ? "Nobody has made one"
              : [demand.kind && DEMAND_LABEL[demand.kind], demand.receivedDate && `received ${formatDay(demand.receivedDate)}`]
                  .filter(Boolean).join(", ")}
          </Given>
        </Field>
        <Field label="Policy">
          <Given>{claim.policyNumber}</Given>
        </Field>
        <Field label="AI systems">
          {report.aiSystems.length === 0 && <Given>{null}</Given>}
          <ul className="space-y-1">
            {report.aiSystems.map((system, index) => (
              <li key={index} className="break-words">
                {[system.vendor, system.tool, system.version].filter(Boolean).join(" · ")}
              </li>
            ))}
          </ul>
        </Field>
        <Field label="Deadlines">
          {report.deadlines.length === 0 && "None"}
          <ul className="space-y-1">
            {report.deadlines.map((deadline, index) => (
              <li key={index}>
                {[deadline.kind && DEADLINE_LABEL[deadline.kind], deadline.date && formatDay(deadline.date)].filter(Boolean).join(", ")}
              </li>
            ))}
          </ul>
        </Field>
      </dl>
    </Card>
  );
}

function PastRequests({ requests }: { requests: FullClaim["infoRequests"] }) {
  return (
    <Card title="Information ARCA asked for before">
      <ul className="space-y-6">
        {requests.map(request => (
          <li key={request.id} className="text-sm">
            <p className="text-xs text-marino/65">
              Asked {formatMomentDay(request.requestedAt)} ·{" "}
              {request.answeredAt ? `Answered ${formatMomentDay(request.answeredAt)}` : "Closed by ARCA"}
            </p>
            <dl className="mt-2 space-y-3">
              {request.items.map(item => (
                <div key={item.id}>
                  <dt className={`font-semibold ${TEXT}`}>{item.prompt}</dt>
                  <dd className={`mt-1 ${TEXT}`}>
                    {item.answer ?? (item.documents.map(document => document.name).join(", ") || "Nothing was sent")}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </Card>
  );
}
