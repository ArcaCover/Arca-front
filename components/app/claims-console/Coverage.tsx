"use client";

import { AlertTriangle } from "lucide-react";
import {
  CLAIM_COVERAGES, CLAIM_COVERAGE_CODES, RETRO_CHECKS, type ClaimCoverageCode, type ClaimParty, type OpsClaimDetail, type RetroCheck,
} from "@arca/contracts";

import { inputClass } from "@/components/app/ui";
import { RETRO_LABEL, dollarsText, formatCents, formatDay, formatMomentDay, parseDollars } from "@/lib/app/claims";

import { Fact, Facts } from "./CommandForm";
import {
  Box, Check, Choice, DraftState, Stage, StageForm, SubHeading, amountProblem, textProblem, type StageProps,
} from "./stage-parts";
import type { Draft } from "./useDraft";

export type CoverageValues = OpsClaimDetail["coverage"];
export type ReserveValues = { amount: string; note: string };

export const savedReserve = (claim: OpsClaimDetail): ReserveValues => ({ amount: dollarsText(claim.reserveCents), note: "" });

const CHECKS = [{ value: true, label: "Yes" }, { value: false, label: "No" }, { value: null, label: "Not checked" }] as const;
const checked = (value: boolean | null) => CHECKS.find(check => check.value === value)!.label;
const PARTIES: readonly { party: ClaimParty; label: string }[] = [
  { party: "third", label: "Claims by others against the firm" }, { party: "first", label: "The firm's own costs" },
];

/** What was found, and what the policy says to check it against: coverage and the reserve. */
export default function Coverage({ claim, busy, refused, run, now, draft, reserve }: StageProps & {
  draft: Draft<CoverageValues>;
  reserve: Draft<ReserveValues>;
}) {
  const { coverage, commands } = claim;
  const canSave = commands.includes("save_coverage");
  const canReserve = commands.includes("set_reserve");
  const { inForce, withinPeriod, withinRetro, triggered } = coverage;
  const found = inForce !== null || withinPeriod !== null || withinRetro !== null || triggered.length > 0;
  if (!canSave && !canReserve && !found && claim.reserveCents === null) return null;

  return (
    <Stage title="Coverage and reserve" now={now}>
      <PolicyFacts claim={claim} />
      <div className="space-y-4 border-t border-marino/10 pt-5">
        <SubHeading>Coverage checks</SubHeading>
        {canSave ? (
          <StageForm
            label="Coverage checks"
            type="save_coverage"
            submit="Save checks"
            busy={busy}
            refused={refused}
            valid
            send={async () => {
              const saved = await run({ type: "save_coverage", coverage: draft.value });
              if (saved) draft.clear();
              return saved;
            }}
          >
            {() => <CoverageBoxes draft={draft} />}
          </StageForm>
        ) : found ? (
          <SavedCoverage coverage={coverage} />
        ) : (
          <p className="text-sm">Nothing is checked yet. The checks open with the coverage review.</p>
        )}
        <DraftState draft={draft} editable={canSave}>
          <SavedCoverage coverage={coverage} />
        </DraftState>
      </div>
      <div className="space-y-4 border-t border-marino/10 pt-5">
        <SubHeading>Reserve</SubHeading>
        <p className="text-sm">
          {claim.reserveCents === null ? "No reserve is set." : <>Now <strong>{formatCents(claim.reserveCents)}</strong>.</>}{" "}
          The firm never sees it.
        </p>
        {canReserve && <ReserveForm busy={busy} refused={refused} run={run} draft={reserve} />}
        <DraftState draft={reserve} editable={canReserve}>
          <p>{claim.reserveCents === null ? "No reserve" : formatCents(claim.reserveCents)}</p>
        </DraftState>
      </div>
    </Stage>
  );
}

