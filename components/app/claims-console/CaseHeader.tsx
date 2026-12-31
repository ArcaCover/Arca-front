"use client";

import { useEffect, useState } from "react";
import type { OpsClaimDetail, OpsHandlerList } from "@arca/contracts";

import { useAccount, useFailure } from "@/components/app/AppContext";
import { fits } from "@/components/app/claims/LongText";
import { Badge, Card, LoadFailed, PageHeader, buttonClass, inputClass, useToast } from "@/components/app/ui";
import { CLAIM_LABEL_TONE, CLAIM_STATE_LABEL, CLOCK_LABEL, formatCents, formatDay, formatMoment } from "@/lib/app/claims";
import { listClaimHandlers } from "@/lib/app/claims-client";
import { CommandForm, Fact, Facts, Label, NOTE_MAX, TextBox, personName, type CaseWork } from "./CommandForm";

/** The same words as the queue's. */
const FLAG_LABEL: Record<keyof OpsClaimDetail["flags"], string> = {
  urgent: "Urgent", lateNotice: "Late notice", outOfPeriod: "Out of period", onHold: "On hold", updateDue: "Update due",
};

/** Which case it is, where it stands, by when and with whom. */
export default function CaseHeader(work: CaseWork) {
  const { claim, busy, run } = work;
  const { me } = useAccount();
  const notify = useToast();
  const flags = (Object.keys(FLAG_LABEL) as (keyof typeof FLAG_LABEL)[]).filter(flag => claim.flags[flag]);
  const { policy, assignedTo } = claim;

  async function take() {
    if (await run({ type: "take" })) notify("The claim is assigned to you.");
  }

  return (
    <>
      <PageHeader
        title={claim.caseNumber}
        description={claim.insuredName}
        actions={
          claim.commands.includes("take") && (
            <button type="button" disabled={busy !== null} onClick={take} className={buttonClass.primary}>
              {busy === "take" ? "Taking…" : "Take this claim"}
            </button>
          )
        }
      />
      <Card title={CLAIM_STATE_LABEL[claim.state]} as="div">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <Badge tone={CLAIM_LABEL_TONE[claim.label]}>The firm sees: {claim.label}</Badge>
          {flags.map(flag => (
            <Badge key={flag} tone="warning">
              {FLAG_LABEL[flag]}
            </Badge>
          ))}
        </div>
        <Facts>
          <Fact label="Assigned to">
            {!assignedTo ? "Nobody yet" : assignedTo.userId === me.user.id ? "You" : personName(assignedTo)}
          </Fact>
          <Fact label="Reported">{formatMoment(claim.reportedAt)}</Fact>
          <Fact label="Policy">
            {policy.number}
            {`\n${formatDay(policy.effectiveFrom)} to ${formatDay(policy.effectiveTo)}, limit ${formatCents(policy.limitCents)}`}
          </Fact>
          <Fact label="Out of period from">{formatDay(claim.reportingEndsOn)}</Fact>
          {claim.convertedAt && <Fact label="Became an active claim">{formatMoment(claim.convertedAt)}</Fact>}
          {claim.reviewRequest && <Fact label="The firm asked for a review">{formatMoment(claim.reviewRequest.at)}</Fact>}
          {claim.closesOn && <Fact label="Closes by itself on">{formatDay(claim.closesOn)}</Fact>}
        </Facts>
        {claim.clocks.length > 0 && (
          <ul aria-label="Targets" className="mt-5 space-y-2 border-t border-marino/10 pt-4 text-sm">
            {claim.clocks.map(clock => (
              <li key={clock.clock} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-semibold">{CLOCK_LABEL[clock.clock]}</span>
                <span>due {formatMoment(clock.dueAt)}</span>
                {clock.overdue && <Badge tone="danger">Overdue</Badge>}
                {clock.paused && <Badge>Paused</Badge>}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 space-y-3 empty:hidden">
          <AssignForm {...work} />
          <PolicyForm {...work} />
        </div>
      </Card>
    </>
  );
}

function AssignForm(work: CaseWork) {
  const { claim } = work;
  const fail = useFailure();
  const [handlers, setHandlers] = useState<OpsHandlerList["handlers"] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [chosen, setChosen] = useState("");
  const offered = claim.commands.includes("assign");

  useEffect(() => {
    if (!offered) return;
    let cancelled = false;
    listClaimHandlers()
      .then(answer => {
        if (cancelled) return;
        setHandlers(answer.handlers);
        setProblem(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setProblem(fail(cause));
      });
    return () => {
      cancelled = true;
    };
  }, [offered, attempt, fail]);

  const others = (handlers ?? []).filter(handler => handler.userId !== claim.assignedTo?.userId);
  return (
    <CommandForm
      {...work}
      command="assign"
      title={claim.assignedTo ? "Assign to somebody else" : "Assign to a handler"}
      submit="Assign"
      saved="The claim was assigned."
      ready={others.some(handler => handler.userId === chosen)}
      dirty={false}
      build={() => ({ type: "assign", handlerUserId: chosen })}
      clear={() => setChosen("")}
    >
      {problem && !handlers ? (
        <LoadFailed message={problem} onRetry={() => setAttempt(count => count + 1)} />
      ) : (
        <Label text="Claims handler">
          <select required value={chosen} onChange={event => setChosen(event.target.value)} className={inputClass}>
            <option value="">{!handlers ? "Loading…" : others.length ? "Choose one" : "There is no other claims handler"}</option>
            {others.map(handler => (
              <option key={handler.userId} value={handler.userId}>
                {personName(handler)}
              </option>
            ))}
          </select>
        </Label>
      )}
    </CommandForm>
  );
}

function PolicyForm(work: CaseWork) {
  const { otherPolicies } = work.claim;
  const [chosen, setChosen] = useState("");
  const [note, setNote] = useState("");
  // With one policy there is nothing to change it to.
  if (otherPolicies.length === 0 && !note.trim()) return null;
  return (
    <CommandForm
      {...work}
      command="change_policy"
      title="Change the policy"
      intro="For a claim attached to the wrong one of the firm's policies."
      submit="Change policy"
      saved="The claim is under the other policy."
      ready={otherPolicies.some(policy => policy.id === chosen) && fits(note, NOTE_MAX)}
      dirty={note.trim() !== ""}
      build={() => ({ type: "change_policy", policyId: chosen, note: note.trim() })}
      clear={() => {
        setChosen("");
        setNote("");
      }}
    >
      <Label text="Policy">
        <select required value={chosen} onChange={event => setChosen(event.target.value)} className={inputClass}>
          <option value="">Choose one</option>
          {otherPolicies.map(policy => (
            <option key={policy.id} value={policy.id}>
              {policy.number} ({formatDay(policy.effectiveFrom)} to {formatDay(policy.effectiveTo)})
            </option>
          ))}
        </select>
      </Label>
      <TextBox label="Why this policy" max={NOTE_MAX} value={note} onChange={setNote} />
    </CommandForm>
  );
}