function PolicyFacts({ claim }: { claim: OpsClaimDetail }) {
  const { policy, flags } = claim;
  const raised = [
    flags.lateNotice && `Late notice: reported ${claim.daysSinceAwareness} days after the firm knew.`,
    flags.outOfPeriod && "Out of period: reported after the policy and its extended days for reporting ended.",
    flags.urgent && "Urgent: there is a court or regulator deadline.",
    flags.onHold && "On hold: the firm did not answer in time.",
    flags.updateDue && "An update to the firm is due.",
  ].filter((text): text is string => Boolean(text));
  return (
    <div className="space-y-4">
      <Facts>
        <Fact label="Policy">{policy.number}</Fact>
        <Fact label="In force from">{formatDay(policy.effectiveFrom)}</Fact>
        <Fact label="First day out of force">{formatDay(policy.effectiveTo)}</Fact>
        <Fact label="Limit">{formatCents(policy.limitCents)}</Fact>
        <Fact label="The firm knew on">{formatDay(claim.report.awarenessDate)}</Fact>
        <Fact label="Reported on">{formatMomentDay(claim.reportedAt)}</Fact>
        <Fact label="First day a report is out of period">{formatDay(claim.reportingEndsOn)}</Fact>
      </Facts>
      {raised.length > 0 && (
        <ul aria-label="Flags" className="space-y-1 text-sm">
          {raised.map(text => (
            <li key={text} className="flex items-start gap-2">
              <AlertTriangle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SavedCoverage({ coverage }: { coverage: CoverageValues }) {
  return (
    <Facts>
      <Fact label="Policy in force">{checked(coverage.inForce)}</Fact>
      <Fact label="Within the policy period">{checked(coverage.withinPeriod)}</Fact>
      <Fact label="Retroactive date">{coverage.withinRetro ? RETRO_LABEL[coverage.withinRetro] : "Not checked"}</Fact>
      <Fact label="Reservation of rights">{coverage.reservationOfRights ? "Yes" : "No"}</Fact>
      <Fact label="Coverages triggered">
        {coverage.triggered.length ? coverage.triggered.map(code => CLAIM_COVERAGES[code].label).join(", ") : "None marked"}
      </Fact>
    </Facts>
  );
}

function CoverageBoxes({ draft: { value, set } }: { draft: Draft<CoverageValues> }) {
  // Kept in the contract's order, so marking one and clearing it is no change.
  const mark = (code: ClaimCoverageCode, on: boolean) =>
    set("triggered", CLAIM_COVERAGE_CODES.filter(each => (each === code ? on : value.triggered.includes(each))));
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <Choice legend="Was the policy in force?" options={CHECKS} value={value.inForce} onChange={answer => set("inForce", answer)} />
        <Choice
          legend="Is it within the policy period?"
          options={CHECKS}
          value={value.withinPeriod}
          onChange={answer => set("withinPeriod", answer)}
        />
      </div>
      <label className="block max-w-sm">
        <span className="text-sm font-semibold">Retroactive date</span>
        <select
          value={value.withinRetro ?? ""}
          onChange={event => set("withinRetro", (event.target.value || null) as RetroCheck | null)}
          className={inputClass}
        >
          <option value="">Not checked</option>
          {RETRO_CHECKS.map(check => (
            <option key={check} value={check}>
              {RETRO_LABEL[check]}
            </option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        {PARTIES.map(({ party, label }) => (
          <fieldset key={party} className="min-w-0">
            <legend className="text-sm font-semibold">Coverages triggered: {label.toLowerCase()}</legend>
            {CLAIM_COVERAGE_CODES.filter(code => CLAIM_COVERAGES[code].party === party).map(code => (
              <Check
                key={code}
                label={CLAIM_COVERAGES[code].label}
                checked={value.triggered.includes(code)}
                onChange={on => mark(code, on)}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <Check
        label="ARCA reserves its rights while it reviews this claim"
        checked={value.reservationOfRights}
        onChange={on => set("reservationOfRights", on)}
      />
    </>
  );
}

function ReserveForm({ busy, refused, run, draft }: Pick<StageProps, "busy" | "refused" | "run"> & { draft: Draft<ReserveValues> }) {
  const { amount, note } = draft.value;
  const wrong = { amount: amountProblem(amount), note: textProblem(note, 4000) };
  return (
    <StageForm
      label="Reserve"
      type="set_reserve"
      submit="Set reserve"
      busy={busy}
      refused={refused}
      valid={!wrong.amount && !wrong.note}
      send={async () => {
        const saved = await run({ type: "set_reserve", reserveCents: parseDollars(amount)!, note: note.trim() || null });
        if (saved) draft.clear();
        return saved;
      }}
    >
      {tried => (
        <div className="grid gap-4 sm:grid-cols-2">
          <Box
            label="Reserve in dollars"
            money
            value={amount}
            onChange={text => draft.set("amount", text)}
            problem={tried && wrong.amount}
          />
          <Box
            label="Note on the reserve (optional)"
            rows={2}
            value={note}
            onChange={text => draft.set("note", text)}
            problem={tried && wrong.note}
          />
        </div>
      )}
    </StageForm>
  );
}
